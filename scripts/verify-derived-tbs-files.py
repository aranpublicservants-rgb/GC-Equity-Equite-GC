#!/usr/bin/env python3
"""Evidence for register entries GC-0342 and GC-0343 (derived Treasury Board files).

GC-0343  derived subgroup CSVs vs the byte-verified Drive originals (docs/drive-originals/).
GC-0342  data/tbs-departmental-representation-2017-2025.json vs the same verified originals,
         which are independent transcriptions of different TBS pages: 2025 Indigenous and
         2024 persons-with-disabilities totals must agree.

This is a consistency check, not verification against the publisher: the TBS pages
recorded in the JSON could not be re-fetched here, so their SHA-256 values were not recomputed.
Writes docs/derived-tbs-verification-2026-11-30.json.  Exit code 1 if a check finds a difference.
"""
import csv, json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
PAIRS = {
    "indigenous-2025": ("data/october-2026/TBS_Indigenous_subgroups_by_department_2025.csv",
                        "docs/drive-originals/TBS_Indigenous_subgroups_by_department_2025-original.csv"),
    "disability-2024": ("data/october-2026/TBS_disability_subgroups_by_department_2024.csv",
                        "docs/drive-originals/TBS_disability_subgroups_by_department_2024-original.csv"),
}
# Same entity, different label (the JSON's own notes describe each). Reported separately as "nameMapped".
NAME_MAP = {
    "National Defence": "National Defence (civilian staff only)",
    "Fisheries and Oceans Canada": "Fisheries and Oceans Canada (includes Canadian Coast Guard)",
    "Royal Canadian Mounted Police (public service employees)": "Royal Canadian Mounted Police (public service employees only)",
    "Western Economic Diversification Canada (incl. PacifiCan and PrairiesCan)": "Western Economic Diversification Canada (includes PacifiCan and PrairiesCan)",
    "Office of the Secretary to the Governor General": "Office of the Governor General's Secretary",
    "Housing, Infrastructure and Communities Canada": "Infrastructure Canada",
}
TOTALS = {"Public Service": ("Grand Total", "Total")}
def read(p): return list(csv.reader(open(ROOT / p, encoding="utf-8-sig")))
report = {"asOf": "2026-11-30", "limits": "Publisher pages could not be re-fetched in this environment; this is a consistency check against byte-verified originals, not publisher verification.", "gc0343": {}, "gc0342": {}}
fail = False

# ---- GC-0343: derived vs original, row by row
orig_rows = {}
for name, (derived, original) in PAIRS.items():
    d, o = read(derived), read(original)
    assert d[0] == o[0], (name, "header differs")
    od = {r[0]: r for r in o[1:]}; dd = {r[0]: r for r in d[1:]}
    only_orig = [k for k in od if k not in dd]; only_der = [k for k in dd if k not in od]
    cells = [{"department": k, "column": h, "derived": a, "original": b}
             for k in dd if k in od for h, a, b in zip(d[0], dd[k], od[k]) if a != b]
    orig_rows[name] = od
    report["gc0343"][name] = {
        "departmentRows": len(dd),
        "rowsOnlyInOriginal": [k[:60] + ("..." if len(k) > 60 else "") for k in only_orig],
        "rowsOnlyInDerived": only_der,
        "changedCells": cells,
        "sameRowOrder": [k for k in dd if k in od] == [k for k in od if k in dd]}
    # Acceptable differences: the single SOURCE note row, and cells the original flags as ANOMALY.
    bad = only_der or any(not k.startswith("SOURCE:") for k in only_orig) or any("ANOMALY" not in c["original"] for c in cells)
    report["gc0343"][name]["unexplainedDifference"] = bool(bad); fail |= bool(bad)

# ---- GC-0342: JSON vs the originals (independent TBS pages)
j = json.load(open(ROOT / "data/tbs-departmental-representation-2017-2025.json"))
def cmp(group, year, name, total_col, pct_col):
    od = orig_rows[name]; hdr = read(PAIRS[name][1])[0]
    ti, pi, ai = hdr.index(total_col), hdr.index(pct_col), hdr.index("all_employees")
    res = {"compared": 0, "matches": 0, "mismatches": [], "inJsonNotInOriginal": [], "suppressedInEither": 0}
    for org, rec in j["orgs"].items():
        mapped = org in NAME_MAP or org in TOTALS
        row = od.get(org) or od.get(NAME_MAP.get(org, "")) or next((od[t] for t in TOTALS.get(org, ()) if t in od), None)
        if not row: res["inJsonNotInOriginal"].append(org); continue
        res["nameMapped"] = res.get("nameMapped", 0) + (1 if mapped else 0)
        allv, n, p, *_ = rec[group][year] + [None]
        def num(x):
            try: return float(x)
            except (TypeError, ValueError): return None
        o = (num(row[ai]), num(row[ti]), num(row[pi]))
        if None in o or n is None or p is None: res["suppressedInEither"] += 1; continue
        res["compared"] += 1
        if (float(allv), float(n), float(p)) == o: res["matches"] += 1
        else: res["mismatches"].append({"organization": org, "json": [allv, n, p], "original": list(o)})
    used = set(NAME_MAP.values()) | {t for v in TOTALS.values() for t in v}
    res["inOriginalNotInJson"] = [k for k in od if k not in j["orgs"] and k not in used and not k.startswith("SOURCE:")]
    return res
report["gc0342"]["indigenous-2025"] = cmp("i", "2025", "indigenous-2025", "indigenous_peoples_number", "indigenous_peoples_pct")
report["gc0342"]["disability-2024"] = cmp("d", "2024", "disability-2024", "persons_with_disabilities_number", "persons_with_disabilities_pct")
fail |= any(v["mismatches"] for v in report["gc0342"].values())
(ROOT / "docs/derived-tbs-verification-2026-11-30.json").write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n")
for k, v in report["gc0343"].items(): print("GC-0343", k, "rows", v["departmentRows"], "changed cells", len(v["changedCells"]), "unexplained", v["unexplainedDifference"])
for k, v in report["gc0342"].items(): print("GC-0342", k, "compared", v["compared"], "match", v["matches"], "mismatch", len(v["mismatches"]), "suppressed", v["suppressedInEither"], "nameMapped", v.get("nameMapped", 0), "jsonOnly", v["inJsonNotInOriginal"], "origOnly", v["inOriginalNotInJson"])
sys.exit(1 if fail else 0)
