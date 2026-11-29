import json, hashlib, subprocess, zipfile, io
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
dest=ROOT/'data/october-source-recovery'
dest.mkdir(exist_ok=True)
cfg=json.loads((ROOT/'scripts/october-source-recovery.json').read_text())
records=[]
for item in cfg['sources']:
    result={**item,'stored':False}
    try:
        raw=subprocess.check_output(['curl','--fail','--silent','--show-error','--location','--retry','2','--max-time','120','--max-filesize','10000000',item['url']],timeout=400)
        if item['file'].endswith('.docx'):
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                if 'word/document.xml' not in z.namelist() or z.testzip() is not None: raise ValueError('Invalid DOCX')
        elif b'Professional Category' not in raw or b'2017-2018' not in raw:
            raise ValueError('Unexpected occupational group CSV')
        result.update(stored=True,path='data/october-source-recovery/'+item['file'],sha256=hashlib.sha256(raw).hexdigest(),publisherBytes=len(raw),driveSizeMatch=None if item['bytes'] is None else len(raw)==item['bytes'])
        if item['file']=='representation-designated-groups_occupational-groups.csv':
            import csv
            parsed=list(csv.reader(io.StringIO(raw.decode('cp1252'), newline='')))
            if len(parsed)!=16 or not parsed[2][0].startswith('Professional Category'):
                raise ValueError('Unexpected occupational group CSV record layout')
            result.update(encoding='windows-1252',headerRows=3,rows=13)
        (dest/item['file']).write_bytes(raw)
    except Exception as e:
        result['error']=str(e)[:300]
    records.append(result)
(dest/'manifest.json').write_text(json.dumps({'sources':records,'method':'Downloaded publisher files; SHA-256 of actual bytes; Drive size match is not byte identity.'},ensure_ascii=False,indent=2)+'\n')
print(json.dumps([{'file':x['file'],'stored':x['stored'],'driveSizeMatch':x.get('driveSizeMatch'),'error':x.get('error')} for x in records]))
