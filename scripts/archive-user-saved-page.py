#!/usr/bin/env python3
"""Archive web pages that a person saved from their browser (.mht / MHTML) as register page snapshots.

Use when the publisher blocks automated retrieval (for example the NRC security check) but a person can
open the page normally.  For each page this script:
  * extracts the main HTML part of the MHTML file and refuses it if it is a security-check page, is not
    in the expected language, has no tables, or was saved from a different address than the one given;
  * stores it as data/register-gaps-2026-11/u-<sha256(url)[:16]>/page-snapshot.html.gz (same layout and
    gzip settings as scripts/fetch-register-gaps.py);
  * adds a stored file record to the register's entry in data/register-gaps-manifest.json and removes the
    matching failure record;
  * if an English and a French page for the same period are given, compares every table's numbers between
    the two languages and writes the result to docs/user-saved-snapshots-<register id>-<date>.json.

Honest limits, recorded in each manifest record: a browser save is the page as the browser rebuilt it, not
the server's original bytes, and the person saved it, not this script.  The recorded SHA-256 describes the
stored HTML only.  Idempotent: running again with the same files changes nothing.

Usage:
  python3 scripts/archive-user-saved-page.py --register GC-0420 \\
      --page URL=/path/to/saved-en.mht --page URL=/path/to/saved-fr.mht
"""
import argparse, datetime, email, email.policy, gzip, hashlib, html, json, pathlib, re, sys
from html.parser import HTMLParser
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "data/register-gaps-manifest.json"
GAP_DIR = ROOT / "data/register-gaps-2026-11"
BLOCK = ("Security Check", "Vérification de sécurité", "validating your web browser", "Enable JavaScript and cookies")


def folder_for(url):
    return "u-" + hashlib.sha256(url.encode()).hexdigest()[:16]


def read_mht(path):
    raw = pathlib.Path(path).read_bytes()
    msg = email.message_from_bytes(raw, policy=email.policy.default)
    part = next(p for p in msg.walk() if p.get_content_type() == "text/html")
    data = part.get_payload(decode=True)
    return raw, msg, data, (part.get_content_charset() or "utf-8")


class Tables(HTMLParser):
    """Collect each table as a list of rows of cell text."""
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
    p = Tables(); p.feed(main.group(0) if main else text); return p.tables


