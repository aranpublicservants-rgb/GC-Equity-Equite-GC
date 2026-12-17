import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class PublicAddressTests(unittest.TestCase):
    def run_checker(self, files, addresses):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'scripts').mkdir()
            (root / 'data').mkdir()
            shutil.copyfile(
                Path(__file__).resolve().parents[1] / 'scripts/check-public-addresses.py',
                root / 'scripts/check-public-addresses.py',
            )
            (root / 'data/public-addresses.json').write_text(
                json.dumps({'schema': 1, 'purpose': 'test', 'addresses': addresses}),
                encoding='utf-8',
            )
            for name, body in files.items():
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(body, encoding='utf-8')
            return subprocess.run(
                [sys.executable, str(root / 'scripts/check-public-addresses.py')],
                capture_output=True,
                text=True,
                check=False,
            )

    def test_substantive_language_routing_page_passes(self):
        result = self.run_checker(
            {
                'index.html': '<h1>Home</h1>',
                'fr/index.html': '<h1>Page</h1><script>location.replace("./?lang=fr")</script>',
            },
            ['', 'fr/'],
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn('0 meta-refresh shortcut pages', result.stdout)

    def test_meta_refresh_shortcut_fails_in_either_attribute_order(self):
        for meta in (
            '<meta http-equiv="refresh" content="0; url=../real/">',
            "<meta content='0;url=../real/' http-equiv='refresh'>",
        ):
            with self.subTest(meta=meta):
                result = self.run_checker(
                    {
                        'index.html': '<h1>Home</h1>',
                        'old/index.html': meta + '<a href="../real/">Moved</a>',
                        'real/index.html': '<h1>Real page</h1>',
                    },
                    ['', 'old/', 'real/'],
                )
                self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
                self.assertIn('META-REFRESH SHORTCUT', result.stdout)

    def test_unlisted_meta_refresh_shortcut_also_fails(self):
        result = self.run_checker(
            {
                'index.html': '<h1>Home</h1>',
                'old.html': '<meta http-equiv="refresh" content="0;url=index.html">',
            },
            [''],
        )
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)

    def test_missing_listed_address_fails(self):
        result = self.run_checker({'index.html': '<h1>Home</h1>'}, ['', 'missing/'])
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn('MISSING', result.stdout)


if __name__ == '__main__':
    unittest.main()
