"""Build the bilingual Q107/recourse reader from exact 2024 PSES Subset 6 aggregate shards."""
import argparse,collections,csv,gzip,hashlib,json,re
from pathlib import Path
from openpyxl import load_workbook
BASES={'5bd1e5995f6f771928d68d3bd695e6dfb8d27b34','d1a642c95c11698766ab131b3018dea38be6250a'}
MANIFEST='1fadf7330f67569035a8cbaeb6510455c070de39f750aa55b1cbf1b3d305b1f6'
DOCS='793ed82c2c8b4ee2b2e7bd09bf57b92cc2b78bb632b1f605a503d1679186a3cd'
ORIGINAL='https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-6-sous-ensemble-6.csv'
SOURCE='GC-0072'
CSV='data/pses-2024-gc-0072-public-service-roles.csv'
ID='public-service-roles-and-speaking-up'
QS=('Q24','Q42','Q50')
CODES={'Q107 = 1':('1906','Provides services to public','Fournit des services au public'),'Q107 = 2':('1907','Does not provide services to public','Ne fournit pas de services au public')}
def sha(x):return hashlib.sha256(x).hexdigest()
def oid(x):return hashlib.sha1(f'blob {len(x)}\0'.encode()+x).hexdigest()
def one(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b,1)
def run(a):
 db=a.base.read_bytes();assert oid(db) in BASES,oid(db)
 assert sha(a.docs.read_bytes())==DOCS and sha(a.manifest.read_bytes())==MANIFEST
 x=load_workbook(a.docs,read_only=True,data_only=True)
 assert {r[1]:(str(r[0]),r[2].strip(),r[3].strip()) for r in x['DEMCODE'].values if r[1] in CODES}==CODES
 qdoc={r[0]:r for r in x['POSITIVE_NEUTRAL_NEGATIVE_AGREE'].values if r[0] in QS}
 assert set(qdoc)==set(QS) and all(str(r[3])==str(r[6])=='1,2' for r in qdoc.values());x.close()
 manifest=json.loads(a.manifest.read_bytes());assert len(manifest)==71
 result={};counts=collections.Counter();names={};word={};input_rows=0
 for item in manifest:
  fn=item['name'];assert re.fullmatch(r'\d\d-01.csv.gz',fn)
  f=a.raw/fn;b=f.read_bytes();assert (len(b),oid(b))==(item['size'],item['sha'])
  with gzip.open(f,'rt',encoding='cp1252',newline='') as rows:
   for r in csv.DictReader(rows):
    input_rows+=1;q=r['QUESTION'];cond=r['BYCOND']
    if r['SURVEYR']!='2024' or q not in QS or cond not in CODES:continue
    org=r['LEVEL1ID'];k=(org,q,cond);assert org==fn[:2] and k not in result and all(r[f'LEVEL{i}ID']=='0' for i in range(2,6))
    assert (r['DEMCODE'],r['DESCRIP_E'].strip(),r['DESCRIP_F'].strip())==CODES[cond]
    pair=[r['DEPT_E'].strip(),r['DEPT_F'].strip()]
    assert pair==names.setdefault(org,pair)
    wording=[r['TITLE_E'].strip(),r['TITLE_F'].strip()];assert wording==word.setdefault(q,wording)
    ref=list(qdoc[q][1:3]);
    if q=='Q50': ref[1]=ref[1].replace('milieu de travail. (p. ex.', 'milieu de travail (p. ex.')
    assert [v.replace('’', chr(39)).strip() for v in ref]==[v.replace('’', chr(39)).strip() for v in wording],(q,wording,ref)
    v,n=r['AGREE'],r['ANSCOUNT'];assert v==r['POSITIVE']
    assert (v=='X' and not n) or (v.isdigit() and 0<=int(v)<=100 and n.isdigit() and int(n)>0),(k,v,n)
    result[k]=['' if v=='X' else v,n]
    counts[q,v!='X']+=1
 assert input_rows==1083231 and len(result)==426 and len(names)==71
 assert counts=={(q,True):142 for q in QS}
 assert not any(x[0]=='0' for x in result.values())
 source=a.output/CSV;source.parent.mkdir(parents=True,exist_ok=True)
 with source.open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow(('source_id','survey_year','level1_id','organization_en','organization_fr','question_code','question_en','question_fr','service_role_code','demcode','service_role_en','service_role_fr','published_agreement_percent','published_rounded_response_count','publisher_status','publisher_source_url'))
  compact=[]
  for (org,q,cond),(v,n) in sorted(result.items()):
   w.writerow((SOURCE,2024,org,*names[org],q,*word[q],cond,*CODES[cond],v,n,'published' if v else 'not published',ORIGINAL))
   compact.append([org,q,CODES[cond][0],v,n])
 data=json.dumps({'orgs':names,'questions':word,'groups':{r[0]:r[1:] for r in CODES.values()},'rows':compact},ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
 text=db.decode()
 mount=(f'<section id="{ID}" aria-labelledby="service-roles-title" style="border-top:2px solid #a52b32;padding-top:1rem">\n'
   '<h2 id="service-roles-title"><span lang="en">Providing services to the public and speaking up at work</span> / <span lang="fr">Services au public et prise de parole au travail</span></h2>\n'
   '<div id="service-roles-body"></div>\n'
   '<noscript><p><a download href="../'+CSV+'">Download all results (bilingual CSV) / Télécharger tous les résultats (CSV bilingue)</a></p></noscript>\n'
   '<script type="application/json" id="service-roles-data">'+data+'</script>\n</section>\n')
 marker='<section id="official-language-barriers"'
 text=one(text,marker,mount+marker)
 for label,link in [
  ('Compare official language and workplace barriers (2024 survey)','Providing services to the public and speaking up'),
  ('Comparer les obstacles au travail selon la langue officielle (sondage de 2024)','Services au public et prise de parole au travail')]:
  prior=label+'</a></p>'
  text=one(text,prior,label+'</a> · <a href="#'+ID+'">'+link+'</a></p>')
 marker='</body></html>'
 text=one(text,marker,'<script defer src="../assets/gc-0072-public-service-roles.js?v=20261211"></script>\n'+marker)
 page=a.output/'barrier-comparisons/index.html';page.parent.mkdir(parents=True,exist_ok=True);page.write_text(text,encoding='utf8')
 print('SOURCE',input_rows,'rows,',len(names),'locations including federal,',len(result),'published slots')
 for f in (page,source):
  b=f.read_bytes();print(f.relative_to(a.output),len(b),oid(b),sha(b))
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for n in ('base','docs','manifest','raw','output'):p.add_argument(n,type=Path)
 run(p.parse_args())
