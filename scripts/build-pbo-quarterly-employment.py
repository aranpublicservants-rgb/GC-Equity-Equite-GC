"""Build compact, employment-only GC-0514 asset from the byte-pinned public PBO workbook."""
import hashlib,json,re,sys
from pathlib import Path
from openpyxl import load_workbook
SHA="0367a8d8dde23613129043a50f3baf0fc599b109aa8cda790286a25f7991fce5"
def build(path):
    assert hashlib.sha256(path.read_bytes()).hexdigest()==SHA
    wb=load_workbook(path,read_only=True,data_only=True)
    assert wb.sheetnames==["EN","FR","Translation - Traduction"]
    org={}; tenure={}
    for e,f,_,te,tf in list(wb.worksheets[2].values)[1:]:
        if e:
            assert e not in org and f and f not in org.values()
            org[e]=f
        if te:
            assert te not in tenure and tf and tf not in tenure.values()
            tenure[te]=tf
    en=("Time period","Tenure","Department","Headcount","FTE")
    fr=("Période","Durée d'emploi","Ministère ou organisme","Nombre d'employés","Nombre d'équivalents temps plein")
    rows={}
    for lang,header in [("EN",en),("FR",fr)]:
        source=iter(wb[lang].values)
        assert next(source)==header
        d={}
        for p,t,o,h,f in source:
            if all(v is None for v in (p,t,o,h,f)): continue
            assert re.fullmatch(r"20[0-9]{2}Q[1-4]",p) and t and o
            assert all(type(v) in (int,float) and v>=0 for v in (h,f))
            k=p,t,o
            assert k not in d
            d[k]=(h,f)
        assert len(d)==18095
        rows[lang]=d
    assert {(p,tenure[t],org[o]):v for (p,t,o),v in rows["EN"].items()}==rows["FR"]
    organizations=sorted({o for _,_,o in rows["EN"]}); types=list(tenure)
    assert len(organizations)==99 and len(types)==5
    assert set(org)-set(organizations)=={"Canadian Armed Forces","Royal Canadian Mounted Police - Members"}
    assert sum(t=="missing" for _,t,_ in rows["EN"])==275
    quarter={}
    for p,t,o in sorted(rows["EN"],key=lambda x:(x[0],x[2],x[1])):
        quarter.setdefault(p,[]).append([organizations.index(o), types.index(t),*rows["EN"][p,t,o]])
    assert len(quarter)==45 and min(quarter)=="2015Q2" and max(quarter)=="2026Q2"
    return dict(org=[[o,org[o]] for o in organizations],tenure=[[t,tenure[t]] for t in types],quarters=quarter)

if __name__=="__main__":
    print(json.dumps(build(Path(sys.argv[1])),ensure_ascii=False,separators=(",",":")))
