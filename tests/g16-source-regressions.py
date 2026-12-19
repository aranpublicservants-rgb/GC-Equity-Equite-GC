"""G16 exact CSV source checks; not a replacement for rendered-page verification."""
import csv
import ast
import json
import re
from html import unescape
from decimal import Decimal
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

    def test_tc08_tc20_workbook_values_and_blanks_preserve_source(self):
        rows = read_csv("data/wave2-pses-2026-12/pses-2024-ee-intersectional-and-subgroups.csv")
        wanted = {("Black", "Q24"): ("55", "-22"), ("Black", "Q65"): ("12", "3"),
                  ("Black", "Q86"): ("87", "7"), ("Black", "Q87"): ("", ""),
                  ("Indigenous", "Q24"): ("72", "-3"), ("Indigenous", "Q58"): ("14", "2"),
                  ("Indigenous", "Q65"): ("17", "8"), ("Indigenous", "Q87"): ("", "")}
        for (group, question), expected in wanted.items():
            with self.subTest(group=group, question=question):
                actual = [r for r in rows if r["survey_year"] == "2024" and r["group_en"] == group and r["question"] == question]
                self.assertEqual(len(actual), 1)
                self.assertEqual((actual[0]["group_pct"], actual[0]["gap_pp"]), expected)

    @staticmethod
    def paragraphs(relative):
        source = (ROOT / relative).read_text(encoding="utf-8")
        return [" ".join(unescape(re.sub(r"<[^>]+>", "", p)).split())
                for p in re.findall(r"<p\b[^>]*>.*?</p>", source, flags=re.S)]

    def assert_note(self, relative, marker, phrases):
        matches = [p for p in self.paragraphs(relative) if marker in p]
        self.assertEqual(len(matches), 1, f"Missing or ambiguous note: {relative}: {marker}")
        for phrase in phrases:
            self.assertIn(phrase, matches[0], f"{relative}: {marker}")

    def test_tc10_wage_populations_are_separate_in_both_languages(self):
        path = "women-and-gender-equality-canada/index.html"
        self.assert_note(path, "Two published sources, March 31, 2024", ["85.3%", "22.8%", "9.4%", "3.9%", "84.1%", "25.5%", "12.3%", "5.3%", "416 employees", "no employee count", "do not combine the figures"])
        self.assert_note(path, "Deux sources publiées, au 31 mars 2024", ["85,3 %", "22,8 %", "9,4 %", "3,9 %", "84,1 %", "25,5 %", "12,3 %", "5,3 %", "416 employés", "ne donne pas le nombre d’employés", "sans combiner les chiffres"])

    def test_tc11_tc20_indigenous_workbook_variance_bilingual(self):
        self.assert_note("communities/indigenous/index.html", "The Treasury Board summary workbook linked above", ["72% for Q24", "14% for Q58", "17% for Q65", "69% (7,325 responses)", "20% (7,320)", "16% (7,320)", "Read the two publications separately"])
        self.assert_note("communities/indigenous/fr.html", "Le classeur sommaire du Conseil du Trésor", ["72 % pour la Q24", "14 % pour la Q58", "17 % pour la Q65", "69 % (7 325 réponses)", "20 % (7 320)", "16 % (7 320)", "Consultez les deux publications séparément"])
        self.assertEqual([69 - 72, 20 - 14, 16 - 17], [-3, 6, -1])

    def test_tc13_tc17_hicc_headcounts_and_wfa_series(self):
        path = "housing-infrastructure-and-communities-canada/index.html"
        self.assert_note(path, "Change between 2021 and 2022", ["All employees count was 628", "894 on March 31, 2022", "not members of a single equity group", "not the precise employment equity series", "do not establish why the total increased"])
        self.assert_note(path, "Changement entre 2021 et 2022", ["nombre total d’employés visés était de 628", "894 au 31 mars 2022", "non des membres d’un seul groupe désigné", "Les tableaux n’expliquent pas pourquoi le total a augmenté"])
        source = (ROOT / path).read_text(encoding="utf-8")
        payload = re.search(r'<script id="dp-data" type="application/json">(.*?)</script>', source, flags=re.S)
        self.assertIsNotNone(payload)
        data = json.loads(payload.group(1))
        def find_series(value):
            if isinstance(value, dict):
                if value.get("2021") == [628, 118, 18.8, 20.5] and value.get("2022") == [894, 207, 23.2, 22.3]:
                    return True
                return any(find_series(v) for v in value.values())
            if isinstance(value, list):
                return any(find_series(v) for v in value)
            return False
        self.assertTrue(find_series(data), "HICC visible minority headcounts and WFA values must stay distinct")

    def test_tc15_advertisement_source_notes_distinguish_units(self):
        note = (ROOT / "staffing-advertisement-source-notes.txt").read_text(encoding="utf-8")
        for phrase in ["2,429 distinct advertisement IDs", "1,405 advertisements for the first quarter", "not a formal reporting cutoff", "Do not add the two figures", "2 429 identifiants d’annonces distincts", "1 405 annonces pour le premier trimestre", "non une date limite officielle", "N’additionnez pas les deux chiffres"]:
            self.assertIn(phrase, note)

    def test_tc18_health_reporting_break_and_iaac_populations(self):
        health = "health-canada/index.html"
        self.assert_note(health, "Reporting break between 2020 and 2021", ["8.5% in 2020", "2.5% in 2021", "September 2020", "not directly comparable", "Do not interpolate or interpret the difference as departures"])
        self.assert_note(health, "Rupture de la série entre 2020 et 2021", ["8,5 % en 2020", "2,5 % en 2021", "septembre 2020", "pas directement comparables", "Ne pas interpoler ni interpréter cet écart comme des départs"])
        iaac = "impact-assessment-agency-of-canada/index.html"
        self.assert_note(iaac, "Two populations, March 31, 2025", ["550 employees", "586 employees", "Keep these totals separate", "586 is not the denominator"])
        self.assert_note(iaac, "Deux populations, au 31 mars 2025", ["550 employés", "586 employés", "Ces totaux doivent rester distincts", "586 n’est pas le dénominateur"])

    def test_tc19_cbsa_representation_and_benchmark_gaps(self):
        path = "canada-border-services-agency/index.html"
        self.assert_note(path, "Availability benchmark change", ["44.5% in 2023", "52.9% in 2024", "47.2% in 2023", "47.5% in 2024", "2016 Census", "2021 Census", "+397 to -859", "Do not read the change in the gap as a drop in representation"])
        self.assert_note(path, "Changement du repère de disponibilité", ["44,5 % en 2023", "52,9 % en 2024", "47,2 % en 2023", "47,5 % en 2024", "Recensement de 2016", "Recensement de 2021", "+397 à -859", "Ne pas interpréter ce changement d’écart comme une baisse de la représentation"])
        self.assertEqual(Decimal("47.2") - Decimal("44.5"), Decimal("2.7"))
        self.assertEqual(Decimal("47.5") - Decimal("52.9"), Decimal("-5.4"))
        self.assertEqual(7157 - 6760, 397)
        self.assertEqual(7581 - 8440, -859)

    def test_tc06_tc22_accommodation_polarity_and_matching_download(self):
        definitions = json.loads((ROOT / "assets/department-profile-index.json").read_text(encoding="utf-8"))["definitions"]
        self.assertEqual(definitions["Q86"]["field"], "ANSWER1")
        self.assertEqual(definitions["Q87"]["field"], "POSITIVE")
        rows = read_csv("duty-to-accommodate/dta-racialized-black-by-department.csv")
        def exact(dept, group):
            found = [r for r in rows if r["department"] == dept and r["group"] == group]
            self.assertEqual(len(found), 1)
            return found[0]
        row = exact("Public Service", "Black")
        self.assertEqual(tuple(row[k] for k in ("Q86", "Q86_n", "Q87", "Q87_n")), ("69", "1805", "82", "1265"))
        for group, expected in [("Racialized", ("74", "10", "", "")), ("Black", ("", "", "", ""))]:
            row = exact("Administrative Tribunals Support Service of Canada", group)
            self.assertEqual(tuple(row[k] for k in ("Q86", "Q86_n", "Q87", "Q87_n")), expected)
        source = (ROOT / "communities/black/index.html").read_text(encoding="utf-8")
        # These rows are the actual bilingual accommodation table data, not generic text matches.
        self.assertRegex(source, r'\["Q86","An accommodation measure was implemented \(among requesters\)","[^"]+",69,72\]')
        self.assertRegex(source, r'\["Q87","Satisfied with the measures implemented \(among those whose measures were implemented\)","[^"]+",82,77\]')
        self.assertIn("dta-racialized-black-by-department.csv", source)
        # Q24/Q65 are published in one bilingual table. Check each complete data row.
        for question, value in [("Q24", 51), ("Q65", 15)]:
            self.assertRegex(source, rf'<th scope="row">[^<]*\({question}\)</th><td>{value}%</td><td>\d+%</td>')
        # The untouched workbook differs from the authoritative reader. H05 companion PR #1189
        # supplies the full six-row provenance check; it remains a separate release dependency.
        workbook = read_csv("data/wave2-pses-2026-12/pses-2024-ee-intersectional-and-subgroups.csv")
        selected = {r["question"]: r["group_pct"] for r in workbook if r["group_en"] == "Black" and r["survey_year"] == "2024" and r["question"] in {"Q24", "Q65", "Q86", "Q87"}}
        self.assertEqual(selected, {"Q24": "55", "Q65": "12", "Q86": "87", "Q87": ""})

    def test_tc09_snps_canonical_builder_and_no_alternative_profile_tables(self):
        script = ast.parse((ROOT / "scripts/build-wave6-historical-context.py").read_text(encoding="utf-8"))
        value = next(n.value for n in script.body if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "SNPS18_FILES" for t in n.targets))
        records = ast.literal_eval(value)
        ids = {r[0] for r in records}
        self.assertIn("GC-0084", ids)
        self.assertTrue(ids.isdisjoint({"GC-0096", "GC-0097", "GC-0098"}))
        canonical = next(r for r in records if r[0] == "GC-0084")
        self.assertTrue(canonical[3].endswith("/CFPPSC_SNPS01.csv.gz"))
        coverage = json.loads((ROOT / "data/source-page-coverage.json").read_text(encoding="utf-8"))["sources"]
        indexed = {r["id"]: r for r in coverage}
        self.assertGreater(indexed["GC-0084"]["departmentProfiles"], 0)
        for identifier in ("GC-0096", "GC-0097", "GC-0098"):
            self.assertEqual(indexed[identifier]["departmentProfiles"], 0, identifier)
            # An alternative extract may remain a catalogue or file-browser entry, not inline evidence.
            self.assertTrue(set(indexed[identifier]["pages"].get("Integrated (dedicated)", [])).issubset({"data-catalogue.html", "survey-file-browser.html"}), identifier)

    def test_tc14_exact_historical_fte_edition_bridge(self):
        programs = [r for r in read_csv("data/public-source-archive-2026-11-24/federal-programs-actual-planned-employees.csv") if r["year"] == "2017"]
        drr = read_csv("data/public-source-archive-2026-11-24/drr-actual-fte-2017-18-en.csv")
        self.assertEqual(len(programs), 476)
        # 1,154 CSV rows including the header; DictReader yields 1,153 records.
        self.assertEqual(len(drr), 1153)
        def sums(rows, org, field):
            out = {}
            missing = 0
            for row in rows:
                value = row[field].strip()
                if value in ("", "."):
                    missing += 1
                    continue
                amount = Decimal(value)
                out[row[org]] = out.get(row[org], Decimal(0)) + amount
            return out, missing
        old, old_missing = sums(programs, "organization_id", "fte")
        new, new_missing = sums(drr, "Org_ID", "2017-18 Actual FTE")
        self.assertEqual((old_missing, new_missing), (0, 1))
        self.assertEqual(sum(old.values()), Decimal("354459.58"))
        self.assertEqual(sum(new.values()), Decimal("354836.58"))
        self.assertEqual(sum(new.values()) - sum(old.values()), Decimal("377.00"))
        self.assertEqual(new["348"] - old["348"], Decimal("493"))
        self.assertEqual(new["124"] - old["124"], Decimal("-11"))
        self.assertEqual(old["151"], Decimal("105"))
        self.assertNotIn("151", new)  # absent, not a published zero
        differences = {k: new.get(k, Decimal(0)) - old.get(k, Decimal(0)) for k in old.keys() | new.keys()}
        self.assertEqual({k: v for k, v in differences.items() if v != 0}, {"348": Decimal("493"), "124": Decimal("-11"), "151": Decimal("-105")})

    def test_tc16_archived_appointments_percentage_series_keeps_sex_dimension(self):
        rows = read_csv("data/psc/ar4d.csv")
        self.assertEqual(len(rows), 60)
        self.assertEqual({r["description_e"] for r in rows}, {"Percentage of appointments to the public service"})
        self.assertEqual({(r["sex_e"], r["sex_f"]) for r in rows}, {("Men", "Hommes"), ("Women", "Femmes")})
        full = {(r["FISCAL_YEAR"], r["emp_equity_designated_group_e"], r["sex_e"], r["description_e"]) for r in rows}
        without_sex = {(r["FISCAL_YEAR"], r["emp_equity_designated_group_e"], r["description_e"]) for r in rows}
        self.assertEqual(len(full), len(rows))
        self.assertEqual(len(without_sex), 30)
        self.assertTrue(all(Decimal(0) <= Decimal(r["n"]) <= Decimal(100) for r in rows))
        fixture = json.loads((ROOT / "tests/fixtures/g16-ar4d-drive-comparison.json").read_text(encoding="utf-8"))
        provenance = fixture["provenance"]
        self.assertEqual(sum(provenance["combinedSeriesCounts"].values()), 1616)
        self.assertEqual(provenance["combinedSeriesCounts"]["PSC_AR4D_APPOINTMENTS_SEX_HIST"], 60)
        self.assertEqual(provenance["combinedFullUniqueKeys"], 1616)
        self.assertEqual(provenance["combinedWithoutSexUniqueKeys"], 1586)
        indexed = {(r["FISCAL_YEAR"].replace("_", "-"), r["emp_equity_designated_group_e"], r["sex_e"], r["description_e"]): r for r in rows}
        self.assertEqual(len(fixture["rows"]), 60)
        seen = set()
        for r in fixture["rows"]:
            key = (r["year"], r["group"], r["sex"], r["metric"])
            self.assertNotIn(key, seen)
            seen.add(key)
            publisher = indexed[key]
            self.assertEqual(r["unit"], "percent")
            self.assertEqual((r["fr"], r["sexfr"], r["metricfr"]), (publisher["emp_equity_designated_group_f"], publisher["sex_f"], publisher["description_f"]))
            self.assertLessEqual(abs(Decimal(r["value"]) - Decimal(publisher["n"])), Decimal("0.00000001"))
        self.assertEqual(seen, set(indexed))

if __name__ == "__main__":
    unittest.main()
