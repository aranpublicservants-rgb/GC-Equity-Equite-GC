#!/usr/bin/env python3
"""Build the shared site inventory: one record, generated from the repository, of what exists.

Both AI sessions and people working on this site should read docs/SITE-INVENTORY.md before proposing work and
re-run this script after changing the site.  It has two parts:

  Generated (never edit by hand; derived from git-tracked files):
    * every page: title, kind (section page, tool, department profile), the scripts it loads and the data files it
      or its scripts read;
    * every data file under data/ and assets/ (and section data folders): which pages and which build or check
      scripts reference it, so "hosted but used nowhere" is a fact, not a guess;
    * every GitHub Actions workflow and what starts it;
    * source register totals.

  Maintained by hand in docs/site-work-register.json (checked by this script):
    * capabilities: what the site can already do, with the pages and data that do it;
    * known defects and outstanding work: owner, status, the evidence for the problem and how it will be tested.
    Every path named there must exist, or this script fails.  Each entry says who last verified it and when.

Writes docs/site-inventory.json and docs/SITE-INVENTORY.md.  Exit 1 if the work register names a missing path or
is malformed.  Run it with --check to fail when the committed files are out of date.
"""
import collections, html, json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
REGISTER = ROOT / "docs/site-work-register.json"
OUT_JSON = ROOT / "docs/site-inventory.json"
OUT_MD = ROOT / "docs/SITE-INVENTORY.md"
# Pages and scripts whose job is to list or offer files for download (catalogues, source tables, register copies).
# A file used only by these is "offered for download only", not analysed or displayed.
LISTING_PAGES = {"register-copies.html", "data-catalogue.html", "sources.html", "source-table.html", "source-access.html",
                 "workbook-browser.html", "survey-file-browser.html", "fswep-browser.html", "data-coverage.html", "website-directory/index.html"}
LISTING_SCRIPTS = {"gc-data-library.js"}
DATA_EXT = r"json|csv|gz|xlsx?|xls|pdf|docx?|txt|b64|sha256|tsv|geojson"
TOKEN = re.compile(r"[A-Za-z0-9_./%%-]+\.(?:%s)\b" % DATA_EXT)


def tracked():
    return subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split("\n")[:-1]


def text(path):
    try: return (ROOT / path).read_text(encoding="utf-8", errors="replace")
    except (IsADirectoryError, FileNotFoundError): return ""


def resolve(base_dir, token, files):
    """Tracked file a token in base_dir refers to, if any (relative to the file, then to the repository root)."""
    t = token.split("?")[0].lstrip("./") if token.startswith("./") else token.split("?")[0]
    for cand in (pathlib.PurePosixPath(base_dir) / t, pathlib.PurePosixPath(t.lstrip("/"))):
        parts = []
        for p in cand.parts:
            if p == "..":
                if parts: parts.pop()
            elif p != ".": parts.append(p)
        c = "/".join(parts)
        if c in files: return c
    return None


def is_data(path):
    return re.search(r"\.(%s)$" % DATA_EXT, path) and (path.startswith(("data/", "assets/")) or "/data/" in path) \
        and not path.startswith("docs/")


