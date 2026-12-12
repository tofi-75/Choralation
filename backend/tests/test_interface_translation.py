"""Locale changes preserve wire contracts, content, access and saved preferences."""

import ast
import gettext
import io
import re
from pathlib import Path

import pytest
from django.contrib.auth import get_user_model
from django.test import Client
from django.utils import translation
from rest_framework.test import APIClient

from accounts.models import AccountProfile
from choirs.models import Choir, Membership
from common.compile_translations import CATALOGUE, compiled_catalogue, read_catalogue
from hymns.models import Genre, Hymn, Language, LiturgicalSeason, MassPlacement, Tag


def test_catalogue_matches_sources_and_compiled_runtime():
    messages = read_catalogue()
    compiled = compiled_catalogue(messages)
    assert CATALOGUE.with_suffix(".mo").read_bytes() == compiled
    runtime = gettext.GNUTranslations(io.BytesIO(compiled))
    assert runtime.gettext("Hymn not found.") == "لم يُعثر على الترتيلة."
    root = Path(__file__).resolve().parents[1]
    for path in (root / "common/templates/public").glob("*.html"):
        source = path.read_text(encoding="utf-8")
        keys = re.findall(r"{% blocktranslate %}(.*?){% endblocktranslate %}", source, re.S)
        keys += [
            ast.literal_eval(value)
            for value in re.findall(r"""{% translate (".*?"|'.*?') %}""", source)
        ]
        for key in keys:
            assert key in messages, (path, key)
            assert re.findall(r'href="([^"]+)"', key) == re.findall(
                r'href="([^"]+)"', messages[key]
            )
    for folder in ["accounts", "choirs", "common", "hymns", "masses"]:
        for path in (root / folder).glob("*.py"):
            for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
                if (
                    isinstance(node, ast.Call)
                    and isinstance(node.func, ast.Name)
                    and node.func.id == "_"
                    and node.args
                    and isinstance(node.args[0], ast.Constant)
                ):
                    key = node.args[0].value
                    assert key in messages, (path, key)
                    assert sorted(re.findall(r"%\([^)]+\)s", key)) == sorted(
                        re.findall(r"%\([^)]+\)s", messages[key])
                    )


@pytest.mark.django_db
def test_language_preference_is_partial_strict_and_does_not_upgrade_access(settings):
    settings.ACCOUNT_VERIFICATION_REQUIRED = False
    user = get_user_model().objects.create_user(username="locale-user")
    choir = Choir.objects.create(name="Original جوقة")
    Membership.objects.create(user=user, choir=choir)
    profile = AccountProfile.objects.create(user=user, default_choir=choir)
    api = APIClient()
    api.force_authenticate(user)
    path = "/api/v1/auth/me/"
    assert api.get(path).json()["ui_language"] == "auto"
    result = api.patch(path, {"ui_language": "ar"}, format="json")
    assert result.status_code == 200
    assert result.json()["default_choir_id"] == choir.pk
    assert result.json()["role"] == "User"
    assert not result.json()["can_create_choirs"]
    assert api.patch(path, {"default_choir_id": None}, format="json").json()["ui_language"] == "ar"
    for data in [{}, {"ui_language": "fr"}, {"ui_language": None}, {"role": "Admin"}]:
        assert api.patch(path, data, format="json").status_code == 400
    profile.refresh_from_db()
    assert profile.ui_language == "ar" and not profile.can_create_choirs
    assert api.patch(path, {"ui_language": "auto"}, format="json").json()["ui_language"] == "auto"
    assert APIClient().patch(path, {"ui_language": "ar"}, format="json").status_code == 403


def test_public_language_and_cookie_do_not_override_a_tab_api_header(settings, tmp_path):
    # Unit rendering must also work in a fresh checkout without collectstatic.
    settings.STATIC_ROOT = tmp_path / "uncollected-static"
    settings.STORAGES = {
        **settings.STORAGES,
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }
    client = Client()
    response = client.get("/about?ui_language=ar")
    assert response.status_code == 200
    assert b'lang="ar" dir="rtl"' in response.content
    assert "سياسة الخصوصية" in response.content.decode()
    assert response.cookies["django_language"].value == "ar"
    assert response.cookies["choralation_language_choice"].value == "ar"
    assert client.get("/terms")["Content-Language"] == "ar"
    result = client.get("/api/v1/auth/me/", HTTP_ACCEPT_LANGUAGE="en")
    assert result["Content-Language"] == "en"
    assert result.json()["code"] == "not_authenticated"
    arabic = client.get("/api/v1/auth/me/", HTTP_ACCEPT_LANGUAGE="ar")
    assert arabic.json()["code"] == "not_authenticated"
    assert arabic.json()["detail"] != result.json()["detail"]
    assert "Accept-Language" in arabic["Vary"]


