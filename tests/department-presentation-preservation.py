#!/usr/bin/env python3
import importlib.util
import json
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
SPEC=importlib.util.spec_from_file_location('updater',ROOT/'scripts/update-department-presentation.py')
MOD=importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)
PATH=ROOT/'dfo/index.html'
FIXTURE='<!doctype html><html lang="en"><head><title>Department</title></head><body><main><h1>Existing evidence</h1><section id="hiring"><table><caption>Published counts</caption><tr><td>SUPP</td></tr></table><a href="source.csv">Source</a><button>Download</button></section><section lang="fr">Données originales</section><script id="dp-data" type="application/json">{"value":"SUPP","population":"original"}</script></main></body></html>'

class Preservation(unittest.TestCase):
    def test_add_shared_shell_without_touching_evidence(self):
        updated=MOD.candidate(PATH,FIXTURE)
        self.assertNotEqual(updated,FIXTURE)
        self.assertEqual(MOD.preserved_content(updated),FIXTURE)
        self.assertEqual(MOD.candidate(PATH,updated),updated)
    def test_redirect_unchanged(self):
        redirect='<html><head><meta http-equiv="refresh" content="0;url=../other/"></head><body>Redirect</body></html>'
        self.assertEqual(MOD.candidate(PATH,redirect),redirect)
    def test_reject_loss(self):
        valid=MOD.candidate(PATH,FIXTURE)
        with patch.object(MOD.SHELL,'apply',return_value=valid.replace('SUPP','0',1)):
            with self.assertRaises(ValueError): MOD.candidate(PATH,FIXTURE)
    def test_reject_changed_head_content(self):
        valid=MOD.candidate(PATH,FIXTURE)
        with patch.object(MOD.SHELL,'apply',return_value=valid.replace('<title>Department','<title>Other')):
            with self.assertRaises(ValueError): MOD.candidate(PATH,FIXTURE)
    def test_reject_marked_unrelated_script(self):
        valid=MOD.candidate(PATH,FIXTURE)
        with patch.object(MOD.SHELL,'apply',return_value=valid.replace('gc-shared-shell.js','other.js')):
            with self.assertRaises(ValueError): MOD.candidate(PATH,FIXTURE)
    def test_reject_extra_attributes_and_inline_script(self):
        valid=MOD.candidate(PATH,FIXTURE)
        for modified in (valid.replace('data-gce-shared-shell="js"','data-gce-shared-shell="js" onload="bad()"'),
                         valid.replace('</script></head>','bad()</script></head>',1)):
            with patch.object(MOD.SHELL,'apply',return_value=modified):
                with self.assertRaises(ValueError): MOD.candidate(PATH,FIXTURE)
    def test_inventory_is_structural_and_bilingual(self):
        report=MOD.inventory()
        by={p['id']:p for p in report['profiles']}
        for id in ('dfo','dnd','isc','accessibility-standards-canada'):
            self.assertIn(id,by)
            self.assertTrue(by[id]['bilingual_panel_ids']['en'])
            self.assertTrue(by[id]['bilingual_panel_ids']['fr'])
        self.assertIn('coast-guard',by['dfo']['registered_sections'])
        self.assertIn('caf',by['dnd']['registered_sections'])
    def test_real_profiles_read_only(self):
        changes,profiles,skipped=MOD.plan()
        self.assertTrue(profiles)
        for path,old,new in changes:
            self.assertEqual(path.read_bytes().decode('utf-8'),old)
            self.assertEqual(MOD.preserved_content(old),MOD.preserved_content(new))
if __name__=='__main__':unittest.main()
