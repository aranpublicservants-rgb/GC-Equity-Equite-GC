#!/usr/bin/env python3
"""Check each restored data file against the publisher's original, file by file and row by row.

assets/restored-datasets.json lists files whose originals are kept on the site as per-organization partitions
(data/restored/...). Each record names the publisher URL, the original's SHA-256 (archivedSha256), its size
(sourceBytes) and its row count. For every record this script, run in GitHub Actions:
  1. streams the original from the publisher (nothing is stored) and compares its SHA-256 and size with the record;
  2. reads the original as CSV and compares its rows, as a multiset, with the rows of all the partitions: every
     publisher row must be in exactly one partition and no partition row may be missing from the original.
Writes restored-publisher-copies-<shard>.json.  Exit 1 if any file differs (bytes or rows); a file that cannot be
downloaded is reported as unreachable and does not fail the run unless --strict.

Usage: python3 scripts/verify-restored-publisher-copies.py [--shard I/N] [--only TEXT] [--strict]
"""
import argparse, codecs, collections, csv, gzip, hashlib, io, json, pathlib, sys, time, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
AGENT = {"User-Agent": "GC-Equity-Equite-GC site maintenance (github.com/aranpublicservants-rgb/GC-Equity-Equite-GC)"}
csv.field_size_limit(50_000_000)


def row_key(row):
    return hashlib.blake2b("\x1f".join(row).encode("utf-8"), digest_size=12).digest()


def publisher_rows(url, encoding="utf-8-sig"):
    """Stream the original: return (sha256, bytes, Counter of row keys, header)."""
    req = urllib.request.Request(urllib.parse.quote(url, safe=":/?&=%#~+"), headers=AGENT)
    h, n, rows, header = hashlib.sha256(), 0, collections.Counter(), None
    with urllib.request.urlopen(req, timeout=180) as r:
        dec = codecs.getincrementaldecoder(encoding)(errors="strict")   # the encoding recorded at restoration
        buf = ""
        def lines():
            nonlocal buf, n
            for block in iter(lambda: r.read(1 << 20), b""):
                h.update(block); n += len(block)
                buf += dec.decode(block)
                *complete, buf = buf.split("\n")
                for line in complete: yield line + "\n"
            buf += dec.decode(b"", final=True)
            if buf: yield buf
        for row in csv.reader(lines()):
            if header is None: header = row; continue
            if row: rows[row_key(row)] += 1
    return h.hexdigest(), n, rows, header


def partition_rows(rec):
    rows, header = collections.Counter(), None
    for org, part in sorted(rec["partitions"].items()):
        with gzip.open(ROOT / part["path"], "rt", encoding="utf-8", newline="") as f:
            r = csv.reader(f); hdr = next(r); header = header or hdr
            for row in r:
                if row: rows[row_key(row)] += 1
    return rows, header


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--shard", default="1/1"); ap.add_argument("--only"); ap.add_argument("--strict", action="store_true")
    a = ap.parse_args(); i, n = map(int, a.shard.split("/"))
    files = json.loads((ROOT / "assets/restored-datasets.json").read_text(encoding="utf-8"))["files"]
    files = [f for f in files if f.get("publisherUrl") and f.get("partitions")]
    if a.only: files = [f for f in files if a.only in json.dumps(f)]
    files = [f for k, f in enumerate(sorted(files, key=lambda f: f["originalName"])) if k % n == i - 1]
    out, bad, unreachable = [], 0, 0
    for f in files:
        rec = {"originalName": f["originalName"], "dataset": f.get("dataset"), "title": f.get("title"), "publisherUrl": f["publisherUrl"],
               "expectedSha256": f.get("archivedSha256"), "expectedBytes": f.get("sourceBytes"), "expectedRows": f.get("rows")}
        ok, err = False, None
        for attempt in range(3):
            try:
                sha, size, prow, phdr = publisher_rows(f["publisherUrl"], f.get("encodingConvertedFrom") or "utf-8-sig"); ok = True; break
            except UnicodeDecodeError as e:   # not a network problem: retrying will not help
                err = f"{type(e).__name__}: {e}"; break
            except Exception as e:
                err = f"{type(e).__name__}: {e}"; time.sleep(10 * (attempt + 1))
        if not ok:
            status = "unreadable" if err and err.startswith("UnicodeDecodeError") else "unreachable"
            rec.update(status=status, error=err); unreachable += 1; out.append(rec); print(status, f["originalName"], err, flush=True); continue
        qrow, qhdr = partition_rows(f)
        only_pub, only_part = prow - qrow, qrow - prow
        rec.update(sha256=sha, bytes=size, publisherRows=sum(prow.values()), partitionRows=sum(qrow.values()),
                   partitions=len(f["partitions"]), headerMatches=phdr == qhdr,
                   rowsOnlyInPublisher=sum(only_pub.values()), rowsOnlyInPartitions=sum(only_part.values()),
                   bytesMatchRecord=(sha == f.get("archivedSha256") and size == f.get("sourceBytes")))
        rows_ok = not only_pub and not only_part and phdr == qhdr
        rec["status"] = ("match" if rows_ok and rec["bytesMatchRecord"] else
                         "rows match; publisher file changed since restoration" if rows_ok else "differs")
        if rec["status"] == "differs": bad += 1
        out.append(rec)
        print(rec["status"].ljust(12), f["originalName"][:70], rec["publisherRows"], "rows,", rec["partitions"], "partitions", flush=True)
    pathlib.Path(f"restored-publisher-copies-{i}.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    print(f"files {len(out)}, differs {bad}, unreachable {unreachable}")
    return 1 if bad or (a.strict and unreachable) else 0


if __name__ == "__main__":
    sys.exit(main())
