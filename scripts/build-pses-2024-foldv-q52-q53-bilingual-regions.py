"""Build a detached extension of the existing bilingual-regions 2024 FOLDV reader."""
import argparse, collections, csv, gzip, hashlib, io, json, pathlib, re
from openpyxl import load_workbook
P=pathlib.Path
PREIMAGE='5bd1e5995f6f771928d68d3bd695e6dfb8d27b34'
ARCHIVE='a3cf6e6871d358da9bb61c889cde99c1d74f8213e18578d0d30f223faa716c86'
DOC='793ed82c2c8b4ee2b2e7bd09bf57b92cc2b78bb632b1f605a503d1679186a3cd'
CODES={'3001','3002'}
OLD=('Q37','Q45')
NEW=('Q52','Q53')
FILE='data/pses-2024-gc-0081-foldv-q52-q53-bilingual-regions.csv'
SOURCE='https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-2024/FOLDV.csv'
MANIFEST='ff0d1ec27ebd4f36ba3baa81337b42cc685bdb22e33a4fe9813e9c3d9bca921b'
CHECKSUM_BASE='3f026283cebf564398695789e85be4bdad95df2a'
RESOURCE='7f625e97-9d02-4c12-a756-1ddebb50e69f/resource/3ebde236-e57e-4105-b398-20baeeeda489'
def sha(data):return hashlib.sha256(data).hexdigest()
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def rows_csv(path):return list(csv.DictReader(path.open(encoding='utf-8-sig',newline='')))
def clean(x):return ' '.join(x.strip().split())
def must_replace(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b,1)

