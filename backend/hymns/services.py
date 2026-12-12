"""Atomic, permission-checked library mutations shared by HTTP and Django admin.

Lock owners first, then categories in fixed type/ID order. Active-state and
delete operations use the same locks, so new links cannot race deactivation.
Retained inactive links are permitted; author attribution is never ownership.
"""

import logging
from uuid import uuid4

from botocore.exceptions import BotoCoreError, ClientError
from django.db import IntegrityError, connection, models, transaction
from django.db.models.deletion import ProtectedError
from django.db.models.functions import Lower, Trim
from django.utils import timezone
from django.utils.text import slugify
from django.utils.translation import gettext_lazy as _
from rest_framework.exceptions import APIException, NotFound, PermissionDenied, ValidationError

from accounts.permissions import Role, can_edit_shared_hymns, role_for, verified_access
from choirs.access import is_admin, require_choir
from choirs.models import Membership
from common.storage import StorageUnavailable
from hymns.models import CATEGORY_TYPES, RELATIONS, Hymn
from hymns.pdf_storage import delete_unreferenced, prepare_upload

logger = logging.getLogger(__name__)


class ReferencedRecord(APIException):
    status_code = 409
    default_code = "referenced_record"
    default_detail = _("This record is referenced. Deactivate it to preserve existing links.")


def require_role(actor, minimum: Role) -> None:
    """Reject unauthenticated/insufficient actors, including direct service callers."""
    if not verified_access(actor) or role_for(actor) != minimum:
        raise PermissionDenied(_("Your account cannot make this change."))


def require_hymn_editor(actor):
    if not can_edit_shared_hymns(actor):
        raise PermissionDenied(_("Your account cannot make this change."))


def reference_counts(category) -> dict[str, int]:
    """Count direct incoming relations (not usage); future FK relations are included."""
    return {
        relation.get_accessor_name(): (
            Hymn.all_objects.filter(**{relation.field.name: category}).count()
            if relation.related_model is Hymn
            else getattr(category, relation.get_accessor_name()).count()
        )
        for relation in category._meta.related_objects
    }


def locked_record(model: type[models.Model], pk: int):
    try:
        return model.objects.select_for_update().get(pk=pk)
    except model.DoesNotExist as error:
        raise NotFound(_("This record no longer exists.")) from error


class SettingsConflict(APIException):
    status_code = 409
    default_code = "settings_conflict"
    default_detail = _("These settings changed. Refresh before saving your changes.")


def lock_categories(model):
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT pg_advisory_xact_lock(hashtext(%s))",
            ["category-settings:" + model._meta.label_lower],
        )


@transaction.atomic
def save_category(model: type[models.Model], data: dict, actor, pk: int | None = None):
    """Create/update a category with an immutable slug; owns its transaction.

    Unique-name/slug conflicts are handled inside savepoints. Seeds use their
    stable slugs separately; ordinary creation retries actual slug collisions.
    """
    require_role(actor, Role.ADMIN)
    lock_categories(model)
    data = dict(data)
    expected = data.pop("expected_updated_at", None)
    instance = locked_record(model, pk) if pk is not None else model()
    if expected is not None and (pk is None or expected != instance.updated_at):
        raise SettingsConflict()
    for name, value in data.items():
        setattr(instance, name, value)
    base = slugify(instance.name)[:150] or "category"
    for attempt in range(5):
        if pk is None:
            instance.slug = base if attempt == 0 else f"{base}-{uuid4().hex[:12]}"
        try:
            with transaction.atomic():
                instance.save()
            return instance
        except IntegrityError as error:
            duplicate = model.objects.annotate(normalized=Lower(Trim("name"))).filter(
                normalized=instance.name.strip().lower()
            )
            if pk is not None:
                duplicate = duplicate.exclude(pk=pk)
            if duplicate.exists():
                raise ValidationError(
                    {"name": [_("A category with this name already exists.")]}
                ) from error
            if pk is not None or attempt == 4:
                raise


@transaction.atomic
def delete_category(model: type[models.Model], pk: int, actor) -> None:
    """Admin-only delete, rejecting every incoming relation before through-table cascade."""
    require_role(actor, Role.ADMIN)
    lock_categories(model)
    instance = locked_record(model, pk)
    if any(reference_counts(instance).values()):
        raise ReferencedRecord()
    try:
        instance.delete()
    except ProtectedError as error:
        raise ReferencedRecord() from error


@transaction.atomic
def reorder_categories(model: type[models.Model], ids: list[int], actor, expected_versions=None):
    """Lock in ID order; require full membership and commit contiguous display order."""
    require_role(actor, Role.ADMIN)
    lock_categories(model)
    rows = list(model.objects.select_for_update().order_by("id"))
    if (
        expected_versions is not None
        and {str(row.pk): row.updated_at for row in rows} != expected_versions
    ):
        raise SettingsConflict()
    if len(ids) != len(set(ids)) or set(ids) != {row.pk for row in rows}:
        raise ValidationError(
            {"ordered_ids": [_("Include every category exactly once, including inactive records.")]}
        )
    positions = {pk: position for position, pk in enumerate(ids)}
    for row in rows:
        row.display_order = positions[row.pk]
        row.save(update_fields=["display_order", "updated_at"])
    return sorted(rows, key=lambda row: row.display_order)


