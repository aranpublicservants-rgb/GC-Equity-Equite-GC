#!/usr/bin/env python3
"""Say, for every eligible register entry that is not searchable or not used in analysis, WHY, and what it would take.

Reads data/source-register-status.json and data/register-gap-triage.json (the heuristic class of each gap entry);
writes docs/register-integration-blockers.json and docs/register-integration-blockers.md.
Read-only on everything else.  The reasons come from what the repository actually holds for the entry (the kind of
its best hosted copy), not from a judgement about the data's value.

Searchable blockers, by the kind of the best hosted copy:
  csv                an indexable CSV copy exists but is not in the assistant catalogue
  branch-partitions  large file kept as partitions on the pses-data branch (the catalogue builder reads the main tree)
  spreadsheet        only a spreadsheet: needs a reviewed CSV transcription
  document           only a PDF or Word file: tables must be extracted and checked
  page-snapshot      only a saved web page: tables must be extracted and checked
  other / none       nothing the catalogue can read / no hosted copy
"""
import collections, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
reg = json.load(open(ROOT / "data/source-register-status.json"))
triage = {e["id"]: e for e in json.load(open(ROOT / "data/register-gap-triage.json"))["entries"]}
rows = [r for r in reg["rows"] if not r.get("excluded")]


def kind(path):
    if path.startswith("pses-data:"): return "branch-partitions"
    if path.endswith("page-snapshot.html.gz"): return "page-snapshot"
    if re.search(r"\.csv(\.gz)?$", path, re.I): return "csv"
    if re.search(r"\.(xlsx?)(\.gz)?$", path, re.I): return "spreadsheet"
    if re.search(r"\.(pdf|docx?)(\.gz)?$", path, re.I): return "document"
    if re.search(r"\.json(\.gz)?$", path, re.I): return "json"
    return "other"


ORDER = ["csv", "branch-partitions", "spreadsheet", "json", "document", "page-snapshot", "other"]
SEARCH_ACTION = {
    "csv": "Indexable CSV copy exists but is not in the assistant catalogue: candidate for cataloguing. Check organization names against the reviewed alias table first, then run the assistant browser tests.",
    "branch-partitions": "Large file stored as partitions on the pses-data branch; the catalogue builder reads files in the main tree only. Needs a decision on how a partitioned source should be searchable.",
    "spreadsheet": "Only a spreadsheet is hosted: needs a reviewed CSV transcription before it can be catalogued.",
    "json": "Only a derived JSON is hosted: confirm whether it should be catalogued as a source or as a derived extract.",
    "document": "Only a PDF or Word file is hosted: tables must be extracted and checked before cataloguing.",
    "page-snapshot": "Only a saved web page is hosted: tables must be extracted and checked (as was done for the NRC report pages).",
    "other": "No file the catalogue can read.",
    "none": "No hosted copy: the original must be obtained first.",
}
ANALYSIS_NOTE = {
    "documentation": "Documentation (dictionary, questions, methodology): usually needs no analysis; confirm and mark it as supporting material.",
    "interactive": "Interactive tool with no file to ingest.",
    "language-twin": "French or English counterpart of an entry that is covered: should be handled with its pair.",
    "substantive": "Substantive data that no build script reads yet: needs an analysis or interface decision.",
}

entries = []
for r in rows:
    need = [k for k in ("searchable", "analysis") if not r[k]]
    if not need: continue
    kinds = {kind(p) for p in r["hosted"]}
    best = next((k for k in ORDER if k in kinds), "none")
    t = triage.get(r["id"], {})
    cls = t.get("class", "substantive")
    e = {"id": r["id"], "family": r["family"], "name": r["name"], "period": r["period"], "bestHostedCopy": best,
         "notSearchable": not r["searchable"], "notAnalysis": not r["analysis"], "triageClass": cls}
    if not r["searchable"]: e["searchableBlocker"] = best; e["searchableAction"] = SEARCH_ACTION[best]
    if not r["analysis"]: e["analysisNote"] = ANALYSIS_NOTE[cls]
    entries.append(e)
entries.sort(key=lambda e: (e["family"], e["id"]))

ns = [e for e in entries if e["notSearchable"]]
na = [e for e in entries if e["notAnalysis"]]
by_best = collections.Counter(e["bestHostedCopy"] for e in ns)
ready = [e for e in ns if e["bestHostedCopy"] == "csv"]
by_fam_ready = collections.Counter(e["family"] for e in ready)
by_cls = collections.Counter(e["triageClass"] for e in na)
summary = {"asOf": reg["asOf"], "eligible": len(rows), "notSearchable": len(ns), "notAnalysis": len(na),
           "notSearchableByBestHostedCopy": dict(by_best), "readyToCatalogueByFamily": dict(by_fam_ready),
           "notAnalysisByTriageClass": dict(by_cls),
           "withoutFullVerification": [r["id"] for r in rows if not r["verified"]],
           "noHostedCopy": [r["id"] for r in rows if not r["hosted"]]}
(ROOT / "docs/register-integration-blockers.json").write_text(json.dumps({"summary": summary, "entries": entries}, indent=1, ensure_ascii=False) + "\n")

L = [f"# Why register entries are not yet integrated ({reg['asOf']})", "",
     "Generated by `scripts/classify-register-blockers.py` from the register status and the gap triage. The reasons describe",
     "what the repository holds for each entry, not how valuable the data is. The triage classes are heuristic and need human review.", "",
     f"Of {len(rows)} eligible entries, **{len(ns)}** are not searchable and **{len(na)}** are not used in analysis.", "",
     "## Not searchable: what the repository holds", "", "| Best hosted copy | Entries | What it would take |", "|---|---|---|"]
for k in ORDER + ["none"]:
    if by_best.get(k): L.append(f"| {k} | {by_best[k]} | {SEARCH_ACTION[k]} |")
L += ["", f"### Ready to catalogue now: {len(ready)} entries with an indexable CSV", "",
      "| Family | Entries |", "|---|---|"] + [f"| {f} | {n} |" for f, n in sorted(by_fam_ready.items())]
L += ["", "Check organization names against the reviewed alias table first: a new file whose organization column uses",
      "legal or historical department names can create duplicate choices in the organization selector.", "",
      "## Not used in analysis: by triage class", "", "| Class | Entries | Meaning |", "|---|---|---|"]
for c in ("substantive", "documentation", "language-twin", "interactive"):
    if by_cls.get(c): L.append(f"| {c} | {by_cls[c]} | {ANALYSIS_NOTE[c]} |")
L += ["", "## Source integrity", "",
      f"- No hosted copy: {', '.join(summary['noHostedCopy']) or 'none'}.",
      f"- Not fully verified: {', '.join(summary['withoutFullVerification']) or 'none'}.", "",
      "Per-entry detail is in `docs/register-integration-blockers.json`."]
(ROOT / "docs/register-integration-blockers.md").write_text("\n".join(L) + "\n")
print(json.dumps({k: summary[k] for k in ("eligible", "notSearchable", "notAnalysis", "notSearchableByBestHostedCopy", "readyToCatalogueByFamily", "notAnalysisByTriageClass", "withoutFullVerification", "noHostedCopy")}, indent=1))
