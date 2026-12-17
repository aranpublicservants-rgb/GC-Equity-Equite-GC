#!/usr/bin/env python3
"""Regression checks for generated placement download labels."""
import importlib.util
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    "apply_view_placements", ROOT / "scripts/apply-view-placements.py"
)
placements = importlib.util.module_from_spec(spec)
spec.loader.exec_module(placements)


class DownloadLabelTests(unittest.TestCase):
    def setUp(self):
        self.original_root = placements.ROOT
        self.temp = tempfile.TemporaryDirectory()
        placements.ROOT = Path(self.temp.name)

    def tearDown(self):
        placements.ROOT = self.original_root
        self.temp.cleanup()

    def make_file(self, name, size):
        path = placements.ROOT / name
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("wb") as handle:
            handle.truncate(size)
        return name

    def test_small_csv_has_no_size(self):
        name = self.make_file("data/table.csv", 999_999)
        self.assertEqual(
            placements.download_label(name, False),
            "Download the published table (CSV) / "
            "Télécharger le tableau publié (CSV)",
        )
        self.assertEqual(
            placements.download_label(name, True),
            "Télécharger le tableau publié (CSV)",
        )

    def test_large_csv_gzip_states_format_and_size(self):
        name = self.make_file("data/table.csv.gz", 3_140_000)
        self.assertEqual(
            placements.download_label(name, False),
            "Download the published table (CSV, GZIP, 3.1 MB) / "
            "Télécharger le tableau publié (CSV, GZIP, 3,1 Mo)",
        )
        self.assertEqual(
            placements.download_label(name, True),
            "Télécharger le tableau publié (CSV, GZIP, 3,1 Mo)",
        )

    def test_xlsx_is_not_called_csv(self):
        name = self.make_file("data/documentation.xlsx", 6_200_000)
        self.assertIn("(XLSX, 6.2 MB)", placements.download_label(name, False))
        self.assertIn("(XLSX, 6,2 Mo)", placements.download_label(name, True))

    def test_html_gzip_is_a_file_not_a_table(self):
        name = self.make_file("data/page-snapshot.html.gz", 500)
        self.assertEqual(
            placements.download_label(name, False),
            "Download the published file (HTML, GZIP) / "
            "Télécharger le fichier publié (HTML, GZIP)",
        )

    def test_unknown_gzip_inner_format_is_not_invented(self):
        name = self.make_file("data/annexe-d-eng.d.gz", 500)
        self.assertEqual(
            placements.download_label(name, True),
            "Télécharger le fichier publié (GZIP)",
        )


if __name__ == "__main__":
    unittest.main()
