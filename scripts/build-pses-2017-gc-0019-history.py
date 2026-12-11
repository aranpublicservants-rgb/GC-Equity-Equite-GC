import csv,gzip,hashlib,io,json,collections,re,openpyxl,unicodedata
from pathlib import Path
import sys
rev='4fb600a96c8985976cb3630b7fc86be3ed9ece2e'
def write_csv(model,destination):
 headers=['source_id','survey_year','population_en','population_fr','question_code','question_en','question_fr','demographic_condition','demcode','group_en','group_fr','publisher_field','published_percent','response_count','publication_status']
 with Path(destination).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f,quoting=csv.QUOTE_ALL)
  w.writerow(headers)
  for qs in model['buckets'].values():
   for q in qs:
    item=model['questions'][q]
    for key,group in model['groups'].items():
     v,n=item['rows'][key]
     w.writerow([model['source_id'],model['survey_year'],'Public Service','Fonction publique',q,*item['titles'],key,*group,item['field'],v if v.isdecimal() else '',n if n.isdecimal() else '','published' if v.isdecimal() else 'not published'])
if len(sys.argv) not in (3,4):
 raise SystemExit("Usage: build-pses-2017-gc-0019-history.py approved-aggregate.csv.gz supporting-documentation.xlsx [complete.csv]")
# Only the already verified publisher aggregate and its coding workbook are accepted.
x=Path(sys.argv[1]).read_bytes();y=Path(sys.argv[2]).read_bytes()
assert len(x)==26092589 and hashlib.sha256(x).hexdigest()=='350da69d3539cc90a6aca8221ba768e634e121f8c4cbdffb80592068510a3e13'
assert len(y)==6351299 and hashlib.sha256(y).hexdigest()=='e257218ec7f0115f54a2273c8f909c9372cb4016f3040571ffcbf588739e9300'
w=openpyxl.load_workbook(io.BytesIO(y),read_only=True,data_only=True)
buckets={
 'conditions':['A_Q02','A_Q03','A_Q04','A_Q05','A_Q08','A_Q09','A_Q12','A_Q17'],
 'respect':['B_Q23','B_Q24','B_Q25','B_Q27','B_Q29','C_Q30','C_Q34','C_Q35','E_Q51','E_Q55','E_Q56'],
 'barriers':['G_Q63','G_Q70','I_Q75','I_Q82','J_Q86'],
}
codes={q for qs in buckets.values() for q in qs}
groups=['M_Q114 = 1','M_Q114 = 2','M_Q114 = 3','M_Q116 = 1','M_Q116 = 2','M_Q117 = 1','M_Q117 = 2','M_Q118 = 1','M_Q118 = 2']
yes={'G_Q63','I_Q75'}
coding={str(r[0]).strip():r for r in w['POSITIVE_NEUTRAL_NEGATIVE_AGREE'].values if str(r[0]).strip() in codes}
options={str(r[0]).strip():r for r in w['RESPONSE OPTIONS DE RÉPONSES'].values if str(r[0]).strip() in codes}
groupdoc={str(r[1]).strip():[str(r[0]).strip(),str(r[2]).strip(),str(r[3]).strip()] for r in w['DEMCODE'].values if str(r[1]).strip() in groups}
assert set(coding)==set(options)==codes and set(groupdoc)==set(groups)
for q in codes:
 if q in yes: assert options[q][1]=='Yes' and options[q][8]=='Oui' and str(coding[q][6])=='1'
 else: assert str(coding[q][6])=='1,2' and options[q][1]=='Strongly agree' and options[q][2]=='Somewhat agree'
w.close()
def norm(s):
 return ''.join(c for c in unicodedata.normalize('NFD',s).casefold() if c.isalnum())
question={q:{'field':'ANSWER1' if q in yes else 'AGREE','titles':None,'rows':{}} for q in sorted(codes)}
mismatches=[];markers=collections.Counter()
with gzip.GzipFile(fileobj=io.BytesIO(x)) as f:
 header=next(f).decode('cp1252').strip()
 source_rows=0
 for line in f:
  source_rows+=1
  if not line.startswith(b'00,000,000,000,000,2017,M_Q11'):continue
  row=next(csv.DictReader([header,line.decode('cp1252')]))
  g=row['BYCOND'].strip();q=row['QUESTION'].strip()
  if g not in groups or q not in codes:continue
  assert [row['DEMCODE'].strip(),row['DESCRIP_E'].strip(),row['DESCRIP_F'].strip()]==groupdoc[g]
  assert (row['Dept_E'].strip(),row['Dept_F'].strip())==('Public Service','Fonction publique')
  t=[row['TITLE_E'].strip(),row['TITLE_F'].strip()]
  if any(norm(s)!=norm(b.strip()) for s,b in zip(t,coding[q][1:3])):mismatches.append((q,g,t,coding[q][1:3]))
  prev=question[q]['titles']
  assert prev is None or prev==t
  question[q]['titles']=t
  assert g not in question[q]['rows']
  field=question[q]['field'];v=row[field].strip();n=row['ANSCOUNT'].strip()
  if field=='AGREE':assert v==row['POSITIVE'].strip()
  assert (v.isdecimal() and 0<=int(v)<=100 and n.isdecimal() and int(n)>0) or (v in ('X','','9999') and n in ('X','','9999')),(q,g,v,n)
  markers[v if v in ('X','','9999') else 'numeric']+=1
  question[q]['rows'][g]=[v,n]
assert source_rows==1037630
assert all(set(o['rows'])==set(groups) for o in question.values())
assert not mismatches,mismatches[:3]
out={'source_id':'GC-0019','source_revision':rev,'source_sha256':hashlib.sha256(x).hexdigest(),'documentation_sha256':hashlib.sha256(y).hexdigest(),'survey_year':2017,'source_rows':source_rows,'buckets':buckets,'groups':{g:groupdoc[g] for g in groups},'questions':question,'counts':markers}
if len(sys.argv)==4: write_csv(out,sys.argv[3])
print(json.dumps(out,ensure_ascii=False,separators=(',',':')))
