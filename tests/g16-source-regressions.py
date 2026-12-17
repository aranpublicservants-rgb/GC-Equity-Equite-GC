"""G16 exact CSV source checks; not a replacement for rendered-page verification."""
import csv
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

def read_csv(relative):
    with (ROOT / relative).open(encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))

class G16SourceChecks(unittest.TestCase):
    def test_tc02_genuine_zero_percentage_point_difference(self):
        rows = read_csv("data/wave2-pses-2026-12/pses-2024-ee-intersectional-and-subgroups.csv")
        found = [r for r in rows if r["group_en"] == "Woman" and r["question"] == "Q55" and r["survey_year"] == "2024"]
        self.assertTrue(found, "Woman Q55 must remain in the workbook extract")
        self.assertTrue(any((r["group_pct"], r["all_other_pct"], r["gap_pp"]) == ("72", "72", "0") for r in found), "Published zero percentage-point gap must remain numeric")

    def test_tc07_tc21_unpublished_fte_is_not_zero_and_published_value_preserved(self):
        rows = read_csv("canada-border-services-agency/data/canada-border-services-agency-annual-fte-2017-2026.csv")
        by_year = {r["fiscal_year_exercice"]: r for r in rows}
        self.assertEqual(len(by_year), len(rows), "No duplicated fiscal years")
        old = by_year["2024-25"]
        self.assertEqual((old["actual_fte_etp_reels"], old["actual_status_etat_des_etp_reels"], old["source_register_id"]), ("16890", "published", "GC-0361"))
        new = by_year["2025-26"]
        self.assertEqual((new["actual_fte_etp_reels"], new["planned_fte_etp_prevus"], new["actual_minus_planned_ecart_reels_moins_prevus"], new["actual_status_etat_des_etp_reels"], new["source_register_id"]), ("", "", "", "not_in_source_edition", "GC-0361"))

if __name__ == "__main__":
    unittest.main()
