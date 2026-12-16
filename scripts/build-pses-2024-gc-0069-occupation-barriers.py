"""Build the national GC-0069 occupation reader from pinned aggregate inputs.

In a scratch directory, supply the pinned public aggregate shard as source.csv.gz,
the Treasury Board coding workbook as docs.xlsx, and pinned Barrier Comparisons
HTML as base.html. Run this script there; results are written to detached/.
Do not use respondent records or any other archive subset.
"""
import csv,gzip,hashlib,re
from html import escape
from pathlib import Path
from openpyxl import load_workbook
ROOT=Path('.')
ITEMS={
 'Q58':('Harassment at work','Harcèlement au travail','ANSWER1',91),
 'Q65':('Discrimination at work','Discrimination au travail','ANSWER1',84),
 'Q24':('Feeling safe to speak about racism','Se sentir à l’aise de parler de racisme','AGREE',113),
 'Q42':('Feeling able to start a formal recourse process','Se sentir en mesure d’amorcer un recours officiel','AGREE',113),
}
assert hashlib.sha256((ROOT/'source.csv.gz').read_bytes()).hexdigest()=='1bbc177540d91cb2a7934c71457be6cbe0d38d54011a8e78e02b42130717255d'
assert hashlib.sha256((ROOT/'docs.xlsx').read_bytes()).hexdigest()=='793ed82c2c8b4ee2b2e7bd09bf57b92cc2b78bb632b1f605a503d1679186a3cd'
book=load_workbook('docs.xlsx',read_only=True,data_only=True)
demo={r[1]:(str(r[0]),str(r[2]).strip(),str(r[3]).strip()) for r in book['DEMCODE'].values if str(r[1]).startswith(('Q101A = ','Q101 = '))}
for actual,(printed,*expected) in {'Q101A = 033':('Q101 = 033','1225','EF','EF'),'Q101A = 035':('Q101 = 035','1227','EG','EG')}.items():
 assert actual not in demo and demo[printed]==tuple(expected)
 demo[actual]=demo[printed]
coding={r[0]:r for r in book['POSITIVE_NEUTRAL_NEGATIVE_AGREE'].values if r[0] in ITEMS}
opts={r[0]:r for r in book['RESPONSE OPTIONS DE RÉPONSES'].values if r[0] in ITEMS}
for q in ITEMS:
 if ITEMS[q][2]=='AGREE':assert str(coding[q][6])=='1,2'
 else:assert opts[q][1]=='Yes' and opts[q][11]=='Oui'
book.close()
rows={q:[] for q in ITEMS};titles={}
with gzip.open('source.csv.gz','rt',encoding='cp1252',newline='') as f:
 for i,r in enumerate(csv.DictReader(f),1):
  q=r['QUESTION'];cond=r['BYCOND']
  if q not in ITEMS or not re.fullmatch(r'Q101A = [0-9]{3}',cond):continue
  assert r['SURVEYR']=='2024' and r['LEVEL1ID']=='00' and all(r['LEVEL'+str(j)+'ID']=='0' for j in range(2,6))
  assert (r['DEPT_E'],r['DEPT_F'])==('Public Service','Fonction publique')
  den,en,fr=demo[cond]
  assert (den,en,fr)==(r['DEMCODE'],r['DESCRIP_E'].strip(),r['DESCRIP_F'].strip())
  ti=(r['TITLE_E'].strip(),r['TITLE_F'].strip())
  assert titles.setdefault(q,ti)==ti
  if q in ('Q24','Q42'):assert r['AGREE']==r['POSITIVE']
  v,n=r[ITEMS[q][2]],r['ANSCOUNT']
  assert (v=='X' and n=='') or (v.isdigit() and 0<=int(v)<=100 and n.isdigit() and int(n)>0)
  rows[q].append((cond,den,en,fr,v,n))
