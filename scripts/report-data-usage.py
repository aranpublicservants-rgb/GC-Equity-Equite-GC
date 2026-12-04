#!/usr/bin/env python3
"""Report what the site does with every data file, and compare it with the source register's flags.

Supports the shared inventory in docs/project-inventory/ (maintained with the other session; read its README and
work queue before proposing work).  Generated from git-tracked files, read-only on everything else:
  * every page: title, kind, the scripts it loads and the data files it or its scripts read;
  * every data file under data/, assets/ and section data folders: used by the site, feeds a build script, offered
    for download only, held for fetching or checks, or not referenced, with the pages and scripts involved;
  * every workflow and what starts it;
  * the source register's "used in analysis" flag against what the site actually does with each entry's files.
Writes docs/project-inventory/data-usage.json and data-usage.md.  --check fails if they are out of date.
"""
import collections, html, json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "docs/project-inventory/data-usage.json"
OUT_MD = ROOT / "docs/project-inventory/data-usage.md"
# Pages and scripts whose job is to list or offer files for download (catalogues, source tables, register copies).
# A file used only by these is "offered for download only", not analysed or displayed.
LISTING_PAGES = {"register-copies.html", "data-catalogue.html", "sources.html", "source-table.html", "source-access.html",
                 "workbook-browser.html", "survey-file-browser.html", "fswep-browser.html", "data-coverage.html", "website-directory/index.html",
                 "reports.html"}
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
    listed, listed_by = set(), {}
    for d in sorted({k for k, v in used_by_page.items() if v - LISTING_PAGES} | shared_refs):
        if d.endswith(".json") and d in fileset and (ROOT / d).stat().st_size < 5_000_000:
            base = str(pathlib.PurePosixPath(d).parent)
            for t in set(re.findall(r'"([^"\\]{1,200})"', text(d))):
                for cand in (t, pathlib.PurePosixPath(t).name):
                    r = resolve(base, cand, fileset)
                    if r: listed.add(r); listed_by.setdefault(r, d)

    # Build scripts that turn source files into what pages show (not fetchers, checkers or listings).  They often
    # name a source by its published file name only, with the folder passed on the command line.
    UTILITY = re.compile(r"scripts/(fetch|archive|update-data-checksums|check|verify|classify|reconcile|build-register|"
                         r"build-data-coverage|report-data-usage|scan-project-inventory|inventory|recover|partition|import|restore|add-register|probe|"
                         r"audit|build-added-sources|build-assistant-catalogue|update-|apply-)")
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
        direct_files = {s for s in used_by_script.get(d, ()) if s in build_text}
        folder_only = sorted({s for s in via_dir if s in build_text} - direct_files)
        feeds = sorted(direct_files | (by_name if names[bare] == 1 else set()))
        state = ("used by the site" if analysis_pages or d in shared_refs else
                 "feeds a build script" if feeds else
                 "in a catalogue or folder the site reads" if d in listed or parent in site_dirs else
                 "in a folder a build script reads" if folder_only else
                 "unclear: a build script names a file of the same name" if ambiguous else
                 "offered for download only" if used_by_page.get(d) else
                 "held for fetching or checks" if used_by_script.get(d) or via_dir else "not referenced anywhere")
        how = ([f"page:{p}" for p in sorted(analysis_pages)][:3] + (["site script names the file"] if d in shared_refs else []) +
               ([f"listed in {listed_by[d]}"] if d in listed else []) + (["in a folder a site script loads by name"] if parent in site_dirs else []) +
               ([f"build script: {f}" for f in feeds][:3]) + ([f"folder read by {f}" for f in folder_only][:2]))
        data_recs.append({"path": d, "state": state, "how": how, "pages": sorted(used_by_page.get(d, ()))[:20],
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

    partition_readers = {s: text(s) for s in build_scripts + site_js if "pses-20" in text(s)}
    # Register entries: what the site actually does with each entry's hosted files, against the register's flags.
    RANK = ["used by the site", "feeds a build script", "in a catalogue or folder the site reads", "in a folder a build script reads",
            "unclear: a build script names a file of the same name",
            "offered for download only", "held for fetching or checks", "not referenced anywhere", "not a tracked data file"]
    by_path = {d["path"]: d["state"] for d in data_recs}
    how_by_path = {d["path"]: d["how"] for d in data_recs}
    reg_recs = []
    for r in rows:
        states = []
        for h in r.get("hosted", []):
            if h.startswith("pses-data:"):
                # Partitions on the pses-data branch are read by collection and folder name, e.g. ('pses-2020',
                # 'subset-3-sous-ensemble-3') or "pses-2024/" + dir: both names must appear in the same script.
                parts = h.split(":", 1)[1].split("/")
                coll, folder = (parts[1], parts[2]) if len(parts) >= 3 else (None, None)
                hit = coll and any(coll in t and folder in t for t in partition_readers.values())
                states.append("feeds a build script" if hit else "large file on the pses-data branch")
            else:
                states.append(by_path.get(h, "not a tracked data file"))
        best = min(states, key=lambda x: RANK.index(x) if x in RANK else len(RANK)) if states else "no hosted copy"
        hows = sorted({h for p in r.get("hosted", []) for h in how_by_path.get(p, [])})
        reg_recs.append({"id": r["id"], "name": r.get("name", ""), "registerAnalysis": bool(r.get("analysis")), "how": hows[:6],
                         "registerSearchable": bool(r.get("searchable")), "site": best,
                         **({"registerAnalysisBy": r.get("analysis")} if r.get("analysis") else {}),
                         **({"reviewed": r["analysisReview"]} if r.get("analysisReview") else {})})
    disagree_up = [e for e in reg_recs if not e["registerAnalysis"] and e["site"] in RANK[:2] and not e.get("reviewed")]
    disagree_down = [e for e in reg_recs if e["registerAnalysis"] and e["site"] not in RANK[:2] and not e.get("reviewed")]
    reviewed = [e for e in reg_recs if e.get("reviewed")]

    kinds = collections.Counter(p["kind"] for p in page_recs)
    states = collections.Counter(d["state"] for d in data_recs)
    inv = {"generatedFrom": "git-tracked files; run python3 scripts/report-data-usage.py",
           "totals": {"pages": dict(kinds), "dataFiles": dict(states), "workflows": len(wf_recs), "register": register},
           "registerVsSite": {"registerSaysUnusedButSiteUses": [e["id"] for e in disagree_up],
                              "registerSaysUsedButSiteDoesNot": [e["id"] for e in disagree_down], "entries": reg_recs},
           "pages": page_recs, "data": data_recs, "workflows": wf_recs}
    new_json = json.dumps(inv, indent=1, ensure_ascii=False) + "\n"

    # Markdown
    L = ["# Data usage: what the site does with each data file", "",
         "Generated by `scripts/report-data-usage.py` from git-tracked files; supports the shared inventory in",
         "`docs/project-inventory/` (read its README and work queue first). It answers, file by file, whether a page or",
         "site script uses the file, a build script turns it into something a page shows, it is only offered for download,",
         "or it is only held for fetching and checks. Static evidence only: no browser run, no judgement of value.", ""]
    L += ["## Totals", "",
          f"- Pages: {sum(kinds.values())} ({', '.join(f'{v} {k}' for k, v in kinds.most_common())}).",
          f"- Data files: {sum(states.values())} ({', '.join(f'{v} {k}' for k, v in states.most_common())}).",
          f"- GitHub Actions workflows: {len(wf_recs)}.",
          f"- Source register ({register['asOf']}): {register['eligible']} eligible entries; {register['hosted']} hosted, "
          f"{register['searchable']} searchable, {register['analysis']} used in analysis, {register['verified']} fully verified. "
          "\"Searchable\" and \"used in analysis\" are narrow technical flags (in the assistant catalogue; named by a build script); "
          "the per-file table below is the better guide to what the site actually uses.", "",
          "## Source register vs what the site does ", "",
          f"- The register says **not used in analysis**, but the site uses or builds from the files: {len(disagree_up)} entries.",
          f"- The register says **used in analysis**, but no page or build script reads the entry's own hosted copies: {len(disagree_down)} entries"
          + (": " + ", ".join(e["id"] for e in disagree_down) if disagree_down else "") + ". "
          "This is a lead, not a defect: the code the register names (`registerAnalysisBy` in the JSON) may read another copy of the same data. "
          "Check that code before treating any of these as unused.",
          f"- Reviewed by reading the code (`data/register-analysis-review-*.json`, applied by the register): {len(reviewed)} entries, "
          f"{sum(e['reviewed'] == 'used' for e in reviewed)} used and {sum(e['reviewed'] == 'not used' for e in reviewed)} not used. These are not listed as leads.", "",
          "| What the site does with the entry's files | Entries |", "|---|---|"]
    for k, v in collections.Counter(e["site"] for e in reg_recs).most_common(): L.append(f"| {k} | {v} |")
    L += ["", "Per-entry detail: `registerVsSite` in `docs/project-inventory/data-usage.json`.", "",
          "## Section pages and tools ", "", "| Page | Kind | Title | Data files read |", "|---|---|---|---|"]
    for p in page_recs:
        if p["kind"] != "department profile":
            L.append(f"| `{p['path']}` | {p['kind']} | {p['title'][:70].replace('|', '/')} | {len(p['data'])} |")
    L += ["", f"Department profiles: {kinds.get('department profile', 0)} pages built by `scripts/build-department-pages.py`; "
          "listed individually in `docs/project-inventory/data-usage.json`.", "",
          "## Data files by folder ", "",
          "| Folder | Files | Used by the site | Feeds a build script | Unclear (same file name) | Offered for download only | Held for fetching or checks | Not referenced |", "|---|---|---|---|---|---|---|---|"]
    by_dir = collections.defaultdict(collections.Counter)
    for d in data_recs:
        parts = d["path"].split("/"); by_dir["/".join(parts[:2]) if len(parts) > 2 else parts[0]][d["state"]] += 1
    for k in sorted(by_dir):
        c = by_dir[k]
        L.append(f"| `{k}` | {sum(c.values())} | {c['used by the site']} | {c['feeds a build script']} | {c['unclear: a build script names a file of the same name']} | {c['offered for download only']} | {c['held for fetching or checks']} | {c['not referenced anywhere']} |")
    L += ["", "\"Not referenced\" means no page, shared script, build script or workflow names the file or its folder. That is",
          "a lead, not a verdict: check the file before treating it as unused.", "",
          "## Workflows ", "", "| Workflow | Started by |", "|---|---|"]
    for w in wf_recs: L.append(f"| `{w['path']}` {w['name']} | {', '.join(w['triggers'])} |")
    new_md = "\n".join(L) + "\n"

    if check:
        stale = [p.name for p, new in ((OUT_JSON, new_json), (OUT_MD, new_md)) if not p.exists() or p.read_text(encoding="utf-8") != new]
        if stale: print("Out of date:", ", ".join(stale), "- run python3 scripts/report-data-usage.py"); return 1
        print("Data-usage report is up to date."); return 0
    OUT_JSON.write_text(new_json, encoding="utf-8"); OUT_MD.write_text(new_md, encoding="utf-8")
    print(json.dumps(inv["totals"], indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main("--check" in sys.argv))
