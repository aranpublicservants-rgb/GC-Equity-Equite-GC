#!/usr/bin/env python3
"""Check the site's Treasury Board department tables against pages a person saved from their browser.

Covers register entries GC-0342 (data/tbs-departmental-representation-2017-2025.json) and GC-0343 (subgroup tables).
The canada.ca pages cannot be fetched from this environment, so a person saves them (MHTML) and this script:
  --ingest DIR   reads every canada.ca Treasury Board page in DIR, keeps the main HTML as
                 data/tbs-source-pages-2026-11-30/<kind>-<group>-<lang>.html.gz and records its SHA-256 in the report;
  (default)      compares the stored pages with the site's data and writes docs/tbs-page-verification-2026-11-30.json.

Checks:
  1. representation pages (Indigenous, disability, visible minorities; 9 years each): all employees, group members,
     representation % and workforce availability % for every organization and year, page vs the site's JSON;
  2. the visible-minority subgroup page: the Black column (count and %), page vs the site's JSON ("b");
  3. the disability subgroup page, 2024, page vs the byte-verified original CSV in docs/drive-originals;
  4. every stored English page vs its French page, table by table (numbers only);
  5. duplicate saves of the same page are compared with each other.
Limits (also written into the report): a browser save is the page as the browser rebuilt it, not the server's bytes;
this verifies values, not the publisher's file; pages not supplied are listed, not assumed.
"""
import argparse, collections, csv, datetime, email, email.policy, glob, gzip, hashlib, html, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
STORE = ROOT / "data/tbs-source-pages-2026-11-30"
REPORT = ROOT / "docs/tbs-page-verification-2026-11-30.json"
JSON_PATH = ROOT / "data/tbs-departmental-representation-2017-2025.json"
SUB_CSV = ROOT / "docs/drive-originals/TBS_disability_subgroups_by_department_2024-original.csv"
YEARS = [str(y) for y in range(2025, 2016, -1)]  # tables are newest first, as the pages' "On this page" list shows


def classify(url):
    """(kind, group) from the page address, English or French; None if not one of the Treasury Board tables."""
    u = url.lower()
    if "canada.ca" not in u or "nrc" in u.split("/")[2]: return None
    en = "/en/" in u
    if en:
        kind = "rep" if "department-agency-departmental-workforce" in u else "sub" if "designated-sub-group-department" in u else None
        grp = "i" if "indigenous" in u else "d" if "persons-disabilities" in u else "v" if "visible-minorit" in u else None
    else:
        kind = "rep" if "representation-" in u and "estimations-disponibilite" in u else "sub" if "repartition-employes" in u else None
        grp = "i" if "autochtones" in u else "d" if "handicap" in u else "v" if "minorites-visibles" in u else None
    if kind is None or grp is None: return None
    if kind == "sub" and grp == "v": grp = "b"          # the subgroup page for visible minorities holds the Black column
    return kind, grp, "en" if en else "fr"


from html.parser import HTMLParser


class T(HTMLParser):
    def __init__(self):
        super().__init__(); self.tables = []; self._t = None; self._r = None; self._c = None
    def handle_starttag(self, tag, attrs):
        if tag == "table": self._t = []
        elif tag == "tr" and self._t is not None: self._r = []
        elif tag in ("td", "th") and self._r is not None: self._c = []
    def handle_endtag(self, tag):
        if tag in ("td", "th") and self._c is not None: self._r.append(" ".join("".join(self._c).split())); self._c = None
        elif tag == "tr" and self._r is not None: self._t.append(self._r); self._r = None
        elif tag == "table" and self._t is not None: self.tables.append(self._t); self._t = None
    def handle_data(self, d):
        if self._c is not None: self._c.append(d)


def tables_of(text):
    main = re.search(r"<main.*?</main>", text, re.S)
    p = T(); p.feed(main.group(0) if main else text); return p.tables


