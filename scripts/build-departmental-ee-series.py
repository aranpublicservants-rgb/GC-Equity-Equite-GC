#!/usr/bin/env python3
"""Build one long-format table of departmental employment-equity representation.

Reads the hosted copies of register entries GC-0384 (CSE series), GC-0389 (CSIS
series), GC-0395..0401 (CSPS yearly files) and GC-0420 (NRC tables) and writes
data/departmental-ee-series.csv.  Values are copied exactly as published; nothing is
recalculated.  Every row keeps its register id and source file.

Only published *representation* percentages are included.  CSE snapshots from
2022 onward (GC-0381, GC-0382, GC-0383) report "% of identifying employees", a
different measure, and are deliberately excluded so they cannot be mixed in.
Group labels are normalized for comparison; the published label is kept.
"""
import csv, re, sys, pathlib
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data/departmental-ee-series.csv"

# Literal input manifest (register id -> files).  The script asserts it reads exactly these.
SOURCES = {
    "GC-0395": ["data/employer-equity-sources-2026-11/csps/csps-ee-representation-2018-2019.csv"],
    "GC-0396": ["data/employer-equity-sources-2026-11/csps/csps-ee-representation-2019-2020.csv"],
    "GC-0397": ["data/employer-equity-sources-2026-11/csps/csps-ee-representation-2020-2021.csv"],
    "GC-0398": ["data/employer-equity-sources-2026-11/csps/csps-ee-representation-2021-2022.csv"],
    "GC-0399": ["data/employer-equity-sources-2026-11/csps/csps-ee-representation-2022-2023.csv"],
    "GC-0400": ["data/employer-equity-sources-2026-11/csps/csps-ee-representation-2023-2024.csv"],
    "GC-0401": ["data/employer-equity-sources-2026-11/csps/csps-ee-representation-2024-2025.csv"],
    "GC-0384": ["data/employer-equity-sources-2026-11/cse/cse-employment-equity-2018.csv",
                "data/employer-equity-sources-2026-11/cse/cse-employment-equity-2019.csv",
                "data/employer-equity-sources-2026-11/cse/cse-employment-equity-2020.csv"],
    "GC-0389": ["data/employer-equity-sources-2026-11/csis/csis-ee-representation-2020.csv"],
    "GC-0420": ["data/nrc-ee-representation-2022-2025.csv"],
}
USED = set()
def src(rid, i=0):
    path = SOURCES[rid][i]; USED.add(path); return ROOT / path
GROUPS = [("women", "Women"), ("indigenous", "Indigenous peoples"),
          ("disability", "Persons with disabilities"), ("minority", "Visible minorities")]

def norm_group(label):
    t = label.lower()
    if "women" in t or "femmes" in t: return "Women"
    if "aborig" in t or "indigen" in t or "autochton" in t: return "Indigenous peoples"
    if "disab" in t or "handicap" in t: return "Persons with disabilities"
    if "visible" in t or "minorit" in t or "raciali" in t: return "Visible minorities"
    raise ValueError("unrecognized group label: " + label)

def pct(v):
    m = re.fullmatch(r"\s*(\d+(?:\.\d+)?)\s*%?\s*", v)
    if not m: raise ValueError("not a percentage: " + repr(v))
    x = float(m.group(1)); assert 0 <= x <= 100, v
    return m.group(1)

def read(p): return list(csv.reader(open(p, encoding="utf-8-sig")))
rows = []
def add(org, rid, f, as_of, label, value, measure="representation", extra=""):
    rows.append({"organization": org, "register_id": rid, "as_of": as_of, "group": norm_group(label),
                 "published_group_label": re.sub(r"\s+", " ", label.split("/")[0]).strip(),
                 "representation_pct": pct(value), "measure": measure,
                 "source_file": str(pathlib.Path(f).relative_to(ROOT)), "note": extra})

# CSPS: one file per fiscal year, four group rows under a "Designated Groups / <date>" header
for fy, rid in zip(["2018-2019", "2019-2020", "2020-2021", "2021-2022", "2022-2023", "2023-2024", "2024-2025"],
                   ["GC-0395", "GC-0396", "GC-0397", "GC-0398", "GC-0399", "GC-0400", "GC-0401"]):
    f = src(rid); assert fy in f.name; r = read(f)
    assert fy in r[0][0].replace("\n", " "), (f, "fiscal year title")
    hdr = r[2][1]
    d = datetime.strptime(hdr, "%m/%d/%Y") if "/" in hdr else datetime.strptime(hdr, "%Y-%m-%d")
    assert d.month == 3 and d.day == 31 and str(d.year) == fy[-4:], (f, hdr)
    got = {norm_group(x[0]) for x in r[3:]}; assert got == {g for _, g in GROUPS}, (f, got)
    for x in r[3:]: add("Canada School of Public Service", rid, f, d.date().isoformat(), x[0], x[1])

# CSE: cumulative editions 2018, 2019, 2020 must agree where they overlap
cse, seen = [], {}
for i, yr in enumerate((2018, 2019, 2020)):
    f = src("GC-0384", i); assert str(yr) in f.name; r = read(f); head = r[1][1:]
    for x in r[2:]:
        if not re.fullmatch(r"\d\d-[A-Za-z]{3}-\d\d", x[0]): continue
        d = datetime.strptime(x[0], "%d-%b-%y").date().isoformat()
        for lab, v in zip(head, x[1:]):
            key = (d, norm_group(lab)); val = float(pct(v))
            if key in seen: assert abs(seen[key] - val) < 1e-9, ("CSE editions disagree", key, seen[key], val)
            else:
                seen[key] = val; add("Communications Security Establishment", "GC-0384", f, d, lab, v)

# CSIS: time series, as of March 31
f = src("GC-0389"); r = read(f); head = r[2][1:5]
for x in r[3:]:
    m = re.fullmatch(r"(\d{4})/(\d{4})", x[0].strip())
    if not m: continue
    assert int(m.group(2)) == int(m.group(1)) + 1
    for lab, v in zip(head, x[1:5]): add("Canadian Security Intelligence Service", "GC-0389", f, f"{m.group(2)}-03-31", lab, v)

# NRC: tidy table transcribed from the published reports
f = src("GC-0420")
for x in csv.DictReader(open(f, encoding="utf-8-sig")):
    if norm_group(x["group_en"]) not in {g for _, g in GROUPS}: continue
    add("National Research Council of Canada", "GC-0420", f, x["year"], x["group_en"], x["representation_pct"],
        extra="year as labelled in the report; benchmark " + x["benchmark"])

assert USED == {p for v in SOURCES.values() for p in v}, "manifest and files read differ"
keys = [(r["organization"], r["as_of"], r["group"]) for r in rows]
assert len(keys) == len(set(keys)), "duplicate organization/date/group rows"
rows.sort(key=lambda r: (r["organization"], r["group"], r["as_of"]))
with open(OUT, "w", newline="", encoding="utf-8") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
print(f"{len(rows)} rows, {len({r['organization'] for r in rows})} organizations -> {OUT.relative_to(ROOT)}")
