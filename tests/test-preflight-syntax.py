#!/usr/bin/env python3
"""Exercise syntax preflight on isolated files, without running their contents."""
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from preflight_syntax import check_file


class SyntaxTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def write(self, name, content):
        path = self.root / name
        path.write_bytes(content.encode("utf-8"))
        return path

    def test_valid_python_not_executed(self):
        self.write("valid.py", "raise RuntimeError('must not execute')\n")
        self.assertTrue(check_file(self.root, "valid.py"))

    def test_invalid_python(self):
        self.write("bad.py", "return 1\n")
        with self.assertRaisesRegex(SystemExit, "bad.py"):
            check_file(self.root, "bad.py")

    def test_valid_shell_not_executed(self):
        self.write("valid.sh", "exit 42\n")
        self.assertTrue(check_file(self.root, "valid.sh"))

    def test_invalid_shell(self):
        self.write("bad.sh", "if true; then\n")
        with self.assertRaisesRegex(SystemExit, "bad.sh"):
            check_file(self.root, "bad.sh")

    def test_json(self):
        self.write("valid.json", '{"a": 1}')
        self.assertTrue(check_file(self.root, "valid.json"))
        self.write("bad.json", '{"a": NaN}')
        with self.assertRaisesRegex(SystemExit, "bad.json"):
            check_file(self.root, "bad.json")

    def test_javascript(self):
        self.write("valid.mjs", "throw Error('must not execute');")
        self.assertTrue(check_file(self.root, "valid.mjs"))
        self.write("bad.cjs", "const = 1;")
        with self.assertRaisesRegex(SystemExit, "bad.cjs"):
            check_file(self.root, "bad.cjs")

    def test_symlink_and_missing(self):
        target = self.write("valid.py", "pass\n")
        (self.root / "link.py").symlink_to(target)
        for name in ("link.py", "missing.py"):
            with self.subTest(name=name), self.assertRaises(SystemExit):
                check_file(self.root, name)

    def test_unrelated_file(self):
        self.assertFalse(check_file(self.root, "readme.md"))


if __name__ == "__main__":
    unittest.main()
