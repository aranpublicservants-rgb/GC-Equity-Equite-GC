#!/usr/bin/env python3
"""Build the source-to-page register: where each eligible source is shown.

Reads the source register (data/source-register-status.json), the shared view
summaries (data/view-summaries.json), the department index
(data/waves-dept-index.json), every public HTML page and the scripts and JSON
files those pages load. Writes:

  data/source-page-coverage.json  one record per eligible or excluded source
  data/source-page-coverage.csv   one row per source and page relationship

Relationship statuses, strongest first:
  Integrated            shown in a shared table or chart (explicit mount,
                        placement block, or department profile auto-mount)
  Integrated (dedicated) a page-specific script reads the hosted file, or reads
                        a derived JSON file that names the source ID. Detected
                        from code, so it is a code-level finding.
  Download only         the page links to a hosted file of the source
  Citation only         the page names the source ID or links its publisher URL
A source with none of these is "Not integrated". Excluded register rows and
documented holds (data/source-page-holds.json) are "Held or excluded".
A source link alone is never counted as integrated.

Run with --check to fail when the committed files are out of date.
"""
import csv
import hashlib
import io
import json
import re
import runpy
import sys
import unicodedata
from functools import lru_cache
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
REGISTER = ROOT / "data/source-register-status.json"
SUMMARIES = ROOT / "data/view-summaries.json"
DEPT_INDEX = ROOT / "data/waves-dept-index.json"
DEPT_PAGES = ROOT / "assets/department-pages.json"
HOLDS = ROOT / "data/source-page-holds.json"
OUT_JSON = ROOT / "data/source-page-coverage.json"
OUT_CSV = ROOT / "data/source-page-coverage.csv"

# Files that only list sources (catalogs, registers, indexes) do not show the
# data itself, so a page that loads them is not counted as integrating every
# source they name.
CATALOG_MIN_IDS = 40
NOT_READERS = {
    "data/source-register-status.json",
    "data/view-summaries.json",
    "data/pses-2022-23/workload-organization-routing.json",
    "data/waves-dept-index.json",
    "assets/department-pages.json",
    "data/source-page-coverage.json",
    "data/placements-applied.json",
    # Shared script also loads on other sites that do not mount the 2023 view.
    "data/snps-2023-subgroup-barriers.json",
    # Search indexes and download catalogs list sources without showing values.
    "assets/local-search-pages.json",
    "assets/semantic-vectors.json",
    "assets/restored-datasets.json",
}
NOT_READER_PATTERNS = (re.compile(r"(^|/)manifest[^/]*\.json$"), re.compile(r"(^|/)csv-header-review[^/]*\.json$"))

STATUS_ORDER = ["Integrated", "Integrated (dedicated)", "Download only", "Citation only"]
ID_RE = re.compile(r"\bGC-\d{4}\b")
DATA_REF_RE = re.compile(r"(?<![\w/])(?:\.\./)*((?:data|assets)/[A-Za-z0-9_./%-]+\.(?:json|csv|tsv|xlsx|gz))")
JS_REF_RE = re.compile(r"([A-Za-z0-9_./-]+\.js)(?:\?[^\"'`\s)]*)?")
SCRIPT_SRC_RE = re.compile(r"<script\b[^>]*\bsrc=\"([^\"]+)\"", re.I)
HREF_RE = re.compile(r"\bhref=\"([^\"]+)\"", re.I)
TAG_RE = re.compile(r"<[^>]*\bdata-gce-wave=\"([^\"]*)\"[^>]*>", re.I)
VIEWS_ATTR_RE = re.compile(r"\bdata-gce-views=\"([^\"]*)\"", re.I)


def norm_org(s):
    s = unicodedata.normalize("NFD", str(s or ""))
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]", "", s.lower())


def rel(p):
    return p.relative_to(ROOT).as_posix()


def resolve(page_rel, target):
    """Resolve a link or script path on a page to a repo-relative path."""
    target = unquote(target.split("#")[0].split("?")[0])
    if not target or re.match(r"^[a-z]+:", target) or target.startswith("//"):
        return None
    if target.startswith("/"):
        parts = target.lstrip("/").split("/")
        if parts and parts[0].lower() == "gc-equity-equite-gc":
            parts = parts[1:]
        return "/".join(parts)
    base = Path(page_rel).parent
    parts = []
    for seg in (base / target).as_posix().split("/"):
        if seg in ("", "."):
            continue
        if seg == "..":
            if parts:
                parts.pop()
            continue
        parts.append(seg)
    return "/".join(parts)


def public_pages():
    pages = []
    for p in sorted(ROOT.rglob("*.html")):
        r = rel(p)
        if r.startswith(("data/", "node_modules/", ".git/", "scripts/", "tests/")):
            continue
        pages.append(r)
    return pages


def load_summaries():
    reg = json.loads(SUMMARIES.read_text(encoding="utf-8"))["summaries"]
    out = {}
    for key, path in reg.items():
        views = json.loads((ROOT / path).read_text(encoding="utf-8")).get("views", {})
        out[key] = {"path": path, "views": {vid: v.get("sourceIds") or [] for vid, v in views.items()}}
    return out


WORKLOAD_ROUTE_REL = "data/pses-2022-23/workload-organization-routing.json"
WORKLOAD_VALUE_REL = "data/pses-2022-23/workload-comparisons.json"