def build(args):
 h=args.page.read_bytes(); assert blob(h)==PREIMAGE
 assert sha(args.archive.read_bytes())==ARCHIVE and sha(args.docs.read_bytes())==DOC
 source=load_workbook(args.docs,read_only=True,data_only=True)
 word={r[0]:r for r in source['POSITIVE_NEUTRAL_NEGATIVE_AGREE'].values if r[0] in NEW}
 pol={r[0]:r for r in source['RESPONSE OPTIONS DE RÉPONSES'].values if r[0] in NEW}
 assert set(word)==set(pol)==set(NEW)
 for q in NEW:
  assert str(word[q][3])==str(word[q][6])=='1,2'
  assert pol[q][1:3]==('Strongly agree','Somewhat agree') and pol[q][11:13]==("Fortement d'accord","Plutôt d'accord")
 source.close()
 assert sha(args.manifest.read_bytes())==MANIFEST
 originals=[r for r in json.loads(args.manifest.read_text()) if re.fullmatch(r'\d+-01\.csv\.gz',r['name'])]
 assert len(originals)==71
 keys=lambda r:(r['level1_id'],r['question'],r['demcode'])
 archives={keys(r):r for r in rows_csv(args.archive) if r['demcode'] in CODES and r['question'] in OLD+NEW}
 assert len(archives)==568
 raw={}; flags=collections.Counter(); aggregate=0
 for item in originals:
  name=item['name']; data=(args.raw/name).read_bytes()
  assert (len(data),blob(data))==(item['size'],item['sha'])
  decoded=gzip.decompress(data)
  text=decoded.decode('utf-8-sig') if b'\xef\xbb\xbf'==decoded[:3] else None
  if text is None:
   try:text=decoded.decode('utf-8')
   except UnicodeDecodeError:text=decoded.decode('cp1252')
  for r in csv.DictReader(io.StringIO(text)):
   aggregate+=1
   if r['QUESTION'] not in OLD+NEW or r['DEMCODE'] not in CODES or r['LEVEL2ID']!='0':continue
   assert r['SURVEYR']=='2024' and r['LEVEL1ID']==name.split('-')[0] and all(r[f'LEVEL{i}ID']=='0' for i in range(2,6))
   k=(r['LEVEL1ID'],r['QUESTION'],r['DEMCODE']);assert k not in raw
   a=archives[k]
   p,n=r['POSITIVE'].strip(),r['ANSCOUNT'].strip()
   if not a['result_pct']:
    assert not a['responses'] and p in ('','X','9999') and n in ('','X','9999'),(k,p,n)
    flags[(r['QUESTION'],p,n)]+=1
   else:
    assert (p,n)==(a['result_pct'],a['responses']) and 0<=int(p)<=100 and int(n)>0
    if r['QUESTION'] in NEW:assert r['AGREE']==p
   assert (clean(r['TITLE_E']),clean(r['TITLE_F']))==(clean(a['question_en']),clean(a['question_fr']))
   assert (clean(r['DESCRIP_E']),clean(r['DESCRIP_F']))==(clean(a['language_region_en']),clean(a['language_region_fr']))
   if k[0]!='00':
    assert (clean(r['DEPT_E']),clean(r['DEPT_F']))==(clean(a['organization_en']),clean(a['organization_fr']))
   raw[k]=r
 assert set(raw)==set(archives)
 print('Raw parity', len(originals), 'shards',aggregate,'raw rows;', len(raw), 'scoped cells;', flags)
 text=h.decode()
 src=re.search(r'<script type="application/json" id="foldv-data">(.*?)</script>',text,re.S);assert src
 old=json.loads(src[1]); assert len(old['rows'])==284 and len(old['orgs'])==71
 assert all((archives[tuple(r[:3])]['result_pct'],archives[tuple(r[:3])]['responses'])==tuple(r[3:]) for r in old['rows'])
 plus=[[*k,archives[k]['result_pct'],archives[k]['responses']] for k in sorted(archives) if k[1] in NEW]
 assert len(plus)==284 and sum(bool(r[3]) and r[0]!='00' for r in plus)==264 and sum(not r[3] for r in plus)==16
 assert len({tuple(r[:3]) for r in old['rows']+plus})==568
 expanded=src[1][:-2]+','+json.dumps(plus,ensure_ascii=False,separators=(',',':'))[1:-1]+']}'
 assert json.loads(expanded)['rows'][:284]==old['rows']
 text=must_replace(text,src[1],expanded)
 # Extend only the native reader's labels and wording; preserve Q37/Q45 names/values/export.
 tail=' Q45:L("Perceived opportunities for promotion (Q45)","Possibilités de promotion perçues (Q45)")'
 text=must_replace(text,tail,tail+',\n Q52:L("Perceived impact of the Call to Action (Q52)","Effet perçu de l’Appel à l’action (Q52)"),\n Q53:L("Feeling respected by the organization (Q53)","Sentiment d’être traité avec respect par l’organisme (Q53)")')
 marker='const official={Q37:'
 i=text.index(marker); j=text.index('};',i)
 assert text[i:j].count(':L(')==2
 extra=''.join(','+q+':L('+json.dumps(tuple(word[q][1:3]),ensure_ascii=False)[1:-1]+')' for q in NEW)
 text=text[:j]+extra+text[j:]
 marker='const box=el("div",null,root);box.className="barrier-filter-row";const field='
 expl='''el("p",L("Q52 asks whether respondents felt the Call to Action had a positive impact. Q53 asks whether they felt their organization treated them with respect. The percentages show how many respondents agreed, not the impact of the policy or the share of all employees in an organization.", "La Q52 demande si les répondants estiment que l’Appel à l’action a eu un effet positif. La Q53 demande s’ils estiment être traités avec respect par leur organisme. Les pourcentages indiquent la part des répondants qui sont d’accord, et non l’effet de la politique ni la part de tout le personnel de l’organisme."),root);
'''
 text=must_replace(text,marker,expl+marker)
 marker='a.download="pses-2024-foldv-bilingual-regions-q37-q45.csv"'
 text=must_replace(text,marker,'a.download=(qsel.value==="Q52"||qsel.value==="Q53")?"pses-2024-foldv-bilingual-regions-"+qsel.value.toLowerCase()+".csv":"pses-2024-foldv-bilingual-regions-q37-q45.csv"')
 old='<div id="foldv-body"></div>'
 n='<p><a href="../'+FILE+'" download><span lang="en">Download Q52 and Q53 for all listed organizations (CSV, bilingual)</span> / <span lang="fr">Télécharger les résultats des Q52 et Q53 pour tous les organismes affichés (CSV bilingue)</span></a></p>'
 text=must_replace(text,old,old+'\n<noscript>'+n+'</noscript>')
 marker='const source=el("p",L("Source: ","Source : "),root);'
 export='''const more=el("p",null,root), full=el("a",L("Download Q52 and Q53 for all listed organizations (CSV, bilingual)","Télécharger les résultats des Q52 et Q53 pour tous les organismes affichés (CSV bilingue)"),more);
full.href="../'''+FILE+'''";full.download="";
'''
 text=must_replace(text,marker,export+marker)
 # Retain the exact localized official references; no Q77, other demographic or regional scope added.
 assert text.count(RESOURCE)==h.decode().count(RESOURCE)
 dest=args.output/FILE;dest.parent.mkdir(parents=True,exist_ok=True)
 fields=[*next(iter(archives.values())).keys(),'publisher_source_url']
 with dest.open('w',encoding='utf-8-sig',newline='') as fp:
  w=csv.DictWriter(fp,fields);w.writeheader()
  for r in plus:w.writerow({**archives[tuple(r[:3])],'publisher_source_url':SOURCE})
 page=args.output/'barrier-comparisons/index.html';page.parent.mkdir(parents=True,exist_ok=True);page.write_text(text)
 out=[page,dest]
 if args.checksums:
  raw_cs=args.checksums.read_bytes(); assert blob(raw_cs)==CHECKSUM_BASE
  cs=dict((n,h) for h,n in (line.split('  ',1) for line in raw_cs.decode().splitlines()))
  serial=lambda: ''.join(f'{cs[n]}  {n}\n' for n in sorted(cs,key=P)).encode()
  assert serial()==raw_cs and FILE not in cs
  cs[FILE]=sha(dest.read_bytes())
  new_cs=args.output/'data/checksums.sha256';new_cs.write_bytes(serial());out.append(new_cs)
 for p in out:
  b=p.read_bytes();print(p.relative_to(args.output),len(b),blob(b),sha(b))

if __name__=='__main__':
 ap=argparse.ArgumentParser()
 for name in ('page','archive','docs','manifest','raw','output'):ap.add_argument(name,type=P)
 ap.add_argument('--checksums',type=P)
 build(ap.parse_args())
