"""Build the historical federal occupational-group comparison without comparing cycles."""
import argparse,collections,csv,gzip,hashlib,json,re
from pathlib import Path
from openpyxl import load_workbook
PAGE='eb077eeb191561e4db920f42d4b4cb82da6ffc45'
RAW='000a407205d02ee3152fa231543c0cfcc00f410dbbb90aab6189fbf5c91ad3f2'
DOCS={'2019':('Q94A','2c2e8ead018960dcbc9532eb392f6a4ccf1ff20b'),'2020':('Q106A','1003d726aab3ea406d2eee56640f2dcdf825fb48'),'2022':('GRPCODE','5e67f8bdf109b2b7490094d4dd892bfbf53fad71')}
MAP={'2019':{'Q42':'Q43','Q58':'Q58','Q65':'Q66'},'2020':{'Q42':'Q40','Q58':'Q55','Q65':'Q62'},'2022':{'Q42':'Q41','Q58':'Q57','Q65':'Q64'}}
HOLD={'2019':{'104','110','126'},'2020':{'104','110','126'},'2022':{'102','104','110'}}
SOURCE='https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-4-sous-ensemble-4_hist.csv'
ID='historical-workplace-results-by-occupation'
CSV='data/pses-gc-0070-historical-occupation.csv'
def sha(x):return hashlib.sha256(x).hexdigest()
def oid(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def norm(x):return re.sub(r'\s+','',str(x)).casefold()
def one(s,a,b):assert s.count(a)==1,a;return s.replace(a,b,1)
def place_on_page(s,payload):
 assert s.count(':is(#service-roles-title,#foldv-title)')==3
 s=s.replace(':is(#service-roles-title,#foldv-title)',':is(#service-roles-title,#foldv-title,#gc0070-title)')
 for ln,label in [('en','See historical workplace results by occupational group'),('fr','Voir les résultats historiques selon le groupe professionnel')]:
  start=s.index(f'<section id="{ln}-occupational-barriers"');end=s.index('</h2>',start)+len('</h2>')
  s=s[:end]+f'<p><a href="#{ID}">{label}</a></p>'+s[end:]
 section=f'''<section id="{ID}" aria-labelledby="gc0070-title" style="border-top:2px solid #a52b32;padding-top:1rem">
<h2 id="gc0070-title"><span lang="en">Historical workplace results by occupational group</span><span class="barrier-locale-separator"> / </span><span lang="fr">Résultats historiques sur le milieu de travail selon le groupe professionnel</span></h2>
<div id="gc0070-reader"></div>
<template id="gc0070-docs"><a data-cycle="2019" href="../data/open-canada-2026-11/pses-supporting-documentation/pses2019-supporting-documentation.xlsx"></a><a data-cycle="2020" href="../data/open-canada-2026-11/pses-supporting-documentation/pses2020-supporting-documentation.xlsx"></a><a data-cycle="2022" href="../data/ee-reports/pses2022-23-supporting-documentation.xlsx"></a></template>
<noscript><p><a download href="../{CSV}">Download these historical results (bilingual CSV) / Télécharger les résultats historiques (CSV bilingue)</a></p></noscript>
<script type="application/json" id="gc0070-data">{payload}</script>
</section>
'''
 s=one(s,'<section id="public-service-roles-and-speaking-up"',section+'<section id="public-service-roles-and-speaking-up"')
 s=one(s,'</body></html>','<script defer src="../assets/gc-0070-historical-occupation.js?v=20261211"></script>\n</body></html>')
 return s
def main(a):
 assert oid(a.page.read_bytes())==PAGE and sha(a.raw.read_bytes())==RAW
 catalogs={};questions={}
 for y,f in zip(DOCS,a.workbooks):
  prefix,hash=DOCS[y];assert oid(f.read_bytes())==hash
  w=load_workbook(f,read_only=True,data_only=True);catalogs[y]=collections.defaultdict(list)
  for r in w['DEMCODE'].values:
   if str(r[1]).startswith(prefix+' = '):catalogs[y][tuple(norm(x) for x in r[2:4])].append(str(r[1]))
  p={r[0]:r for r in w['POSITIVE_NEUTRAL_NEGATIVE_AGREE'].values if r[0] in set(MAP[y].values())}
  opts={r[0]:r for r in w['RESPONSE OPTIONS DE RÉPONSES'].values if r[0] in p}
  questions[y]={}
  for q,q0 in MAP[y].items():
   r=p[q0];assert opts[q0][1:3]==('Strongly agree','Somewhat agree') if q=='Q42' else opts[q0][1:3]==('Yes','No')
   assert str(r[6])==('1,2' if q=='Q42' else '1')
   questions[y][q]=[q0,r[1].strip(),r[2].strip()]
  w.close()
 counts=collections.Counter();seen=set();kept=[];held=[]
 with gzip.open(a.raw,'rt',encoding='cp1252',newline='') as fp:
  for r in csv.DictReader(fp):
   counts['raw']+=1
   q=r['QUESTION'];y=r['SURVEYR'];g=r['BYCOND']
   if q not in MAP[y] or not re.fullmatch(r'Q101A = [0-9]{3}',g):continue
   assert r['LEVEL1ID']=='00' and all(r[f'LEVEL{i}ID']=='0' for i in range(2,6))
   k=(y,q,g);assert k not in seen;seen.add(k)
   e,f=r['DESCRIP_E'].strip(),r['DESCRIP_F'].strip()
   matches=catalogs[y].get((norm(e),norm(f)),[])
   v=r['AGREE'] if q=='Q42' else r['ANSWER1'];n=r['ANSCOUNT']
   assert (v==n=='') or (v.isdigit() and 0<=int(v)<=100 and n.isdigit() and int(n)>0),(k,v,n)
   if q=='Q42':assert v==r['POSITIVE']
   if g[-3:] in HOLD[y]:
    assert not matches,(y,g,matches)
    held.append((y,q,g,e,f,v,n));continue
   assert len(matches)==1,(y,g,e,f,matches)
   counts[y,'published' if v else 'blank']+=1;counts[y,'zero']+=v=='0'
   kept.append([y,q,g,matches[0],r['DEMCODE'],e,f,v,n])
 assert counts['raw']==396023 and len(seen)==1011 and len(held)==27 and len(kept)==984
 assert sum(r[-2]!='' for r in kept)==802 and sum(r[-2]=='0' for r in kept)==25
 assert sum(r[-2]!='' for r in held)==25
 kept.sort()
 data=a.output/CSV;data.parent.mkdir(parents=True,exist_ok=True)
 cols=['register_id','publisher_cycle','archive_cycle','archive_question','original_question','original_question_en','original_question_fr','archive_occupation','original_occupation','archive_demcode','occupation_en','occupation_fr','publisher_measure','published_percent','rounded_responses','publication_status','publisher_source_url']
 with data.open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow(cols)
  for y,q,g,g0,code,e,fr,pct,n in kept:w.writerow(['GC-0070','2022-23' if y=='2022' else y,y,q,*questions[y][q],g,g0,code,e,fr,'AGREE' if q=='Q42' else 'ANSWER1',pct,n,'published' if pct else 'not published',SOURCE])
 print('withheld unresolved labels:',sorted(set((r[0],r[2],r[3],r[4]) for r in held)))
 payload=json.dumps({'cols':cols,'questions':questions,'rows':kept},ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
 s=place_on_page(a.page.read_text(encoding="utf-8"),payload)
 page=a.output/'barrier-comparisons/index.html';page.parent.mkdir(parents=True,exist_ok=True);page.write_text(s,encoding='utf-8')
 for p in (data,page):
  b=p.read_bytes();print(p.relative_to(a.output),len(b),oid(b),sha(b))
 print('984 slots, 802 numeric, 182 blank, 25 true zeros',counts)
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for f in ('page','raw','output'):p.add_argument(f,type=Path)
 p.add_argument('workbooks',nargs=3,type=Path)
 main(p.parse_args())