def workload_profile_mounts():
    """Count only actual canonical GC-0053 profile mounts, never every loader."""
    route_bytes = (ROOT / WORKLOAD_ROUTE_REL).read_bytes()
    route = json.loads(route_bytes)
    value_bytes = (ROOT / WORKLOAD_VALUE_REL).read_bytes()
    value = json.loads(value_bytes)
    depth = (ROOT / "assets/department-depth.js").read_text(encoding="utf-8")
    page_loader = (ROOT / "assets/department-page.js").read_text(encoding="utf-8")
    reader = (ROOT / "public-service-employee-survey/gc-workload-comparisons.js").read_text(encoding="utf-8")
    if not (hashlib.sha256(route_bytes).hexdigest() in depth and
            WORKLOAD_ROUTE_REL in depth and "gc-workload-comparisons.js" in depth and
            WORKLOAD_VALUE_REL in reader and hashlib.sha256(value_bytes).hexdigest() in reader and
            "mountDepartmentWorkload" in reader):
        raise ValueError("GC-0053 canonical route or reader identity has changed")
    if any(d.get("source") != "GC-0053" or d.get("surveyPeriod") != "2022-23"
           for d in (route, value)):
        raise ValueError("GC-0053 has an unexpected source or period")
    route_map = route["byPath"]
    source_rows = value["rows"]
    roster = {r["organizationCode"]: r for r in source_rows}
    if len(roster) != len(source_rows) or len(set(route_map.values())) != len(route_map):
        raise ValueError("GC-0053 repeats a publisher or canonical route assignment")
    norm = lambda x: unicodedata.normalize("NFC", x).replace("’", "'").replace("‘", "'").replace("\u00a0", " ").strip().casefold()
    profiles = json.loads(DEPT_PAGES.read_text(encoding="utf-8"))["organizations"]
    canonical = {o["path"]: o for o in profiles}
    crosswalk = json.loads((ROOT / "data/department-identity-crosswalk.json").read_text(encoding="utf-8"))["organizations"]
    out = set()
    for path, code in route_map.items():
        if not re.fullmatch(r"[a-z0-9-]+/", path) or path not in canonical or type(code) is not int or code <= 0 or code not in roster:
            raise ValueError(f"GC-0053 route has no canonical publisher row: {path}")
        row, org = roster[code], canonical[path]
        name_en, name_fr = map(norm, row["organizationName"])
        exact = (name_en, name_fr) == (norm(org["en"]), norm(org["fr"]))
        # CSE's explicit existing published PSES name is supported by the crosswalk.
        cse = (code == 89 and org["id"] == "communications-security-establishment" and
               sum(x["en"] == org["en"] and norm(x["fr"]) == name_fr and
                   name_en in map(norm, x.get("sources", {}).get("psesDetailed", []))
                   for x in crosswalk) == 1)
        if not (exact or cse) or any(row[q]["pubLevel1id"] != str(code) for q in ("Q17", "Q72b")):
            raise ValueError(f"GC-0053 publisher identity does not match {path}")
        filename = path + "index.html"
        html = (ROOT / filename).read_text(encoding="utf-8")
        includes = {resolve(filename, s) for s in SCRIPT_SRC_RE.findall(html)}
        if not ("assets/department-depth.js" in includes or
                ("assets/department-page.js" in includes and "department-depth.js" in page_loader)):
            raise ValueError(f"GC-0053 profile loader not found: {filename}")
        for heading in ("experience", "experience-fr"):
            if len(re.findall(r'<h2\b[^>]*\bid="' + heading + '"[^>]*>', html, re.I)) != 1:
                raise ValueError(f"GC-0053 expected one {heading} section heading: {filename}")
        out.add(filename)
    return out


def dept_auto_views():
    """Map department profile page to the shared views auto-mounted there."""
    reg = json.loads(DEPT_PAGES.read_text(encoding="utf-8"))
    idx = json.loads(DEPT_INDEX.read_text(encoding="utf-8")).get("orgs", {})
    out = {}
    for org in reg.get("organizations", []):
        aliases = [org.get("en"), org.get("fr"), *(org.get("aliases") or [])]
        if org.get("id") == "dnd":
            aliases += ["National Defence (Public service employees)", "Department of National Defence"]
        if org.get("id") == "elections-canada":
            aliases.append("Office of the Chief Electoral Officer")
        keys = {norm_org(a) for a in aliases if a}
        refs = []
        for k in sorted(keys):
            for ref in idx.get(k, []):
                if tuple(ref) not in refs:
                    refs.append(tuple(ref))
        if refs:
            out[(org.get("path") or "").rstrip("/") + "/index.html"] = refs
    return out


class Reader:
    """Follows scripts and JSON files a page loads, with caching."""

    def __init__(self, summary_paths):
        self.summary_paths = set(summary_paths)
        self.js_cache = {}
        self.json_cache = {}
        self.js_files = {rel(p) for p in ROOT.rglob("*.js") if ".git/" not in rel(p) and "node_modules" not in rel(p)}
        self.js_by_name = {}
        for f in self.js_files:
            self.js_by_name.setdefault(Path(f).name, []).append(f)

    def js_refs(self, js_rel, depth=0):
        """Data files read by a script and by scripts it loads."""
        if js_rel in self.js_cache:
            return self.js_cache[js_rel]
        self.js_cache[js_rel] = set()
        p = ROOT / js_rel
        if not p.is_file() or depth > 4:
            return set()
        text = p.read_text(encoding="utf-8", errors="ignore")
        data = {m.group(1).replace("%20", " ") for m in DATA_REF_RE.finditer(text)}
        for m in JS_REF_RE.finditer(text):
            name = Path(m.group(1)).name
            for cand in self.js_by_name.get(name, []):
                if cand != js_rel and (cand.startswith("assets/") or "/" not in cand):
                    data |= self.js_refs(cand, depth + 1)
        self.js_cache[js_rel] = data
        return data

    def json_sources(self, data_rel, hosted_index):
        """Source IDs named by a derived data file, or None for a catalog."""
        if data_rel in self.json_cache:
            return self.json_cache[data_rel]
        ids = set()
        if data_rel in hosted_index:
            ids |= hosted_index[data_rel]
        p = ROOT / data_rel
        if p.is_file() and p.suffix in (".json", ".csv", ".tsv") and data_rel not in NOT_READERS and not any(rx.search(data_rel) for rx in NOT_READER_PATTERNS) and data_rel not in self.summary_paths:
            text = p.read_text(encoding="utf-8", errors="ignore")
            named = set(ID_RE.findall(text))
            for h, sids in hosted_index.items():
                if h in text:
                    named |= sids
            if len(named) >= CATALOG_MIN_IDS:
                self.json_cache[data_rel] = None
                return None
            ids |= named
        self.json_cache[data_rel] = ids
        return ids


# The named inline views show derived data even without a separate reader file.
# Require both localized static sections, or a shared section with its model.
BARRIER_DEDICATED_READERS = (
    ("GC-0067", "pses-2024-gc-0067-age-experiences.csv",
     ("en-pses-age", "fr-pses-age"), None),
    ("GC-0069", "pses-2024-gc-0069-occupation/occupation-barriers.csv",
     ("en-occupational-barriers", "fr-occupational-barriers"), None),
    ("GC-0069", "pses-2024-gc-0069-occupation/occupation-barriers-additional.csv",
     ("en-occupational-barriers", "fr-occupational-barriers"), None),
    ("GC-0071", "pses-2024-gc-0071-work-arrangement-discrimination.csv",
     ("en-pses-work-arrangements", "fr-pses-work-arrangements"), None),
    ("GC-0072", "pses-2024-gc-0072-meeting-language-choice.csv",
     ("en-pses-meeting-language", "fr-pses-meeting-language"), None),
    ("GC-0072", "pses-2024-gc-0072-q42-position-language.csv",
     ("en-pses-recourse-by-position-language", "fr-pses-recourse-by-position-language"), None),
    ("GC-0072", "pses-2024-gc-0072-public-service-roles.csv",
     ("public-service-roles-and-speaking-up",), "gc-0072-public-service-roles.js"),
)


