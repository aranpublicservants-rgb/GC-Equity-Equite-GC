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
import sys
import unicodedata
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
    ("GC-0054", "pses-2022-23-gc-0054-age-experiences.csv",
     ("en-pses-age-2022-23", "fr-pses-age-2022-23"), None),
    ("GC-0058", "pses-2022-23-gc-0058-work-arrangement-experiences.csv",
     ("en-pses-work-arrangements-2022-23",
      "fr-pses-work-arrangements-2022-23"), None),
    ("GC-0058", "pses-2022-23-gc-0058-employment-work-experiences.csv",
     ("en-pses-employment-work-2022-23",
      "fr-pses-employment-work-2022-23"), None),
    ("GC-0059", "pses-2022-23-gc-0059-language-region-experiences.csv",
     ("en-pses-language-region-2022-23",
      "fr-pses-language-region-2022-23"), None),
    ("GC-0060", "pses-2022-23-gc-0060-organization-experiences.csv",
     ("en-pses-organization-2022-23",
      "fr-pses-organization-2022-23"), None),
    ("GC-0024", "pseas-2017-gc-0024-harassment-discrimination-demographics.csv",
     ("en-pseas-2017-demographics", "fr-pseas-2017-demographics"), None),
    ("GC-0046", "pses-2020-gc-0046-language-region-experiences.csv",
     ("en-pses-language-region-2020", "fr-pses-language-region-2020"), None),
    ("GC-0045", "pses-2020-gc-0045-work-experiences.csv",
     ("en-pses-work-experiences-2020", "fr-pses-work-experiences-2020"), None),
    ("GC-0042", "pses-2020-gc-0042-demographics.csv",
     ("en-pses-demographics-2020", "fr-pses-demographics-2020"), None),
    ("GC-0036", "pses-2019-gc-0036-work-language-region.csv",
     ("en-pses-work-language-region-2019", "fr-pses-work-language-region-2019"), None),
    ("GC-0029", "pses-2018-gc-0029-work-status-community.csv",
     ("en-pses-work-status-community-2018", "fr-pses-work-status-community-2018"), None),
    ("GC-0030", "pses-2018-gc-0030-organization-experiences.csv",
     ("en-pses-organization-experiences-2018", "fr-pses-organization-experiences-2018"), None),
    ("GC-0037", "pses-2019-gc-0037-organization-experiences.csv",
     ("en-pses-organization-experiences-2019", "fr-pses-organization-experiences-2019"), None),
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


