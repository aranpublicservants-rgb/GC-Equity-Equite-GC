#!/usr/bin/env python3
import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from department_qa_scope import classify

REGISTRY = {'organizations': [{'path': 'isc/'}, {'path': 'dfo/'}, {'path': 'dnd/'}]}
HTML = '<div id="lang-en"></div><div id="lang-fr"></div>'
def read(version, path):
    return HTML

class ScopeTests(unittest.TestCase):
    def check(self, changes, expected, after=REGISTRY, reader=read):
        self.assertEqual(classify(changes, REGISTRY, after, reader), expected)
    def test_single(self):
        self.check([('M','isc/index.html')], ['isc/index.html'])
    def test_batch(self):
        self.check([('M','isc/index.html'),('M','dfo/index.html')], ['dfo/index.html','isc/index.html'])
    def test_shared_and_non_department_force_full(self):
        for path in ('gc-shared-shell.js','assets/department-pages.json','tests/abc.cjs','index.html','unknown/index.html','isc/app.js','data/a.csv'):
            with self.subTest(path=path):
                self.check([('M','isc/index.html'),('M',path)], [])
    def test_create_delete_rename_force_full(self):
        for status in ('A','D','R100','T'):
            self.check([(status,'isc/index.html')], [])
    def test_no_changes(self):
        self.check([], [])
    def test_registry_and_redirect_force_full(self):
        self.check([('M','isc/index.html')], [], {'organizations': []})
        self.check([('M','isc/index.html')], [], reader=lambda v,p: HTML+'<meta http-equiv="refresh">')
        self.check([('M','isc/index.html')], [], reader=lambda v,p: HTML+'<script>location.replace("/")</script>')
    def test_language_removed(self):
        self.check([('M','isc/index.html')], [], reader=lambda v,p:'<div id="lang-en"></div>')

if __name__ == '__main__':
    unittest.main()
