#!/usr/bin/env python3
"""Build the GC-0516 employment-only monthly Organizations reader data."""
import argparse,csv,gzip,hashlib,io,json,re,zipfile
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as X
import openpyxl
def oid(b):return hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source',type=Path,default=ROOT/'data/public-source-archive-2026-11-24/fett-monthly-20260915.xlsx')
parser.add_argument('--output-root',type=Path,default=ROOT)
args=parser.parse_args();p=args.source;out=args.output_root
assert oid(p.read_bytes())=='57a78934316a49573afa37f5680fe776c64f0ec2', 'Unexpected archived GC-0516 workbook'
d=out/'data/pbo-monthly-employment';d.mkdir(parents=True,exist_ok=True)
w=openpyxl.load_workbook(p,read_only=True,data_only=True)
names={a:b for a,b,*_ in list(w["departments"].values)[1:] if a}
org=sorted(names); assert len(names)==101 and len(set(names.values()))==101 and all(names.values())
ten=['Indeterminate','Term','Casual','Student','missing','Total']
fr=['Indéterminée','Déterminée','Occasionnel','Étudiant','Durée d’emploi non précisée','Total']
rows=[]; counts=[];keys=set()
with ZipFile(p) as z:
 for sid,sheet in enumerate(('data-main','data-rcpmcaf')):
  start=len(rows); ws=w[sheet]
  it=ws.values; header=next(it); assert [header[i] for i in (0,1,2,3,7)]==['file_date','tenure','dept','Pop','FTE']
  root=X.fromstring(z.read(f'xl/worksheets/sheet{sid+1}.xml')); ns={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
  cells={c.attrib['r']:c.findtext('s:v',namespaces=ns) for c in root.findall('.//s:c',ns) if re.fullmatch(r'[DH]\d+',c.attrib['r'])}
  for i,r in enumerate(it,2):
   m,t,o,pop,fte=(r[k] for k in (0,1,2,3,7))
   assert isinstance(m,int) and 1<=m%100<=12 and t in (ten[:5] if sid==0 else ten[5:]) and o in names
   assert (sid,m,t,o) not in keys and isinstance(pop,int) and pop>0 and isinstance(fte,(int,float)) and fte>0
   keys.add((sid,m,t,o)); literal=cells[f'H{i}']; assert float(literal)==float(fte) and cells[f'D{i}']==str(pop)
   rows.append([sid,m,org.index(o),ten.index(t),pop,literal])
  counts.append(len(rows)-start)
assert all(pop==int(fte) for sid,_,_,_,pop,fte in rows if sid==1)
assert counts==[44408,52] and sorted({r[1] for r in rows if r[0]==0})==[y*100+m for y in range(2015,2027) for m in range(1,13) if 201503<=y*100+m<=202606]
model={'source':'GC-0516','sourceBlob':oid(p.read_bytes()),'orgs':[[a,names[a]] for a in org],'rows':rows}
(d/'employment.json.gz').write_bytes(gzip.compress((json.dumps(model,ensure_ascii=False,separators=(',',':'))+'\n').encode(),compresslevel=9,mtime=0))
csv_text=io.StringIO(newline='')
cw=csv.writer(csv_text)
cw.writerow(['Source sheet / Feuille source','Year-month / Année-mois','Organization (EN)','Organisme (FR)','Employment type (source EN)','Durée d’emploi (FR)','Headcount / Effectif','FTE (source field) / ETP (colonne source)','FTE note (EN)','Note sur les ETP (FR)','Source ID / Source'])
for s,m,o,t,pop,fte in rows:
 cw.writerow(['data-main' if s==0 else 'data-rcpmcaf',f'{m//100}-{m%100:02}',org[o],names[org[o]],ten[t],fr[t],pop,fte,*(['Source FTE field repeats headcount; not a separate FTE measure','La valeur de la colonne ETP répète l’effectif; ce n’est pas une mesure distincte'] if s else ['', '']),'GC-0516'])
raw_csv=csv_text.getvalue().encode('utf-8-sig')
member=zipfile.ZipInfo('GC-0516-monthly-employment.csv',(1980,1,1,0,0,0))
member.create_system=3
member.external_attr=0o100644<<16
with zipfile.ZipFile(d/'employment-csv.zip','w') as archive:
    archive.writestr(member,raw_csv,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