def named_region_markup(text, anchor):
    """Return the named block without scanning into a neighboring table."""
    start = re.search(
        rf'<(div|section)\b[^>]*\bid="{re.escape(anchor)}"[^>]*>',
        text, re.I,
    )
    if not start:
        return None
    tag = start.group(1).lower()
    depth = 1
    for token in re.finditer(rf'</?{tag}\b[^>]*>', text[start.end():], re.I):
        depth += -1 if token.group().startswith("</") else 1
        if depth == 0:
            return text[start.end():start.end() + token.start()]
    return None


def barrier_dedicated_evidence(page, text):
    if page != "barrier-comparisons/index.html":
        return
    for sid, filename, anchors, script in BARRIER_DEDICATED_READERS:
        href = re.escape("../data/" + filename)
        for anchor in anchors:
            section_body = named_region_markup(text, anchor)
            if section_body is None:
                break
            linked = re.search(rf'<a\b[^>]*\bhref="{href}"[^>]*>', section_body, re.I)
            if not linked:
                break
            if not script and not re.search(r'<table\b', section_body, re.I):
                break
            if script and (
                'id="service-roles-body"' not in section_body
                or not re.search(r'<script\b[^>]*\bid="service-roles-data"', text, re.I)
                or not re.search(rf'<script\b[^>]*\bsrc="[^"]*/{re.escape(script)}(?:\?[^"]*)?"', text, re.I)
            ):
                break
        else:
            yield sid, "data/" + filename


# Compact, checked witnesses for two existing 2024 PSES readers. The publisher
# shards are not read here; unrelated reader pages are not candidates.
PSES_NAMED_READERS = {
    "isc/black-employees/index.html": {
        "id": "GC-0077", "anchor": "matched-workplace-comparisons",
        "mount": r'<div\b[^>]*\bdata-mwc-output(?=[\s=>])',
        "src": "matched-comparisons.js",
        "script": "isc/black-employees/matched-comparisons.js",
        "source": "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/EEINFODV.csv",
        "hosted": "pses-data:pses/pses-2024/EEINFODV",
        "tokens": (
            "'GC-0077': ['7f625e97-9d02-4c12-a756-1ddebb50e69f', 'fa2dc381-0d55-44d8-8d1d-3fb2f7f2b9f8'",
            "sourceId !== config.sourceId", "baseStatus !== config.baseStatus",
            "fetch(new URL('../data/isc-black-matched-comparisons.json?",
            "download(active,selected)", "response.json()",
        ),
        "inputs": {
            "isc/data/isc-black-matched-comparisons.json":
                "8b43f2bc8cc7ee36934f024bb5562b5f72b36f2ea069d1233d6e798847a1a018",
        },
    },
    "branch-equity.html": {
        "id": "GC-0078", "anchor": "branch-survey",
        "mount": r'<div\b[^>]*\bid="branch-survey-tool"',
        "src": "assets/branch-survey-themes.js",
        "script": "assets/branch-survey-themes.js",
        "source": "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-2024/EELEVEL2ID.csv",
        "hosted": "pses-data:pses/pses-2024/EELEVEL2ID",
        "tokens": (
            'document.getElementById("branch-survey-tool")',
            'req("assets/department-branch-index.json")',
            'req("assets/department-branch-definitions.json")',
            'req("data/pses-2024-branches/"+org.id+".json.gz",controller.signal)',
            'download("branch-"+state.org+"-"+q.id',
            'a.download=name+"-"+t("en","fr")+".csv"',
        ),
        "inputs": {
            "assets/department-branch-definitions.json":
                "1703bc9fff9286fcbe1f26eb34511e4a820303ad894406e391efa1c1ae65a0e0",
            "assets/department-branch-index.json":
                "137aec9804ddc9fda5cdd4d7a5b8a27c410048b18fa95e2426866dfebdba1bbd",
            "data/pses-2024-branches/17.json.gz":
                "adb11061e1e15232cc961d2a6c12857d83d51dd9e49039b62e71b8d3266ad687",
        },
    },
}


def pses_named_evidence(page, text, sources_by_id):
    spec = PSES_NAMED_READERS.get(page)
    if spec is None:
        return ()
    sid = spec["id"]

    def unverified(reason):
        print(f"{sid} {page}: named reader not counted ({reason}); "
              "existing catalogue checks still apply", file=sys.stderr)
        return ()

    record = sources_by_id.get(sid, {})
    if (record.get("source") != spec["source"] or record.get("approved") is not True
            or record.get("verified") != "partition-manifest-hash" or record.get("excluded")
            or spec["hosted"] not in (record.get("hosted") or ())):
        return unverified("publisher source or verified register scope changed")
    markup = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    block = named_region_markup(markup, spec["anchor"])
    if block is None or not re.search(spec["mount"], block):
        return unverified("named section or reader mount missing")
    if not re.search(rf'<script\b[^>]*\bsrc="{re.escape(spec["src"])}(?:\?[^"]*)?"', markup):
        return unverified("dedicated reader not included")
    try:
        reader = (ROOT / spec["script"]).read_text(encoding="utf-8")
        if not all(token in reader for token in spec["tokens"]):
            return unverified("reader data or scoped CSV path changed")
        for path, digest in spec["inputs"].items():
            if hashlib.sha256((ROOT / path).read_bytes()).hexdigest() != digest:
                return unverified(f"derived witness changed: {path}")
    except (OSError, UnicodeError) as exc:
        return unverified(f"reader or derived witness unavailable: {getattr(exc, 'filename', None) or 'invalid UTF-8'}")
    return tuple((sid, path) for path in spec["inputs"])