def save_hymn(data: dict, actor, pk: int | None = None) -> Hymn:
    """Atomically validate/save metadata and relationships; owns its transaction.

    Caller supplies serializer-validated data. Recheck permissions and relation
    state under locks; PATCH omissions retain old values. Newly stored files are
    removed on failure; replaced files are deleted only after database commit.
    File storage itself is not transactional, so unexpected outer-transaction
    rollback/process termination may leave an unreferenced file for later cleanup.
    """
    stored_files = []
    try:
        with transaction.atomic():
            return _save_hymn(data, actor, pk, stored_files)
    except Exception as error:
        for storage, name in stored_files:
            try:
                storage.delete(name)
            except (BotoCoreError, ClientError, OSError):
                logger.error("Unable to remove an uncommitted sheet music upload.")
        if isinstance(error, (BotoCoreError, ClientError)):
            raise StorageUnavailable() from error
        raise


def _save_hymn(data, actor, pk, stored_files) -> Hymn:
    """Validate the locked aggregate before writing metadata, relations, or files."""
    if not verified_access(actor):
        raise PermissionDenied(_("Sign in before adding a hymn."))
    try:
        hymn = Hymn.all_objects.select_for_update().get(pk=pk) if pk is not None else Hymn()
    except Hymn.DoesNotExist as error:
        raise NotFound(_("Hymn not found.")) from error
    if pk is None:
        hymn.publication_status = "published" if can_edit_shared_hymns(actor) else "private"
    elif hymn.publication_status == "published":
        require_hymn_editor(actor)
    elif hymn.created_by_id != actor.pk and role_for(actor) != Role.ADMIN:
        raise NotFound(_("Hymn not found."))
    else:
        # Editing withdraws any pending version. It must be explicitly submitted again.
        hymn.publication_status = "private"
        hymn.submitted_to = None
    old_pdf = hymn.sheet_music_pdf.name
    old = {
        name: set(getattr(hymn, name).values_list("id", flat=True)) if pk else set()
        for name in RELATIONS
    }
    incoming = {
        name: set(
            data.get(f"{name[:-1]}_ids" if name != "placements" else "placement_ids", old[name])
        )
        for name in RELATIONS
    }
    # "genres"/"seasons"/"tags" use singular write names; no implicit relationship removal.
    language_id = data.get("language_id", hymn.language_id)
    requested = {model: old[name] | incoming[name] for name, model in RELATIONS.items()}
    requested[CATEGORY_TYPES["languages"]] = {
        value for value in (language_id, hymn.language_id) if value
    }
    locked = {}
    for model in CATEGORY_TYPES.values():
        locked[model] = {
            row.pk: row
            for row in model.objects.select_for_update()
            .filter(pk__in=requested[model])
            .order_by("id")
        }
    errors = {}
    language = locked[CATEGORY_TYPES["languages"]].get(language_id)
    if language is None or (not language.is_active and language_id != hymn.language_id):
        errors["language_id"] = [
            _("Choose an active language; an existing inactive language may be retained.")
        ]
    for name, model in RELATIONS.items():
        field = f"{name[:-1]}_ids"
        invalid = [
            value
            for value in incoming[name]
            if value not in locked[model]
            or (not locked[model][value].is_active and value not in old[name])
        ]
        if invalid:
            errors[field] = [_("Unknown or newly inactive category selected.")]
    if not incoming["placements"]:
        errors["placement_ids"] = [_("Choose at least one placement.")]
    elif incoming["placements"] != old["placements"] and not any(
        locked[RELATIONS["placements"]].get(value)
        and locked[RELATIONS["placements"]][value].is_active
        for value in incoming["placements"]
    ):
        errors["placement_ids"] = [
            _("A changed placement set requires at least one active placement.")
        ]
    if not data.get("is_season_neutral", hymn.is_season_neutral) and not incoming["seasons"]:
        errors["season_ids"] = [_("Choose a season or mark this hymn season-neutral.")]
    if not data.get("is_polyphonic", hymn.is_polyphonic) and data.get("voices", hymn.voices):
        errors["voices"] = [_("Enable polyphony or explicitly clear the voice list.")]
    requested_active = data.get("is_active", hymn.is_active if pk else True)
    if role_for(actor) != Role.ADMIN and requested_active != (hymn.is_active if pk else True):
        raise PermissionDenied(_("Only an Admin can change a hymn's active state."))
    if errors:
        raise ValidationError(errors)
    for name, value in data.items():
        if not name.endswith("_ids") and name not in {"sheet_music_pdf", "remove_sheet_music_pdf"}:
            setattr(hymn, name, value)
    upload = data.get("sheet_music_pdf")
    storage = hymn.sheet_music_pdf.storage
    if upload:
        key, content = prepare_upload(hymn, upload)
        name = storage.save(key, content)
        stored_files.append((storage, name))
        hymn.sheet_music_pdf.name = name
        hymn.sheet_music_pdf_name = upload.name.replace("\\", "/").rsplit("/", 1)[-1][:255]
    elif data.get("remove_sheet_music_pdf"):
        hymn.sheet_music_pdf = ""
        hymn.sheet_music_pdf_name = ""
        hymn.sheet_music_pdf_encoding = "identity"
        hymn.sheet_music_pdf_size = None
        hymn.sheet_music_pdf_sha256 = ""
    if pk is None:
        hymn.created_by = actor
    hymn.updated_by = actor
    hymn.save()
    for name in RELATIONS:
        getattr(hymn, name).set(incoming[name])
    if old_pdf and old_pdf != hymn.sheet_music_pdf.name:
        transaction.on_commit(lambda: delete_unreferenced(storage, old_pdf), robust=True)
    return hymn


