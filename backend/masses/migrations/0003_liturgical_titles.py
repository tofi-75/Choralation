import json
from pathlib import Path

from django.db import migrations, models
from django.utils import timezone

MONTHS = (
    "",
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)


def backfill(apps, schema_editor):
    Mass = apps.get_model("masses", "Mass")
    Settings = apps.get_model("choirs", "CalendarSettings")
    database = schema_editor.connection.alias
    data = json.loads(
        (Path(__file__).resolve().parents[1] / "data" / "maronite-observances-v1.json").read_text(
            encoding="utf-8"
        )
    )
    entries = {row["date"]: row for row in data["observances"]}
    manual = set(
        Settings.objects.using(database)
        .filter(calendar="manual")
        .values_list("choir_id", flat=True)
    )
    for mass in Mass.objects.using(database).filter(title__startswith="Sunday Mass — ").iterator():
        day = mass.date
        historical = f"Sunday Mass — {MONTHS[day.month]} {day.day:02d}, {day.year:04d}"
        if mass.title != historical:
            continue
        entry = entries.get(day.isoformat()) if mass.choir_id not in manual else None
        Mass.objects.using(database).filter(pk=mass.pk).update(
            title_mode="auto",
            title=entry["en"] if entry else "Sunday Mass" if day.weekday() == 6 else "Mass",
            title_ar=entry["ar"] if entry else "قدّاس الأحد" if day.weekday() == 6 else "قدّاس",
            observance_key=entry["key"] if entry else "",
            title_source_url=entry["source_url"] if entry else "",
            revision=mass.revision + 1,
            updated_at=timezone.now(),
        )


class Migration(migrations.Migration):
    dependencies = [("masses", "0002_mass_choir"), ("choirs", "0004_choir_name_ar")]

    operations = [
        migrations.AddField(
            model_name="mass",
            name="title_mode",
            field=models.CharField(
                choices=[("auto", "Automatic"), ("custom", "Custom")],
                default="custom",
                db_default="custom",
                max_length=6,
            ),
        ),
        migrations.AddField(
            model_name="mass",
            name="title_ar",
            field=models.CharField(blank=True, default="", db_default="", max_length=255),
        ),
        migrations.AddField(
            model_name="mass",
            name="observance_key",
            field=models.CharField(blank=True, default="", db_default="", max_length=100),
        ),
        migrations.AddField(
            model_name="mass",
            name="title_source_url",
            field=models.URLField(blank=True, default="", db_default="", max_length=500),
        ),
        migrations.RunPython(backfill, migrations.RunPython.noop),
    ]
