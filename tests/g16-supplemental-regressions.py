"""Supplemental G16 source/static assertions. No production or hold mutation."""
import csv
import json
import re
import unittest
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def read(path):
    return (ROOT / path).read_text(encoding="utf-8-sig")
def data(path):
    return json.loads(read(path))
def csv_rows(path):
    with (ROOT / path).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.reader(f))[1:]

class Supplemental(unittest.TestCase):
    def test_fixture_contract(self):
        cases = data("tests/fixtures/g16-supplemental-cases.json")["cases"]
        self.assertEqual([c["test_id"] for c in cases], [f"G16-TC-{i}" for i in range(23,31)])
        self.assertTrue(all(len(c)==12 and all(isinstance(v,str) and v.strip() for v in c.values()) for c in cases))

    def test_tc24_parks_notes_preserve_both_counts(self):
        html = read("parks-canada/index.html")
        for lang, tokens in (("en", ("380", "385", "6.3%", "6.4%", "5,997")), ("fr", ("380","385","6,3 %","6,4 %","5 997"))):
            match = re.search(r'<p[^>]*id="h07-parks-2025-'+lang+r'"[^>]*>.*?</p>', html, re.S)
            self.assertIsNotNone(match, f"missing Parks note {lang}")
            self.assertTrue(all(t in match.group(0) for t in tokens))
    def test_tc25_personnel_spending_register_exclusion(self):
        rows = data("data/source-page-coverage.json")["sources"]
        rec = next(r for r in rows if r["id"]=="GC-0515")
        self.assertFalse(rec["eligible"])
        self.assertEqual(rec["status"], "Held or excluded")
        self.assertEqual(rec["integratedPages"],0)
        # Scope is this registry entry only, not an all-surface export audit.

    def test_tc27_csis_hold_registry(self):
        rec = data("data/source-page-holds.json")["holds"]["GC-0391"]
        self.assertEqual(rec["status"],"held")
        self.assertIn("90.00%",rec["reason"])
        rows = data("data/source-page-coverage.json")["sources"]
        rec = next(r for r in rows if r["id"]=="GC-0391")
        self.assertEqual(rec["integratedPages"],0)
        # Separate defect: page prose says value is shown as published. Render/route quarantine remains unverified.

    def test_tc29_cer_original_conflict_preserved(self):
        prefix = "data/department-ee-2024-25/canada-energy-regulator/canada-energy-regulator-2024-25-t4-representation-by-eeog-"
        en, fr = [csv_rows(prefix+lang+".csv") for lang in ("en","fr")]
        e, f = [next(r for r in rows if r[0].startswith("04")) for rows in (en,fr)]
        self.assertEqual((e[1],f[1]),("39","31"))
        self.assertEqual((sum(int(r[1]) for r in en),sum(int(r[1]) for r in fr)),(596,588))
        percent = lambda r: [Decimal(re.match(r"[0-9]+[.,][0-9]+",x).group().replace(",",".")) for x in r[2:]]
        self.assertEqual(percent(e),percent(f))
        self.assertEqual(percent(e),list(map(Decimal,["53.8","7.7","15.4","10.3"])))
        # Source preservation only. Does not authorize a reader disposition.

    def test_tc26_tc28_reference_arithmetic_only(self):
        self.assertEqual(1621+820-607-1369,465)
        self.assertEqual(round(Decimal(1528)*100/Decimal(14738),1),Decimal("10.4"))
        self.assertEqual(round(Decimal(1528)*100/Decimal(14152),1),Decimal("10.8"))

if __name__ == "__main__":
    unittest.main()