def pses_gc0057_grade_evidence(page, text, sources_by_id, holds):
    """Witness only the named ISC 2020 Q01 grade cohort; no network or bulk import."""
    if page != "public-service-employee-survey/index.html":
        return ()
    sid = "GC-0057"
    anchor = "pses-2020-isc-equipment-by-grade"
    script = "assets/pses-gc0057-isc-grade.js"
    directory = "pses-2022-2023/Subset-204-20--202022_2023-20PSES-20open-20dataset-20historical-20--20with-20labels_Sous-ensemble-204-20--20Ensemble-20de-20donn-C3-A9es-20ouvertes-20historique-20du-20SAFF-20de-202022_23"
    source = "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-2022-23/Subset%204%20-%202022_2023%20PSES%20open%20dataset%20historical%20-%20with%20labels_Sous-ensemble%204%20-%20Ensemble%20de%20donn%C3%A9es%20ouvertes%20historique%20du%20SAFF%20de%202022_23.csv"
    raw = "https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/"
    commit = "4fb600a96c8985976cb3630b7fc86be3ed9ece2e"
    filename = "17-01.csv.gz"
    digest = "26782b1e4f751303956bd4fed30da08b8ed7e39171da80195a13ab8a06d85167"
    raw_part = f"{raw}{commit}/pses/{directory}/{filename}"

    def unverified(reason):
        print(f"{sid} {page}: named reader not counted ({reason})", file=sys.stderr)
        return ()

    record = sources_by_id.get(sid, {})
    if (sid in holds or record.get("excluded") or record.get("approved") is not True
            or record.get("inventoryStatus") == "held" or record.get("period") != "2022-23"
            or record.get("publisher") != "Treasury Board of Canada Secretariat"
            or record.get("source") != source or record.get("verified") != "partition-manifest-hash"
            or f"pses-data:pses/{directory}" not in (record.get("hosted") or ())):
        return unverified("publisher source or approved register scope changed")

    markup = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    if len(re.findall(rf'<section\b[^>]*\sid="{anchor}"(?=[\s>])', markup)) != 1:
        return unverified("missing or duplicate named section")
    block = named_region_markup(markup, anchor)
    if (block is None or f'href="{source}"' not in block
            or not re.search(r'<button\b[^>]*\sdata-isc-grade-load(?=[\s>])', block)
            or not re.search(r'<p\b[^>]*\sdata-isc-grade-status(?=[\s>])', block)
            or not re.search(r'<div\b[^>]*\sdata-isc-grade-results(?=[\s>])', block)
            or not re.search(r'<script\s+src="\.\./assets/pses-gc0057-isc-grade\.js"\s+defer\s*>', block)):
        return unverified("named reader not active in the publisher-linked section")
    try:
        reader_bytes = (ROOT / script).read_bytes()
        if hashlib.sha256(reader_bytes).hexdigest() != "b0d99fbd309b4ecbad3160d8d35b84bff4f0bc13042bbe5d325931a8873c4654":
            return unverified("reviewed reader scope changed")
        reader = reader_bytes.decode("utf-8")
        if f"const PART='{raw_part}';" not in reader or f"const SIZE=953849, HASH='{digest}';" not in reader:
            return unverified("immutable partition reference, size or hash changed")
        manifest = json.loads((ROOT / "data/pses-large-manifest.json").read_text(encoding="utf-8"))
        archives = [src for dataset in manifest["datasets"] if dataset["folder"] == "pses-2022-2023"
                    for src in dataset["sources"] if src["directory"] == directory and src["url"] == source]
        if len(archives) != 1 or archives[0]["bytes"] != 1635997249:
            return unverified("publisher archive manifest entry changed")
        parts = [part for part in archives[0]["parts"] if part["file"] == filename]
        if len(parts) != 1 or (parts[0]["rows"], parts[0]["bytes"], parts[0]["sha256"]) != (75424, 953849, digest):
            return unverified("partition manifest witness changed")
    except (OSError, ValueError, KeyError, TypeError):
        return unverified("reader or manifest unavailable")
    return ((sid, f"{script} (ISC 2020 Q01 occupational grades; {filename} @ {commit})"),)


