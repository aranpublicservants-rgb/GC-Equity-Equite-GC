#!/usr/bin/env python3
"""Validate every route against its exact source-specific identity and cells."""
import argparse
import base64
import gzip
import json
import re
import subprocess
import unicodedata
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote,urlsplit

R=Path(__file__).resolve().parents[1]
J=lambda p:json.loads((R/p).read_text())
N=lambda x:re.sub('[^a-z0-9]','',unicodedata.normalize('NFD',str(x)).encode('ascii','ignore').decode().lower())
registry=J('assets/department-pages.json');cross=J('data/department-identity-crosswalk.json')
redirects=J('data/department-duplicate-routes.json')['routes']
profiles=J('assets/department-profile-index.json');series=J('data/tbs-departmental-representation-2017-2025.json')['orgs'];staffing=J('data/snps-2025-by-organization.json')['orgs'];women=J('data/tbs-women-departmental-2025.json')['orgs']
template=[s['id'] for s in J('data/department-page-template.json')['sections']]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--require-presentation-contract',action='store_true',
 help='Require static ARAN assets/body classes, data-library noscript fallback and named French headings on every generated profile. Use only on the sequenced regeneration/update candidate.')
args=parser.parse_args()

# Static presentation contract. Keep identical in build-department-pages.py
# and update-department-presentation.py.
ARAN_VERSION='20261216-polish1'
ARAN_CSS=('aran-design.css','aran-shell.css','aran-department.css')
ARAN_BODY_CLASSES=('gce-aran','gce-aran-shell','gce-aran-dept')
DATA_LIBRARY_NOSCRIPT={
 'en':'The dataset picker needs JavaScript. The tables, source notes and direct download links already shown on this page remain available without it.',
 'fr':'Le sélecteur de jeux de données exige JavaScript. Les tableaux, les notes sur les sources et les liens de téléchargement direct déjà affichés sur cette page restent accessibles sans JavaScript.',
}
FRENCH_HEADINGS={
 'guide-donnees':('data-guide','Trouver des données sur cet organisme','Trouver des données : {fr}'),
 'qui-travaille':('who-works','L’effectif de cet organisme','Effectif : {fr}'),
 'bibliotheque':('data-library','Tous les jeux de données de cet organisme','Jeux de données : {fr}'),
}
# The builder and preservation updater must carry the same contract even
# before the sequenced profile regeneration/update batch is applied.
for script in ('scripts/build-department-pages.py','scripts/update-department-presentation.py'):
 source_text=(R/script).read_text()
 for required in (ARAN_VERSION,*ARAN_CSS,*ARAN_BODY_CLASSES,'data-gce-department-noscript',
                  DATA_LIBRARY_NOSCRIPT['en'],DATA_LIBRARY_NOSCRIPT['fr'],
                  'Trouver des données : ','Effectif : ','Jeux de données : '):
  assert required in source_text,(script,'presentation contract missing',required)