# Compact, checked witnesses for existing PSES readers. The publisher shards
# are not read here; unrelated reader pages are not candidates.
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
    "systemic-change/department-evidence-explorer/index.html": {
        "id": "GC-0073", "anchor": None, "mount": None,
        "page_tokens": ('<main id="main"',),
        "src": "../department-evidence.js",
        "script": "systemic-change/department-evidence.js",
        "source": "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-7-sous-ensemble-7.csv",
        "hosted": "pses-data:pses/pses-2024/subset-7-sous-ensemble-7",
        "tokens": (
            'dir: "subset-7-sous-ensemble-7"', "units: true",
            'partsManifest: "data/pses-large-manifest.json"',
            "digest !== pin.sha256 || compressed.byteLength !== pin.bytes",
            "n: f[head.ANSCOUNT]",
            'field = fam.units && (q === "Q58" || q === "Q65") ? "ANSWER1"',
            'L("Answered yes", "Réponse « Oui »")',
        ),
        "inputs": {},
        "evidence": ("systemic-change/department-evidence.js",),
    },
    "where-data-agree.html": {
        "id": "GC-0076", "anchor": "findings",
        "mount": r'<ol\b[^>]*\bid="wda-findings"',
        "src": "where-data-agree.js",
        "script": "where-data-agree.js",
        "source": "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/main-principal.csv",
        "hosted": "pses-data:pses/pses-2024/main-principal",
        "tokens": (
            "fetch(new URL('data/where-data-agree.json',location.href))",
            "downloadAll:['Download every link with its numbers (CSV)'",
        ),
        "builder": "scripts/build-where-data-agree.py",
        "builder_tokens": (
            "dr == 'pses-2024/main-principal'",
            "put(name, MAIN_CODES[b], y, q, cell(r[field]), cell(r['ANSCOUNT']))",
            "if sha(fp) != part['sha256']",
        ),
        "inputs": {
            "data/where-data-agree.json":
                "1119c595a1117e30ea71c7d107253e5c47755037179d89d7d53a2ae0bb4105f5",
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
    if not all(token in markup for token in spec.get("page_tokens", ())):
        return unverified("named page mount missing")
    if spec.get("anchor"):
        block = named_region_markup(markup, spec["anchor"])
        if block is None or not re.search(spec["mount"], block):
            return unverified("named section or reader mount missing")
    if not re.search(rf'<script\b[^>]*\bsrc="{re.escape(spec["src"])}(?:\?[^"]*)?"', markup):
        return unverified("dedicated reader not included")
    try:
        reader = (ROOT / spec["script"]).read_text(encoding="utf-8")
        if not all(token in reader for token in spec["tokens"]):
            return unverified("reader data or scoped CSV path changed")
        if spec.get("builder"):
            builder = (ROOT / spec["builder"]).read_text(encoding="utf-8")
            if not all(token in builder for token in spec["builder_tokens"]):
                return unverified("derived-data builder scope changed")
        for path, digest in spec["inputs"].items():
            if hashlib.sha256((ROOT / path).read_bytes()).hexdigest() != digest:
                return unverified(f"derived witness changed: {path}")
    except (OSError, UnicodeError) as exc:
        return unverified(f"reader or derived witness unavailable: {getattr(exc, 'filename', None) or 'invalid UTF-8'}")
    return tuple((sid, path) for path in spec.get("evidence", spec["inputs"]))


# Department group trends are derived once per organization. Count a profile
# only when its own derived file carries the checked 2018 or 2019 source and
# at least one displayed group series for that cycle; never infer use from a
# source link or from another organization's file.
DEPARTMENT_GROUP_TREND_SOURCES = {
    "2018": {
        "id": "GC-0027",
        "source": "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-saff/2018/2018_PSES_SAFF_Subset-2_Sous-ensemble-2.csv",
        "hosted": "pses-data:pses/pses-2018/2018_PSES_SAFF_Subset-2_Sous-ensemble-2",
        "sha256": "cf462953ffe53de9065fed6931a979e664e09712e4c1c9cb2921888d2e2488c7",
    },
    "2019": {
        "id": "GC-0034",
        "source": "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/Main_9.12.03.b_subset_2.csv",
        "hosted": "pses-data:pses/pses-2019/Main_9.12.03.b_subset_2",
        "sha256": "f6455457c5d7dbabadf1c6e3495e1d38237c363cb3dbd81f6c7be0373b503fed",
    },
}
_DEPARTMENT_GROUP_TREND_PAGES = None
_DEPARTMENT_GROUP_TREND_COMMON_OK = None


def department_group_trend_evidence(page, text, sources_by_id):
    global _DEPARTMENT_GROUP_TREND_PAGES, _DEPARTMENT_GROUP_TREND_COMMON_OK
    if _DEPARTMENT_GROUP_TREND_PAGES is None:
        organizations = json.loads(DEPT_PAGES.read_text(encoding="utf-8"))["organizations"]
        _DEPARTMENT_GROUP_TREND_PAGES = {
            (org.get("path") or "").rstrip("/") + "/index.html": org["id"]
            for org in organizations if org.get("path") and org.get("id")
        }
    org_id = _DEPARTMENT_GROUP_TREND_PAGES.get(page)
    if not org_id:
        return ()
    markup = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    static_loader = re.search(
        rf'<script\b[^>]*\bsrc="\.\./assets/department-trends\.js(?:\?[^"]*)?"'
        rf'[^>]*\bdata-org="{re.escape(org_id)}"',
        markup,
    )
    dynamic_loader = re.search(
        r'<script\b[^>]*\bsrc="\.\./assets/department-page\.js(?:\?[^"]*)?"',
        markup,
    )
    if not static_loader and not dynamic_loader:
        return ()
    if _DEPARTMENT_GROUP_TREND_COMMON_OK is None:
        try:
            reader = (ROOT / "assets/department-trends.js").read_text(encoding="utf-8")
            page_loader = (ROOT / "assets/department-page.js").read_text(encoding="utf-8")
            builder = (ROOT / "scripts/build-department-group-trends.py").read_text(encoding="utf-8")
        except (OSError, UnicodeError):
            _DEPARTMENT_GROUP_TREND_COMMON_OK = False
        else:
            _DEPARTMENT_GROUP_TREND_COMMON_OK = all(token in reader for token in (
                "get('department-group-trends/').then(renderGroups)",
                "const get = path => fetch(new URL(path + org + '.json', base))",
                "const NP = l => L(l, 'Not published', 'Non publié');",
            )) and all(token in page_loader for token in (
                "renderSurvey();renderGuide();renderTrends();",
                "t.src=new URL('assets/department-trends.js?v=20261127-5',base).href;t.dataset.org=D.id",
            )) and all(token in builder for token in (
                "'2018': ('pses-2018', '2018_PSES_SAFF_Subset-2_Sous-ensemble-2', {'2018'})",
                "'2019': ('pses-2019', 'Main_9.12.03.b_subset_2', {'2019'})",
                "if hashlib.sha256(raw).hexdigest() != part['sha256']:",
                "v = [T.cell(row, field), (row.get('ANSCOUNT') or '').strip(), row['QUESTION']]",
                "Values and response counts are copied as published; suppressed cells stay empty.",
            ))
    if not _DEPARTMENT_GROUP_TREND_COMMON_OK:
        return ()
    evidence_path = f"assets/department-group-trends/{org_id}.json"
    try:
        derived = json.loads((ROOT / evidence_path).read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError):
        return ()
    if derived.get("organization") != org_id or not isinstance(derived.get("groups"), list):
        return ()
    witnessed = []
    for cycle, spec in DEPARTMENT_GROUP_TREND_SOURCES.items():
        record = sources_by_id.get(spec["id"], {})
        source = (derived.get("sources") or {}).get(cycle) or {}
        displayed = cycle in (derived.get("cycles") or ()) and any(
            cycle in (group.get("published") or {})
            and any(cycle in (row.get("values") or {}) for row in group.get("rows") or ())
            for group in derived["groups"] if isinstance(group, dict)
        )
        if (displayed
                and record.get("source") == spec["source"]
                and record.get("approved") is True
                and record.get("verified") == "partition-manifest-hash"
                and not record.get("excluded")
                and spec["hosted"] in (record.get("hosted") or ())
                and source.get("url") == spec["source"]
                and source.get("sha256") == spec["sha256"]):
            witnessed.append((spec["id"], evidence_path))
    return tuple(witnessed)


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

        for sid, data_path in department_group_trend_evidence(page, text, sources_by_id):
            add(sid, page, "Integrated (dedicated)", data_path)

        for sid, data_path in snps_2023_staffing_evidence(page, text, sources_by_id):
            add(sid, page, "Integrated (dedicated)", data_path)

        for path in women_executive_evidence(page, text):
            add("GC-0350", page, "Integrated (dedicated)", path)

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
        dept_profiles = sorted(p for p in by_status["Integrated"] if any("(department profile)" in e for e in pages[p][1]))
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
