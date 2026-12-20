"""Regression tests for read-only source-register freshness diagnostics."""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from source_register_drift import summarize_drift


class DriftTests(unittest.TestCase):
    def test_department_count_and_metadata(self):
        previous = {"counts": {"departmental": 2}, "rows": [{"id": "A", "departmental": 2}]}
        expected = {"counts": {"departmental": 1}, "rows": [{"id": "A", "departmental": 1}]}
        report = summarize_drift(json.dumps(previous), expected)
        self.assertEqual(report["changed_rows"], 1)
        self.assertEqual(report["fields"], {"departmental": 1})
        self.assertEqual(report["metadata_fields"], ["counts"])
        self.assertEqual(report["changed_examples"][0]["fields"]["departmental"],
                         {"stored": 2, "expected": 1})
        self.assertEqual(previous["rows"][0]["departmental"], 2)
        self.assertEqual(expected["rows"][0]["departmental"], 1)

    def test_added_removed_missing_and_null(self):
        previous = {"rows": [{"id": "A"}, {"id": "B"}]}
        expected = {"rows": [{"id": "A", "verified": None}, {"id": "C"}]}
        report = summarize_drift(json.dumps(previous), expected)
        self.assertEqual(report["added_ids"], ["C"])
        self.assertEqual(report["removed_ids"], ["B"])
        self.assertEqual(report["changed_examples"][0]["fields"]["verified"],
                         {"stored": {"missing": True}, "expected": None})

    def test_bounded_examples_and_same_length_lists(self):
        previous = {"rows": [{"id": str(i), "hosted": ["old"]} for i in range(35)]}
        expected = {"rows": [{"id": str(i), "hosted": ["new"]} for i in range(35)]}
        report = summarize_drift(json.dumps(previous), expected)
        self.assertEqual(report["changed_rows"], 35)
        self.assertEqual(report["examples_omitted"], 5)
        self.assertEqual(report["fields"], {"hosted": 35})
        self.assertEqual(len(report["changed_examples"]), 30)
        self.assertEqual(report["changed_examples"][0]["fields"]["hosted"]["expected"],
                         {"items": 1, "preview": ["new"]})

    def test_missing_invalid_and_duplicate_register(self):
        expected = {"rows": []}
        self.assertEqual(summarize_drift(None, expected)["problem"], "generated file missing")
        for bad in ("not JSON", "[]", '{"rows":[{"id":"A"},{"id":"A"}]}'):
            self.assertIn("problem", summarize_drift(bad, expected))

    def test_format_and_order(self):
        expected = {"rows": [{"id": "A"}, {"id": "B"}]}
        self.assertTrue(summarize_drift(json.dumps(expected), expected)["formatting_only"])
        report = summarize_drift(json.dumps({"rows": list(reversed(expected["rows"]))}), expected)
        self.assertTrue(report["row_order_changed"])
        self.assertFalse(report["formatting_only"])


if __name__ == "__main__":
    unittest.main()
