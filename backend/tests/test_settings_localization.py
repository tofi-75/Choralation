from datetime import date
from importlib import import_module
from types import SimpleNamespace

import pytest
from django.apps import apps
from django.contrib.auth.models import Group
from django.db import connection
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import AccountProfile
from choirs.models import CalendarSettings, Choir
from masses.liturgical_titles import catalogue, resolve_title
from masses.models import Mass

pytestmark = pytest.mark.django_db


@pytest.fixture
def owner(django_user_model, settings):
    settings.ACCOUNT_VERIFICATION_REQUIRED = False
    user = django_user_model.objects.create_user(username="localization-owner")
    user.groups.add(Group.objects.get(name="Admin"))
    AccountProfile.objects.create(user=user, username_key=user.username, verified_at=timezone.now())
    api = APIClient()
    api.force_authenticate(user)
    result = api.post(
        "/api/v1/choirs/",
        {"name": "Latin choir", "name_ar": "  جوقة الرجاء  ", "is_public": True},
        format="json",
    )
    assert result.status_code == 201, result.data
    api.credentials(HTTP_X_CHOIR_ID=str(result.data["id"]))
    return api, result.data


def test_choir_names_are_preserved_trimmed_searchable_and_clearable(owner):
    api, choir = owner
    assert choir["name"] == "Latin choir" and choir["name_ar"] == "جوقة الرجاء"
    other = Choir.objects.create(name="Private", name_ar="جوقة الرجاء")
    directory = api.get("/api/v1/choirs/directory/?q=الرجاء").data
    assert [row["id"] for row in directory["results"]] == [choir["id"]]
    assert other.pk not in [row["id"] for row in directory["results"]]
    for language in ("en", "ar"):
        saved = api.get(f"/api/v1/choirs/{choir['id']}/", HTTP_X_UI_LANGUAGE=language).data
        assert saved["name"] == choir["name"] and saved["name_ar"] == choir["name_ar"]
    cleared = api.patch(f"/api/v1/choirs/{choir['id']}/", {"name_ar": "   "}, format="json")
    assert cleared.data["name_ar"] == "" and cleared.data["name"] == "Latin choir"
    assert (
        api.patch(
            f"/api/v1/choirs/{choir['id']}/", {"name_ar": "x" * 151}, format="json"
        ).status_code
        == 400
    )


def test_liturgical_titles_follow_date_but_custom_titles_and_reads_remain_stable(
    owner, monkeypatch
):
    api, _ = owner
    created = api.post(
        "/api/v1/masses/", {"date": "2026-03-15", "title_mode": "auto"}, format="json"
    )
    assert created.status_code == 201, created.data
    mass = created.data
    assert mass["observance_key"] == "paralytic"
    assert mass["title_ar"] == "أحد شفاء المخلّع"
    assert api.get("/api/v1/masses/?q=المخلّع").data["count"] == 1
    path = f"/api/v1/masses/{mass['id']}/"
    monkeypatch.setitem(
        catalogue(), "2026-03-15", {**catalogue()["2026-03-15"], "en": "A future catalogue change"}
    )
    assert api.get(path).data["title"] == mass["title"]
    moved = api.patch(
        path, {"date": "2026-03-25"}, format="json", HTTP_X_EXPECTED_MASS_REVISION="1"
    )
    assert moved.data["observance_key"] == "annunciation-feast"
    custom = api.patch(
        path,
        {"title": "Our anniversary", "title_mode": "custom"},
        format="json",
        HTTP_X_EXPECTED_MASS_REVISION="2",
    )
    assert custom.data["title_ar"] == "" and custom.data["observance_key"] == ""
    moved = api.patch(
        path, {"date": "2026-11-22"}, format="json", HTTP_X_EXPECTED_MASS_REVISION="3"
    )
    assert moved.data["title"] == "Our anniversary"
    automatic = api.patch(
        path, {"title_mode": "auto"}, format="json", HTTP_X_EXPECTED_MASS_REVISION="4"
    )
    assert automatic.data["observance_key"] == "annunciation-mary"
    assert automatic.data["title_ar"] == "أحد بشارة مريم العذراء"


def test_manual_calendar_and_uncovered_dates_use_safe_generic_titles(owner):
    api, choir = owner
    CalendarSettings.objects.create(choir_id=choir["id"], calendar="manual")
    result = api.post("/api/v1/masses/", {"date": "2026-03-15"}, format="json")
    assert result.data["title"] == "Sunday Mass" and result.data["title_ar"] == "قدّاس الأحد"
    assert not result.data["observance_key"]
    assert resolve_title(date(2099, 3, 25))["observance_key"] == ""
    assert resolve_title(date(2027, 3, 7))["observance_key"] == "paralytic"
    assert resolve_title(date(2026, 12, 25))["title_ar"] == "عيد الميلاد المجيد"


def test_calendar_preview_matches_saved_automatic_title(owner):
    api, _ = owner
    preview = api.get("/api/v1/calendar/suggestion/?date=2027-03-07")
    assert preview.status_code == 200, preview.data
    saved = api.post("/api/v1/masses/", {"date": "2027-03-07", "title_mode": "auto"}, format="json")
    assert saved.status_code == 201, saved.data
    assert preview.data["title_en"] == saved.data["title"]
    for key in ("title_ar", "observance_key", "title_source_url"):
        assert preview.data[key] == saved.data[key]


def test_legacy_backfill_changes_only_exact_defaults_and_advances_revision(owner):
    _, choir = owner
    auto = Mass.objects.create(
        choir_id=choir["id"],
        date="2026-03-15",
        title="Sunday Mass — March 15, 2026",
        revision=7,
        status="finalized",
        notes="Keep this",
    )
    custom = Mass.objects.create(
        choir_id=choir["id"], date="2026-03-15", title="Family celebration"
    )
    ambiguous = Mass.objects.create(
        choir_id=choir["id"], date="2026-03-15", title="Sunday Mass — March 08, 2026"
    )
    migration = import_module("masses.migrations.0003_liturgical_titles")
    migration.backfill(apps, SimpleNamespace(connection=connection))
    auto.refresh_from_db()
    assert auto.title_mode == "auto" and auto.observance_key == "paralytic"
    assert auto.revision == 8 and auto.status == "finalized" and auto.notes == "Keep this"
    assert str(auto.date) == "2026-03-15"
    for item in (custom, ambiguous):
        original = item.title
        item.refresh_from_db()
        assert item.title_mode == "custom" and item.title == original and item.revision == 1
