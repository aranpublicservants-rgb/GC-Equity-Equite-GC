"""Build compact snapshots by publisher name and geography, without an inferred organization join."""
import csv
import hashlib
import io
import json
import re
import sys
from pathlib import Path

PINS={
 "en":"49ac4390e08ba7099cf7b100e4c99859732745c45bf7bb07e4f18d419790e4be",
 "fr":"ab524459ce6a54c892649c6267641c05b67dfebfa717c60a71c0581dc83a5e04",
}
HEAD={
 "en":["Year","Department or agency","Province or territory of work","Number of employees"],
 "fr":["Année","Ministère ou organisme","Province ou territoire de travail","Nombre des employés"],
}
ENC={"en":"utf-8-sig","fr":"cp1252"}
def load(path,lang):
    src=Path(path).read_bytes()
    assert hashlib.sha256(src).hexdigest()==PINS[lang]
    header,*rows=csv.reader(io.StringIO(src.decode(ENC[lang])))
    assert header==HEAD[lang] and len(rows)==10945
    assert all(len(r)==4 and r[1] and r[2] and re.fullmatch(r'[1-9]\d*',r[3]) for r in rows)
    assert len({tuple(r[:3]) for r in rows})==10945
    return rows
def group(rows,lang):
    names=sorted({r[1] for r in rows})
    geography=sorted({r[2] for r in rows})
    org_id={name:i for i,name in enumerate(names)}
    place_id={name:i for i,name in enumerate(geography)}
    snapshots={}
    for year,name,place,count in rows:
        snapshots.setdefault(year,{}).setdefault(org_id[name],[]).append([place_id[place],int(count)])
    assert len(names)==114 and len(geography)==16 and len(snapshots)==17
    assert set(snapshots)=={str(y) for y in range(2010,2027)}
    assert len(snapshots['2026'])==93 and sum(map(len,snapshots['2026'].values()))==662
    assert ("Unknown" if lang=="en" else "Non disponible") in geography
    return dict(names=names,geography=geography,snapshots=snapshots)
def build(en,fr):
    E,F=load(en,'en'),load(fr,'fr')
    assert [(r[0],r[-1]) for r in E]==[(r[0],r[-1]) for r in F]
    return {'schema':1,'data':{'en':group(E,'en'),'fr':group(F,'fr')}}
if __name__=="__main__":
    print(json.dumps(build(*sys.argv[1:]),ensure_ascii=False,separators=(",",":")))
