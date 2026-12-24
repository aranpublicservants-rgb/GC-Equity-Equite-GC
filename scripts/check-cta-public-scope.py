"""CI guard for public CTA data and legacy departmental embeds (no archived raw file needed).
Usage: python scripts/check-cta-public-scope.py
Local proposal verification allows --root, --source, --overlay, --receipt.
"""
from pathlib import Path
import argparse,copy,hashlib,html,json,re,runpy
ROOT=Path(__file__).resolve().parent.parent
# Explicit monetary amounts and budget/funding percentages only. Qualitative resource constraints,
# institutional support, staffing numbers, dates and ordinary percentages are not excluded.
MONEY=re.compile(r'(?:\$\s*\d|\d[\d,.\u00a0\u202f ]*\s*\$|\d+(?:[.,]\d+)?\s+(?:millions?\s+de\s+)?dollars?\b|\d+(?:[.,]\d+)?\s+million(?:s)?\b|\d+\s*%\s+(?:of funds|des fonds|of advertising budget|du budget de publicité))',re.I)
EMBED=re.compile(r'<script id="dp-data" type="application/json">(.*?)</script>',re.S)
CTA_SECTION=re.compile(r'<section\b[^>]*aria-labelledby="(?:promised|promised-fr|engagements)"[^>]*>(.*?)</section>',re.S)
def digest(s):return hashlib.sha256(s.encode('utf8')).hexdigest()
def pick(d,p):
 for k in p:d=d[k]
 return d
def check_public_strings(obj,path=()):
 if isinstance(obj,str):
  # Source URL paths are provenance, not narrative. All CTA text is checked.
  if path[-1:]!=('url',) and MONEY.search(obj):raise AssertionError('Monetary disclosure in CTA at '+'.'.join(map(str,path)))
 elif isinstance(obj,dict):
  for k,v in obj.items():
   if k in ('author','author_note') and v not in (None,'',[]):raise AssertionError('Personal signatory disclosure in CTA at '+'.'.join(map(str,path+(k,))))
   check_public_strings(v,path+(k,))
 elif isinstance(obj,list):
  for i,v in enumerate(obj):check_public_strings(v,path+(i,))
def check_page(source,canonical,reviewed_paths=()):
 m=EMBED.search(source)
 if not m:return None
 d=json.loads(m[1]);cta=d.get('cta')
 if not cta:return None
 oid=cta.get('id');assert oid in canonical, 'unrecognized CTA id'
 check_public_strings(cta,(oid,))
 for typ in ('letter','self_assessment'):
  record=cta.get(typ)
  if record:
   assert record['url']==canonical[oid][typ]['url'],(oid,typ,'source citation mismatch')
 # Historical page embeddings intentionally use compact or independently reviewed subsets.
 # Compare only the exact reviewed financial fields that actually exist in the embed.
 for path in reviewed_paths:
  if path[0]!=oid:continue
  try:value=pick(cta,path[1:])
  except (KeyError,TypeError,IndexError):continue
  assert value==pick(canonical,path),(oid,path,'reviewed clause differs from canonical projection')
 for section in CTA_SECTION.findall(source):
  check_public_strings(html.unescape(re.sub(r'<[^>]+>',' ',section)),(oid,'rendered CTA section'))
 return oid
def expect_rejected(f):
 try:f()
 except AssertionError:return
 raise AssertionError('negative test unexpectedly passed')
def tests():
 for text in ('Invested $1 in a program','1 000 $ par réseau','30% of advertising budget','20 % des fonds','4 millions de dollars','12 million in funding'):
  expect_rejected(lambda:check_public_strings({'progress':[text]}))
 check_public_strings({'progress':['Funding constraints limit access to training','7 FTEs and 10 hours per month','91% completed training','Resource constraints and budget restrictions'],'author':None,'author_note':None})
 expect_rejected(lambda:check_public_strings({'author':'Synthetic personal signatory'}))
 expect_rejected(lambda:check_public_strings({'author_note':['Synthetic personal signatory']}))
 valid={'x':{'id':'x','letter':{'url':'https://www.canada.ca/example','author':None,'commitments':['Seven employees supported.']}}}
 snippet='<script id="dp-data" type="application/json">'+json.dumps({'cta':valid['x']})+'</script>'
 assert check_page(snippet,valid)=='x'
 expect_rejected(lambda:check_page('<section aria-labelledby="promised"><p>Spent $1</p></section>'+snippet,valid))
 bad=copy.deepcopy(valid['x']);bad['letter']['author']='Synthetic name'
 expect_rejected(lambda:check_page('<script id="dp-data" type="application/json">'+json.dumps({'cta':bad})+'</script>',valid))
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=ROOT);ap.add_argument('--source',type=Path);ap.add_argument('--overlay',type=Path);ap.add_argument('--receipt',type=Path);a=ap.parse_args()
 tests()
 root=a.root;source=a.source or root/'data/call-to-action-letters.json';receipt=a.receipt or root/'scripts/cta-scope-receipt.json'
 d=json.loads(source.read_text());record=json.loads(receipt.read_text());check_public_strings(d,('canonical',))
 canon={r['id']:r for r in d['organizations']};assert len(canon)==len(d['organizations'])
 assert len(record['expectedFinancialClauseProjections'])==20
 for r in record['expectedFinancialClauseProjections']:
  assert digest(pick(canon,r['path']))==r['sha256'],('reviewed clause changed',r['path'])
 links=sorted([o['id'],typ,o[typ]['url']] for o in canon.values() for typ in ('letter','self_assessment')if o.get(typ))
 assert len(links)==record['originalSourceLinks'] and digest(json.dumps(links,ensure_ascii=False,separators=(',',':')))==record['sourceLinkSetSha256'],'reviewed source URL set changed; require explicit reviewed receipt update'
 flags=runpy.run_path(str(root/'scripts/build-cta-comparisons.py'))['flags'];comparisons=json.loads((root/'data/call-to-action-comparisons.json').read_text());by_id={o['id']:o for o in comparisons['organizations']}
 nflags=0
 for o in canon.values():
  for typ,field,prefix in [('letter','commitments','L'),('self_assessment','progress','S')]:
   if not o.get(typ):continue
   for k,v in flags(o[typ].get(field,[])).items():
    assert by_id[o['id']].get(prefix+'_'+k)==v,(o['id'],prefix,k,'existing derived CTA flag differs');nflags+=1
 pages=0
 for p in root.rglob('index.html'):
  if any(x in p.parts for x in ('.git','node_modules','dist')):continue
  q=(a.overlay/p.relative_to(root)) if a.overlay else p
  oid=check_page((q if q.exists() else p).read_text(),canon,[r['path'] for r in record['expectedFinancialClauseProjections']])
  if oid:pages+=1
 assert pages>=1,'no legacy CTA embedded page checked'
 print(f'CTA scope PASS: 20 reviewed clauses; {len(links)} source URLs unchanged; {nflags} existing category flags; {pages} embedded profiles; synthetic monetary/signatory injection refused.')
if __name__=='__main__':main()
