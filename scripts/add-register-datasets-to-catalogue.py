#!/usr/bin/env python3
"""Add hosted tabular copies of register entries to the assistant catalogue.

Reads data/source-register-status.json and data/register-gap-triage.json, and
writes the 'register' category of assets/hosted-datasets.json (idempotent).
Only CSV / CSV.GZ copies that exist in the repository are added; page snapshots,
spreadsheets, PDFs and documentation are left out because the catalogue builder
cannot read their values.  Run afterwards:
  python3 scripts/build-assistant-catalogue.py
  python3 scripts/reconcile-source-register.py
"""
import json, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
# InfoBase organization columns use legal or historical department names (e.g.
# "Department of Health"; "Indian Affairs and Northern Development" maps to two current
# organizations). Those files are catalogued as public datasets only (scan=False), so
# their names never enter the organization selector until a reviewed alias table exists.
NO_ORG_SCAN = {"InfoBase"}
FAMILIES = {"TBS-EE-reports", "departmental-EE", "InfoBase", "CHRC", "PBO", "pay-equity",
            "harassment-violence", "accessibility"}
reg = {r["id"]: r for r in json.load(open(ROOT / "data/source-register-status.json"))["rows"]}
hp = ROOT / "assets/hosted-datasets.json"
h = json.load(open(hp))
existing = {x["path"] for k, cat in h["hostedAdditional"].items() if k != "register" for x in cat}
out, skipped = [], []
DOC = re.compile(r"data dictionary|dictionary|list of questions|questionnaire|methodolog|glossary|codebook", re.I)
for r in reg.values():
    # Select from the register itself (never from the gap triage): an entry leaves the
    # triage once it is covered, and a re-run must keep the files it added earlier.
    if r.get("excluded") or r["family"] not in FAMILIES or DOC.search(r["name"]):
        continue
    e = {"id": r["id"], "family": r["family"]}
    paths = [p for p in r["hosted"] if re.search(r"\.csv(\.gz)?$", p, re.I) and (ROOT / p).is_file()]
    if not paths:
        skipped.append((e["id"], "no hosted CSV in repository")); continue
    for p in paths:
        if p in existing: continue
        existing.add(p)
        out.append({"name": pathlib.Path(p).name, "path": p, "bytes": (ROOT / p).stat().st_size,
                    "titleEn": r["name"], "titleFr": "", "kind": "source", "status": "hosted",
                    "registerId": r["id"], **({"scan": False} if e["family"] in NO_ORG_SCAN else {})})
# Derived table built by scripts/build-departmental-ee-series.py from register entries
# GC-0384, GC-0389, GC-0395..GC-0401 and GC-0420.
DERIVED = "data/departmental-ee-series.csv"
if (ROOT / DERIVED).is_file() and DERIVED not in existing:
    out.append({"name": "departmental-ee-series.csv", "path": DERIVED, "bytes": (ROOT / DERIVED).stat().st_size,
                "titleEn": "Departmental employment equity representation series (CSPS, CSE, CSIS, NRC)",
                "titleFr": "Série de représentation en équité en matière d’emploi par organisme (ESFP, CST, SCRS, CNRC)",
                "kind": "derived", "status": "hosted", "registerId": "derived", "scan": False})
h["hostedAdditional"]["register"] = sorted(out, key=lambda x: (x["registerId"], x["path"]))
hp.write_text(json.dumps(h, indent=1, ensure_ascii=False) + "\n")
print(f"added {len(out)} files for {len({o['registerId'] for o in out})} entries; skipped {len(skipped)}")
for s in skipped: print("  skipped", *s)