@pytest.mark.django_db
@pytest.mark.parametrize("model", [Genre, LiturgicalSeason, MassPlacement, Language, Tag])
def test_category_labels_fallback_without_touching_identity(model):
    from hymns.localization import category_label
    from hymns.serializers import CategoryReadSerializer, CategoryWriteSerializer

    row = model.objects.create(
        name="My جوقة", slug="my-choir", name_en="English label", name_ar="العنوان"
    )
    with translation.override("ar"):
        assert CategoryReadSerializer(row).data["display_name"] == "العنوان"
    with translation.override("en"):
        assert category_label(row) == "English label"
    serializer = CategoryWriteSerializer(data={"name": row.name, "name_ar": "   "})
    assert serializer.is_valid(), serializer.errors
    row.name_ar = serializer.validated_data["name_ar"]
    row.save()
    with translation.override("ar"):
        assert category_label(row) == "My جوقة"
    assert row.slug == "my-choir"
    assert not CategoryWriteSerializer(data={"name": row.name, "name_ar": "x" * 151}).is_valid()


@pytest.mark.django_db
def test_builtins_custom_renames_nested_labels_and_localized_sort(settings):
    settings.ACCOUNT_VERIFICATION_REQUIRED = False
    user = get_user_model().objects.create_user(username="sort-locale")
    api = APIClient(HTTP_ACCEPT_LANGUAGE="ar")
    api.force_authenticate(user)
    arabic = Language.objects.create(name="Arabic", slug="arabic", name_ar="ي")
    english = Language.objects.create(name="English", slug="english", name_ar="ا")
    first = Hymn.objects.create(
        title="Original English عنوان", lyrics="Remain unchanged\nܫܠܡܐ", language=arabic
    )
    Hymn.objects.create(title="Second", language=english)
    result = api.get("/api/v1/hymns/?ordering=language").json()["results"]
    assert [row["language"]["display_name"] for row in result] == ["ا", "ي"]
    assert result[1]["title"] == first.title and result[1]["lyrics"] == first.lyrics
    from hymns.localization import category_label

    with translation.override("ar"):
        english.name_ar = None
        assert category_label(english) == "الإنكليزية"
        english.name = "Renamed English"
        assert category_label(english) == "Renamed English"


@pytest.mark.django_db
def test_arabic_csrf_keeps_machine_code_and_safe_detail():
    client = Client(enforce_csrf_checks=True)
    response = client.post("/api/v1/auth/login/", {}, HTTP_ACCEPT_LANGUAGE="ar")
    assert response.status_code == 403
    assert response.json()["code"] == "csrf_failed"
    assert (
        response.json()["detail"] == "رمز الأمان مفقود أو منتهي الصلاحية. حدّث الصفحة وحاول مجدداً."
    )


@pytest.mark.django_db
def test_account_email_uses_saved_language_and_never_enables_disabled_features(settings):
    from django.core import mail

    from accounts.services import EmailUnavailable, issue_link

    settings.ACCOUNT_EMAIL_VERIFICATION_ENABLED = True
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    user = get_user_model().objects.create_user(username="arabic-email")
    AccountProfile.objects.create(user=user, email="arabic@example.test", ui_language="ar")
    with translation.override("en"):
        issue_link(user, "verify")
    assert mail.outbox[-1].subject == "تحقّق من بريدك الإلكتروني في Choralation"
    assert "#token=" in mail.outbox[-1].body
    assert "لا تشارك هذا الرابط" in mail.outbox[-1].body
    settings.ACCOUNT_EMAIL_VERIFICATION_ENABLED = False
    with pytest.raises(EmailUnavailable):
        issue_link(user, "verify")
    assert len(mail.outbox) == 1


@pytest.mark.django_db(transaction=True)
def test_additive_migrations_preserve_existing_permissions_names_and_links():
    from django.db import connection
    from django.db.migrations.executor import MigrationExecutor

    executor = MigrationExecutor(connection)
    latest = executor.loader.graph.leaf_nodes()
    previous = [("accounts", "0005_manager_requests"), ("hymns", "0008_pdf_encoding")]
    try:
        executor.migrate(previous)
        old = executor.loader.project_state(previous).apps
        user = old.get_model("auth", "User").objects.create(username="before-translation")
        old.get_model("accounts", "AccountProfile").objects.create(
            user_id=user.pk, can_create_choirs=True
        )
        language = old.get_model("hymns", "Language").objects.create(
            name="Original العربية", slug="original"
        )
        hymn = old.get_model("hymns", "Hymn").objects.create(
            title="Original ܫܠܡܐ", language_id=language.pk
        )
        executor = MigrationExecutor(connection)
        executor.migrate(latest)
        assert AccountProfile.objects.get(user_id=user.pk).ui_language == "auto"
        assert AccountProfile.objects.get(user_id=user.pk).can_create_choirs
        assert Language.objects.get(pk=language.pk).name_ar is None
        assert Language.objects.get(pk=language.pk).name == "Original العربية"
        assert Hymn.objects.get(pk=hymn.pk).language_id == language.pk
        assert Hymn.objects.get(pk=hymn.pk).title == "Original ܫܠܡܐ"
    finally:
        MigrationExecutor(connection).migrate(latest)
