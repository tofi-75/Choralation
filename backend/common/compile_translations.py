"""Compile the app's singular gettext catalogue without a platform gettext install.

The checked-in MO is verified in tests. Standard gettext tools can also compile
this PO; Django's framework catalogues already supply their own plural messages.
"""

import argparse
import json
import struct
from pathlib import Path

CATALOGUE = Path(__file__).resolve().parents[1] / "locale/ar/LC_MESSAGES/django.po"


def read_catalogue(path=CATALOGUE):
    messages = {}
    key = value = None
    field = None

    def flush():
        if key is not None:
            if value is None or key in messages or (key and not value):
                raise ValueError("Missing, empty or duplicate translation.")
            messages[key] = value

    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            flush()
            key = value = field = None
        elif line.startswith("#"):
            if "fuzzy" in line:
                raise ValueError("Unreviewed fuzzy catalogue entry.")
        elif line.startswith("msgid "):
            key = json.loads(line[6:])
            field = "key"
        elif line.startswith("msgstr "):
            value = json.loads(line[7:])
            field = "value"
        elif line.startswith('"') and field:
            if field == "key":
                key += json.loads(line)
            else:
                value += json.loads(line)
        else:
            raise ValueError("Unsupported PO syntax; use GNU msgfmt for plural catalogues.")
    flush()
    return messages


def compiled_catalogue(messages):
    pairs = sorted((key.encode(), value.encode()) for key, value in messages.items())
    count = len(pairs)
    originals = b"\0".join(key for key, _ in pairs) + b"\0"
    translated = b"\0".join(value for _, value in pairs) + b"\0"
    key_start = 28 + count * 16
    value_start = key_start + len(originals)
    keys = []
    values = []
    for key, value in pairs:
        keys.extend((len(key), key_start))
        values.extend((len(value), value_start))
        key_start += len(key) + 1
        value_start += len(value) + 1
    return (
        struct.pack("<7I", 0x950412DE, 0, count, 28, 28 + count * 8, 0, 0)
        + struct.pack(f"<{count * 2}I", *keys)
        + struct.pack(f"<{count * 2}I", *values)
        + originals
        + translated
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    options = parser.parse_args()
    output = CATALOGUE.with_suffix(".mo")
    compiled = compiled_catalogue(read_catalogue())
    if options.check:
        if not output.is_file() or output.read_bytes() != compiled:
            raise SystemExit("Recompile the Arabic catalogue before continuing.")
    else:
        output.write_bytes(compiled)
