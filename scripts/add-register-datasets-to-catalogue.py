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
# InfoBase is held back: its organization columns use legal or historical department
# names (e.g. "Department of Health") that need an alias table before they can feed
# the organization selector without creating duplicate choices.
FAMILIES = {"TBS-EE-reports", "departmental-EE", "CHRC", "PBO", "pay-equity",
            "harassment-violence", "accessibility"}
reg = {r["id"]: r for r in json.load(open(ROOT / "data/source-register-status.json"))["rows"]}
triage = json.load(open(ROOT / "data/register-gap-triage.json"))["entries"]
hp = ROOT / "assets/hosted-datasets.json"
h = json.load(open(hp))
existing = {x["path"] for k, cat in h["hostedAdditional"].items() if k != "register" for x in cat}
out, skipped = [], []
for e in triage:
    # Selection must not depend on the current searchable flag, or a re-run would
    # drop files it added earlier (the flag turns true once they are catalogued).
    if e["class"] != "substantive" or e["family"] not in FAMILIES:
        continue
    r = reg[e["id"]]
    paths = [p for p in r["hosted"] if re.search(r"\.csv(\.gz)?$", p, re.I) and (ROOT / p).is_file()]
    if not paths:
        skipped.append((e["id"], "no hosted CSV in repository")); continue
    for p in paths:
        if p in existing: continue
        existing.add(p)
        out.append({"name": pathlib.Path(p).name, "path": p, "bytes": (ROOT / p).stat().st_size,
                    "titleEn": r["name"], "titleFr": "", "kind": "source", "status": "hosted",
                    "registerId": r["id"]})
h["hostedAdditional"]["register"] = sorted(out, key=lambda x: (x["registerId"], x["path"]))
hp.write_text(json.dumps(h, indent=1, ensure_ascii=False) + "\n")
print(f"added {len(out)} files for {len({o['registerId'] for o in out})} entries; skipped {len(skipped)}")
for s in skipped: print("  skipped", *s)
