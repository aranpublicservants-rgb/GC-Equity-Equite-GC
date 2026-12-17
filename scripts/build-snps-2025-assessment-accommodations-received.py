#!/usr/bin/env python3
"""Build selected federal 2025 SNPS Q12C assessment accommodations."""
import argparse, csv, gzip, hashlib, io, json, re
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

NAME = 'snps-2025-assessment-accommodations-received'
PACKAGE = '8766bf91-d14c-423b-a5d1-ac47f5b4dd22'
PINS = [
 ('GC-0143','a5a37b44-448e-4c2e-8c2f-e6ccf0ea128b','u-19392a36dfbfdff8/cfppsc_snps01-1.csv.gz','','953738c5c223c044f0221fbd7a5e7e6b5520b73c4d4e6d9d04bb0e7a5ff3e453',['Federal public service overall','Ensemble de la fonction publique fédérale'],1,'Fonction Publique Fédérale'),
 ('GC-0145','840e8e64-9177-4c72-a84d-3d1cfb8e280e','u-7d755779ff59b2f9/cfppsc_snps03-2.csv.gz','ddis_fl','68ee342b4e2ce42cfac4406be1793024db90f350c8dcc69d6ef07c3b1557902f',['Disability status','Situation de handicap'],3,'Fonction Publique Fédérale'),
 ('GC-0167','00b9cfee-3b00-4d2a-980b-72c81017af74','u-1f2f11c08dc5336e/cfppsc_snps24.csv.gz','dis_01','2aa71cc9c05a498e294bf581bd43e22076f341bf9fb157d90df009df577c1958',['Type of disability','Type de handicap'],17,'Fonction Publique fédérale'),
]
DICT = ('data/restored/5878befe-05bd-42f0-b8cc-1b081a5d5ea7.csv','7fa4e94adc4413133fdf224ce852ff9ffaf99c11f34df38849dd3e5ded681941')
CODES = [f'STA_12C_{n}' for n in range(1,13)]
RESP = {('Selected','Sélectionné'),('Not selected','Non sélectionné'),('All respondents','Tous les répondants')}
HEAD = 'surveyYear,registerId,resourceId,dimensionEn,dimensionFr,groupEn,groupFr,questionCode,measureEn,measureFr,questionEn,questionFr,publishedSelectedShare,publishedPercent,weightedQuestionBase'.split(',')

def require(ok,msg):
    if not ok: raise ValueError(msg)

def pinned(root,rel,sha):
    p=root/rel
    with p.open('rb') as f:
        require(hashlib.file_digest(f,'sha256').hexdigest()==sha,('SHA mismatch',rel))
    return p

def build(root):
    raw={}
    with pinned(root,*DICT).open(encoding='utf-8-sig',newline='') as f:
        for r in csv.DictReader(f):
            k=r['question']
            if k not in [*CODES,'STA_12B']: continue
            vals=[r['question_'+z] for z in ('e','f')]
            require(k not in raw and all(s.startswith(k+' -- ') for s in vals),('Dictionary ambiguity',k))
            raw[k]=[s.removeprefix(k+' -- ') for s in vals]
    require(set(raw)==set([*CODES,'STA_12B']),'Incomplete dictionary')
    reasons={k:[s.split('? ',1)[1] for s in raw[k]] for k in CODES}
    stems={tuple(' '.join(s.split('? ',1)[0].split())+'?' for s in raw[k]) for k in CODES}
    require(len(stems)==1,'Divergent question stems')
    data={'surveyYear':2025,'package':PACKAGE,'question':list(stems.pop()),'codes':CODES,'head':HEAD,'cuts':[]}
    all_rows=[]
    for ident,rid,path,field,sha,dim,groups_expected,federal_fr in PINS:
        fgroups={}
        with gzip.open(pinned(root,'data/register-gaps-2026-11/'+path,sha),'rt',encoding='utf-8-sig',newline='') as source:
            reader=csv.DictReader(source)
            require(set(reader.fieldnames)==({'dept_e','dept_f','question','question_value_e','question_value_f','shr_w_resp','total_w_resp'} | ({field+'_e',field+'_f'} if field else set())),('Unexpected columns',ident))
            for r in reader:
                if r['dept_e']!='Federal Public Service' or r['question'] not in CODES: continue
                require(r['dept_f']==federal_fr,('Federal French label',ident))
                g=(r[field+'_e'],r[field+'_f']) if field else tuple(dim)
                if g[0]=='All respondents':
                    require(g[1]=='Tous les répondants',('aggregate label',ident))
                    continue
                key=(r['question_value_e'],r['question_value_f'])
                group=fgroups.setdefault(g,{}).setdefault(r['question'],{})
                require(key not in group and all(g),('Duplicate or empty source key',ident,g,key))
                group[key]=(r['shr_w_resp'],r['total_w_resp'])
        require(len(fgroups)==groups_expected,('Wrong group count',ident))
        if ident=='GC-0167': fgroups=dict(sorted(fgroups.items()))
        groups=[]
        for labels,cells in fgroups.items():
            require(set(cells)==set(CODES),('Unexpected question keys',ident,labels))
            rows=[]
            for k in CODES:
                response=cells[k]
                require(set(response)==RESP,('Unexpected response codes',ident,labels,k))
                share,_=response[('Selected','Sélectionné')]
                unit,weighted=response[('All respondents','Tous les répondants')]
                require(re.fullmatch(r'[0-9]+(\.[0-9]+)?',share) and 0<=Decimal(share)<=1 and unit=='1' and weighted.isdigit() and int(weighted)>0,('Invalid published result',ident,labels,k))
                pct=format((Decimal(share)*100).normalize(),'f')
                rows.append([2025,ident,rid,*dim,*labels,k,*reasons[k],*raw[k],share,pct,int(weighted)])
            require(len({r[-1] for r in rows})==1,('Varied weighted base',ident,labels))
            groups.append({'label':labels,'rows':rows})
            all_rows.extend(rows)
        data['cuts'].append({'id':ident,'label':dim,'resource':rid,'groups':groups})
    a=data['cuts'][1]['groups']
    table14=[]
    for label in ['Yes, has at least one disability','No, does not have a disability']:
        rows=next(g['rows'] for g in a if g['label'][0]==label)
        table14.append([int(Decimal(row[-2]).quantize(Decimal('1'),rounding=ROUND_HALF_UP)) for row in rows])
    report_indices=[1,11,3,7,10,8,2,4,5,6,12]  # Table 14 omits published option 9.
    require([[row[i-1] for i in report_indices] for row in table14]==[[74,29,17,14,10,8,6,2,2,2,24],[53,17,13,4,2,3,3,0,1,1,33]],'Publisher report Table 14 mismatch')
    require(len(all_rows)==252 and (min(r[-1] for r in all_rows),max(r[-1] for r in all_rows))==(87,2256) and sum(Decimal(r[-2])==0 for r in all_rows)==36,'Unexpected total coverage')
    buff=io.StringIO(newline='')
    w=csv.writer(buff);w.writerow(HEAD);w.writerows(all_rows)
    return (json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n').encode(), ('\ufeff'+buff.getvalue()).encode()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1])
    p.add_argument('--out',type=Path)
    p.add_argument('--check',action='store_true')
    opt=p.parse_args()
    directory=opt.out or opt.root/'assets'
    for ext,b in zip(('json','csv'),build(opt.root)):
        f=directory/f'{NAME}.{ext}'
        if opt.check: require(f.read_bytes()==b,('Stale output',f.name))
        else:
            directory.mkdir(parents=True,exist_ok=True)
            f.write_bytes(b)
