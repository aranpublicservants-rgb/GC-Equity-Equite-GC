#!/usr/bin/env python3
"""Fetch the Treasury Board "Employment Equity in the Public Service of Canada" annual reports, 2014-15 onward.

Runs in GitHub Actions (canada.ca does not answer this repository's development environment).  Three sources:
  1. the current canada.ca index of annual reports, and the Library and Archives Canada web-archive copy of it,
     for links to each year's report page (English), then each page's French counterpart;
  2. the open.canada.ca catalogue (CKAN API) for datasets of the same reports, with their resources;
  3. nothing else: a year that cannot be found is listed as missing, not guessed.

Writes data/tbs-ee-annual-reports/:
  <period>-<lang>.html.gz   the page as served (gzip, mtime 0), only for pages that contain tables
  sources.json              for every page: url, final url, archive flag, bytes, SHA-256 of the HTML, table count
  catalogue.json            open.canada.ca datasets found and their resources (title, format, url)
Idempotent: unchanged pages produce identical files.
"""
import gzip, hashlib, html, json, pathlib, re, sys, time, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data/tbs-ee-annual-reports"
AGENT = {"User-Agent": "GC-Equity-Equite-GC site maintenance (github.com/aranpublicservants-rgb/GC-Equity-Equite-GC)"}
INDEX = "https://www.canada.ca/en/government/publicservice/wellness-inclusion-diversity-public-service/diversity-inclusion-public-service/employment-equity-annual-reports.html"
LAC = "https://webarchiveweb.wayback.bac-lac.canada.ca/web/2025/" + INDEX
CKAN = "https://open.canada.ca/data/api/action/package_search?rows=100&q="


def get(url, tries=3):
    last = None
    for a in range(tries):
        try:
            req = urllib.request.Request(urllib.parse.quote(url, safe=":/?&=%#~+"), headers=AGENT)
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.geturl(), r.read()
        except Exception as e:
            last = f"{type(e).__name__}: {e}"; time.sleep(5 * (a + 1))
    raise RuntimeError(last)


def period(url):
    m = re.search(r"(20\d\d)-(20\d\d)", url)
    return f"{m.group(1)}-{m.group(2)}" if m else None


def links(base, text):
    out = set()
    for h in re.findall(r'href="([^"#]+)"', text):
        u = urllib.parse.urljoin(base, html.unescape(h))
        u = re.sub(r"^https?://webarchiveweb\.wayback\.bac-lac\.canada\.ca/web/\d+(?:id_)?/", "", u)  # archived link -> original
        u = u.replace("https:/www.", "https://www.")
        if "employment-equity-public-service-canada-20" in u or "employment-equity-annual-reports/" in u:
            if period(u): out.add(u.split("?")[0])
    return out


def french_of(text, base):
    m = re.search(r'<link[^>]+hreflang="fr"[^>]+href="([^"]+)"', text) or re.search(r'<a[^>]+lang="fr"[^>]+href="([^"]+)"', text) \
        or re.search(r'href="([^"]+)"[^>]*lang="fr"', text)
    return urllib.parse.urljoin(base, html.unescape(m.group(1))) if m else None


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    found, notes = {}, []
    for src in (INDEX, LAC):
        try:
            final, body = get(src)
            ls = links(final, body.decode("utf-8", "replace"))
            notes.append({"index": src, "final": final, "reportLinks": len(ls)})
            for u in ls: found.setdefault(period(u), set()).add(u)
        except Exception as e:
            notes.append({"index": src, "error": str(e)})
    pages = []
    for per, urls in sorted(found.items()):
        for u in sorted(urls):
            rec = {"period": per, "language": "en", "url": u}
            body = None
            for attempt in (u, "https://webarchiveweb.wayback.bac-lac.canada.ca/web/2025/" + u):
                try:
                    final, body = get(attempt); rec.update(final=final, archived=attempt != u); break
                except Exception as e:
                    rec.setdefault("errors", []).append(f"{attempt}: {e}")
            if body is None: pages.append(rec); continue
            text = body.decode("utf-8", "replace")
            rec.update(tables=text.count("<table"), bytes=len(body), sha256=hashlib.sha256(body).hexdigest())
            pair = [(rec, body, text)]
            fr = french_of(text, rec["final"])
            if fr:
                frec = {"period": per, "language": "fr", "url": fr}
                try:
                    ffinal, fbody = get(fr); ftext = fbody.decode("utf-8", "replace")
                    frec.update(final=ffinal, archived="bac-lac" in ffinal, tables=ftext.count("<table"), bytes=len(fbody),
                                sha256=hashlib.sha256(fbody).hexdigest())
                    pair.append((frec, fbody, ftext))
                except Exception as e:
                    frec["errors"] = [str(e)]; pages.append(frec)
            for r, b, t in pair:
                if r["tables"]:
                    name = f"{per}-{r['language']}.html.gz"
                    with gzip.GzipFile(filename=name[:-3], mode="wb", fileobj=open(OUT / name, "wb"), compresslevel=9, mtime=0) as gz:
                        gz.write(b)
                    r["path"] = f"data/tbs-ee-annual-reports/{name}"
                pages.append(r)
            print(per, [(r["language"], r.get("tables"), r.get("archived")) for r, _, _ in pair], flush=True)
    cat = []
    for q in ('"Employment Equity in the Public Service of Canada"', '"Équité en matière d\'emploi dans la fonction publique du Canada"'):
        try:
            _, body = get(CKAN + urllib.parse.quote(q))
            for p in json.loads(body)["result"]["results"]:
                cat.append({"id": p["id"], "title": p.get("title_translated", {}).get("en") or p.get("title"),
                            "resources": [{"name": (r.get("name_translated") or {}).get("en") or r.get("name"), "format": r.get("format"),
                                           "language": r.get("language"), "url": r.get("url")} for r in p.get("resources", [])]})
        except Exception as e:
            cat.append({"query": q, "error": str(e)})
    uniq = {c.get("id") or c.get("query"): c for c in cat}
    (OUT / "sources.json").write_text(json.dumps({"indexes": notes, "pages": pages}, indent=1, ensure_ascii=False) + "\n")
    (OUT / "catalogue.json").write_text(json.dumps(sorted(uniq.values(), key=lambda c: c.get("title") or ""), indent=1, ensure_ascii=False) + "\n")
    print("periods found:", sorted(found), "| open.canada.ca datasets:", len(uniq))
    return 0


if __name__ == "__main__":
    sys.exit(main())