def main(check=False):
    files = tracked(); fileset = set(files)
    pages = sorted(f for f in files if f.endswith(".html") and not f.startswith(("docs/", "node_modules/", "tests/")))
    data_files = sorted(f for f in files if is_data(f))
    scripts = sorted(f for f in files if f.startswith("scripts/") and f.endswith((".py", ".cjs", ".js", ".mjs", ".sh")))
    workflows = sorted(f for f in files if f.startswith(".github/workflows/") and f.endswith((".yml", ".yaml")))

    def refs_of(path):
        base = str(pathlib.PurePosixPath(path).parent)
        return {r for r in (resolve(base, t, fileset) for t in TOKEN.findall(text(path))) if r}

    # Pages: their own references plus those of the local scripts they load (shared shell scripts excluded).
    shared = {"gc-shared-shell.js", "gc-built-in-ai.js"}
    page_recs, used_by_page = [], collections.defaultdict(set)
    for p in pages:
        t = text(p); base = str(pathlib.PurePosixPath(p).parent)
        srcs = [resolve(base, s, fileset) for s in re.findall(r'<script[^>]+src="([^"]+)"', t)]
        srcs = [s for s in srcs if s and pathlib.PurePosixPath(s).name not in shared]
        refs = refs_of(p)
        for s in srcs: refs |= refs_of(s)
        title = re.search(r"<title>(.*?)</title>", t, re.S)
        kind = "department profile" if "department-page.js" in t else "tool" if p.startswith("systemic-change/") and p != "systemic-change/index.html" else "page"
        data = sorted(r for r in refs if r in data_files or is_data(r))
        for d in data: used_by_page[d].add(p)
        page_recs.append({"path": p, "kind": kind, "title": html.unescape(title.group(1)).strip() if title else "",
                          "scripts": sorted(srcs), "data": data, "bytes": (ROOT / p).stat().st_size})

    loaded_by = collections.defaultdict(set)
    for p in page_recs:
        for sc in p["scripts"]: loaded_by[sc].add(p["path"])
    listing_only_scripts = {sc for sc, ps in loaded_by.items() if ps <= LISTING_PAGES}
    # Any site script (not build scripts or tests) may be loaded by the shared shell or another script at run time
    # (for example assets/pses-explorer.js), so a data file named by any site script counts as used by the site.
    shared_refs = set()
    for s in files:
        if s.endswith(".js") and not s.startswith(("scripts/", "tests/", "node_modules/", "docs/")) \
                and pathlib.PurePosixPath(s).name not in LISTING_SCRIPTS and s not in listing_only_scripts:
            shared_refs |= refs_of(s)

    # Build and check scripts, workflows: file references and whole-directory references (scripts that glob a folder).
    used_by_script, dir_mentions = collections.defaultdict(set), collections.defaultdict(set)
    for s in scripts + workflows:
        t = text(s)
        for r in refs_of(s): used_by_script[r].add(s)
        for d in set(re.findall(r"(?:data|assets)/[A-Za-z0-9_./-]+/", t)): dir_mentions[d.rstrip("/")].add(s)

    # Files loaded at run time by a name built in code: (a) named in a catalogue/index JSON that the site uses,
    # (b) in a folder that a site script names relative to itself (for example "branches/" + id + ".json").
    site_js = [s for s in files if s.endswith(".js") and not s.startswith(("scripts/", "tests/", "node_modules/", "docs/"))]
    site_dirs = set()
    # A script's relative paths resolve against the page that loads it, so try each loading page's folder too.
    loaders = collections.defaultdict(set)
    for p in page_recs:
        for sc in p["scripts"]: loaders[sc].add(str(pathlib.PurePosixPath(p["path"]).parent))
    for s in site_js:
        for base in {pathlib.PurePosixPath(s).parent} | {pathlib.PurePosixPath(b) for b in loaders.get(s, ())}:
          for m in set(re.findall(r"""['"`]((?:\.{0,2}/)?[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*/)""", text(s))):
            for cand in (base / m, pathlib.PurePosixPath(m.lstrip("./"))):
                parts = []
                for q in cand.parts:
                    if q == "..":
                        if parts: parts.pop()
                    elif q != ".": parts.append(q)
                site_dirs.add("/".join(parts))
    listed = set()
    for d in sorted({k for k, v in used_by_page.items() if v - LISTING_PAGES} | shared_refs):
        if d.endswith(".json") and d in fileset and (ROOT / d).stat().st_size < 5_000_000:
            base = str(pathlib.PurePosixPath(d).parent)
            for t in set(re.findall(r'"([^"\\]{1,200})"', text(d))):
                for cand in (t, pathlib.PurePosixPath(t).name):
                    r = resolve(base, cand, fileset)
                    if r: listed.add(r)

    # Build scripts that turn source files into what pages show (not fetchers, checkers or listings).  They often
    # name a source by its published file name only, with the folder passed on the command line.
    UTILITY = re.compile(r"scripts/(fetch|archive|update-data-checksums|check|verify|classify|reconcile|build-register|"
                         r"build-data-coverage|build-site-inventory|inventory|recover|partition|import|restore|add-register|probe)")
    build_scripts = [s for s in scripts if not UTILITY.match(s)]
    build_text = {s: text(s) for s in build_scripts}
    names = collections.Counter(re.sub(r"\.gz$", "", pathlib.PurePosixPath(d).name) for d in data_files)

    data_recs = []
    for d in data_files:
        parent = str(pathlib.PurePosixPath(d).parent)
        via_dir = sorted({s for k, v in dir_mentions.items() if parent == k or parent.startswith(k + "/") for s in v})
        analysis_pages = {p for p in used_by_page.get(d, ()) if p not in LISTING_PAGES}
        bare = re.sub(r"\.gz$", "", pathlib.PurePosixPath(d).name)
        direct = {s for s in used_by_script.get(d, ()) if s in build_text} | {s for s in via_dir if s in build_text}
        by_name = {s for s, t in build_text.items() if f"'{bare}'" in t or f'"{bare}"' in t} if len(bare) >= 8 else set()
        ambiguous = bool(by_name - direct) and names[bare] > 1   # another copy (another year) has the same file name
        feeds = sorted(direct | (by_name if names[bare] == 1 else set()))
        state = ("used by the site" if analysis_pages or d in shared_refs or d in listed or parent in site_dirs else
                 "feeds a build script" if feeds else
                 "unclear: a build script names a file of the same name" if ambiguous else
                 "offered for download only" if used_by_page.get(d) else
                 "held for fetching or checks" if used_by_script.get(d) or via_dir else "not referenced anywhere")
        data_recs.append({"path": d, "state": state, "pages": sorted(used_by_page.get(d, ()))[:20],
                          "pageCount": len(used_by_page.get(d, ())), "buildScripts": feeds[:10],
                          "otherScripts": sorted(set(used_by_script.get(d, ())) | set(via_dir) - set(feeds))[:5],
                          **({"sameNameReadBy": sorted(by_name)} if ambiguous else {})})

    wf_recs = []
    for w in workflows:
        t = text(w); name = re.search(r"^name:\s*(.+)$", t, re.M)
        on = re.search(r"^on:\s*(.*?)(?=^\S)", t, re.M | re.S)
        triggers = sorted(set(re.findall(r"^\s{2}(push|pull_request|schedule|workflow_dispatch|workflow_run|release)\b", on.group(1) if on else "", re.M)))
        if on and not triggers: triggers = re.findall(r"\w+", on.group(1))[:4]
        wf_recs.append({"path": w, "name": name.group(1).strip().strip("'\"") if name else w, "triggers": triggers})

    reg = json.loads(text("data/source-register-status.json") or "{}")
    rows = [r for r in reg.get("rows", []) if not r.get("excluded")]
    register = {"asOf": reg.get("asOf"), "eligible": len(rows),
                **{k: sum(bool(r.get(k)) for r in rows) for k in ("hosted", "searchable", "analysis", "verified")}}

    # Register entries: what the site actually does with each entry's hosted files, against the register's flags.
    RANK = ["used by the site", "feeds a build script", "unclear: a build script names a file of the same name",
            "offered for download only", "held for fetching or checks", "not referenced anywhere", "not a tracked data file"]
    by_path = {d["path"]: d["state"] for d in data_recs}
    reg_recs = []
    for r in rows:
        states = [by_path.get(h.split(":")[-1] if h.startswith("pses-data:") else h, "not a tracked data file") for h in r.get("hosted", [])]
        best = min(states, key=RANK.index) if states else "no hosted copy"
        if any(h.startswith("pses-data:") for h in r.get("hosted", [])) and best == "not a tracked data file": best = "large file on the pses-data branch"
        reg_recs.append({"id": r["id"], "name": r.get("name", ""), "registerAnalysis": bool(r.get("analysis")),
                         "registerSearchable": bool(r.get("searchable")), "site": best,
                         **({"registerAnalysisBy": r.get("analysis")} if r.get("analysis") else {})})
    disagree_up = [e for e in reg_recs if not e["registerAnalysis"] and e["site"] in RANK[:2]]
    disagree_down = [e for e in reg_recs if e["registerAnalysis"] and e["site"] not in RANK[:2]]

    # Hand-maintained work register: validate.
    wr = json.loads(REGISTER.read_text(encoding="utf-8"))
    problems = []
    for section in ("capabilities", "work"):
        for e in wr.get(section, []):
            for need in ("id", "title", "status", "verifiedBy", "verifiedOn"):
                if not e.get(need): problems.append(f"{section} {e.get('id')}: missing {need}")
            for p in e.get("pages", []) + e.get("data", []) + e.get("evidence", []):
                if not (p.startswith("http") or p in ("docs/site-inventory.json", "docs/SITE-INVENTORY.md") or (ROOT / p.split("#")[0]).exists()): problems.append(f"{section} {e['id']}: no such path {p}")
    statuses = {"capabilities": {"in place", "in place, needs review", "partial"},
                "work": {"open", "in progress", "blocked", "done", "dropped"}}
    for section, allowed in statuses.items():
        for e in wr.get(section, []):
            if e.get("status") not in allowed: problems.append(f"{section} {e.get('id')}: status must be one of {sorted(allowed)}")
    if problems:
        print("\n".join(problems)); return 1

    kinds = collections.Counter(p["kind"] for p in page_recs)
    states = collections.Counter(d["state"] for d in data_recs)
    inv = {"generatedFrom": "git-tracked files; run python3 scripts/build-site-inventory.py",
           "totals": {"pages": dict(kinds), "dataFiles": dict(states), "workflows": len(wf_recs), "register": register},
           "registerVsSite": {"registerSaysUnusedButSiteUses": [e["id"] for e in disagree_up],
                              "registerSaysUsedButSiteDoesNot": [e["id"] for e in disagree_down], "entries": reg_recs},
           "pages": page_recs, "data": data_recs, "workflows": wf_recs}
    new_json = json.dumps(inv, indent=1, ensure_ascii=False) + "\n"

    # Markdown
    L = ["# Site inventory", "",
         "**Read this before proposing work. Update `docs/site-work-register.json` and re-run",
         "`python3 scripts/build-site-inventory.py` after changing the site.** Sections marked *generated* come from the",
         "repository itself; the capability and work sections are maintained by hand and checked by the script.", "",
         "## Rules for proposing work", "",
         "A proposed improvement must name: (1) the existing page, tool or data it changes, from this inventory;",
         "(2) the specific deficiency, with evidence a reviewer can check; (3) the measurable benefit; (4) how it will be",
         "tested. If it is not in this inventory, check the repository before assuming it is missing: a dataset listed",
         "as not searchable or not used in analysis in the source register may still be shown on a page.", "",
         "## Capabilities (maintained by hand)", "", "| ID | Capability | Status | Where | Last verified |", "|---|---|---|---|---|"]
    for e in wr["capabilities"]:
        where = ", ".join(f"`{p}`" for p in e.get("pages", [])[:4])
        L.append(f"| {e['id']} | {e['title']} | {e['status']} | {where} | {e['verifiedBy']}, {e['verifiedOn']} |")
    L += ["", "## Known defects and outstanding work (maintained by hand)", "",
          "| ID | Item | Owner | Status | Evidence | Test |", "|---|---|---|---|---|---|"]
    order = {"in progress": 0, "open": 1, "blocked": 2, "done": 3, "dropped": 4}
    for e in sorted(wr["work"], key=lambda e: (order[e["status"]], e["id"])):
        ev = "; ".join(f"`{p}`" for p in e.get("evidence", [])[:3]) or e.get("evidenceNote", "")
        L.append(f"| {e['id']} | {e['title']} | {e.get('owner', '')} | {e['status']} | {ev} | {e.get('test', '')} |")
    L += ["", "## Totals (generated)", "",
          f"- Pages: {sum(kinds.values())} ({', '.join(f'{v} {k}' for k, v in kinds.most_common())}).",
          f"- Data files: {sum(states.values())} ({', '.join(f'{v} {k}' for k, v in states.most_common())}).",
          f"- GitHub Actions workflows: {len(wf_recs)}.",
          f"- Source register ({register['asOf']}): {register['eligible']} eligible entries; {register['hosted']} hosted, "
          f"{register['searchable']} searchable, {register['analysis']} used in analysis, {register['verified']} fully verified. "
          "\"Searchable\" and \"used in analysis\" are narrow technical flags (in the assistant catalogue; named by a build script); "
          "the per-file table below is the better guide to what the site actually uses.", "",
          "## Source register vs what the site does (generated)", "",
          f"- The register says **not used in analysis**, but the site uses or builds from the files: {len(disagree_up)} entries.",
          f"- The register says **used in analysis**, but no page or build script reads the entry's own hosted copies: {len(disagree_down)} entries"
          + (": " + ", ".join(e["id"] for e in disagree_down) if disagree_down else "") + ". "
          "This is a lead, not a defect: the code the register names (`registerAnalysisBy` in the JSON) may read another copy of the same data. "
          "Check that code before treating any of these as unused.", "",
          "| What the site does with the entry's files | Entries |", "|---|---|"]
    for k, v in collections.Counter(e["site"] for e in reg_recs).most_common(): L.append(f"| {k} | {v} |")
    L += ["", "Per-entry detail: `registerVsSite` in `docs/site-inventory.json`.", "",
          "## Section pages and tools (generated)", "", "| Page | Kind | Title | Data files read |", "|---|---|---|---|"]
    for p in page_recs:
        if p["kind"] != "department profile":
            L.append(f"| `{p['path']}` | {p['kind']} | {p['title'][:70].replace('|', '/')} | {len(p['data'])} |")
    L += ["", f"Department profiles: {kinds.get('department profile', 0)} pages built by `scripts/build-department-pages.py`; "
          "listed individually in `docs/site-inventory.json`.", "",
          "## Data files by folder (generated)", "",
          "| Folder | Files | Used by the site | Feeds a build script | Unclear (same file name) | Offered for download only | Held for fetching or checks | Not referenced |", "|---|---|---|---|---|---|---|---|"]
    by_dir = collections.defaultdict(collections.Counter)
    for d in data_recs:
        parts = d["path"].split("/"); by_dir["/".join(parts[:2]) if len(parts) > 2 else parts[0]][d["state"]] += 1
    for k in sorted(by_dir):
        c = by_dir[k]
        L.append(f"| `{k}` | {sum(c.values())} | {c['used by the site']} | {c['feeds a build script']} | {c['unclear: a build script names a file of the same name']} | {c['offered for download only']} | {c['held for fetching or checks']} | {c['not referenced anywhere']} |")
    L += ["", "\"Not referenced\" means no page, shared script, build script or workflow names the file or its folder. That is",
          "a lead, not a verdict: check the file before treating it as unused.", "",
          "## Workflows (generated)", "", "| Workflow | Started by |", "|---|---|"]
    for w in wf_recs: L.append(f"| `{w['path']}` {w['name']} | {', '.join(w['triggers'])} |")
    new_md = "\n".join(L) + "\n"

    if check:
        stale = [p.name for p, new in ((OUT_JSON, new_json), (OUT_MD, new_md)) if not p.exists() or p.read_text(encoding="utf-8") != new]
        if stale: print("Out of date:", ", ".join(stale), "- run python3 scripts/build-site-inventory.py"); return 1
        print("Site inventory is up to date."); return 0
    OUT_JSON.write_text(new_json, encoding="utf-8"); OUT_MD.write_text(new_md, encoding="utf-8")
    print(json.dumps(inv["totals"], indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main("--check" in sys.argv))