def pses_gc0054_career_evidence(page, text, sources_by_id, holds):
    if page != "public-service-employee-survey/index.html":
        return ()
    sid = "GC-0054"
    record = sources_by_id.get(sid, {})
    source = "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-2022-23/Subset%202%20-%202022_2023%20PSES%20open%20dataset%20-%20with%20labels_Sous-ensemble%202%20-%20Ensemble%20de%20donn%C3%A9es%20ouvertes%20du%20SAFF%20de%202022_23.csv"
    directory = "pses-2022-2023/Subset-202-20--202022_2023-20PSES-20open-20dataset-20--20with-20labels_Sous-ensemble-202-20--20Ensemble-20de-20donn-C3-A9es-20ouvertes-20du-20SAFF-20de-202022_23"
    if (sid in holds or record.get("excluded") or record.get("approved") is not True
            or record.get("inventoryStatus") == "held" or record.get("period") != "2022-23"
            or record.get("verified") != "partition-manifest-hash"
            or record.get("publisher") != "Treasury Board of Canada Secretariat" or record.get("source") != source
            or f"pses-data:pses/{directory}" not in (record.get("hosted") or ())):
        return ()
    anchor = "pses-2022-isc-career-by-service"
    script = "assets/pses-gc0054-isc-career-tenure.js"
    markup = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    block = named_region_markup(markup, anchor)
    if (len(re.findall(rf'<section\b[^>]*\sid="{anchor}"(?=[\s>])', markup)) != 1
            or block is None or f'href="{source}"' not in block
            or not re.search(r'<script\s+src="\.\./assets/pses-gc0054-isc-career-tenure\.js"\s+defer\s*>', block)
            or not all(f"data-tenure-{x}" in block for x in ("load", "compare", "controls", "question", "status", "results"))):
        return ()
    tokens = (
        "const BASE='https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/4fb600a96c8985976cb3630b7fc86be3ed9ece2e/pses/pses-2022-2023/Subset-202-20--202022_2023-20PSES-20open-20dataset-20--20with-20labels_Sous-ensemble-202-20--20Ensemble-20de-20donn-C3-A9es-20ouvertes-20du-20SAFF-20de-202022_23/';",
        "const PARTS={\"isc\":{\"file\":\"17-01.csv.gz\",\"size\":302994,\"digest\":\"b272563f204fdd1028fd6736d6c88200f16cbcbe8f8dd7c0002df2a6e10c5f83\",\"id\":\"17\",\"en\":\"Indigenous Services Canada\",\"fr\":\"Services aux autochtones Canada\"},\"fps\":{\"file\":\"0-01.csv.gz\",\"size\":293435,\"digest\":\"261945aab294208d5c0e0efe0b2184686715f8d13c7668dbae57c200cd773990\",\"id\":\"0\",\"en\":\"Public Service\",\"fr\":\"Fonction publique\"}};",
        "const QUESTIONS={\"Q27\":{\"en\":\"Question 27. I feel that my immediate supervisor supports my career goals.\",\"fr\":\"Question 27. J'estime que mon (ma) superviseur(e) immédiat(e) soutient mes aspirations professionnelles.\"},\"Q42\":{\"en\":\"Question 42. My department or agency does a good job of supporting employee career development.\",\"fr\":\"Question 42. Mon ministère ou organisme met tout en œuvre pour appuyer ses employé(e)s dans leur perfectionnement professionnel.\"},\"Q44\":{\"en\":\"Question 44. I believe I have opportunities for promotion within my department or agency, given my education, skills and experience.\",\"fr\":\"Question 44. J'estime avoir des possibilités d'obtenir une promotion au sein de mon ministère ou organisme, compte tenu de ma scolarité, de mes compétences et de mon expérience.\"}};",
        "const BANDS=[{\"key\":\"D110 = 1\",\"code\":\"1046\",\"en\":\"Less than 3 years in the federal public service\",\"fr\":\"Moins de trois ans à la fonction publique fédérale\"},{\"key\":\"D110 = 2\",\"code\":\"1047\",\"en\":\"3 to 10 years in the federal public service\",\"fr\":\"3 à 10 ans à la fonction publique fédérale\"},{\"key\":\"D110 = 3\",\"code\":\"1048\",\"en\":\"11 to 20 years in the federal public service\",\"fr\":\"11 à 20 ans à la fonction publique fédérale\"},{\"key\":\"D110 = 4\",\"code\":\"1049\",\"en\":\"More than 20 years in the federal public service\",\"fr\":\"Plus de 20 ans à la fonction publique fédérale\"}];",
        "g('SURVEYR')!=='2022'||!question||!band||g('LEVEL1ID')!==spec.id",
        "['LEVEL2ID','LEVEL3ID','LEVEL4ID','LEVEL5ID'].some(k=>g(k)!=='0')",
        "getPartition(compare?PARTS.fps:PARTS.isc)",
        "compareButton.addEventListener('click',()=>activate(true));",
        "n!==spec.size||hex!==spec.digest",
    )
    try:
        reader = (ROOT / script).read_text(encoding="utf-8")
        if not all(token in reader for token in tokens):
            return ()
        manifest = json.loads((ROOT / "data/pses-large-manifest.json").read_text(encoding="utf-8"))
        archives = [src for ds in manifest["datasets"] if ds["folder"] == "pses-2022-2023"
                    for src in ds["sources"] if src["directory"] == directory and src["url"] == source]
        if len(archives) != 1 or archives[0]["bytes"] != 522021910:
            return ()
        receipts = {
            "17-01.csv.gz": (14478, 302994, "b272563f204fdd1028fd6736d6c88200f16cbcbe8f8dd7c0002df2a6e10c5f83"),
            "0-01.csv.gz": (14478, 293435, "261945aab294208d5c0e0efe0b2184686715f8d13c7668dbae57c200cd773990"),
        }
        for member, receipt in receipts.items():
            matches = [part for part in archives[0]["parts"] if part["file"] == member]
            if len(matches) != 1 or tuple(matches[0][k] for k in ("rows", "bytes", "sha256")) != receipt:
                return ()
    except (OSError, ValueError, KeyError, TypeError):
        return ()
    return ((sid, f"{script} (2022 ISC and inclusive public service, Q27/Q42/Q44 by federal tenure; 17-01.csv.gz and 0-01.csv.gz @ 4fb600a96c8985976cb3630b7fc86be3ed9ece2e)"),)


def pses_gc0058_arrangement_evidence(page, text, sources_by_id, holds):
    if page != "public-service-employee-survey/index.html":
        return ()
    sid = "GC-0058"
    anchor = "pses-2022-isc-work-arrangement"
    script = "assets/pses-gc0058-isc-work-arrangement.mjs"
    commit = "4fb600a96c8985976cb3630b7fc86be3ed9ece2e"
    directory = "pses-2022-2023/Subset-205-20--202022_2023-20PSES-20open-20dataset-20--20with-20labels_Sous-ensemble-205-20--20Ensemble-20de-20donn-C3-A9es-20ouvertes-20du-20SAFF-20de-202022_23"
    source = "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-2022-23/Subset%205%20-%202022_2023%20PSES%20open%20dataset%20-%20with%20labels_Sous-ensemble%205%20-%20Ensemble%20de%20donn%C3%A9es%20ouvertes%20du%20SAFF%20de%202022_23.csv"
    digest = "564667a507c6e973097e1efdd98fa0e675e12f517060058e4e30f47533b63dc3"
    record = sources_by_id.get(sid, {})
    if (sid in holds or record.get("excluded") or record.get("approved") is not True
            or record.get("inventoryStatus") == "held" or record.get("period") != "2022-23"
            or record.get("verified") != "partition-manifest-hash"
            or record.get("publisher") != "Treasury Board of Canada Secretariat" or record.get("source") != source
            or f"pses-data:pses/{directory}" not in (record.get("hosted") or ())):
        return ()
    markup = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    block = named_region_markup(markup, anchor)
    if (len(re.findall(rf'<section\b[^>]*\sid="{anchor}"(?=[\s>])', markup)) != 1
            or block is None or f'href="{source}"' not in block
            or not re.search(r'<script\s+type="module"\s+src="\.\./assets/pses-gc0058-isc-work-arrangement\.mjs"\s*>', block)
            or not all(f"data-wa-{name}" in block for name in ("load", "status", "results"))):
        return ()
    try:
        payload = (ROOT / script).read_bytes()
        if hashlib.sha256(payload).hexdigest() != "2fcd4dd242adc32e7ea8f33ba2c6dcb9c42cbfe21d48400edc5c1644065483c9":
            return ()
        reader = payload.decode("utf-8")
        raw = f"https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/{commit}/pses/{directory}/17-01.csv.gz"
        if not all(token in reader for token in
                   (raw, digest, "const bytes=698788", "g('SURVEYR')!=='2022'||g('QUESTION')!=='Q98'")):
            return ()
        manifest = json.loads((ROOT / "data/pses-large-manifest.json").read_text(encoding="utf-8"))
        archives = [x for ds in manifest["datasets"] if ds["folder"] == "pses-2022-2023"
                    for x in ds["sources"] if x["directory"] == directory and x["url"] == source]
        if len(archives) != 1 or archives[0]["bytes"] != 997376725:
            return ()
        parts = [x for x in archives[0]["parts"] if x["file"] == "17-01.csv.gz"]
        if len(parts) != 1 or tuple(parts[0][x] for x in ("rows", "bytes", "sha256")) != (31750, 698788, digest):
            return ()
    except (OSError, ValueError, KeyError, TypeError):
        return ()
    return ((sid, f"{script} (2022 ISC Q98 career concern by work arrangement; 17-01.csv.gz @ {commit})"),)


