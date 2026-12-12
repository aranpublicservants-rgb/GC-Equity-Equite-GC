#!/usr/bin/env python3
"""Refresh Staffing’s bilingual AR6C/D reader from the two published aggregate CSVs."""
import argparse, csv, html, json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
DATA = 'data/open-canada-2026-11/psc-applicants-ar6/'
FILES = (
    'psc-applicants-by-recruitment-program-and-region-ar6c.csv',
    'psc-applicants-by-recruitment-program-and-region-ontario-ncr-quebec-ar6d.csv',
)
EN = (
    'Federal Student Work Experience Program',
    'Post-Secondary Recruitment Program',
    'Research Affiliate Program',
    'Recruitment of Policy Leaders Initiative',
)
SHORT = ('FSWEP', 'PSR', 'RAP', 'RPL')
FR = ('PFETE', 'RPS', 'PAR', 'RLP')
FULLFR = ('Programme fédéral d’expérience de travail étudiant', 'Recrutement postsecondaire',
          'Programme des adjoints de recherche', 'Recrutement de leaders en politiques')
PUB = {
    'en': 'https://www.canada.ca/en/public-service-commission/services/publications/applications-public-service.html',
    'fr': 'https://www.canada.ca/fr/commission-fonction-publique/services/publications/demandes-emploi-fonction-publique.html',
}
L = {
 'en': dict(title='Applicants by recruitment program and region', year='Fiscal year', area='Geographic view',
   views=['Provinces and territories', 'Ontario, Quebec and the National Capital Region'],
   caption='Published applicant counts by place of residence', region='Place of residence', blank='Not published', absent='No source row',
   download='Download this table (CSV)', full='Download the two original CSVs:', whole='Provinces and territories',
   division='Ontario, Quebec and National Capital Region', methods='Public Service Commission: how these data were collected',
   intro='See how many people applied through four federal recruitment programs from 2012–13 to 2024–25. These are counts of applicants by where they lived, not appointments, employment equity results or hiring rates.',
   notes='Compare regions within one view at a time. The Ontario, Quebec and National Capital Region view uses overlapping geography with the province-level view; do not add the two. An empty value in the source is not zero. The Commission changed how it counted applicants in 2017–18. After the January 2017 redesign, the regional figures exclude applicants from the redesigned FSWEP student application process.',
   detail='The policy leaders recruitment advertisement moved outside the source system in 2021–22. There was no fall Post-Secondary Recruitment campaign in 2023 or 2024. A missing value cannot tell you how many applied.',
   status='Place-of-residence rows shown:', header=['Fiscal year', 'Geographic view', 'Place of residence']),
 'fr': dict(title='Postulants par programme de recrutement et par région',year='Exercice',area='Découpage géographique',
   views=['Provinces et territoires','Ontario, Québec et région de la capitale nationale'],
   caption='Nombre de postulants publié selon le lieu de résidence',region='Lieu de résidence',blank='Non publié',absent='Aucune ligne dans la source',
   download='Télécharger ce tableau (CSV)',full='Télécharger les deux fichiers CSV originaux :',whole='Provinces et territoires',
   division='Ontario, Québec et région de la capitale nationale',methods='Commission de la fonction publique : méthode de collecte des données',
   intro='Consultez le nombre de personnes qui ont postulé à quatre programmes fédéraux de recrutement de 2012–2013 à 2024–2025. Les chiffres sont présentés selon le lieu de résidence. Ils ne portent ni sur les nominations ni sur l’équité en matière d’emploi et ne mesurent pas le taux d’embauche.',
   notes='Comparez les régions à l’intérieur d’un même découpage. Le découpage de l’Ontario, du Québec et de la région de la capitale nationale recoupe celui par province. N’additionnez pas les deux. Une valeur vide dans la source n’est pas un zéro. La Commission a changé sa méthode de dénombrement en 2017–2018. Après la refonte de janvier 2017, les chiffres par région excluent les personnes ayant postulé au nouveau processus de demande d’emploi étudiant du PFETE.',
   detail='À partir de 2021–2022, l’annonce du programme de recrutement de leaders en politiques n’a plus été publiée dans le système qui alimente ces données. Il n’y a eu aucune campagne de recrutement postsecondaire à l’automne 2023 ni à l’automne 2024. Une valeur manquante ne permet pas de savoir combien de personnes ont postulé.',
   status='Lignes de lieux de résidence affichées :',header=['Exercice', 'Découpage géographique', 'Lieu de résidence']),
}
END = '<!-- staffing-ar6-recruitment:end -->'
START = '<!-- staffing-ar6-recruitment:start -->'
REF = '<section id="detail" class="cta-section st-after" aria-labelledby="detail-title" hidden>'
NAV = '<li><a href="#applicants" data-i18n="jumpFunnel">Applicants and appointments</a></li>'
NAV_ADD = '<li data-ar6-recruitment-nav><a href="#recruitment-applicants-by-region"><span lang="en" class="gce-next-en">Recruitment by region</span><span lang="fr" class="gce-next-fr">Recrutement par région</span></a></li>'
H = html.escape
def read_sources(paths):
    outputs=[]
    for path in paths:
        groups={}
        count=0
        with path.open(encoding='utf-8-sig',newline='') as handle:
            for row in csv.DictReader(handle):
                year=row['fiscal_year']
                if not re.fullmatch(r'20\d{2}-20\d{2}',year) or row['description_e'] != 'Applicants':
                    raise ValueError(f'Unexpected year or measure: {row}')
                region=(row['geo_region_e'].strip().replace('  ',' '),row['geo_region_f'].strip())
                if not all(region):
                    raise ValueError(f'Blank region: {row}')
                bucket=groups.setdefault(year,{}).setdefault(region,[None,None,None,None])
                key=EN.index(row['recruitment_program_e'])
                n=row['n'].strip()
                if bucket[key] is not None or (n and not re.fullmatch('[0-9]+',n)):
                    raise ValueError(f'Duplicate or invalid source count: {row}')
                bucket[key]=int(n) if n else ''
                count+=1
        if not groups or sum(v is not None for g in groups.values() for b in g.values() for v in b)!=count:
            raise ValueError(f'Row reconciliation failed: {path}')
        outputs.append({year:[[*region,*cells] for region,cells in table.items()] for year,table in groups.items()})
    if set(outputs[0]) != set(outputs[1]):
        raise ValueError('Geographic views have different fiscal years; review before publishing')
    return outputs