@transaction.atomic
def delete_hymn(pk: int, actor) -> None:
    """Admin-only deletion; future protected selections prevent historical loss."""
    if not verified_access(actor):
        raise PermissionDenied(_("Sign in before continuing."))
    try:
        hymn = Hymn.all_objects.select_for_update().get(pk=pk)
    except Hymn.DoesNotExist as error:
        raise NotFound(_("Hymn not found.")) from error
    if hymn.publication_status == "published":
        require_role(actor, Role.ADMIN)
    elif hymn.created_by_id != actor.pk and role_for(actor) != Role.ADMIN:
        raise NotFound(_("Hymn not found."))
    storage, pdf_name = hymn.sheet_music_pdf.storage, hymn.sheet_music_pdf.name
    try:
        hymn.delete()
    except ProtectedError as error:
        raise ReferencedRecord() from error
    if pdf_name:
        transaction.on_commit(lambda: delete_unreferenced(storage, pdf_name), robust=True)


class SubmissionConflict(APIException):
    status_code = 409
    default_code = "submission_conflict"
    default_detail = _(
        "This hymn changed. Refresh and review the latest version before continuing."
    )


@transaction.atomic
def submit_hymn(actor, pk, choir_id, expected_updated_at):
    choir = require_choir(actor, choir_id, lock=True)
    if not is_admin(actor) and not Membership.objects.filter(choir=choir, user=actor).exists():
        raise NotFound(_("Choir not found."))
    try:
        hymn = Hymn.all_objects.select_for_update().get(pk=pk, created_by=actor)
    except Hymn.DoesNotExist as error:
        raise NotFound(_("Hymn not found.")) from error
    if hymn.updated_at != expected_updated_at:
        raise SubmissionConflict()
    if hymn.publication_status == "published":
        raise ValidationError({"hymn": [_("This hymn is already published.")]})
    hymn.publication_status = "pending"
    hymn.submitted_to = choir
    hymn.review_note = ""
    hymn.reviewed_at = None
    hymn.reviewed_by = None
    hymn.save(
        update_fields=[
            "publication_status",
            "submitted_to",
            "review_note",
            "reviewed_at",
            "reviewed_by",
            "updated_at",
        ]
    )
    return hymn


@transaction.atomic
def review_hymn(actor, pk, decision, expected_updated_at, note=""):
    # Lock choir before hymn, matching membership/choir administration lock order.
    target = (
        Hymn.all_objects.filter(pk=pk, publication_status="pending")
        .values_list("submitted_to_id", flat=True)
        .first()
    )
    if target is None:
        raise NotFound(_("Pending submission not found."))
    require_choir(actor, target, planner=True, lock=True)
    try:
        hymn = Hymn.all_objects.select_for_update().get(pk=pk)
    except Hymn.DoesNotExist as error:
        raise NotFound(_("Pending submission not found.")) from error
    if (
        hymn.publication_status != "pending"
        or hymn.submitted_to_id != target
        or hymn.updated_at != expected_updated_at
    ):
        raise SubmissionConflict()
    if decision not in {"approve", "decline"}:
        raise ValidationError({"decision": [_("Choose approve or decline.")]})
    if decision == "approve" and (
        not hymn.is_active
        or not hymn.language.is_active
        or not hymn.placements.filter(is_active=True).exists()
    ):
        raise ValidationError(
            {
                "hymn": [
                    _(
                        "An active hymn, active language and active placement are required before publication."
                    )
                ]
            }
        )
    hymn.publication_status = "published" if decision == "approve" else "declined"
    hymn.reviewed_by = actor
    hymn.reviewed_at = timezone.now()
    hymn.review_note = note
    hymn.save(
        update_fields=[
            "publication_status",
            "reviewed_by",
            "reviewed_at",
            "review_note",
            "updated_at",
        ]
    )
    return hymn