SNPS_2023_STAFFING_SUBGROUPS = {
    "region2023": ("GC-0127", "da13eb88b53a378dcace546ab441cf9bafb52b1d5a9c4fca74de436f50b38e61"),
    "religion2023": ("GC-0139", "8acfef7da2dcb1eadbc80e44183bfe5786b5c8b955ad73d572e49c7880c97c22"),
    "vmsub2023": ("GC-0140", "33809db95412f1d30e8b5052c91fde71f6fbdfbd5ab927b8aa3d6339e927dffe"),
    "disability2023": ("GC-0142", "d96f1458e045eda0e167fe5390ba28898e67c7312584927f4b5282b5180dffe3"),
}


def snps_2023_staffing_evidence(page, text, sources_by_id):
    """Count the exact historical options on Staffing, not links or other mounts."""
    if page != "staffing.html":
        return ()
    markup = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    tag = re.search(r'<section\b[^>]*\bid="snps-wave1-subgroups"[^>]*>', markup)
    if not tag or named_region_markup(markup, "snps-wave1-subgroups") is None:
        return ()
    views = re.search(r'\bdata-gce-w1-views="([^"]+)"', tag.group())
    if views is None or not re.search(
        r'<script\b[^>]*\bsrc="assets/snps-wave1-subgroups\.js(?:\?[^"]*)?"', markup
    ):
        return ()
    active = set(views.group(1).split(","))
    path = "data/snps-2023-subgroup-barriers.json"
    digest = "e5f888911412dcb370265ceaa38ed5d34bfa642a19e41d9b9694c8f84ab81346"
    try:
        raw = (ROOT / path).read_bytes()
        js = (ROOT / "assets/snps-wave1-subgroups.js").read_text(encoding="utf-8")
        if hashlib.sha256(raw).hexdigest() != digest or not all(
            token in js for token in (path, digest, "function renderHistorical()", "exportData(false)", "exportData(true)")
        ):
            return ()
    except (OSError, UnicodeError):
        return ()
    witnessed = []
    # This is a catalogue identity check, not an analysis of the raw survey.
    # Match structured register fields rather than cite the common landing
    # address as a source for every file in that release.
    for view, (sid, expected_archive) in SNPS_2023_STAFFING_SUBGROUPS.items():
        source = sources_by_id.get(sid, {})
        address = urlsplit(source.get("source") or "")
        archive_ids = {hashlib.sha256(h.encode()).hexdigest() for h in (source.get("hosted") or ())}
        if (view in active and f'{view}: {{ kind: "history",' in js and source.get("approved") is True
                and address.scheme == "https" and address.netloc == "open.canada.ca"
                and address.path.split("/") == ["", "data", "en", "dataset", "88f45a5c-bc57-4483-bc85-2c19bc342039"]
                and not address.query and not address.fragment
                and source.get("verified") == "sha256-recorded-at-download" and not source.get("excluded")
                and expected_archive in archive_ids):
            witnessed.append((sid, path))
    return tuple(witnessed)


# This table is built inline, so it has no reader script for the crawler to find.
WOMEN_EXECUTIVE_ARCHIVE_HASHES = {
    "en": "f65980011853eaef007c555d8edf131c8a5022af7013e5ab6e2426cc19a05e5e",
    "fr": "b42b97fcd6018719196a917c32b7ffa779de8989131098e864c1668dd732a2f4",
}


def women_executive_evidence(page, text):
    if page != "women-femmes/index.html":
        return ()
    block = named_region_markup(text, "women-gc0350-2026")
    if not block or not re.search(r'<table\b[^>]*\bid="women-gc0350-table"[^>]*>', block):
        return ()
    sources = []
    for locale, expected in WOMEN_EXECUTIVE_ARCHIVE_HASHES.items():
        # Read the archive link from the page. The catalogue code is not an
        # analysis of the figures and should not claim use of the raw source.
        line = re.search(rf'<span\b[^>]*\blang="{locale}-CA"[^>]*>[^<]*'
                         r'<a\b[^>]*\bhref="(\.\./data/register-gaps-2026-11/'
                         r'u-[a-f0-9]+/[^"/]+\.csv\.gz)"\s+download\b[^>]*>', block)
        if not line:
            return ()
        source = resolve(page, line.group(1))
        if not source or not (ROOT / source).is_file():
            return ()
        if hashlib.sha256((ROOT / source).read_bytes()).hexdigest() != expected:
            return ()
        if not re.search(
            rf'<a\b[^>]*\blang="{locale}-CA"[^>]*\bdownload="[^"]+\.csv"'
            r'[^>]*\bhref="data:text/csv;charset=utf-8;base64,[A-Za-z0-9+/]+=*"',
            block,
        ):
            return ()
        sources.append(source)
    return tuple(sorted(sources))


# Existing bilingual accessibility tables, reviewed against the named source
# originals and their derived CSVs. Never promote a download/citation alone.
ACCESSIBILITY_PROFILE_SPECS = {
    ("GC-0461", "cra/index.html", "oag-cra"),
    ("GC-0461", "canada-school-of-public-service/index.html", "oag-csps"),
    ("GC-0461", "esdc/index.html", "oag-esdc"),
    ("GC-0461", "public-service-commission-of-canada/index.html", "oag-psc"),
    ("GC-0461", "public-services-and-procurement-canada/index.html", "oag-pspc"),
    ("GC-0461", "shared-services-canada/index.html", "oag-ssc"),
    ("GC-0461", "treasury-board-of-canada-secretariat/index.html", "oag-tbs"),
}