CSS = '''<style>
#recruitment-applicants-by-region{border-top:2px solid #b23844;padding-top:1rem;scroll-margin-top:5rem}
#recruitment-applicants-by-region [hidden]{display:none}
#recruitment-applicants-by-region .ar6-filters{display:flex;gap:.7rem;flex-wrap:wrap;margin:.8rem 0}
#recruitment-applicants-by-region .ar6-filters label{display:grid;gap:.25rem;max-width:100%}
#recruitment-applicants-by-region .ar6-filters select{max-width:100%;min-height:44px;background:var(--gw-card);color:var(--gw-ink);border:1px solid var(--gw-line);border-radius:6px;padding:.35rem}
#recruitment-applicants-by-region .cta-scroll{max-width:100%}
#recruitment-applicants-by-region table{width:100%;min-width:30rem}
#recruitment-applicants-by-region th,#recruitment-applicants-by-region td{padding:.5rem;text-align:left}
#recruitment-applicants-by-region caption{text-align:left;font-weight:700;padding:.5rem}
</style>'''
JS = r'''<script>
(function(){
  'use strict';
  const root=document.getElementById('recruitment-applicants-by-region');
  const {data,locales,programs}=JSON.parse(document.getElementById('ar6-recruitment-data').textContent);
  const panels=root.querySelectorAll('[data-ar6-panel]');
  let selection={year:Object.keys(data[0]).sort().at(-1),view:0};
  const value=(v,l)=>v===null?l.absent:v===''?l.blank:new Intl.NumberFormat(l.id==='fr'?'fr-CA':'en-CA').format(v);
  const qs=(p,s)=>p.querySelector(s);
  function countRows(){return data[selection.view][selection.year];}
  function render(panel,announce){
    const id=panel.lang,l=locales[id],body=qs(panel,'tbody'),doc=body.ownerDocument;
    const rows=countRows(),fragment=doc.createDocumentFragment();
    for(const line of rows){
      const tr=doc.createElement('tr'),region=doc.createElement('th');
      region.scope='row';region.textContent=line[id==='fr'?1:0];tr.append(region);
      for(const v of line.slice(2)){const td=doc.createElement('td');td.textContent=value(v,l);tr.append(td);}
      fragment.append(tr);
    }
    body.replaceChildren(fragment);
    qs(panel,'caption').textContent=l.caption+' · '+selection.year.replace('-', '–')+' · '+l.views[selection.view];
    qs(panel,'[data-ar6-year]').value=selection.year;
    qs(panel,'[data-ar6-view]').value=String(selection.view);
    if(announce)qs(panel,'[data-ar6-status]').textContent=l.status+' '+rows.length;
  }
  for(const panel of panels){
    for(const sel of panel.querySelectorAll('select'))sel.addEventListener('change',function(){
      selection={year:qs(panel,'[data-ar6-year]').value,view:Number(qs(panel,'[data-ar6-view]').value)};
      for(const p of panels)render(p,p===panel);
    });
    qs(panel,'[data-ar6-download]').addEventListener('click',function(){
      const id=panel.lang,l=locales[id];
      const csvCell=v=>'"'+String(v).replaceAll('"','""')+'"';
      const statusHeader=id==='fr'?'État':'Status';
      const header=[...l.header,...programs[id].flatMap(name=>[name,name+' ('+statusHeader+')'])];
      const rows=countRows().map(r=>[selection.year,l.views[selection.view],r[id==='fr'?1:0],
        ...r.slice(2).flatMap(v=>typeof v==='number'?[v,'']:[null,v===null?l.absent:l.blank])]);
      const csv=[header,...rows].map(r=>r.map(v=>csvCell(v??'')).join(',')).join('\r\n')+'\r\n';
      const file=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
      const a=document.createElement('a');a.href=file;a.download='recruitment-applicants-ar6'+(selection.view?'d':'c')+'-'+selection.year+'-'+id+'.csv';
      panel.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(file),2000);
    });
    qs(panel,'[data-ar6-controls]').hidden=false;
    qs(panel,'[data-ar6-download]').hidden=false;
  }
})();
</script>'''
def panel(id, data):
    l=L[id]
    years=sorted(data[0],reverse=True)
    names,short=(FULLFR,FR) if id=='fr' else (EN,SHORT)
    def n(v):
        return l['absent'] if v is None else l['blank'] if v=='' else f'{v:,}'.replace(',','\xa0' if id=='fr' else ',')
    latest=data[0][years[0]]
    byrow=''.join('<tr><th scope="row">'+H(row[id=='fr'])+'</th>'+''.join('<td>'+H(n(v))+'</td>' for v in row[2:])+'</tr>' for row in latest)
    heading=''.join(f'<th scope="col">{H(name)} ({H(abbr)})</th>' for name,abbr in zip(names,short))
    yopt=''.join(f'<option value="{y}">{y.replace("-", "–")}</option>' for y in years)
    gopt=''.join(f'<option value="{i}">{H(name)}</option>' for i,name in enumerate(l['views']))
    links=' · '.join(f'<a href="{DATA}{f}" download>{H(c)}</a>' for f,c in zip(FILES,(l['whole'],l['division'])))
    return f'''<div data-ar6-panel lang="{id}" class="gce-next-{id}">
<p>{H(l['intro'])}</p>
<div class="ar6-filters" data-ar6-controls hidden><label>{H(l['year'])}<select data-ar6-year>{yopt}</select></label>
<label>{H(l['area'])}<select data-ar6-view>{gopt}</select></label></div>
<div class="cta-scroll" role="region" tabindex="0" aria-labelledby="ar6-recruitment-title"><table>
<caption>{H(l['caption'])} · {years[0].replace('-', '–')} · {H(l['views'][0])}</caption><thead><tr><th scope="col">{H(l['region'])}</th>{heading}</tr></thead>
<tbody>{byrow}</tbody></table></div>
<p class="note">{H(l['notes'])} {H(l['detail'])}</p>
<p data-ar6-status aria-live="polite" class="note"></p>
<p><button type="button" class="gcw-btn" data-ar6-download hidden>{H(l['download'])}</button></p>
<p><a href="{PUB[id]}">{H(l['methods'])}</a> · {H(l['full'])} {links}</p>
</div>'''
def region(data):
    config={'data':data,'locales':{k:{**d,'id':k} for k,d in L.items()},'programs':{'en':EN,'fr':FULLFR}}
    raw=json.dumps(config,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    title='<h2 id="ar6-recruitment-title">'+''.join(f'<span lang="{id}" class="gce-next-{id}">{H(L[id]['title'])}</span>' for id in ('en','fr'))+'</h2>'
    return START+'\n<section id="recruitment-applicants-by-region" class="cta-section" aria-labelledby="ar6-recruitment-title">\n'+CSS+'\n'+title+'\n'+panel('en',data)+'\n'+panel('fr',data)+'\n</section>\n<script id="ar6-recruitment-data" type="application/json">'+raw+'</script>\n'+JS+'\n'+END+'\n\n'
def build(site,data):
    for x in (REF,NAV):
        if site.count(x)!=1:raise ValueError('Staffing anchor changed')
    old=re.compile(re.escape(START)+r'[\s\S]*?'+re.escape(END)+r'\n\n')
    if site.count(START)!=site.count(END) or site.count(START)>1:raise ValueError('Broken generated boundaries')
    site=old.sub('',site)
    site=site.replace(NAV_ADD+'\n','')
    return site.replace(REF,region(data)+REF).replace(NAV,NAV+'\n'+NAV_ADD)
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--base',type=Path,default=ROOT/'staffing.html')
    ap.add_argument('--out', type=Path,default=ROOT/'staffing.html')
    ap.add_argument('--sources',type=Path,nargs=2,default=[ROOT/DATA/f for f in FILES])
    ap.add_argument('--check',action='store_true')
    args=ap.parse_args()
    old=args.base.read_bytes().decode('utf-8')
    updated=build(old,read_sources(args.sources)).encode('utf-8')
    if args.check:
        if args.out.read_bytes()!=updated:raise SystemExit('Staffing AR6 section is out of date')
    else:args.out.write_bytes(updated)
if __name__=='__main__':main()
