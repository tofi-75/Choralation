"""Strict literal filters and bounded, prefetched reads without join duplication."""

import re

from django.contrib.postgres.aggregates import StringAgg
from django.db.models import (
    BooleanField,
    Case,
    CharField,
    Exists,
    ExpressionWrapper,
    F,
    OuterRef,
    Q,
    QuerySet,
    Subquery,
    Value,
    When,
)
from django.db.models.expressions import RawSQL
from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination

from choirs.access import is_admin
from choirs.models import Membership
from hymns.localization import category_label_expression
from hymns.models import CATEGORY_TYPES, Hymn
from hymns.usage import finalized_occurrences, with_usage

FILTER_TYPES = {
    "genres": CATEGORY_TYPES["genres"],
    "seasons": CATEGORY_TYPES["liturgical-seasons"],
    "placements": CATEGORY_TYPES["mass-placements"],
    "languages": CATEGORY_TYPES["languages"],
    "tags": CATEGORY_TYPES["tags"],
}
COLUMN_ORDERINGS = [
    name
    for column in ("title", "language", "seasons", "genres", "tags", "key", "duration", "voices")
    for name in (column, f"-{column}")
]
LIBRARY_ORDERINGS = [
    *COLUMN_ORDERINGS,
    "newest_added",
    "recently_used",
    "least_recently_used",
    "most_used",
    "least_used",
]
USAGE_PARAMS = {"used_after", "used_before", "not_used_since", "never_used"}


def validate_query(params, allowed: set[str]) -> None:
    """Reject unknown/repeated parameters; never silently ignore a copied URL."""
    errors = {}
    for name in params:
        if name not in allowed:
            errors[name] = [_("Unknown query parameter.")]
        elif len(params.getlist(name)) != 1:
            errors[name] = [_("Supply this parameter only once.")]
    if errors:
        raise ValidationError(errors)


def active_filter(queryset, value: str):
    if value not in {"true", "false", "all"}:
        raise ValidationError({"is_active": [_("Use true, false, or all.")]})
    return queryset if value == "all" else queryset.filter(is_active=value == "true")


def hymn_queryset(choir_id=None, rows=None) -> QuerySet:
    """Use one language join and four prefetches for both list and detail."""
    return with_usage(
        (Hymn.objects.all() if rows is None else rows)
        .select_related("language", "created_by", "submitted_to")
        .prefetch_related("genres", "seasons", "placements", "tags"),
        choir_id,
    )


def visible_hymns(user, choir_id=None):
    if not user.is_authenticated:
        return hymn_queryset(
            choir_id,
            Hymn.all_objects.none().annotate(
                can_review_submission=Value(False, output_field=BooleanField())
            ),
        )
    managed = Membership.objects.filter(user=user, role__in=["Leader", "Planner"]).values(
        "choir_id"
    )
    visibility = Q(publication_status="published") | Q(created_by=user)
    reviewable = Q(publication_status="pending", submitted_to_id__in=managed)
    rows = (
        Hymn.all_objects.all()
        if is_admin(user)
        else Hymn.all_objects.filter(visibility | reviewable)
    )
    rows = rows.annotate(
        can_review_submission=Value(True, output_field=BooleanField())
        if is_admin(user)
        else Exists(
            Membership.objects.filter(
                user=user, role__in=["Leader", "Planner"], choir_id=OuterRef("submitted_to_id")
            )
        )
    )
    return hymn_queryset(choir_id, rows)


