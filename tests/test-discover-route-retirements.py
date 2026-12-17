import runpy
import tempfile
import unittest
from pathlib import Path

discover = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'scripts/discover-route-retirements.py'))['discover']


class DiscoveryTests(unittest.TestCase):
    def test_candidates_and_evidence_flags(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            files = {
                'index.html': '<a href="old/">Legacy</a>',
                'new/index.html': '<link rel="canonical" href="./"><h1>Real page</h1>',
                'old/index.html': '<meta http-equiv="refresh" content="0;url=../new/#section"><a href="../new/#section">Moved</a>',
                'old/data.csv': 'x\n1\n',
                'fr/index.html': '<script>location.replace("../new/"+location.search)</script><section data-gce-wave="a"><a href="../old/data.csv">CSV</a></section>',
                'missing/index.html': '<meta http-equiv="refresh" content="0;url=../absent/">',
                'external/index.html': '<meta http-equiv="refresh" content="0;url=https://example.org/">',
                'normal/index.html': '<link rel="canonical" href="../new/"><table></table>',
                'docs/example.html': '<meta http-equiv="refresh" content="0;url=../new/">'
            }
            for name, body in files.items():
                p = root / name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text(body, encoding='utf-8')
            result = discover(root, files)
            self.assertEqual(result['html_scanned'], 7)
            self.assertEqual(result['forwarding_candidates'], 4)
            rows = {r['route']: r for r in result['candidates']}
            self.assertEqual(rows['old/']['visitor_reference_candidates'], 1)
            self.assertIn('other-files-in-directory', rows['old/']['review_flags'])
            self.assertIn('query-or-fragment-destination', rows['old/']['review_flags'])
            self.assertIn('embedded-evidence', rows['fr/']['review_flags'])
            self.assertIn('download-or-source-file', rows['fr/']['review_flags'])
            self.assertIn('query-or-fragment-behaviour', rows['fr/']['review_flags'])
            self.assertEqual(rows['missing/']['missing_destinations'], ['absent/'])
            self.assertIn('external-or-unresolved-link', rows['external/']['review_flags'])
            self.assertNotIn('normal/', rows)
            self.assertFalse(result['scan_errors'])


if __name__ == '__main__':
    unittest.main()
