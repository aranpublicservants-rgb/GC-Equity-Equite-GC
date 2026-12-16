"""Build a historical InfoBase sub-program FTE projection without expenditure columns."""
import csv,hashlib,io,json,re,sys
from pathlib import Path
PIN={
 "en":"18e06d3dcab69d90cc770dc8f18d1fee2558dd1c39d6af31495863cc2174c2c8",
 "fr":"76619920e61743228d5c0bba1cc4393dd6f2e7f29b5347c161e72cb76e734e05",
}
WHITELIST={
  "en":("Org_ID", "Name of the Organization", "CR_RE_ID", "Prog_ID", "Name of the Program", "Name of the Sub-Program", "Name of the Sub-Sub-Program", "2017-18 Planned FTE", "2017-18 Actual FTE"),
  "fr":("Org_ID", "Nom de l'organisation", "CR_RE_ID", "Prog_ID", "Nom du programme", "Nom du sous programme", "Nom du sous sous programme", "2017-2018 ETP prévus", "2017-2018 ETP réels"),
}
DOTTED='.'
def eligible(path,lang):
 raw=Path(path).read_bytes()
 assert hashlib.sha256(raw).hexdigest()==PIN[lang]
 source=csv.reader(io.StringIO(raw.decode('utf-8-sig')))
 header=next(source)
 indices=tuple(header.index(k) for k in WHITELIST[lang])
 out=[]; counts={}
 for ord,raw_row in enumerate(source,1):
    if not raw_row: continue
    o,on,cr,pn,pr,sub,subsub,plan,actual=(raw_row[i].strip() for i in indices)
    level=2 if subsub else 1 if sub else 0
    counts[level]=counts.get(level,0)+1
    assert o and on and pn and pr
    for measure in (plan,actual):
        assert measure==DOTTED or re.fullmatch(r'-?\d+(?:\.\d+)?',measure)
    out.append((ord,o,on,cr,pn,pr,sub,subsub,level,None if plan==DOTTED else plan,None if actual==DOTTED else actual))
 assert counts=={0:271,1:682,2:200},counts
 return out
def build(en,fr):
 E,F=eligible(en,'en'),eligible(fr,'fr')
 assert len(E)==len(F)==1153
 # Verify numeric/structural parity by publisher record order, but preserve localized names
 # separately rather than inferring language pairs where some coded keys repeat.
 keys=lambda r:(r[0],r[1],r[3],r[4],r[8],r[9],r[10])
 assert list(map(keys,E))==list(map(keys,F))
 out={}
 for lang,items in [('en',E),('fr',F)]:
    rows=[r for r in items if r[8]>0]
    assert len(rows)==882 and len({r[1] for r in rows})==45
    assert len({(r[1],r[4],r[6],r[7]) for r in rows})==882
    assert sum(r[9] is None for r in rows)==6 and sum(r[10] is None for r in rows)==1
    out[lang]=rows
 return {'sourceIds':['GC-0358','GC-0359'],'fiscal':'2017-18','fields':['sourceRecord','organizationId','organizationName','responsibilityId','programCode','program','subProgram','subSubProgram','detailLevel','plannedFte','actualFte'],'records':out}
FULL_HEADERS={
 "en":("Fiscal year","Organization ID","Organization","Program code","Program","Sub-program","Sub-sub-program","Level of detail","Planned FTEs","Actual FTEs","Source ID","Source record"),
 "fr":("Exercice","Identifiant de l’organisme","Organisme","Code du programme","Programme","Sous-programme","Sous-sous-programme","Niveau de détail","ETP prévus","ETP réels","Identifiant source","Enregistrement source"),
}
def csv_value(x):
 if x is None:return ''
 v=str(x)
 if re.match(r"^[=@\t\r]",v) or re.match(r"^[+-](?![\d.]+$)",v):v="'"+v
 return v

def write_complete(model,directory):
 path=Path(directory);path.mkdir(parents=True,exist_ok=True)
 for lang,rows in model['records'].items():
    with (path/f'fte-{lang}.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.writer(f,quoting=csv.QUOTE_ALL)
        writer.writerow(FULL_HEADERS[lang])
        for r in rows:
            writer.writerow(map(csv_value,(model['fiscal'],r[1],r[2],r[4],r[5],r[6],r[7],r[8],r[9],r[10],'GC-0358' if lang=='en' else 'GC-0359',r[0])))

if __name__=='__main__':
 if len(sys.argv) not in (3,4):
    raise SystemExit("Usage: build-infobase-historical-detail-2017.py EN.csv FR.csv [clean-csv-output-directory]")
 result=build(*sys.argv[1:3])
 if len(sys.argv)==4:write_complete(result,sys.argv[3])
 print(json.dumps(result,ensure_ascii=False,separators=(',',':')))
