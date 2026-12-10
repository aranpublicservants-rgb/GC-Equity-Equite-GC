#!/usr/bin/env python3
"""Extract only published AR1BB acting rows. No recalculation or inferred output."""
import argparse
import csv
import hashlib
import io
from pathlib import Path

ORIGINAL = "e22507972ebbe328d3f2c1db45304d6e4e3f7e1fd58cee80c1e1b220b865f7d1"
ACTING = "f33c125bb7aef7efed85f63096b1bfe808ed58c25dd22d3cdcc2232624a2f5c0"
SOURCE = Path("data/psc/ar1bb.csv")
OUTPUT = Path("data/psc-derived/ar1bb-acting-occupations.csv")
HEADER = (
    "fiscal_year", "geo_region_e", "geo_region_f", "occ_group_e",
    "occ_group_f", "description_e", "description_f", "n",
)

def build(data):
    assert hashlib.sha256(data).hexdigest() == ORIGINAL, "Wrong AR1BB edition"
    reader = csv.reader(io.StringIO(data.decode("utf-8-sig"), newline=""), strict=True)
    assert tuple(next(reader)) == HEADER
    lines = data.splitlines(keepends=True)
    out = [lines[0]]
    keys = set()
    years = set()
    regions = set()
    n_rows = 0
    for row_index, row in enumerate(reader, 2):
        assert reader.line_num == row_index and len(row) == 8
        year, en_region, fr_region, en_occupation, fr_occupation, en_activity, fr_activity, n = row
        n_rows += 1
        if en_activity != "Acting appointments":
            continue
        assert fr_activity == "Nominations intérimaires"
        assert en_region and fr_region and en_occupation and fr_occupation and n.isascii() and n.isdecimal()
        key = (year, en_region, en_occupation)
        assert key not in keys
        keys.add(key)
        years.add(year)
        regions.add(en_region)
        out.append(lines[row_index - 1])
    assert len(lines) == n_rows + 1 == 18965
    assert len(keys) == 4128 and len(years) == 10 and len(regions) == 16
    scoped = b"".join(out)
    assert len(scoped) == 685287 and hashlib.sha256(scoped).hexdigest() == ACTING
    return scoped

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--check", action="store_true", help="Verify the existing output without rewriting")
    opts = p.parse_args()
    root = Path(__file__).resolve().parents[1]
    scoped = build((root / SOURCE).read_bytes())
    target = root / OUTPUT
    if opts.check:
        assert target.read_bytes() == scoped, "Stale or corrupted acting cut"
    else:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(scoped)
    print("Verified 4,128 original GC-0210 acting rows.")
