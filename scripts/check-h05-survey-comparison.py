#!/usr/bin/env python3
"""Compare the H05 companion against the archived workbook extract and original EEINFODV national partition."""
import argparse
import csv
import gzip
import hashlib
import io
import json
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "data/wave2-pses-2026-12"
ORIGINAL = FOLDER / "pses-2024-ee-intersectional-and-subgroups.csv"
COMPANION = FOLDER / "pses-2024-ee-intersectional-and-subgroups-corrections.csv"
PART = "00-01.csv.gz"
KEYS = {("Black", "Q24"), ("Black", "Q65"), ("Black", "Q86"),
        ("Indigenous", "Q24"), ("Indigenous", "Q58"), ("Indigenous", "Q65")}
CONTROL = ("Black", "Q58")
FIELDS = {"Q24": "POSITIVE", "Q58": "ANSWER1", "Q65": "ANSWER1", "Q86": "ANSWER1"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def csv_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def key(row):
    return row["group_en"], row["question"]


def number(value):
    x = Decimal(value.strip())
    require(x.is_finite() and 0 <= x <= 100, "non-published percentage: " + value)
    return x


def one(rows, label):
    require(len(rows) == 1, f"{label}: expected one row, found {len(rows)}")
    return rows[0]


def check(source_path):
    manifest = json.loads((ROOT / "data/pses-large-manifest.json").read_text(encoding="utf-8"))
    source = one([s for d in manifest["datasets"] for s in d["sources"]
                  if s["directory"] == "pses-2024/EEINFODV"], "EEINFODV manifest entry")
    part = one([p for p in source["parts"] if p["file"] == PART], "national partition")
    raw = source_path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    require(digest == part["sha256"] and len(raw) == part["bytes"], "partition bytes differ from manifest")
    records = list(csv.DictReader(io.StringIO(gzip.decompress(raw).decode("cp1252"), newline="")))
    require(len(records) == part["rows"], "partition row count differs from manifest")
    definitions = json.loads((ROOT / "assets/department-profile-index.json").read_text(encoding="utf-8"))["definitions"]
    require(all(definitions[q]["field"] == f for q, f in FIELDS.items()), "question field mapping changed")
    workbook = [r for r in csv_rows(ORIGINAL) if r["survey_year"] == "2024" and r["register_id"] == "GC-0075"]
    corrections = csv_rows(COMPANION)
    require(len(corrections) == len(KEYS) and {key(r) for r in corrections} == KEYS,
            "companion must contain exactly the six named H05 differences")
    expected = {key(r): r for r in corrections}
    results = []
    for group, q in sorted(KEYS | {CONTROL}):
        k = group, q
        w = one([r for r in workbook if key(r) == k], str(k) + " workbook extract")
        found = [r for r in records
                 if r["SURVEYR"] == "2024" and r["DEPT_E"].strip() == "Public Service"
                 and all(int(r[f"LEVEL{i}ID"] or 0) == 0 for i in range(1, 6))
                 and r["DESCRIP_E"] == group and r["QUESTION"] == q]
        row = one(found, str(k) + " source")
        count = int(row["ANSCOUNT"])
        require(count > 0 and count != 9999, str(k) + " invalid respondent count")
        original, published = number(w["group_pct"]), number(row[FIELDS[q]])
        if k == CONTROL:
            require(original == published == Decimal(12), "Black Q58 control differs")
        else:
            c = expected[k]
            require(c["survey_year"] == "2024" and c["workbook_register_id"] == "GC-0075"
                    and c["corrected_register_id"] == "GC-0077", str(k) + " source IDs")
            require(number(c["workbook_value"]) == original, str(k) + " workbook value differs")
            require(number(c["corrected_EEINFODV_value"]) == published, str(k) + " EEINFODV value differs")
            require(Decimal(c["difference_pp"]) == published - original and published != original,
                    str(k) + " difference is incorrect")
        results.append({"group": group, "question": q, "field": FIELDS[q],
                        "workbook_extract_pct": str(original), "EEINFODV_pct": str(published),
                        "difference_pp": str(published - original), "respondents": count})
    for group in ("Black", "Indigenous"):
        w = one([r for r in workbook if key(r) == (group, "Q87")], group + " Q87")
        require(not w["group_pct"].strip() and not w["gap_pp"].strip(), group + " Q87 hold not preserved")
    return {"partition_sha256": digest, "partition_rows": len(records),
            "comparison": results, "workbook_Q87_blank_preserved": ["Black", "Indigenous"],
            "scope": "Six named H05 differences and Black Q58 control, not a complete workbook audit. Workbook values checked against the archived extract, not re-extracted from XLSX. Different published results do not establish which is an official publisher correction."}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("partition", type=Path)
    args = parser.parse_args()
    print(json.dumps(check(args.partition), ensure_ascii=False, indent=2))