def numbers(cell):
    """Numbers in a cell with thousands separators removed and a decimal comma read as a point.
    Footnote labels ("Footnote a", "Note de bas de page 1") are ignored, and a hyphen between digits is a range
    separator ("2023-2024"), not a minus sign."""
    s = re.sub(r"Table\s+\d+[a-z]?\s+note\s+[a-z]\b|Note\s+[a-z]\s+de\s+table\s+\d+[a-z]?|(?:Footnote|Table note|Note de bas de page|Note de table)\s*\w+", " ", cell)
    s = s.replace("\u202f", "").replace("\xa0", "").replace("\u2011", "-")
    s = re.sub(r"(?<=\d) (?=\d{3}\b)", "", s)           # "4 247" -> "4247"
    s = re.sub(r"(?<=\d),(?=\d{3}\b)", "", s)            # "4,247" -> "4247"
    s = re.sub(r"(?<=\d),(?=\d)", ".", s)                # "38,5" -> "38.5"
    s = re.sub(r"(?<=\d)-(?=\d)", " ", s)                # "2023-2024" -> "2023 2024"
    return re.findall(r"-?\d+(?:\.\d+)?", s)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--register", required=True)
    ap.add_argument("--page", action="append", required=True, help="URL=path/to/file.mht")
    args = ap.parse_args()
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    entry = next(e for e in manifest["entries"] if e["id"] == args.register)
    report = {"register": args.register, "asOf": datetime.date.today().isoformat(), "pages": [], "crossCheck": []}
    stored = {}
    for spec in args.page:
        url, _, path = spec.partition("=")
        raw, msg, data, charset = read_mht(path)
        text = data.decode(charset)
        saved_from = str(msg.get("Snapshot-Content-Location", ""))
        a, b = urlsplit(url), urlsplit(saved_from)
        assert (a.netloc, a.path) == (b.netloc, b.path), ("saved from a different address", url, saved_from)
        assert not any(k in text for k in BLOCK), ("security-check page, not the report", url)
        lang = re.search(r'<html[^>]*lang="(\w+)"', text).group(1)
        assert lang == ("fr" if "/fr/" in a.path else "en"), ("unexpected language", lang, url)
        tabs = tables_of(text); assert tabs, ("no tables in page", url)
        title = html.unescape(re.search(r"<title>(.*?)</title>", text, re.S).group(1)).strip()
        d = GAP_DIR / folder_for(url); d.mkdir(parents=True, exist_ok=True)
        target = d / "page-snapshot.html.gz"
        with gzip.GzipFile(filename="page-snapshot.html", mode="wb", fileobj=open(target, "wb"), compresslevel=9, mtime=0) as gz:
            gz.write(data)
        digest = hashlib.sha256(data).hexdigest()
        assert hashlib.sha256(gzip.decompress(target.read_bytes())).hexdigest() == digest
        saved_at = email.utils.parsedate_to_datetime(str(msg["Date"])).astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        rec = {"url": url, "kind": "page-snapshot", "stored": True, "path": target.relative_to(ROOT).as_posix(),
               "bytes": len(data), "sha256": digest, "retrieved": saved_at,
               "provenance": "saved-by-person-from-browser", "savedWith": str(msg.get("From", "")).strip('"'),
               "savedFrom": saved_from, "uploadSha256": hashlib.sha256(raw).hexdigest(), "language": lang,
               "note": "Saved by a person in a normal browser because the publisher blocks automated retrieval. "
                       "The HTML is the page as the browser rebuilt it, not the server's original bytes; the SHA-256 describes this stored HTML only."}
        entry["files"] = [f for f in entry["files"] if f.get("url") != url] + [rec]
        entry["failures"] = [f for f in entry.get("failures", []) if f.get("url") != url]
        stored[url] = (lang, tabs)
        report["pages"].append({"url": url, "language": lang, "title": title, "tables": len(tabs), "storedHtmlBytes": len(data),
                                "sha256": digest, "savedAt": saved_at, "path": rec["path"]})
    # English and French pages for the same period: compare every table's numbers.  Rows are compared as a set
    # because provinces and similar labels sort differently in English and French.
    from collections import Counter
    def row_numbers(t):
        return Counter(k for k in (tuple(n for c in row for n in numbers(c)) for row in t) if k)
    by_period = {}
    for url, (lang, tabs) in stored.items():
        m = re.search(r"(\d{4}-\d{4})", url); by_period.setdefault(m.group(1) if m else url, {})[lang] = tabs
    for period, pair in sorted(by_period.items()):
        if set(pair) != {"en", "fr"}: continue
        en, fr = pair["en"], pair["fr"]
        res = {"period": period, "tablesEn": len(en), "tablesFr": len(fr), "identicalNumbers": 0, "different": []}
        for i, (te, tf) in enumerate(zip(en, fr)):
            ce, cf = row_numbers(te), row_numbers(tf)
            if ce == cf: res["identicalNumbers"] += 1
            else:
                res["different"].append({"table": i + 1, "rowsOnlyInEnglish": [list(k) for k in (ce - cf)][:5],
                                         "rowsOnlyInFrench": [list(k) for k in (cf - ce)][:5]})
        report["crossCheck"].append(res)
    # Percent self-check, per language: in tables shaped  label | total | (count, %) pairs  every % must equal
    # count / total to one decimal.  A value that fails is inconsistent with its own table.
    def num(x):
        v = numbers(x); return float(v[0]) if len(v) == 1 and re.fullmatch(r"[\d\s\u202f\xa0.,]+", x.strip()) else None
    for url, (lang, tabs) in stored.items():
        for ti, t in enumerate(tabs, 1):
            for row in t:
                if len(row) < 4 or len(row) % 2 != 0: continue
                total = num(row[1])
                if not total: continue
                for k in range(2, len(row), 2):
                    n, pc = num(row[k]), num(row[k + 1])
                    if n is None or pc is None: continue
                    from decimal import Decimal, ROUND_HALF_UP   # publishers round half up: 6.25 -> 6.3
                    want = float((Decimal(str(n)) * 100 / Decimal(str(total))).quantize(Decimal('0.1'), rounding=ROUND_HALF_UP))
                    if abs(want - pc) > 0.0001:
                        report.setdefault("_pm", []).append(
                            {"url": url, "language": lang, "table": ti, "row": row[0][:60], "count": n, "total": total,
                             "published": pc, "expected": want,
                             "rowNumbers": tuple(x for c in row for x in numbers(c))})
    # Classify each mismatch against the other language's page for the same period.
    summary = {"languagesDisagree": [], "languagesAgreeUnexplained": [], "languagesAgreeWithinRounding": 0, "noCounterpart": 0}
    for m in report.pop("_pm", []):
        period = (re.search(r"(\d{4}-\d{4})", m["url"]) or [None, m["url"]])[1]
        other = by_period.get(period, {}).get("fr" if m["language"] == "en" else "en")
        rec = {k: v for k, v in m.items() if k != "rowNumbers"}
        if other is None:
            summary["noCounterpart"] += 1; continue
        agree = row_numbers([r for t in other for r in t])[m["rowNumbers"]] > 0
        if not agree:
            rec["note"] = "the other language's page has different numbers in this row"
            summary["languagesDisagree"].append(rec)
        elif abs(m["published"] - m["expected"]) <= 0.1000001:
            summary["languagesAgreeWithinRounding"] += 1
        else:
            summary["languagesAgreeUnexplained"].append(rec)
    report["percentCheck"] = summary
    manifest_text = json.dumps(manifest, indent=1, ensure_ascii=False) + "\n"
    MANIFEST.write_text(manifest_text, encoding="utf-8")
    out = ROOT / f"docs/user-saved-snapshots-{args.register}.json"
    out.write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    for p in report["pages"]: print("stored", p["language"], p["tables"], "tables", p["sha256"][:12], p["path"])
    for c in report["crossCheck"]: print("cross-check", c["period"], f"{c['identicalNumbers']}/{c['tablesEn']} tables identical;", len(c["different"]), "differ")
    return 0


if __name__ == "__main__":
    sys.exit(main())