assert i==154008
groups={r[0] for r in rows['Q58']};assert len(groups)==121
assert len({r[2] for r in rows['Q58']})==len({r[3] for r in rows['Q58']})==121
assert sum(r[4]=='0' for arr in rows.values() for r in arr)==7
for q,arr in rows.items():
 assert {r[0] for r in arr}==groups and len(arr)==121 and sum(r[4]!='X' for r in arr)==ITEMS[q][3]
 arr.sort(key=lambda r:r[0])
p=ROOT/'detached'
(p/'barrier-comparisons').mkdir(parents=True,exist_ok=True)
(p/'assets').mkdir(parents=True,exist_ok=True)
dst=p/'data'/'pses-2024-gc-0069-occupation'/'occupation-barriers.csv'
dst.parent.mkdir(parents=True,exist_ok=True)
header=['source_id','survey_year','population_en','population_fr','question_code','question_en','question_fr','bycond','demcode','occupation_en','occupation_fr','publisher_field','published_percent','rounded_responses','publisher_status']
def writer(path,qs):
 with path.open('w',encoding='utf-8-sig',newline='') as o:
  w=csv.writer(o);w.writerow(header)
  for q in qs:
   for cond,dem,en,fr,v,n in rows[q]:
    w.writerow(['GC-0069',2024,'Public Service','Fonction publique',q,*titles[q],cond,dem,en,fr,ITEMS[q][2],'' if v=='X' else v,n,'suppressed' if v=='X' else 'published'])
