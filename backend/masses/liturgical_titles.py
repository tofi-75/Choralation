"""Dated, sourced bilingual names. Never infer an observance from a broad season.

The versioned catalogue is bundled with the release, so saving a Mass never
depends on a network request or changes because an upstream feed was refreshed.
"""

import json
from functools import lru_cache
from pathlib import Path


@lru_cache(maxsize=1)
def catalogue():
    data = json.loads(
        (Path(__file__).parent / "data" / "maronite-observances-v1.json").read_text(
            encoding="utf-8"
        )
    )
    return {row["date"]: row for row in data["observances"]}


def resolve_title(day, calendar="maronite"):
    row = catalogue().get(day.isoformat()) if calendar == "maronite" else None
    return {
        "title": row["en"] if row else "Sunday Mass" if day.weekday() == 6 else "Mass",
        "title_ar": row["ar"] if row else "قدّاس الأحد" if day.weekday() == 6 else "قدّاس",
        "observance_key": row["key"] if row else "",
        "title_source_url": row["source_url"] if row else "",
    }
