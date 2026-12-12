"""Localized display labels never change canonical names, slugs or relationships."""

from django.utils.translation import get_language

DEFAULT_LABELS = {
    "Traditional": "تقليدي",
    "Contemporary": "معاصر",
    "Chant": "إنشاد",
    "Worship": "عبادة",
    "Marian": "مريمي",
    "Praise": "تسبيح",
    "Meditative": "تأملي",
    "Advent & Christmas": "الميلاد",
    "Epiphany": "الدنح",
    "Lent": "الصوم الكبير",
    "Passion": "أسبوع الآلام",
    "Resurrection": "القيامة",
    "Pentecost": "العنصرة",
    "Holy Cross": "الصليب",
    "Ordinary Time": "العادي",
    "Opening": "الدخول",
    "Responsorial": "حساية",
    "Glory": "المجد",
    "Offertory": "تقدمة القرابين",
    "Incense": "البخور",
    "Pax": "السلام",
    "Sanctus": "قدّوس",
    "Agnus Dei": "رفعة",
    "Communion": "المناولة",
    "Thanksgiving": "الشكر",
    "Closing": "الختام",
    "Arabic": "العربية",
    "English": "الإنكليزية",
    "French": "الفرنسية",
    "Syriac": "السريانية",
    "Mary": "مريم",
    "Eucharist": "الإفخارستيا",
    "Peace": "السلام",
    "Youth": "الشبيبة",
    "Procession": "التطواف",
    "Prayer": "الصلاة",
    "Joy": "الفرح",
    "Repentance": "التوبة",
}


def category_label(instance, language=None):
    from django.utils.text import slugify

    from hymns.management.commands.seed_initial_data import DEFAULTS

    language = (language or get_language() or "en").split("-")[0]
    explicit = getattr(instance, f"name_{language}", None) if language in {"en", "ar"} else None
    if explicit:
        return explicit
    # Slug AND original default name must match: renamed/custom rows retain authored names.
    defaults = {name for names in DEFAULTS.values() for name in names}
    if language == "ar" and instance.name in defaults and instance.slug == slugify(instance.name):
        return DEFAULT_LABELS.get(instance.name, instance.name)
    return instance.name


def category_label_expression(model, prefix=""):
    """Match the serialized label when a user explicitly sorts a category column."""
    from django.db.models import Case, CharField, F, Q, Value, When
    from django.db.models.functions import Coalesce, NullIf
    from django.utils.text import slugify

    language = (get_language() or "en").split("-")[0]
    canonical = F(f"{prefix}name")
    builtins = (
        Case(
            *[
                When(
                    Q(**{f"{prefix}name": name, f"{prefix}slug": slugify(name)}), then=Value(label)
                )
                for name, label in DEFAULT_LABELS.items()
            ],
            default=canonical,
            output_field=CharField(),
        )
        if language == "ar"
        else canonical
    )
    return (
        Coalesce(NullIf(F(f"{prefix}name_{language}"), Value("")), builtins)
        if language in {"en", "ar"}
        else canonical
    )