writer(dst,ITEMS)
for q in ITEMS:writer(dst.with_name(q.lower()+'.csv'),[q])
body=(ROOT/'base.html').read_text()
for index,loc in enumerate(('en','fr')):
 fr=index==1
 T=lambda en,fr: (en,fr)[index]
 ident=loc+'-occupational-barriers'
 title=T('Workplace barriers by occupational group','Obstacles au travail selon le groupe professionnel')
 intro=T('These 2024 Public Service Employee Survey results cover the federal public service as a whole. Choose a question to see answers by the occupational group respondents reported. Groups are listed by their published abbreviations, not ranked by result. The results do not distinguish individual occupational levels.',
 'Ces résultats du Sondage auprès des fonctionnaires fédéraux de 2024 portent sur l’ensemble de la fonction publique fédérale. Choisissez une question pour voir les réponses selon le groupe professionnel déclaré par les personnes répondantes. Les groupes sont présentés selon leurs sigles publiés, sans classement des résultats. Les résultats ne distinguent pas les niveaux au sein des groupes professionnels.')
 limit=T('The survey measured reported experiences or perceptions, not recorded incidents, actual reporting, reprisals, complaint outcomes or the causes of differences. The counts are rounded numbers of responses to each question, not employee headcounts or exact percentage denominators. A small response count makes comparisons less stable. A published 0% may be rounded. A suppressed result is not zero.',
 'Le sondage portait sur les expériences ou les perceptions déclarées, et non sur les incidents consignés, les signalements, les représailles, les issues des plaintes ou les causes des écarts. Les nombres de réponses à chaque question sont arrondis. Ce ne sont ni des effectifs ni les dénominateurs exacts des pourcentages. Les comparaisons sont moins stables lorsqu’il y a peu de réponses. Un résultat publié de 0 % peut être arrondi. Un résultat supprimé ne correspond pas à zéro.')
 options_html=''.join(f'<option value="{q}">{escape(a[index])}</option>' for q,a in ITEMS.items())
 content=f'<section id="{ident}" data-occ-locale="{loc}" data-no-visual aria-labelledby="{ident}-title" style="border-top:2px solid #B23844;padding-top:1rem;margin:2rem 0">\n<h2 id="{ident}-title">{title}</h2>\n<p>{intro}</p>\n<p>{limit}</p>\n'
 content+=f'<p data-occ-control hidden><label for="{ident}-question">{T("Survey question","Question du sondage")}</label> <select id="{ident}-question">{options_html}</select></p>\n'
 portal=T('https://open.canada.ca/data/en/dataset/','https://ouvert.canada.ca/data/fr/dataset/')+'7f625e97-9d02-4c12-a756-1ddebb50e69f/resource/85ac236f-8c8c-4d15-9c47-47af192cd312'
 content+=f'<p><a href="../{dst.relative_to(p).as_posix()}" download>{T("Download all four questions (CSV, bilingual)","Télécharger les quatre questions (CSV bilingue)")}</a> · <a href="{portal}" hreflang="{loc}">{T("Treasury Board Secretariat: original 2024 survey data (Subset 4)","Secrétariat du Conseil du Trésor : données originales du sondage de 2024 (sous-ensemble 4)")}</a></p>\n'
 for q,arr in rows.items():
  short=ITEMS[q][index]; nnum=ITEMS[q][3]
  measure=T('Agreed','D’accord') if ITEMS[q][2]=='AGREE' else T('Answered yes','Ont répondu oui')
  supp=T('Suppressed','Supprimé')
  small=T(f'{nnum} groups with published percentages; {121-nnum} suppressed.',f'{nnum} groupes avec pourcentages publiés; {121-nnum} résultats supprimés.')
  tab=[]
  for cond,dem,en,fl,v,n in sorted(arr,key=lambda r:r[2+index].casefold()):
   lab=(en,fl)[index]
   fmt=n if not fr else f'{int(n):,}'.replace(',', '\u00a0') if n else ''
   if not fr and n:fmt=f'{int(n):,}'
   observed=supp if v=='X' else v+T('%',' %')
   tab.append(f'<tr><th scope="row">{escape(lab)}</th><td>{observed}</td><td>{fmt or supp}</td></tr>')
  tid=f'{ident}-{q.lower()}'
  content+=f'<section data-occ-question="{q}" aria-labelledby="{tid}"><h3 id="{tid}">{short}</h3><p>{escape(titles[q][index])}</p><p>{small}</p><p><a href="../{dst.parent.relative_to(p).as_posix()}/{q.lower()}.csv" download>{T("Download this question (CSV, bilingual)","Télécharger cette question (CSV bilingue)")}</a></p><div class="scroll" tabindex="0" role="region" aria-labelledby="{tid}-caption" data-no-visual style="max-height:27rem;overflow:auto"><table data-no-visual data-gce-local="opt-out"><caption id="{tid}-caption">{short} ({q}), {T("2024 federal public service employee survey","sondage auprès des fonctionnaires fédéraux de 2024")}</caption><thead><tr><th scope="col">{T("Occupational group","Groupe professionnel")}</th><th scope="col">{measure}</th><th scope="col">{T("Rounded response count","Nombre de réponses arrondi")}</th></tr></thead><tbody>'+''.join(tab)+'</tbody></table></div></section>\n'
 content+='</section>\n'
 anchor=f'<h2 id="{loc}-rep">'
 assert body.count(anchor)==1 and ident not in body
 body=body.replace(anchor,content+anchor,1)
script='<script defer src="../assets/gc-0069-occupation-barriers.js?v=20261211"></script>'
marker='<script defer src="../assets/gc-hrinfo-workplace.js?v=20261210-hrinfo-climate"></script>'
assert body.count(marker)==1
body=body.replace(marker,marker+'\n'+script)
(p/'barrier-comparisons'/'index.html').write_text(body)
(p/'assets'/'gc-0069-occupation-barriers.js').write_text("""(() => {
  for (const section of document.querySelectorAll('[data-occ-locale]')) {
    const controls = section.querySelector('[data-occ-control]');
    const select = controls.querySelector('select');
    const panels = [...section.querySelectorAll('[data-occ-question]')];
    if (panels.length !== select.options.length) continue;
    const showQuestion = () => {
      for (const panel of panels) panel.hidden = panel.dataset.occQuestion !== select.value;
    };
    select.addEventListener('change', showQuestion);
    showQuestion();
    controls.hidden = false;
  }
})();
""")
