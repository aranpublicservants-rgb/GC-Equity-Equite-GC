#!/usr/bin/env python3
"""Regression checks for release gates. No network, token or repository mutation."""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("release_monitor", ROOT / "scripts/hourly-release-monitor.py")
monitor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)


class ReleaseGateTests(unittest.TestCase):
    def setUp(self):
        self.names = {"validate", "browser-smoke", "preflight"}
        self.protection = {
            "required_status_checks": {"strict": True, "contexts": sorted(self.names)},
            "enforce_admins": {"enabled": True},
        }
        self.pull = {"state": "open", "base": {"ref": "main", "sha": "base"}, "head": {"sha": "head"}}
        self.commit = {"sha": "head", "parents": [{"sha": "base"}]}
        self.green = [{"name": name, "bucket": "pass"} for name in sorted(self.names)]

    def test_strict_core_required(self):
        self.assertEqual(monitor.strict_required_contexts(self.protection), self.names)

    def test_unprotected(self):
        self.assertFalse(monitor.strict_required_contexts({}))

    def test_non_strict(self):
        self.protection["required_status_checks"]["strict"] = False
        self.assertFalse(monitor.strict_required_contexts(self.protection))

    def test_admin_bypass(self):
        self.protection["enforce_admins"]["enabled"] = False
        self.assertFalse(monitor.strict_required_contexts(self.protection))

    def test_missing_core(self):
        self.protection["required_status_checks"]["contexts"] = ["validate"]
        self.assertFalse(monitor.strict_required_contexts(self.protection))

    def test_current_candidate(self):
        self.assertTrue(monitor.candidate_is_current(self.pull, self.commit, "base"))
        self.assertFalse(monitor.candidate_is_current(self.pull, self.commit, "new-main"))

    def test_changed_head_or_parent(self):
        self.pull["head"]["sha"] = "new-head"
        self.assertFalse(monitor.candidate_is_current(self.pull, self.commit, "base"))
        self.pull["head"]["sha"] = "head"
        self.commit["parents"].append({"sha": "other"})
        self.assertFalse(monitor.candidate_is_current(self.pull, self.commit, "base"))

    def test_checks_green_and_optional_skip(self):
        self.assertTrue(monitor.checks_pass(self.names, self.green + [{"name": "optional", "bucket": "skipping"}], self.green))

    def test_missing_or_empty_checks(self):
        self.assertFalse(monitor.checks_pass(self.names, [], []))
        self.assertFalse(monitor.checks_pass(self.names, self.green, self.green[:-1]))

    def test_pending_failed_cancelled_or_skipped_required(self):
        for bucket in ("pending", "fail", "cancel", "skipping"):
            with self.subTest(bucket=bucket):
                changed = self.green[:-1] + [{**self.green[-1], "bucket": bucket}]
                self.assertFalse(monitor.checks_pass(self.names, changed, changed))

    def test_optional_failed_is_not_ignored(self):
        self.assertFalse(monitor.checks_pass(self.names, self.green + [{"name": "extra", "bucket": "fail"}], self.green))

    def test_findings_use_generated_candidate_gate(self):
        script = (ROOT / "scripts/submit-verified-automation.sh").read_text()
        self.assertIn("source-checksums|page-search|neural-search|findings) generated_only=true", script)
        self.assertIn("findings:assets/department-key-findings.json|findings:assets/department-key-findings/*|findings:data/checksums.sha256", script)
        self.assertLess(script.index('python3 scripts/check-site.py'), script.index('if "$generated_only"; then open_candidate; fi'))


if __name__ == "__main__":
    unittest.main()
