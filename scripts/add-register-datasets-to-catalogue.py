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
triage = json.load(open(ROOT / "data/register-gap-triage.json"))["entries"]
hp = ROOT / "assets/hosted-datasets.json"
h = json.load(open(hp))
existing = {x["path"] for k, cat in h["hostedAdditional"].items() if k not in ("register", "departmentalDerived") for x in cat}
out, skipped = [], []
# Triage only contains entries with a remaining gap. Keep previously indexed
# records eligible after both searchable and analysis become true. Always
# re-check the current source register: withdrawn/excluded records must not
# survive a rebuild.
candidate_ids = {e["id"] for e in triage
                 if e["class"] == "substantive" and e["family"] in FAMILIES}
candidate_ids.update(x["registerId"] for x in h["hostedAdditional"].get("register", [])
                     if x.get("registerId"))
for rid in sorted(candidate_ids):
    r = reg.get(rid)
    if not r or not r.get("approved") or r.get("excluded") or r["family"] not in FAMILIES:
        continue
    paths = [p for p in r["hosted"] if re.search(r"\.csv(\.gz)?$", p, re.I) and (ROOT / p).is_file()]
    if not paths:
        skipped.append((rid, "no hosted CSV in repository")); continue
    for p in paths:
        if p in existing: continue
        existing.add(p)
        out.append({"name": pathlib.Path(p).name, "path": p, "bytes": (ROOT / p).stat().st_size,
                    "titleEn": r["name"], "titleFr": "", "kind": "source", "status": "hosted",
                    "registerId": r["id"], **({"scan": False} if r["family"] in NO_ORG_SCAN else {})})
# Derived table built by scripts/build-departmental-ee-series.py from register entries
# GC-0384, GC-0389, GC-0395..GC-0401 and GC-0420.
DERIVED = "data/departmental-ee-series.csv"
# It is not a register entry, so it lives in its own category: the 'register' category is
# reserved for sources that carry register provenance (checked by tests/data-assistant.test.cjs).
derived = []
if (ROOT / DERIVED).is_file() and DERIVED not in existing:
    derived.append({"name": "departmental-ee-series.csv", "path": DERIVED, "bytes": (ROOT / DERIVED).stat().st_size,
                "titleEn": "Departmental employment equity representation series (CSPS, CSE, CSIS, NRC)",
                "titleFr": "Série de représentation en équité en matière d’emploi par organisme (ESFP, CST, SCRS, CNRC)",
                "kind": "derived", "status": "hosted", "scan": False})
h["hostedAdditional"]["departmentalDerived"] = derived
h["hostedAdditional"]["register"] = sorted(out, key=lambda x: (x["registerId"], x["path"]))
hp.write_text(json.dumps(h, indent=1, ensure_ascii=False) + "\n")
print(f"added {len(out)} files for {len({o['registerId'] for o in out})} entries; skipped {len(skipped)}")
for s in skipped: print("  skipped", *s)
