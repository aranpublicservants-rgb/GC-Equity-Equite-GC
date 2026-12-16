import csv,hashlib,io,json,re,sys
from pathlib import Path
PINS={'en':'9c713eeaeb3250221fce7140bc1ba6c993b95fb1ad0bab72748aea206bdad2ef','fr':'cfc4d5be4fc833b56eefb6fdbd6012f5d878f8bfb5e2e8ecfc33fc19bf9129a5'}
def build(fn, lang):
 raw=Path(fn).read_bytes()
 assert hashlib.sha256(raw).hexdigest()==PINS[lang]
 header,*rows=csv.reader(io.StringIO(raw.decode('utf-8-sig' if lang=='en' else 'cp1252')))
 assert header==(['Year','Universe','Department or agency','Average age'] if lang=='en' else ['Année','Univers','Ministère ou organisme','Âge moyen'])
 assert len(rows)==len({tuple(r[:3]) for r in rows})==1569
 assert all(re.fullmatch(r'[0-9]+(?:[.,][0-9]+)?',r[3]) for r in rows)
 names=sorted({r[2] for r in rows}); p=sorted({r[1] for r in rows}); years={}
 assert set(p)==({'CPA','SA'} if lang=='en' else {'APC','OD'})
 for y,pop,org,age in rows:
  years.setdefault(y,{}).setdefault(names.index(org),[]).append([p.index(pop),age])
 assert len(names)==114 and len(years)==17 and len(years['2026'])==93
 return dict(names=names,population=p,snapshots=years)
if __name__=='__main__':
 print(json.dumps({'schema':1,'sourceIds':['GC-0277','GC-0278'],'data':{'en':build(sys.argv[1],'en'),'fr':build(sys.argv[2],'fr')}},ensure_ascii=False,separators=(',',':')))
