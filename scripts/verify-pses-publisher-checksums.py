#!/usr/bin/env python3
"""Re-download the large PSES originals from the publisher and compare them with data/pses-large-manifest.json.

The manifest records, for each original CSV, the publisher URL, its size and its SHA-256 at the time it was
partitioned.  scripts/check-pses-partition-integrity.py proves the hosted partitions match the manifest; this
script closes the loop by proving the manifest still matches what the publisher serves today.

Streams each file (nothing is stored).  Writes pses-publisher-checksums-<collection>.json.
Exit 1 if any file differs from the manifest (size or SHA-256): either the publisher changed the file or the
manifest is wrong; both need a person to look.  A file that cannot be downloaded is reported as unreachable
and does not fail the run (publisher outages are common), unless --strict is given.

Usage: python3 scripts/verify-pses-publisher-checksums.py [collection ...] [--strict]
"""
import datetime, hashlib, json, pathlib, sys, time, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
args = [a for a in sys.argv[1:] if not a.startswith("--")]
strict = "--strict" in sys.argv
manifest = json.loads((ROOT / "data/pses-large-manifest.json").read_text())
sets = [d for d in manifest["datasets"] if not args or d["folder"] in args]
assert sets, ("no such collection", args)


# Same identification as scripts/partition-large-pses.py, which downloaded these files successfully.  With a
# generic agent, www.canada.ca accepted the connection but sent nothing (read timeouts on every file, 2026-11-30).
AGENT = {"User-Agent": "GC-Equity-Equite-GC site maintenance (github.com/aranpublicservants-rgb/GC-Equity-Equite-GC)"}


def fetch(url):
    last = None
    for attempt in range(3):
        try:
            safe = urllib.parse.quote(url, safe=":/?&=%#~")   # non-ASCII names (e.g. "données") must be percent-encoded
            req = urllib.request.Request(safe, headers=AGENT)
            h, n = hashlib.sha256(), 0
            with urllib.request.urlopen(req, timeout=120) as r:
                for block in iter(lambda: r.read(1 << 20), b""):
                    h.update(block); n += len(block)
            return n, h.hexdigest(), None
        except Exception as e:  # network errors only; a wrong checksum is not an exception
            last = f"{type(e).__name__}: {e}"; time.sleep(2 ** attempt * 5)
    return None, None, last


bad = unreachable = 0
for d in sets:
    out = {"collection": d["folder"], "checked": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "files": []}
    for s in d["sources"]:
        n, sha, err = fetch(s["url"])
        if err: status = "unreachable"; unreachable += 1
        elif n == s["bytes"] and sha == s["sha256"]: status = "match"
        else: status = "differs"; bad += 1
        out["files"].append({"url": s["url"], "status": status, "expectedBytes": s["bytes"], "expectedSha256": s["sha256"],
                             "bytes": n, "sha256": sha, **({"error": err} if err else {})})
        print(status.ljust(11), d["folder"], s["url"].rsplit("/", 1)[-1], err or "", flush=True)
    pathlib.Path(f"pses-publisher-checksums-{d['folder']}.json").write_text(json.dumps(out, indent=1) + "\n")
print(f"differs {bad}, unreachable {unreachable}")
sys.exit(1 if bad or (strict and unreachable) else 0)
