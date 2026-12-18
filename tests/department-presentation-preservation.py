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
ENTRY={'id':'example','path':'example/','en':'Example Agency','fr':'Agence exemple','sections':['data-guide','who-works','data-library'],'specialized':False}
PRESENTATION_FIXTURE='''<!doctype html><html lang="en"><head><title>Example Agency</title></head><body><main>
<div id="lang-en" lang="en"><nav class="contents"><ol><li><a href="#data-library">All Example Agency datasets</a></li></ol></nav><label>Jump<select><option value="data-library">All Example Agency datasets</option></select></label><section aria-labelledby="data-library"><h2 id="data-library">All Example Agency datasets</h2><p>Existing English library.</p><div class="dp-library"><select><option>Loading</option></select></div></section></div>
<div id="lang-fr" lang="fr" hidden><nav class="contents"><ol><li><a href="#guide-donnees">Trouver des données sur cet organisme</a></li><li><a href="#qui-travaille">L’effectif de cet organisme</a></li><li><a href="#bibliotheque">Tous les jeux de données de cet organisme</a></li></ol></nav><label>Aller<select><option value="guide-donnees">Trouver des données sur cet organisme</option><option value="qui-travaille">L’effectif de cet organisme</option><option value="bibliotheque">Tous les jeux de données de cet organisme</option></select></label><section aria-labelledby="guide-donnees"><h2 id="guide-donnees">Trouver des données sur cet organisme</h2><p>Guide existant.</p></section><section aria-labelledby="qui-travaille"><h2 id="qui-travaille">L’effectif de cet organisme</h2><table><caption>Effectif publié</caption><tr><td>SUPP</td></tr></table></section><section aria-labelledby="bibliotheque"><h2 id="bibliotheque">Tous les jeux de données de cet organisme</h2><p>Bibliothèque existante.</p><div class="dp-library"><select><option>Chargement</option></select></div></section></div>
<script id="dp-data" type="application/json">{"value":"SUPP","population":"original"}</script></main></body></html>'''

class Preservation(unittest.TestCase):
    def test_add_shared_shell_without_touching_evidence(self):
        updated=MOD.candidate(PATH,FIXTURE)
        self.assertNotEqual(updated,FIXTURE)
        self.assertEqual(MOD.preserved_content(updated),FIXTURE)
        self.assertEqual(MOD.candidate(PATH,updated),updated)
    def test_static_aran_noscript_and_named_french_headings(self):
        path=ROOT/'example/index.html'
        updated=MOD.candidate(path,PRESENTATION_FIXTURE,ENTRY)
        for name in MOD.ARAN_CSS:
            self.assertEqual(updated.count(f'data-gce-aran="{name}"'),1)
            self.assertIn(f'../assets/{name}?v={MOD.ARAN_VERSION}',updated)
        self.assertEqual(updated.count('data-gce-aran-shell="js"'),1)
        self.assertIn('<body class="gce-aran gce-aran-shell gce-aran-dept">',updated)
        self.assertEqual(updated.count('data-gce-department-noscript="data-library"'),2)
        self.assertIn(MOD.DATA_LIBRARY_NOSCRIPT['en'],updated)
        self.assertIn(MOD.DATA_LIBRARY_NOSCRIPT['fr'],updated)
        for named in ('Trouver des données : Agence exemple','Effectif : Agence exemple','Jeux de données : Agence exemple'):
            self.assertEqual(updated.count(named),3)
        for generic in ('Trouver des données sur cet organisme','L’effectif de cet organisme','Tous les jeux de données de cet organisme'):
            self.assertNotIn(generic,updated)
        self.assertEqual(MOD.preserved_content(updated,ENTRY),MOD.preserved_content(PRESENTATION_FIXTURE,ENTRY))
        self.assertEqual(MOD.candidate(path,updated,ENTRY),updated)
        self.assertTrue(MOD.presentation_status(updated,ENTRY))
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
        self.assertIn('profiles_with_static_aran_presentation',report)
        self.assertIn('static_aran_presentation',by['accessibility-standards-canada'])
    def test_real_profiles_read_only(self):
        changes,profiles,skipped=MOD.plan()
        self.assertTrue(profiles)
        for path,old,new in changes:
            self.assertEqual(path.read_bytes().decode('utf-8'),old)
            self.assertEqual(MOD.preserved_content(old),MOD.preserved_content(new))
if __name__=='__main__':unittest.main()