@lru_cache(maxsize=1)
def accessibility_profile_specs():
    """Read-only exact generator replay; fail closed on changed manifest/source."""
    api = runpy.run_path(str(ROOT / "scripts/build-accessibility-evidence.py"))
    man = json.loads((ROOT / "data/accessibility-evidence/manifest.json").read_text(encoding="utf-8"))
    sources = {s["id"]: s for s in man["sources"]}
    if len(sources) != len(man["sources"]):
        raise ValueError("Duplicate accessibility source identities")
    jobs = [(t, "oag", api["render_oag"]) for t in man["oag"]]
    actual = [(sources[t["source"]]["register"], t["page"], t["id"]) for t, _, _ in jobs]
    if len(actual) != len(ACCESSIBILITY_PROFILE_SPECS) or set(actual) != ACCESSIBILITY_PROFILE_SPECS:
        raise ValueError("Unexpected or duplicate accessibility profile specs")
    problems = api["check_data"](man)
    if problems:
        raise ValueError("Accessibility evidence verification failed: " + "; ".join(problems))
    by_page = {}
    for t, kind, render in jobs:
        src = sources[t["source"]]
        if any(len(api["read_csv"](t["csv"][lang])) < 2 for lang in ("en", "fr")):
            raise ValueError("Missing derived accessibility data rows")
        blocks = {lang: render(man, t, lang) for lang in ("en", "fr")}
        by_page.setdefault(t["page"], []).append((src, t, kind, blocks))
    return by_page


def accessibility_profile_evidence(page, text, sources_by_id, holds):
    if page not in {spec[1] for spec in ACCESSIBILITY_PROFILE_SPECS}:
        return ()
    witnessed = []
    for src, t, kind, blocks in accessibility_profile_specs().get(page, ()):
        sid = src["register"]
        source = sources_by_id.get(sid, {})
        expected_method = "sha256-recorded-at-download"
        originals = {o["path"] for o in src["originals"]}
        if (sid in holds or source.get("approved") is not True or source.get("excluded")
                or source.get("verified") != expected_method or len(originals) != 2
                or not originals <= set(source.get("hosted") or ())):
            continue
        for lang in ("en", "fr"):
            block = blocks[lang]
            start = f"<!-- access-evidence:{kind}-{lang}:start -->"
            end = f"<!-- access-evidence:{kind}-{lang}:end -->"
            section_id = f'id="access-evidence-{t["id"]}-{lang}"'
            csv_href = f'href="../{t["csv"][lang]}"'
            if (text.count(start) != 1 or text.count(end) != 1
                    or text.count(section_id) != 1 or text.count(block) != 1
                    or not re.search(r"<table\b", block, re.I) or csv_href not in block):
                break
        else:
            witnessed.append((sid, t["csv"]["en"] + ", " + t["csv"]["fr"] + " (department profile)"))
    return tuple(witnessed)


