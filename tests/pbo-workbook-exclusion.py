#!/usr/bin/env python3
"""Verify PBO FETT workbook headers carry employment fields only.

GC-0514 and GC-0516 originals are hosted/downloadable, so every sheet and
every header cell must be checked, not only the columns the builders read.
GC-0515 (personnel expenditure) must stay excluded and unpublished.
Prints the exact sheet/header inventory so CI logs are the evidence record.
"""
import csv
import gzip
import hashlib
import io
import json
import re
import zipfile
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "data/public-source-archive-2026-11-24"

WORKBOOKS = {
    "GC-0514": {
        "path": ARCHIVE / "fett-publicdata.xlsx",
        "git_blob": "7648f0f94ea986d03fe0009166284664d8b96e9a",
        "bytes": 2104357,
        "sheets": ["EN", "FR", "Translation - Traduction"],
        "headers": {
            "EN": ["Time period", "Tenure", "Department", "Headcount", "FTE"],
            "FR": ["Période", "Durée d'emploi", "Ministère ou organisme",
                   "Nombre d'employés", "Nombre d'équivalents temps plein"],
        },
    },
    "GC-0516": {
        "path": ARCHIVE / "fett-monthly-20260915.xlsx",
        "git_blob": "57a78934316a49573afa37f5680fe776c64f0ec2",
        "bytes": 4703868,
        "sha256": "42f16ff59c93de74417fc9e8230f7e9ba7d3bad542e201d9f70d95aa0f08e643",
        "required_sheets": ["departments", "data-main", "data-rcpmcaf"],
        # Builder pins indices 0,1,2,3,7; indices 4,5,6 and any further
        # columns are exactly what this guard exists to inspect.
        "pinned": {"data-main": {0: "file_date", 1: "tenure", 2: "dept", 3: "Pop", 7: "FTE"},
                   "data-rcpmcaf": {0: "file_date", 1: "tenure", 2: "dept", 3: "Pop", 7: "FTE"}},
    },
}

FORBIDDEN = re.compile(
    r"spend|expenditure|expense|personnel\s+cost|salary|salaries|wage|payroll|"
    r"remuneration|budget|dollar|\$|dépense|depense|coût|cout|salaire|"
    r"rémunération|remuneration|masse\s+salariale",
    re.IGNORECASE,
)


def git_blob(data: bytes) -> str:
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()


def first_row(ws):
    row = next(ws.values, ())
    cells = [c.strip() if isinstance(c, str) else c for c in row]
    while cells and cells[-1] is None:
        cells.pop()
    return cells


inventory = {}
for source_id, spec in WORKBOOKS.items():
    data = spec["path"].read_bytes()
    assert len(data) == spec["bytes"], (source_id, len(data))
    assert git_blob(data) == spec["git_blob"], (source_id, git_blob(data))
    if "sha256" in spec:
        assert hashlib.sha256(data).hexdigest() == spec["sha256"], source_id
    wb = load_workbook(spec["path"], read_only=True, data_only=True)
    if "sheets" in spec:
        assert wb.sheetnames == spec["sheets"], (source_id, wb.sheetnames)
    for sheet in spec.get("required_sheets", []):
        assert sheet in wb.sheetnames, (source_id, sheet, wb.sheetnames)
    inventory[source_id] = {}
    for sheet in wb.sheetnames:
        header = first_row(wb[sheet])
        inventory[source_id][sheet] = header
        for cell in header:
            if isinstance(cell, str):
                assert not FORBIDDEN.search(cell), (
                    f"{source_id} sheet {sheet!r} header {cell!r} matches a "
                    "spending/personnel-expenditure term; the hosted original "
                    "must be guarded like GC-0515/RBPO before publication"
                )
        expected = spec.get("headers", {}).get(sheet)
        if expected is not None:
            assert header == expected, (source_id, sheet, header)
        for index, value in spec.get("pinned", {}).get(sheet, {}).items():
            assert len(header) > index and header[index] == value, (
                source_id, sheet, index, header)
    wb.close()

print(json.dumps({"workbook_headers": inventory}, ensure_ascii=False, indent=1))

# Derived outputs: employment fields only.
quarterly = json.loads((ROOT / "data/pbo-quarterly/employment.json").read_text())
assert set(quarterly) == {"org", "tenure", "quarters"}, set(quarterly)
monthly = json.loads(gzip.decompress(
    (ROOT / "data/pbo-monthly-employment/employment.json.gz").read_bytes()))
assert set(monthly) == {"source", "sourceBlob", "orgs", "rows"}, set(monthly)
assert monthly["source"] == "GC-0516"
assert all(len(r) == 6 for r in monthly["rows"])
with zipfile.ZipFile(ROOT / "data/pbo-monthly-employment/employment-csv.zip") as z:
    names = z.namelist()
    assert names == ["GC-0516-monthly-employment.csv"], names
    header = next(csv.reader(io.StringIO(
        z.read(names[0]).decode("utf-8-sig"))))
assert not any(FORBIDDEN.search(c) for c in header), header
print("derived headers:", header)

# Register and Pages disposition.
status = json.loads((ROOT / "data/source-register-status.json").read_text())
rows = {r["id"]: r for r in status["rows"]}
for source_id in ("GC-0514", "GC-0516"):
    assert not rows[source_id]["excluded"], source_id
excluded = rows["GC-0515"]
assert excluded["excluded"] and not excluded["hosted"]
assert not excluded["downloadable"] and not excluded["searchable"]
config = (ROOT / "_config.yml").read_text().splitlines()
assert "  - data/public-source-archive-2026-11-24/pbo-personnel-expenditure-db.xlsx" in config
for hosted in ("fett-publicdata.xlsx", "fett-monthly-20260915.xlsx"):
    assert not any(hosted in line for line in config), hosted

print("PASS PBO workbook headers employment-only; GC-0515 excluded/unpublished")