class Page(HTMLParser):
 def __init__(self):
  super().__init__();self.ids=[];self.hrefs=[];self.assets=[];self.navs=[];self.headings=[];self.nav=False;self.h2=None;self.tables=0;self.captions=0;self.need_source=False
  self.body_classes=[];self.heading_texts={};self.nav_texts={};self.option_texts={};self.noscript_texts=[]
  self._capture=None;self._capture_key=None;self._capture_text=[];self._noscript_depth=0;self._noscript_text=[]
 def _start_capture(self,kind,key):
  self._capture=kind;self._capture_key=key;self._capture_text=[]
 def _finish_capture(self):
  if not self._capture:return
  text=' '.join(''.join(self._capture_text).split())
  target={'heading':self.heading_texts,'nav':self.nav_texts,'option':self.option_texts}[self._capture]
  target.setdefault(self._capture_key,[]).append(text)
  self._capture=None;self._capture_key=None;self._capture_text=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if a.get('id'):self.ids.append(a['id'])
  if tag=='body':self.body_classes=a.get('class','').split()
  if tag=='noscript':self._noscript_depth+=1;self._noscript_text=[]
  if tag=='a' and a.get('href','').startswith('#'):
   self.hrefs.append(a['href'][1:])
   if self.nav:
    self.navs.append(a['href'][1:]);self._start_capture('nav',a['href'][1:])
  if tag=='nav' and a.get('class')=='contents':self.nav=True
  if tag=='option' and a.get('value'):self._start_capture('option',a['value'])
  if tag=='h2':
   assert not self.need_source,'Table has no source before the next section'
   self.h2=a.get('id')
   if self.h2:self._start_capture('heading',self.h2)
  if tag=='table':
   assert not self.need_source,'Table has no following source'
   self.tables+=1
  if tag=='caption':self.captions+=1
  if tag=='p' and 'source' in a.get('class','').split():self.need_source=False
  if tag=='script' and a.get('src'):self.assets.append((tag,a['src'],a))
  if tag=='link' and a.get('rel')=='stylesheet':self.assets.append((tag,a['href'],a))
 def handle_data(self,data):
  if self._capture:self._capture_text.append(data)
  if self._noscript_depth:self._noscript_text.append(data)
 def handle_endtag(self,tag):
  if tag=='noscript' and self._noscript_depth:
   self._noscript_depth-=1
   if not self._noscript_depth:self.noscript_texts.append(' '.join(''.join(self._noscript_text).split()))
  if tag=='nav':self.nav=False
  if tag=='a' and self._capture=='nav':self._finish_capture()
  if tag=='option' and self._capture=='option':self._finish_capture()
  if tag=='h2' and self.h2:
   if self._capture=='heading':self._finish_capture()
   self.headings.append(self.h2);self.h2=None
  if tag=='table':self.need_source=True

retired=cross.get('retiredProfileIdentities', [])
assert registry['selectorLabels']==cross['selectorLabels']
assert len(registry['selectorLabels'])+len(retired)==255
assert len(registry['organizations'])==len(cross['organizations'])
assert {o['en'] for o in registry['organizations']}=={o['en'] for o in cross['organizations']}
if retired:
 contracts=J('scripts/keyword-search-named-destination-migrations-2026-12-15.json')['retirements']
 assert len(retired)==len(contracts)==2
 mapped={m['from']:m for m in contracts}
 assert len(mapped)==2 and {row['originalRoute'] for row in retired}==set(mapped)
 active_names={N(n) for l in registry['selectorLabels'] for n in (l['en'],l['fr'])}
 active_routes={o['path'] for o in registry['organizations']}
 for row in retired:
  route=row['originalRoute']; target=row['retainedReader']; label=row['selectorLabel']; identity=row['identity']; contract=mapped[route]
  assert set(label)=={'en','fr'} and all(identity[k]==label[k] for k in label)
  assert {N(label['en']),N(label['fr'])}.isdisjoint(active_names)
  assert {N(n) for n in identity['datasetNames']}=={N(label['en']),N(label['fr'])}
  assert set(identity['sources'])=={'directory'}
  assert contract['queries']==[['en',label['en']],['fr',label['fr']]]
  assert route not in active_routes and target in active_routes and target==contract['to']
  assert not (R/route/'index.html').exists() and (R/target/'index.html').is_file()
  assert all(n not in {N(v) for o in registry['organizations'] for v in o['aliases']} for n in (N(label['en']),N(label['fr'])))
assert len({x['path'] for x in registry['organizations']})==len(registry['organizations'])
assert len({x['en'] for x in registry['organizations']})==len(registry['organizations'])
assert all(not re.match(r'^(Public Service|Federal Public Service|Micro-organizations combined)$',o['en']) for o in registry['organizations'])
for label in registry['selectorLabels']:
 matches=[o for o in registry['organizations'] if N(label['en']) in {N(n) for n in o['aliases']}]
 assert len(matches)==1,(label['en'],'must have exactly one full profile route',len(matches))
