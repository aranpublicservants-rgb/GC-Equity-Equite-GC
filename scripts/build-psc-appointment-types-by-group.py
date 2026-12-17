from pathlib import Path
from lxml import html
from hashlib import sha256
from collections import Counter
import csv,json,re,sys
d=Path(sys.argv[1] if len(sys.argv)>1 else '.')
urls={'en':'https://www.canada.ca/en/public-service-commission/services/publications/open-info/non-advertised-appointments-employment-equity-group-fiscal-years-2013-2023.html','fr':'https://www.canada.ca/fr/commission-fonction-publique/services/publications/open-info/nominations-non-annoncees-selon-groupe-equite-matiere-emploi-exercices-financiers-2013-2023.html'}
pins={'en':'31893b91406cd9b2cd66f126f431093634ebb7e6e448d0c48718ad59c11717a9','fr':'1bb38bb6add7a04fece0e43c3f8fcb30acb2c6a494825274f67126e023173ac0'}
def tables(lang):
 b=(d/(lang+'.html')).read_bytes()
 assert sha256(b).hexdigest()==pins[lang]
 result={}
 for t in html.fromstring(b).xpath('//main//table'):
  txt=lambda n:' '.join(n.text_content().split())
  m=re.match(r'(?:Table|Tableau) (\d+[a-z]?)\s*:',txt(t.xpath('./caption')[0]))
  assert m
  rows=[[txt(c) for c in row.xpath('./th|./td')] for row in t.xpath('.//tr')]
  n=m[1]
  if n in result: assert result[n]==rows
  result[n]=rows
 return result
tables_en,tables_fr=(tables(l) for l in ('en','fr'))
assert list(sorted(tables_en))==list(sorted(tables_fr))==['1','2','3a','3b','4','5']
def norm(v,lang,unit):
 if v=='*':return None
 if unit=='percent':
  s=v.replace(' ','').replace(',','.')
  assert re.fullmatch(r'\d{1,2}\.\d%',s),v
  return s[:-1]
 s=v.replace(',','').replace(' ','')
 assert re.fullmatch(r'[1-9]\d*',s),v
 return s
labels={'2':('women','Women','Femmes'),'3a':('visible-minorities','Members of visible minorities','Membres des minorités visibles'),'4':('indigenous','Indigenous Peoples','Peuples autochtones'),'5':('disabilities','Persons with disabilities','Personnes en situation de handicap')}
expected_sub={'Black':('black','Noirs'),'Chinese':('chinese','Chinois'),'Filipino':('filipino','Philippins'),'Japanese':('japanese','Japonais'),'Korean':('korean','Coréens'),'South Asian/East Indian':('south-asian-east-indian','Asiatiques du Sud / Indiens de l’Est'),'Southeast Asian':('HOLD','Asiatiques du Sud'),'Non-white West Asian,North African or Arab':('west-asian-north-african-arab','Asiatiques de l’Ouest non blancs, Nord-Africains ou Arabes'),'Non-white Latin American':('latin-american','Latino-Américains non blancs'),'Person of mixed origin':('mixed-origin','Personnes d’origine mixte')}
measures={'Non-advertised':('non-advertised-share','Non annoncé','percent'),'Advertised':('advertised-share','Annoncé','percent'),'Count':('combined-appointment-count','Nombre','appointments')}
def years(table,i):
 a,b=(x[table][0][i:] for x in (tables_en,tables_fr))
 assert len(a)==len(b)==10
 for j,(u,v) in enumerate(zip(a,b),2013):
  assert u==f'{j} to {j+1}' and v==f'{j} à {j+1}'
  yield (f'{j}-{str(j+1)[2:]}',u,v)
rows=[]
holds=[]
def emit(t,g,ge,gf,a,b,i):
 key,frlabel,unit=measures[a[i-1]]
 assert b[i-1]==frlabel
 for (year,y_en,y_fr),raw_en,raw_fr in zip(years(t,i),a[i:],b[i:]):
  v=norm(raw_en,'en',unit)
  assert v==norm(raw_fr,'fr',unit),(t,g,a[i-1],year)
  rec=('GC-0303',t,g,ge,gf,year,y_en,y_fr,key,a[i-1],b[i-1],unit,'' if v is None else v,'suppressed' if v is None else 'published',raw_en,raw_fr,urls['en'],urls['fr'])
  (holds if g=='HOLD' else rows).append(rec)
for t,(k,en,fr) in labels.items():
 for a,b in zip(tables_en[t][1:3],tables_fr[t][1:3]):
  emit(t,k,en,fr,a,b,1)
for a,b in zip(tables_en['3b'][1:],tables_fr['3b'][1:]):
 k,f=expected_sub[a[0]]
 assert b[0]==f,(a[0],b[0])
 emit('3b',k,a[0],b[0],a,b,2)
assert len(holds)==30 and len(rows)==350
assert len({(x[1],x[2],x[5],x[8]) for x in rows})==350
c=Counter((x[11],x[13]) for x in rows)
assert c=={('percent','published'):250,('percent','suppressed'):10,('appointments','published'):85,('appointments','suppressed'):5},c
assert {x[2] for x in rows if x[13]=='suppressed'}=={'japanese','korean'}
with (d/'gc-0303-appointments-by-type.csv').open('w',newline='',encoding='utf-8-sig') as f:
 w=csv.writer(f)
 w.writerow(['source_id','table','group_key','group_en','groupe_fr','fiscal_year','year_en','exercice_fr','metric_key','published_measure_en','mesure_publiée_fr','unit','value','status','published_cell_en','cellule_publiée_fr','source_en','source_fr'])
 w.writerows(rows)
groups={}
for x in rows:
 _,t,g,en,fr,year,yen,yfr,m,en_m,fr_m,unit,v,status,raw_en,raw_fr,*_=x
 rec=groups.setdefault(g,{'en':en,'fr':fr,'table':t,'years':{}})
 assert (rec['en'],rec['fr'],rec['table'])==(en,fr,t)
 row=rec['years'].setdefault(year,{})
 row[m]=[raw_en,raw_fr]
data={'source':urls,'groups':groups}
(d/'gc-0303-appointments-by-type.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
print('source parity:',dict(c),'; held:',len(holds))