def build():
    register = json.loads(REGISTER.read_text(encoding="utf-8"))
    rows = register["rows"]
    sources_by_id = {r["id"]: r for r in rows}
    holds = json.loads(HOLDS.read_text(encoding="utf-8")).get("holds", {}) if HOLDS.exists() else {}
    summaries = load_summaries()
    view_sources = {(k, vid): ids for k, s in summaries.items() for vid, ids in s["views"].items()}

    hosted_index = {}
    url_index = {}
    for r in rows:
        for h in r.get("hosted") or []:
            hosted_index.setdefault(h, set()).add(r["id"])
            if h.endswith(".gz"):
                hosted_index.setdefault(h[:-3], set()).add(r["id"])
        if r.get("source"):
            url_index.setdefault(r["source"].rstrip("/"), set()).add(r["id"])

    reader = Reader([s["path"] for s in summaries.values()])
    dept_views = dept_auto_views()
    workload_mounts = workload_profile_mounts()
    catalogs = set()
    rel_map = {}  # (source, page) -> {status: [evidence]}

    def add(sid, page, status, evidence):
        rel_map.setdefault((sid, page), {}).setdefault(status, set()).add(evidence)

    for page in public_pages():
        text = (ROOT / page).read_text(encoding="utf-8", errors="ignore")

        # Shared reader: explicit mounts and placement blocks.
        for m in TAG_RE.finditer(text):
            wave = m.group(1).strip()
            va = VIEWS_ATTR_RE.search(m.group(0))
            specs = [s.strip() for s in (va.group(1) if va else "").split(",") if s.strip()]
            if not specs and wave in summaries:
                specs = list(summaries[wave]["views"])
            for sp in specs:
                w, v = sp.split(":", 1) if ":" in sp else (wave, sp)
                for sid in view_sources.get((w, v), []):
                    add(sid, page, "Integrated", f"{w}:{v}")

        # Shared reader: department profile auto-mount.
        if page in dept_views and "department-page.js" in text:
            for w, v in dept_views[page]:
                for sid in view_sources.get((w, v), []):
                    add(sid, page, "Integrated", f"{w}:{v} (department profile)")

        if page in workload_mounts:
            add("GC-0053", page, "Integrated", WORKLOAD_VALUE_REL + " (department profile)")

        # Dedicated readers: page scripts and inline code.
        data_refs = {m.group(1) for m in DATA_REF_RE.finditer(re.sub(r"\bhref=\"[^\"]*\"", "", text))}
        data_refs = {resolve(page, d) if not d.startswith(("data/", "assets/")) else d for d in data_refs}
        for src in SCRIPT_SRC_RE.findall(text):
            js = resolve(page, src)
            if js:
                data_refs |= reader.js_refs(js)
        for d in sorted(x for x in data_refs if x):
            if d in NOT_READERS or d in reader.summary_paths or any(rx.search(d) for rx in NOT_READER_PATTERNS):
                continue
            ids = reader.json_sources(d, hosted_index)
            if ids is None:
                catalogs.add(d)
                continue
            for sid in ids:
                add(sid, page, "Integrated (dedicated)", d)

        for sid, data_path in barrier_dedicated_evidence(page, text):
            if (ROOT / data_path).is_file():
                add(sid, page, "Integrated (dedicated)", data_path)

        for sid, data_path in pses_named_evidence(page, text, sources_by_id):
            add(sid, page, "Integrated (dedicated)", data_path)

        for sid, evidence in pses_gc0057_grade_evidence(page, text, sources_by_id, holds):
            add(sid, page, "Integrated (dedicated)", evidence)

        for sid, evidence in pses_gc0054_career_evidence(page, text, sources_by_id, holds):
            add(sid, page, "Integrated (dedicated)", evidence)

        for sid, evidence in pses_gc0058_arrangement_evidence(page, text, sources_by_id, holds):
            add(sid, page, "Integrated (dedicated)", evidence)

        for sid, data_path in snps_2023_staffing_evidence(page, text, sources_by_id):
            add(sid, page, "Integrated (dedicated)", data_path)

        for path in women_executive_evidence(page, text):
            add("GC-0350", page, "Integrated (dedicated)", path)

        for sid, evidence in accessibility_profile_evidence(page, text, sources_by_id, holds):
            add(sid, page, "Integrated (dedicated)", evidence)

        # Links: hosted files are downloads, publisher pages are citations.
        for href in HREF_RE.findall(text):
            target = resolve(page, href)
            if target and target in hosted_index:
                for sid in hosted_index[target]:
                    add(sid, page, "Download only", target)
            elif href.startswith("http"):
                for sid in url_index.get(href.rstrip("/"), ()):
                    add(sid, page, "Citation only", href)
        for sid in set(ID_RE.findall(text)):
            add(sid, page, "Citation only", sid)

    sources = []
    csv_rows = []
    totals = {s: 0 for s in ["Integrated", "Integrated (dedicated)", "Download only", "Citation only", "Not integrated", "Held or excluded"]}
    eligible_status = {s: 0 for s in totals}
    for r in rows:
        sid = r["id"]
        pages = {}
        for (s, page), statuses in rel_map.items():
            if s != sid:
                continue
            best = next(st for st in STATUS_ORDER if st in statuses)
            pages[page] = (best, sorted(statuses[best]))
        by_status = {st: sorted(p for p, (b, _) in pages.items() if b == st) for st in STATUS_ORDER}
        dept_profiles = sorted(p for st in ("Integrated", "Integrated (dedicated)") for p in by_status[st]
                               if any("(department profile)" in e for e in pages[p][1]))
        if r.get("excluded"):
            overall, reason = "Held or excluded", r["excluded"]
        elif by_status["Integrated"]:
            overall, reason = "Integrated", ""
        elif by_status["Integrated (dedicated)"]:
            overall, reason = "Integrated (dedicated)", ""
        elif sid in holds:
            overall, reason = "Held or excluded", holds[sid].get("reason", "")
        elif by_status["Download only"]:
            overall, reason = "Download only", ""
        elif by_status["Citation only"]:
            overall, reason = "Citation only", ""
        else:
            overall, reason = "Not integrated", ""
        totals[overall] += 1
        if not r.get("excluded"):
            eligible_status[overall] += 1
        rec = {
            "id": sid,
            "name": r.get("name"),
            "family": r.get("family"),
            "eligible": not r.get("excluded"),
            "status": overall,
            "integratedPages": len(by_status["Integrated"]) + len(by_status["Integrated (dedicated)"]),
            "departmentProfiles": len(dept_profiles),
            "pages": {st: [p for p in by_status[st] if p not in dept_profiles] for st in STATUS_ORDER if by_status[st]},
        }
        if reason:
            rec["reason"] = reason
        if sid in holds and not r.get("excluded"):
            rec["hold"] = holds[sid]
        sources.append(rec)
        for page in sorted(pages):
            st, ev = pages[page]
            csv_rows.append([sid, r.get("family") or "", page, st, "; ".join(ev[:6])])

    pages_with_new = sorted({p for (s, p), st in rel_map.items() if "Integrated" in st or "Integrated (dedicated)" in st})
    doc = {
        "about": "Source-to-page register for GC Equity. Built by scripts/build-source-page-coverage.py from the source register, the shared view summaries, the department index and the public pages. A source link alone is never counted as integrated. 'Integrated (dedicated)' is determined from the page's reader code or an existing inline table and its named derived download.",
        "registerAsOf": register.get("asOf"),
        "statusLegend": {
            "Integrated": "Shown in a shared table or chart on the page (explicit mount, placement block, or department profile auto-mount).",
            "Integrated (dedicated)": "A page-specific script reads the source, or an existing inline reader displays a named derived file.",
            "Download only": "The page links to a hosted file but does not show its values.",
            "Citation only": "The page names the source or links the publisher page.",
            "Not integrated": "No page relationship found.",
            "Held or excluded": "Excluded in the source register, or held with a documented reason in data/source-page-holds.json.",
        },
        "eligibleTotals": dict(eligible_status, eligible=sum(1 for r in rows if not r.get("excluded"))),
        "allTotals": totals,
        "pagesWithIntegratedEvidence": len(pages_with_new),
        "sourceCatalogsNotCounted": sorted(catalogs),
        "sources": sources,
    }
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(["source_id", "family", "page", "status", "evidence"])
    w.writerows(csv_rows)
    return json.dumps(doc, ensure_ascii=False, indent=1) + "\n", buf.getvalue()


def main():
    check = "--check" in sys.argv
    out_json, out_csv = build()
    if check:
        stale = [p for p, t in ((OUT_JSON, out_json), (OUT_CSV, out_csv)) if not p.exists() or p.read_text(encoding="utf-8") != t]
        if stale:
            if OUT_JSON in stale and OUT_JSON.exists():
                old_doc = json.loads(OUT_JSON.read_text(encoding="utf-8"))
                new_doc = json.loads(out_json)
                for key in sorted(set(old_doc) | set(new_doc)):
                    if key != "sources" and old_doc.get(key) != new_doc.get(key):
                        print(f"Catalogue field differs: {key}: {str(old_doc.get(key))[:300]} -> {str(new_doc.get(key))[:300]}")
                old_sources = {r["id"]: r for r in old_doc["sources"]}
                changes = [(r["id"], sorted(k for k in set(r) | set(old_sources.get(r["id"], {}))
                            if r.get(k) != old_sources.get(r["id"], {}).get(k)))
                           for r in new_doc["sources"] if r != old_sources.get(r["id"])]
                print(f"Catalogue source rows differ ({len(changes)}): {changes[:20]}")
            if OUT_CSV in stale and OUT_CSV.exists():
                def relationships(content):
                    return {tuple(r[:3]): r[3:] for r in csv.reader(io.StringIO(content))}

                before = relationships(OUT_CSV.read_text(encoding="utf-8"))
                after = relationships(out_csv)
                differences = [(key, before.get(key), after.get(key))
                               for key in sorted(set(before) | set(after))
                               if before.get(key) != after.get(key)]
                print(f"Catalogue relationships differ ({len(differences)}): {differences[:20]}")
            print("Source-to-page register is stale: " + ", ".join(rel(p) for p in stale) + ". Run scripts/build-source-page-coverage.py.")
            sys.exit(1)
        print("source-page coverage ok")
        return
    OUT_JSON.write_text(out_json, encoding="utf-8")
    OUT_CSV.write_text(out_csv, encoding="utf-8")
    t = json.loads(out_json)["eligibleTotals"]
    print("eligible sources by status: " + ", ".join(f"{k} {v}" for k, v in t.items()))


if __name__ == "__main__":
    main()