cellcount=0;generated=0;presentation_complete=0;seen={}
for o in registry['organizations']:
 p=R/o['path']/'index.html';assert p.is_file(),o['path'];text=p.read_text()
 if o['id'] in redirects:
  target=redirects[o['id']]
  canonical='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/'+target+'/'
  assert target!=o['id'] and (R/target/'index.html').is_file(),(o['id'],'missing canonical route')
  assert '<link rel="canonical" href="'+canonical+'">' in text,(o['id'],'canonical link missing')
  assert 'location.search+location.hash' in text and 'location.replace(' in text,(o['id'],'redirect loses filters')
  assert 'dp-data' not in text,(o['id'],'duplicate profile still live')
  continue
 assert '<loc>https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/'+o['path']+'</loc>' in (R/'sitemap.xml').read_text(),o['path']
 if o['specialized']:continue
 generated+=1;page=Page();page.feed(text)
 assert len(page.ids)==len(set(page.ids)),(o['en'],'duplicate IDs')
 assert all(h in page.ids for h in page.hrefs),(o['en'],'broken fragment')
 assert page.tables==page.captions and not page.need_source,(o['en'],'missing table caption/source')
 assert '\u2014' not in text,(o['en'],'em dash')
 heads=[h for h in page.headings if h!='accessibility-title'];count=len(o['sections'])
 assert heads[:count]==o['sections'],(o['en'],'wrong English headings')
 assert page.navs==heads,(o['en'],'contents links do not match bilingual sections')
 expected=[k for k in template if k in o['sections']]
 reader_first=o.get('readerFirst', False)
 assert reader_first==('data-reader-first="true"' in text),(o['en'],'unmatched evidence-first layout')
 if reader_first:
  # Evidence-first profiles group the optional search guide with data sources.
  expected.remove('data-guide')
  expected.insert(expected.index('data-library')+1,'data-guide')
 assert expected==o['sections'],(o['en'],'wrong template order')
 for _tag,asset,_attrs in page.assets:assert (p.parent/unquote(urlsplit(asset).path)).is_file(),(o['en'],asset)
 # Static presentation contract. Before the sequenced regeneration/update
 # batch, absence is reported as pending rather than failing every current
 # profile. Once any marker is present, the whole contract must be complete;
 # --require-presentation-contract makes absence fail on that candidate.
 presentation_marker=('data-gce-aran=' in text or 'data-gce-aran-shell=' in text or 'data-gce-department-noscript=' in text)
 if args.require_presentation_contract or presentation_marker:
  asset_keys={(tag,url,attrs.get('data-gce-aran') or attrs.get('data-gce-aran-shell')) for tag,url,attrs in page.assets}
  expected_assets={('link',f'../assets/{name}?v={ARAN_VERSION}',name) for name in ARAN_CSS}
  expected_assets.add(('script',f'../assets/aran-shell.js?v={ARAN_VERSION}','js'))
  assert expected_assets.issubset(asset_keys),(o['en'],'static ARAN assets missing or duplicated',expected_assets-asset_keys)
  assert sum(1 for tag,url,attrs in page.assets if attrs.get('data-gce-aran') in ARAN_CSS)==len(ARAN_CSS),(o['en'],'duplicate static ARAN stylesheet')
  assert sum(1 for tag,url,attrs in page.assets if attrs.get('data-gce-aran-shell')=='js')==1,(o['en'],'duplicate static ARAN shell script')
  assert set(ARAN_BODY_CLASSES).issubset(page.body_classes),(o['en'],'static ARAN body classes missing',page.body_classes)
  assert text.count('data-gce-department-noscript="data-library"')==2,(o['en'],'data-library noscript fallback missing or duplicated')
  assert DATA_LIBRARY_NOSCRIPT['en'] in page.noscript_texts,(o['en'],'English data-library noscript text missing')
  assert DATA_LIBRARY_NOSCRIPT['fr'] in page.noscript_texts,(o['en'],'French data-library noscript text missing')
  assert sum(1 for tag,url,attrs in page.assets if urlsplit(url).path.endswith('/assets/department-page.js'))==1,(o['en'],'department download/runtime script missing or duplicated')
  for french_id,(english_id,generic,named_template) in FRENCH_HEADINGS.items():
   if english_id not in o['sections']:continue
   named=named_template.format(fr=o['fr'])
   assert page.heading_texts.get(french_id)==[named],(o['en'],'French heading does not name organization',french_id,page.heading_texts.get(french_id))
   assert page.nav_texts.get(french_id)==[named],(o['en'],'French contents link does not name organization',french_id,page.nav_texts.get(french_id))
   assert page.option_texts.get(french_id)==[named],(o['en'],'French mobile option does not name organization',french_id,page.option_texts.get(french_id))
   assert generic not in text,(o['en'],'generic French heading remains',french_id)
  presentation_complete+=1
 data=json.loads(re.search(r'<script id="dp-data" type="application/json">(.*?)</script>',text,re.S)[1]);seen[o['en']]=data
 assert data['en']==o['en'] and data['fr']==o['fr'] and data['path']==o['path']
 if data['psesEntry']:
  raw=json.loads(gzip.decompress(base64.b64decode((R/data['psesEntry']['path']).read_bytes())))
  assert raw['organization']==data['psesOrganization'] and data['overall']==raw['overall'],o['en']
  assert raw['organization'] in data['sourceNames']['psesDetailed'],o['en']
  cellcount+=len(raw['overall'])+sum(len(g['questions']) for g in raw['groups'].values())
 if data['representation']:
  assert data['representationName'] in data['sourceNames']['tbsRepresentation'],o['en']
  assert data['representation']==series[data['representationName']],o['en']
 if data['staffing']:
  assert any(staffing[n]==data['staffing'] for n in data['sourceNames']['snps2025']),o['en']
 if data['women'] and 'Published count' in data['women']:
  matches=[v for n,v in women.items() if N(n) in {N(x) for x in data['sourceNames']['tbsRepresentation']}]
  assert len(matches)==1 and data['women']['Published count']==matches[0]['count'],o['en']
 if data['branch']:assert data['branch']['en'] in data['sourceNames']['psesDetailed']+data['sourceNames']['psesSummary'],o['en']
 for required in ['data-guide','missing','data-library','requests','actions','sources']:assert required in o['sections'],o['en']