FOOT = re.compile(r"(?i)\s*(?:table|tableau)\s*\w*\s*(?:note|footnote|note de bas de page|note de tableau)\s*\w*\*?\s*$")


def clean(s):
    prev = None
    while prev != s: prev, s = s, FOOT.sub("", s)
    return s.strip()


def val(cell):
    if re.match(r"(?i)\s*(?:voir la )?(?:note|footnote|table\w*\s*\w*\s*note)\b", cell): return None   # a footnote marker in place of a value means suppressed
    c = FOOT.sub("", cell.replace(" ", "").replace("\xa0", ""))
    c = re.sub(r"(?<=\d)[ ,](?=\d{3}\b)", "", c).replace("−", "-")
    c = re.sub(r"(?:^|(?<=\s))-\s+(?=\d)", "-", c)        # French typography writes a negative as "- 144"
    c = re.sub(r"(?<=\d),(?=\d)", ".", c)
    m = re.search(r"-?\d+(?:\.\d+)?", c)
    return float(m.group(0)) if m else None


def key(name):
    s = clean(name).lower()
    s = re.sub(r"\(.*?\)", "", s)
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return {"national defence civilian staff only": "national defence"}.get(s, s)


def data_rows(table, width):
    """Data rows of a department table: skip the two header rows and the notes row."""
    out = []
    for r in table[2:]:
        if len(r) >= width and not re.match(r"(?i)table|tableau", r[0]) and len(r[0]) < 120: out.append(r)
    return out


def load_stored():
    pages = {}
    for p in sorted(STORE.glob("*.html.gz")):
        kind, grp, lang = p.name[:-8].split("-")
        pages[(kind, grp, lang)] = tables_of(gzip.decompress(p.read_bytes()).decode("utf-8"))
    return pages


def ingest(directory):
    STORE.mkdir(parents=True, exist_ok=True)
    seen = collections.defaultdict(list); recs = []
    for f in sorted(glob.glob(str(pathlib.Path(directory) / "*.mht"))):
        raw = pathlib.Path(f).read_bytes()
        m = email.message_from_bytes(raw, policy=email.policy.default)
        loc = str(m.get("Snapshot-Content-Location", "")).split("?")[0]
        c = classify(loc)
        if not c: continue
        part = next(p for p in m.walk() if p.get_content_type() == "text/html")
        data = part.get_payload(decode=True); text = data.decode(part.get_content_charset() or "utf-8")
        assert not any(k in text for k in ("Security Check", "Vérification de sécurité")), loc
        lang = re.search(r'<html[^>]*lang="(\w+)"', text).group(1); assert lang == c[2], (lang, loc)
        tabs = tables_of(text); assert len(tabs) == 9, (loc, len(tabs))
        seen[c].append((hashlib.sha256(data).hexdigest(), tabs, data, loc, str(m["Date"]), hashlib.sha256(raw).hexdigest()))
    for c, v in sorted(seen.items()):
        first = v[0]; name = f"{c[0]}-{c[1]}-{c[2]}.html.gz"
        with gzip.GzipFile(filename=name[:-3], mode="wb", fileobj=open(STORE / name, "wb"), compresslevel=9, mtime=0) as gz: gz.write(first[2])
        recs.append({"file": f"data/tbs-source-pages-2026-11-30/{name}", "kind": c[0], "group": c[1], "language": c[2],
                     "url": first[3], "savedAt": email.utils.parsedate_to_datetime(first[4]).astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                     "sha256Html": first[0], "copiesSaved": len(v), "copiesTablesIdentical": all(x[1] == first[1] for x in v)})
    (STORE / "sources.json").write_text(json.dumps(recs, indent=1, ensure_ascii=False) + "\n")
    print("stored", len(recs), "pages")


