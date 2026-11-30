#!/usr/bin/env python3
"""Check actual hosted PSES gzip files, not just manifest totals."""
import csv
import gzip
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(sys.argv[1])
branch = sys.argv[2]
collection = sys.argv[3] if len(sys.argv) > 3 else "pses-2024"
main = json.loads((ROOT / "data/pses-large-manifest.json").read_text())
expected = next(d for d in main["datasets"] if d["folder"] == collection)["sources"]
actual = json.loads((DATA / "pses" / collection / "manifest.json").read_text())["sources"]
assert expected == actual, "The main and data-branch manifests differ"
csv.field_size_limit(10_000_000)
results = []
for source in expected:
    folder = DATA / "pses" / source["directory"]
    assert folder.is_dir(), folder
    parts = source["parts"]
    assert len(parts) == len({p["file"] for p in parts}), source["directory"]
    assert {p.name for p in folder.glob("*.csv.gz")} == {p["file"] for p in parts}, folder
    count = 0
    header = None
    for part in parts:
        p = folder / part["file"]
        assert p.stat().st_size == part["bytes"], (p, "size")
        h = hashlib.sha256()
        with p.open("rb") as f:
            for block in iter(lambda: f.read(1024*1024), b""):
                h.update(block)
        assert h.hexdigest() == part["sha256"], (p, "checksum")
        # Latin-1 is a reversible byte mapping for CSV framing: no decoding
        # replacement is introduced, and no file is rewritten.
        with gzip.open(p, "rt", encoding="latin-1", newline="") as f:
            r = csv.reader(f)
            this_header = next(r)
            if header is None:
                header = this_header
            assert header == this_header, (p, "header")
            n = sum(1 for _ in r)
        assert n == part["rows"], (p, n, part["rows"])
        count += n
    assert count == source["rows"], (source["directory"], count)
    result = {"source":source["directory"],"files":len(parts),"rows":count,
              "compressedBytes":sum(p["bytes"] for p in parts),
              "sourceSha256":source["sha256"]}
    results.append(result)
    print("PASS", json.dumps(result), flush=True)
out = {"collection":collection,"dataBranchCommit":branch,"method":"Actual gzip size and SHA-256; CSV record counts and identical headers in every partition; compared with both manifests. This verifies stored partitions, not byte identity of a separate Google Drive copy or original source row order.","sources":results}
(ROOT / "docs" / f"pses-partition-integrity-{collection}-{__import__('datetime').date.today().isoformat()}.json").write_text(json.dumps(out,indent=2)+"\n")
print("PASS:", len(results), "sources,", sum(r["files"] for r in results), "files,", sum(r["rows"] for r in results), "published table rows (not people)", flush=True)