for name in ['Office of the Information Commissioner of Canada','Office of the Privacy Commissioner of Canada','Prairies Economic Development Canada','Pacific Economic Development Agency of Canada']:
 assert name in seen,name
 assert not seen[name]['representation'],(name,'combined population leaked into separate organization')
assert seen['Canada Revenue Agency']['overall'] and not seen['Canada Revenue Agency']['representation']
assert not seen['Canada Revenue Agency']['staffing'],'CRA must not borrow the 2025 CPA staffing row'
for alias in registry['identityAliases']:
 target=next(o for o in registry['organizations'] if o['en']==alias['canonical'])
 assert alias['alias'] in target['aliases'],alias
for script in ['assets/department-page.js','gc-dashboard.js']:subprocess.run(['node','--check',str(R/script)],check=True,capture_output=True)
assert 'departmentPages' in (R/'gc-dashboard.js').read_text() and "searchParams.get('view')!=='table'" in (R/'gc-dashboard.js').read_text()
assert all('caf' not in o['sections'] for o in registry['organizations'] if o['id'] not in ['dnd'])
print(f'PASS: {len(registry["selectorLabels"])} active selector labels route to {len(registry["organizations"])} distinct bilingual profiles; {len(retired)} retired identities preserved; {generated} generated pages; {presentation_complete} with complete static ARAN presentation and {generated-presentation_complete} pending the sequenced update; {cellcount:,} exact reading cells; captions, sources, menus, assets, suppression and combined-population boundaries.')