def verify():
    pages = load_stored(); site = json.loads(JSON_PATH.read_text(encoding="utf-8"))["orgs"]
    sites = collections.defaultdict(dict)
    for org, rec in site.items(): sites[key(org)] = (org, rec)
    sources = json.loads((STORE / "sources.json").read_text())
    rep = {"asOf": datetime.date.today().isoformat(), "pagesStored": sources, "checks": {}, "notSupplied": [], "limits":
           "A browser save is the page as the browser rebuilt it, not the server's bytes. This verifies values on the pages against the site's files, not the publisher's file."}
    needed = [("rep", g, l) for g in "idv" for l in ("en", "fr")] + [("sub", g, l) for g in ("b", "d", "i") for l in ("en", "fr")]
    rep["notSupplied"] = [f"{k}-{g}-{l}" for k, g, l in needed if (k, g, l) not in pages]
    unmatched = collections.Counter(); problems = False
    # 1 and 2: site JSON vs pages
    for kind, grp, cols in (("rep", "i", 4), ("rep", "d", 4), ("rep", "v", 4), ("sub", "b", 3)):
        pg = pages.get((kind, grp, "en"))
        if not pg: continue
        cmp_ = {"compared": 0, "match": 0, "mismatch": [], "pageOnlyOrganizations": set(), "siteValuesNotOnPage": 0}
        seen_pairs = set()
        for ti, table in enumerate(pg):
            year = YEARS[ti]
            for r in data_rows(table, 7 if kind == "rep" else 4):
                k = key(r[0]); hit = sites.get(k) or (sites.get("public service") if k == "total" else None)
                if not hit: cmp_["pageOnlyOrganizations"].add(clean(r[0])); continue
                org, rec = hit; vals = rec.get(grp, {}).get(year)
                if vals is None: continue
                seen_pairs.add((org, year))
                page = [val(r[1]), val(r[2]), val(r[5] if kind == "rep" else r[3]), val(r[6])] if kind == "rep" else [val(r[1]), val(r[2]), val(r[3])]
                for i, (a, b) in enumerate(zip(page, vals)):
                    cmp_["compared"] += 1
                    if (a is None and b is None) or (a is not None and b is not None and abs(a - b) < 1e-9): cmp_["match"] += 1
                    else: cmp_["mismatch"].append({"organization": org, "year": year, "field": i, "page": a, "site": b})
        for org, rec in site.items():
            for y in rec.get(grp, {}): cmp_["siteValuesNotOnPage"] += (org, y) not in seen_pairs
        cmp_["pageOnlyOrganizations"] = sorted(cmp_["pageOnlyOrganizations"])
        rep["checks"][f"site-json-vs-page-{kind}-{grp}"] = cmp_; problems |= bool(cmp_["mismatch"])
    # 3: subgroup pages vs the verified original CSVs in docs/drive-originals (disability 2024 = 2nd table; Indigenous 2025 = 1st)
    SUBGROUP_CHECKS = [
        ("d", SUB_CSV, 1, "subgroup-disability-2024-vs-verified-csv",
         ["coordination_dexterity", "mobility", "speech_impairment", "blind_visual_impairment", "deaf_hard_of_hearing", "other_disability", "persons_with_disabilities"]),
        ("i", ROOT / "docs/drive-originals/TBS_Indigenous_subgroups_by_department_2025-original.csv", 0, "subgroup-indigenous-2025-vs-verified-csv",
         ["inuit", "metis", "first_nations", "other", "indigenous_peoples"]),
    ]
    for grp_, csv_path, tab_i, name, order in SUBGROUP_CHECKS:
        pg = pages.get(("sub", grp_, "en"))
        if not pg: continue
        orig = list(csv.reader(open(csv_path, encoding="utf-8-sig"))); hdr = orig[0]
        csvrows = {key(r[0]): r for r in orig[1:] if r and not r[0].startswith("SOURCE:")}
        res = {"compared": 0, "match": 0, "mismatch": [], "pageOnly": [], "csvOnly": []}
        used = set()
        for r in data_rows(pg[tab_i], 2 + 2 * len(order)):
            k = key(r[0]); row = csvrows.get(k)
            if not row: res["pageOnly"].append(clean(r[0])); continue
            used.add(k)
            cells = [("all_employees", val(r[1]))] + [(f"{n}_{u}", val(r[2 + 2 * i + j])) for i, n in enumerate(order) for j, u in enumerate(("number", "pct"))]
            for col, a in cells:
                raw_b = row[hdr.index(col)]
                if raw_b.startswith("ANOMALY"):    # the original CSV flags a cell where its transcriber saw a different value
                    res.setdefault("annotatedAnomalies", []).append({"organization": r[0], "column": col, "csvAnnotation": raw_b, "pageShows": a})
                    continue
                b = None if raw_b in ("", "suppressed") or not re.search(r"\d", raw_b) else float(raw_b)
                res["compared"] += 1
                if (a is None and b is None) or (a is not None and b is not None and abs(a - b) < 1e-9): res["match"] += 1
                else: res["mismatch"].append({"organization": r[0], "column": col, "page": a, "csv": raw_b})
        res["csvOnly"] = sorted(csvrows[k][0] for k in csvrows if k not in used)
        rep["checks"][name] = res; problems |= bool(res["mismatch"])
    # 4: English vs French, table by table.  Position-aware (a suppressed cell and a zero are different), rows compared as a
    #    set because French names sort differently.  Differing rows are paired by their all-employees value and every
    #    differing cell is listed with both pages' raw text.
    xl = {}
    def rows_of(table):
        return [r for r in table[2:] if len(r) > 3 and not re.match(r"(?i)table|tableau|voir", r[0]) and len(r[0]) < 120]
    for (kind, grp, lang), tabs in sorted(pages.items()):
        if lang != "en" or (kind, grp, "fr") not in pages: continue
        fr = pages[(kind, grp, "fr")]; bad = []
        for i, (te, tf) in enumerate(zip(tabs, fr)):
            re_, rf = rows_of(te), rows_of(tf)
            tup = lambda r: tuple(val(c) for c in r[1:])
            ce, cf = collections.Counter(map(tup, re_)), collections.Counter(map(tup, rf))
            if ce == cf: continue
            only_e = [r for r in re_ if (ce - cf)[tup(r)] > 0]; only_f = [r for r in rf if (cf - ce)[tup(r)] > 0]
            cells = []
            for r in only_e:
                mate = next((q for q in only_f if val(q[1]) == val(r[1]) and len(q) == len(r)), None)
                if mate is None: cells.append({"englishRow": r[0], "note": "no French row with the same all-employees value"}); continue
                only_f.remove(mate)
                for c in range(1, len(r)):
                    if val(r[c]) != val(mate[c]):
                        cells.append({"englishOrganization": r[0], "frenchOrganization": mate[0], "column": c, "english": r[c], "french": mate[c]})
            bad.append({"table": i + 1, "year": YEARS[i], "differingCells": cells, "unpairedFrenchRows": [q[0] for q in only_f]})
        xl[f"{kind}-{grp}"] = {"tables": len(tabs), "identical": len(tabs) - len(bad), "different": bad}
    rep["checks"]["english-vs-french"] = xl
    REPORT.write_text(json.dumps(rep, indent=1, ensure_ascii=False, default=list) + "\n")
    for k, v in rep["checks"].items():
        if k.startswith("site-json") or k.startswith("subgroup"):
            print(k, "compared", v["compared"], "match", v["match"], "mismatch", len(v["mismatch"]))
    for k, v in xl.items(): print("english-vs-french", k, f"{v['identical']}/{v['tables']} tables identical")
    print("not supplied:", rep["notSupplied"]); return 1 if problems else 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--ingest")
    a = ap.parse_args()
    if a.ingest: ingest(a.ingest)
    sys.exit(verify())
