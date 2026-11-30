#!/usr/bin/env python3
"""Verify the site's hires / promotions / separations series against Treasury Board's annual report tables.

Source pages (fetched by .github/workflows/fetch-ee-annual-reports.yml into data/tbs-ee-annual-reports/):
  2024-25 report, tables 5-7: every employment equity group and Black employees, 2016-17 to 2024-25;
  2022-23 report: the same series to 2022-23, used to detect values the publisher later revised.
Checks:
  1. explorer.html FLOWS (totals and each group's share) == the 2024-25 English tables;
  2. women-femmes/data/csv/women-hires-promotions-separations.csv == the same tables;
  3. the 2024-25 English tables == the French tables;
  4. 2016-17 to 2022-23 values: 2022-23 report vs 2024-25 report (revisions are reported, not failures).
Writes docs/ee-annual-report-flows-verification.json.  Exit 1 if check 1, 2 or 3 finds a difference.
"""
import csv, gzip, importlib.util, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "data/tbs-ee-annual-reports"
spec = importlib.util.spec_from_file_location("archive", ROOT / "scripts/archive-user-saved-page.py")
archive = importlib.util.module_from_spec(spec); spec.loader.exec_module(archive)
ACTIONS = ["hires", "promotions", "separations"]
GROUPS = ["women", "indigenous", "disabilities", "visibleMinorities", "black"]


def num(cell):
    v = archive.numbers(cell)
    return float(v[0]) if v else None


def series(period, lang):
    """The multi-year tables (first row 2016-17) of a report, in page order: {year: [numbers...]}."""
    tabs = archive.tables_of(gzip.decompress((SRC / f"{period}-{lang}.html.gz").read_bytes()).decode("utf-8"))
    out = []
    for t in tabs:
        rows = [r for r in t if re.match(r"20\d\d", r[0] or "") and len(r) >= 5]
        if rows and rows[0][0].startswith("2016"):
            out.append({r[0].replace("\u2013", "-"): [num(c) for c in r[1:]] for r in rows})
    return out


def main():
    rep = {"source": {p: str(SRC / f"{p}-en.html.gz").replace(str(ROOT) + "/", "") for p in ("2024-2025", "2022-2023")}, "checks": {}}
    en, fr = series("2024-2025", "en")[:3], series("2024-2025", "fr")[:3]
    assert len(en) == 3 and all(len(t) == 9 for t in en), "2024-25 tables 5-7 not found as expected"
    years = list(en[0])
    failed = False

    # 1: explorer FLOWS
    page = (ROOT / "explorer.html").read_text(encoding="utf-8")
    block = page[page.index("const FLOWS="):]; block = block[:block.index("};") + 2]
    res = {"compared": 0, "differences": []}
    for key, t in zip(("hires", "promos", "seps"), en):
        m = re.search(key + r":\{.*?totals:\[([^\]]*)\].*?w:\[([^\]]*)\].*?i:\[([^\]]*)\].*?d:\[([^\]]*)\].*?v:\[([^\]]*)\].*?black:\[([^\]]*)\]", block, re.S)
        site = [[float(x) for x in g.split(",")] for g in m.groups()]
        for yi, y in enumerate(years):
            pub = [t[y][0]] + [t[y][c] for c in (2, 4, 6, 8, 10)]
            for k, name in enumerate(["total"] + GROUPS):
                res["compared"] += 1
                if pub[k] != site[k][yi]: res["differences"].append({"series": key, "year": y, "value": name, "published": pub[k], "site": site[k][yi]})
    rep["checks"]["explorer-flows-vs-2024-25-report"] = res; failed |= bool(res["differences"])

    # 2: women CSV
    res = {"compared": 0, "differences": []}
    for row in csv.DictReader(open(ROOT / "women-femmes/data/csv/women-hires-promotions-separations.csv", encoding="utf-8-sig")):
        y = row["Fiscal year"]
        for t, share, total in zip(en, ("Women share of hires (%)", "Women share of promotions (%)", "Women share of separations (%)"),
                                   ("All hires", "All promotions", "All separations")):
            for pub, site, what in ((t[y][2], float(row[share]), share), (t[y][0], float(row[total]), total)):
                res["compared"] += 1
                if pub != site: res["differences"].append({"year": y, "value": what, "published": pub, "site": site})
    rep["checks"]["women-csv-vs-2024-25-report"] = res; failed |= bool(res["differences"])

    # 3: English vs French
    res = {"compared": 0, "differences": []}
    for a, (te, tf) in enumerate(zip(en, fr)):
        for y, yf in zip(years, tf):     # French labels the years differently ("2016-2017"); rows are in the same order
            for c, (x, z) in enumerate(zip(te[y], tf[yf])):
                res["compared"] += 1
                if x != z: res["differences"].append({"table": ACTIONS[a], "year": y, "column": c, "english": x, "french": z})
    rep["checks"]["english-vs-french-2024-25"] = res; failed |= bool(res["differences"])

    # 4: revisions between reports (2022-23 report: 3 group tables, then 3 Black tables [all, VM n, Black n, Black %, % of VM])
    old = series("2022-2023", "en")
    res = {"compared": 0, "revised": []}
    cols = ["all employees", "women n", "women %", "Indigenous n", "Indigenous %", "disabilities n", "disabilities %", "visible minorities n", "visible minorities %"]
    for a in range(3):
        for y, v in old[a].items():
            for c in range(9):
                res["compared"] += 1
                if v[c] != en[a][y][c]: res["revised"].append({"table": ACTIONS[a], "year": y, "value": cols[c], "2022-23 report": v[c], "2024-25 report": en[a][y][c]})
            b = old[3 + a][y]
            for name, o, n in (("Black n", b[2], en[a][y][9]), ("Black %", b[3], en[a][y][10])):
                res["compared"] += 1
                if o != n: res["revised"].append({"table": ACTIONS[a], "year": y, "value": name, "2022-23 report": o, "2024-25 report": n})
    rep["checks"]["revisions-2022-23-vs-2024-25-report"] = res

    (ROOT / "docs/ee-annual-report-flows-verification.json").write_text(json.dumps(rep, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    for k, v in rep["checks"].items():
        print(k, "compared", v["compared"], "differences", len(v.get("differences", v.get("revised", []))))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
