import importlib.util
import json
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/audit-route-retirement.py'
spec = importlib.util.spec_from_file_location('retirement', SCRIPT)
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)


class RetirementTest(unittest.TestCase):
    def test_url_scope(self):
        targets = {'old/', 'obsolete.html'}
        match = audit.matching_route
        self.assertEqual(match('../old/index.html?lang=fr#data', 'nested/index.html', targets), 'old/')
        self.assertEqual(match(audit.BASE + 'old/#evidence', 'nested/index.html', targets), 'old/')
        self.assertEqual(match('/GC-Equity-Equite-GC/old', 'nested/index.html', targets), 'old/')
        self.assertIsNone(match('https://example.com/old/', 'index.html', targets))
        self.assertIsNone(match('old-other/', 'index.html', targets))
        self.assertIsNone(match('#old', 'index.html', targets))

    def test_visitor_and_maintenance_refs(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            files = {
                'index.html': '<a href="old/?lang=fr">Old</a><a href="old-other/">Other</a><script>const url="obsolete.html#data";</script>',
                'nested/index.html': '<meta http-equiv="refresh" content="0; url=../old/index.html"><a data-fr-href="../old/">FR</a>',
                'old/index.html': '<a href="./">Self</a>',
                'assets/department-pages.json': json.dumps({'organizations': [{'path':'old/'}, {'path':'old-other/'}]}),
                'website-directory/routes.json': json.dumps([{'path':'obsolete.html#data'}]),
                'sitemap.xml': '<urlset><url><loc>'+audit.BASE+'old/</loc></url></urlset>',
                'gc-site-topics.js': 'const route="old/?tool=test";',
                'tests/old.cjs': 'const route="old/";',
                'docs/history.html': '<a href="old/">History</a>',
            }
            for p, content in files.items():
                path = root / p
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content, encoding='utf-8')
            report = audit.audit(root, files, {'old/', 'obsolete.html'})
            self.assertEqual(report['visitor_reference_candidates'], 8)
            self.assertEqual(report['maintenance_reference_candidates'], 1)
            self.assertEqual(report['scan_errors'], [])
            self.assertNotIn('old/index.html', {f['file'] for f in report['findings']})
            self.assertNotIn('docs/history.html', {f['file'] for f in report['findings']})

    def test_deleted_routes_from_git_diff(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            def git(*args):
                subprocess.run(['git', *args], cwd=root, check=True, capture_output=True)
            git('init'); git('config', 'user.email', 'test@example.invalid'); git('config', 'user.name', 'Test')
            (root / 'old').mkdir(); (root / 'old/index.html').write_text('old')
            (root / 'obsolete.html').write_text('obsolete'); (root / 'index.html').write_text('home')
            git('add', '.'); git('commit', '-m', 'base')
            git('rm', 'old/index.html', 'obsolete.html'); git('commit', '-m', 'retire')
            self.assertEqual(audit.deleted_routes(root, 'HEAD~1'), {'old/', 'obsolete.html'})


if __name__ == '__main__':
    unittest.main()