def library_queryset(params, choir_id=None) -> QuerySet:
    """AND dimensions, OR IDs within each; neutral does not broaden season matches."""
    validate_query(
        params,
        {
            *FILTER_TYPES,
            *USAGE_PARAMS,
            "q",
            "is_active",
            "ordering",
            "page",
            "page_size",
            "preferred_season",
        },
    )
    if choir_id is None and (
        set(params) & USAGE_PARAMS
        or params.get("ordering", "title")
        in {"recently_used", "least_recently_used", "most_used", "least_used"}
    ):
        raise ValidationError({"choir": [_("Choose a choir to view usage statistics.")]})
    rows = active_filter(hymn_queryset(choir_id), params.get("is_active", "true"))
    for name, model in FILTER_TYPES.items():
        if name not in params:
            continue
        value = params[name]
        if not re.fullmatch(r"[1-9]\d*(,[1-9]\d*)*", value):
            raise ValidationError({name: [_("Supply comma-separated positive category IDs.")]})
        ids = {int(item) for item in value.split(",")}
        if model.objects.filter(id__in=ids).count() != len(ids):
            raise ValidationError({name: [_("Unknown category ID.")]})
        rows = rows.filter(**{"language_id__in" if name == "languages" else f"{name}__id__in": ids})
    text = params.get("q", "").strip()
    if text:
        search = Q()
        for name in (
            "title",
            "latin_title",
            "alternate_title",
            "first_line",
            "composer",
            "source_or_hymnal",
            "tags__name",
            "tags__name_en",
            "tags__name_ar",
        ):
            search |= Q(**{f"{name}__icontains": text})
        rows = rows.filter(search)
    # Bounds must match ONE finalized occurrence, not independent historical
    # dates and not just the maximum date. Never-used includes future plans.
    dates = {
        key: serializers.DateField().run_validation(params[key])
        for key in ("used_after", "used_before", "not_used_since")
        if key in params
    }
    if (
        "used_after" in dates
        and "used_before" in dates
        and dates["used_after"] > dates["used_before"]
    ):
        raise ValidationError({"used_before": [_("End date must be on or after start date.")]})
    occurrences = finalized_occurrences(choir_id).filter(hymn_id=OuterRef("pk"))
    bounded = occurrences
    for key, lookup in (("used_after", "gte"), ("used_before", "lte")):
        if key in dates:
            bounded = bounded.filter(**{f"mass__date__{lookup}": dates[key]})
    if "used_after" in dates or "used_before" in dates:
        rows = rows.filter(Exists(bounded))
    if "not_used_since" in dates:
        rows = rows.filter(~Exists(occurrences.filter(mass__date__gte=dates["not_used_since"])))
    if "never_used" in params:
        if params["never_used"] not in {"true", "false"}:
            raise ValidationError({"never_used": [_("Use true or false.")]})
        rows = (
            rows.filter(usage_count=0)
            if params["never_used"] == "true"
            else rows.filter(usage_count__gt=0)
        )
    ordering = params.get("ordering", "title")
    orders = {
        "title": [Lower("title"), "id"],
        "newest_added": ["-created_at", "-id"],
        "recently_used": [F("last_used_date").desc(nulls_last=True), Lower("title"), "id"],
        "least_recently_used": [F("last_used_date").asc(nulls_first=True), Lower("title"), "id"],
        "most_used": ["-usage_count", Lower("title"), "id"],
        "least_used": ["usage_count", Lower("title"), "id"],
    }
    column_fields = {
        "title": Lower("title"),
        "language": Lower(category_label_expression(CATEGORY_TYPES["languages"], "language__")),
        "key": Lower("default_key"),
        "duration": F("estimated_duration_minutes"),
    }
    column = ordering.removeprefix("-")
    if column == "voices":
        # JSONB's native comparison prioritizes array length. Sort the displayed
        # voice text instead, retaining its saved order; empty parts sort last.
        # This constant scalar SQL references only this queryset's root table.
        rows = rows.annotate(
            _column_label=RawSQL(
                "(SELECT string_agg(lower(part.value), ', ' ORDER BY part.ordinality) "
                'FROM jsonb_array_elements_text("hymns_hymn"."voices") '
                "WITH ORDINALITY AS part(value, ordinality))",
                [],
                output_field=CharField(),
            )
        )
        column_fields[column] = F("_column_label")
    if column in {"genres", "tags", "seasons"}:
        # Aggregate in an isolated subquery: no N+1 or multi-relation row inflation.
        relation = Hymn._meta.get_field(column)
        linked = relation.remote_field.model._meta.model_name
        labels = (
            relation.remote_field.through.objects.filter(hymn_id=OuterRef("pk"))
            .order_by()
            .values("hymn_id")
            .annotate(
                label=StringAgg(
                    Lower(category_label_expression(relation.remote_field.model, f"{linked}__")),
                    delimiter=", ",
                    order_by=Lower(
                        category_label_expression(relation.remote_field.model, f"{linked}__")
                    ),
                )
            )
            .values("label")
        )
        expression = Subquery(labels, output_field=CharField())
        if column == "seasons":
            expression = Case(
                When(is_season_neutral=True, then=Value(str(_("Any season")).lower())),
                default=expression,
                output_field=CharField(),
            )
        rows = rows.annotate(_column_label=expression)
        column_fields[column] = F("_column_label")
    if column in column_fields:
        expression = column_fields[column]
        orders[ordering] = [
            expression.desc(nulls_last=True)
            if ordering.startswith("-")
            else expression.asc(nulls_last=True),
            Lower("title"),
            "id",
        ]
    if ordering not in orders:
        raise ValidationError(
            {
                "ordering": [
                    _("Choose one of: %(value0)s.") % {"value0": ", ".join(LIBRARY_ORDERINGS)}
                ]
            }
        )
    rows = rows.order_by(*orders[ordering])
    if "preferred_season" in params:
        value = params["preferred_season"]
        if (
            not re.fullmatch(r"[1-9]\d*", value)
            or not CATEGORY_TYPES["liturgical-seasons"].objects.filter(pk=value).exists()
        ):
            raise ValidationError(
                {"preferred_season": [_("Supply one existing positive season ID.")]}
            )
        # A subquery avoids multiplying rows for multi-season hymns. Preference
        # changes ordering only; literal season filtering above stays unchanged.
        matching_ids = Hymn.objects.filter(
            Q(seasons=value) | Q(seasons__slug="ordinary-time")
        ).values("pk")
        rows = rows.annotate(
            _season_preferred=ExpressionWrapper(
                Q(is_season_neutral=True) | Q(pk__in=matching_ids), output_field=BooleanField()
            )
        ).order_by("-_season_preferred", *rows.query.order_by)
    return rows.distinct()


class LibraryPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = "page_size"

    def paginate_queryset(self, queryset, request, view=None):
        for name in ("page", "page_size"):
            if name in request.query_params and not re.fullmatch(
                r"[1-9]\d*", request.query_params[name]
            ):
                raise ValidationError({name: [_("Use a positive integer.")]})
        if request.query_params.get("page_size", "25") not in {"25", "50", "100"}:
            raise ValidationError({"page_size": [_("Choose 25, 50, or 100.")]})
        return super().paginate_queryset(queryset, request, view)
