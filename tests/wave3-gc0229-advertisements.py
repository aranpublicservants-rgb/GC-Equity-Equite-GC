#!/usr/bin/env python3
"""Test just the GC-0229 input and published Wave 3 extract from repository bytes."""
import csv
import runpy
import sys
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
if len(sys.argv) == 3:  # Optional pinned sources and automatic slice regeneration.
    ROOT, OUT = map(Path, sys.argv[1:])
else:
    assert len(sys.argv) == 1
    OUT = ROOT

SCRIPT = Path("scripts/build-wave3-psc-staffing.py")
INPUT = ROOT / "data/psc/advs.csv"
OUTPUT = Path("data/wave3-psc-staffing-2026-12/psc-dashboard-inflow-outflow-reappointments-ads.csv")
sys.path.insert(0, str(ROOT / "scripts"))


def generated_rows(builder):
    f = builder["build_dashboard_and_priority"]
    read = builder["read_csv_dicts"]
    # The other components of this builder are outside this regression.
    with patch.dict(f.__globals__, {
        "read_csv_dicts": lambda p: read(INPUT) if p.name == "advs.csv" else [],
        "read_csv_rows": lambda p: [],
    }):
        rows, _, _ = f()
    return [r for r in rows if r[0] == "GC-0229"]


def raw_slice(path):
    lines = path.read_bytes().splitlines(keepends=True)
    positions = [i for i, line in enumerate(lines) if line.startswith(b"GC-0229,")]
    assert positions and positions == list(range(positions[0], positions[-1] + 1))
    return lines[:positions[0]], lines[positions[0]:positions[-1]+1], lines[positions[-1]+1:]


def encode(builder, rows):
    return builder["format_csv"](["header"], rows).split("\n", 1)[1].encode()


new = runpy.run_path(str(OUT / SCRIPT))
rows = generated_rows(new)
expected = {}
with INPUT.open(encoding="utf-8-sig", newline="") as handle:
    for record in csv.DictReader(handle):
        org, year, program, duration, count = (
            record[k].strip() for k in ("department_e", "fiscal_year", "program_e", "days_cat_e", "count")
        )
        if not (org and year and program and duration == "Total" and count
                and ("Public Service" in org or year >= "2022-2023")):
            continue
        key = (org, year, program)
        assert key not in expected, key
        expected[key] = int(count)

assert len(rows) == len(expected)
assert {(r[3], r[5], r[6]): r[8] for r in rows} == expected
assert expected["Public Service - Total", "2026-2027", "Internal"] == 803
assert expected["Public Service - Total", "2026-2027", "Jobs Open to the Public"] == 566
assert expected["Fisheries and Oceans Canada", "2026-2027", "Internal"] == 8
assert expected["Fisheries and Oceans Canada", "2026-2027", "Jobs Open to the Public"] == 9
assert sum(v for (org, year, _), v in expected.items() if (org, year) == ("Public Service - Total", "2026-2027")) == 1405
assert ("Public Service - Total", "2026-2027", "Recruitment of Policy Leaders") not in expected
if OUT != ROOT:
    old = runpy.run_path(str(ROOT / SCRIPT))
    head, before, tail = raw_slice(ROOT / OUTPUT)
    assert b"".join(before) == encode(old, generated_rows(old))
    (OUT / OUTPUT).parent.mkdir(parents=True, exist_ok=True)
    (OUT / OUTPUT).write_bytes(b"".join(head) + encode(new, rows) + b"".join(tail))
head, actual, tail = raw_slice(OUT / OUTPUT)
assert b"".join(actual) == encode(new, rows)
print(f"Verified {len(rows)} exact GC-0229 output rows against their published program totals.")
