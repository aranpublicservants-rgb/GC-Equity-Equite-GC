"""Keep the direct-link inventory synchronized with tracked HTML pages.

Pages that only forward visitors to a new address are left out, so the directory lists
each destination once. Pages without a curated bilingual label use their own title."""
import html, json, re, subprocess
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'website-directory/routes.json'
old=json.loads(OUT.read_text())
previous={r['path']:r for r in old}
CURATED_LABELS={
  'hidden-facts.html': ('Hidden facts by theme', 'Faits cachés par thème', 'comparisons'),
  'barrier-finder.html': ('Find where barriers may be', 'Repérer où se situent les obstacles possibles', 'comparisons'),
  'systemic-change/decision-tools/': ('Tools to review decisions and processes', 'Outils pour examiner les décisions et les processus', 'systemic'),
  'communities/filipino/': ('Filipino public servants in the federal public service', 'Fonctionnaires philippins dans la fonction publique fédérale', 'groups'),
  'public-service-employee-survey/': ('Public Service Employee Survey', 'Sondage auprès des fonctionnaires fédéraux', 'equity'),
  'racialized-racises/asian/': ('Asian public servants', 'Fonctionnaires asiatiques', 'groups'),
  'isc/indigenous-employees/': ('Indigenous employees at Indigenous Services Canada', 'Employés autochtones à Services aux Autochtones Canada', 'departments'),
  'isc/black-employees/': ('Black employees at Indigenous Services Canada', 'Personnel noir à Services aux Autochtones Canada', 'departments'),
  'isc/employees-with-disabilities/': ('Employees with disabilities at Indigenous Services Canada', 'Personnel en situation de handicap à Services aux Autochtones Canada', 'departments'),
  'accessibility-inclusion/disability-data.html': ('People with Disabilities in the Federal Public Service', 'Personnes en situation de handicap dans la fonction publique fédérale', 'equity'),
  'racialized-racises/': ('Racialized', 'Personnes racisées', 'equity'),
  'pride-fierte/': ('2SLGBTQIA+ employees in the federal public service', 'Employés 2ELGBTQIA+ dans la fonction publique fédérale', 'equity'),
}
CURATED_HISTORY={
  "equity-history/employee-networks/historical-research/": "Histoire de la défense des intérêts des employés",
  "equity-history/employee-networks/": "Histoire de la défense des intérêts des employés dans la fonction publique fédérale",
  "equity-history/employee-networks/support-tracker/": "Suivi du soutien aux réseaux d’employés et de la reddition de comptes, 2024 à 2026"
}
reg=json.loads((ROOT/'assets/department-pages.json').read_text())['organizations']
org={r['path']:r for r in reg if r['id']!='youth'}
paths=subprocess.check_output(['git','ls-files','*.html'],cwd=ROOT,text=True).splitlines()
class Links(HTMLParser):
    def __init__(self): super().__init__();self.rows=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs);h=a.get('href','')
        if tag=='a' and h.startswith('../') and ('?' in h or '#' in h) and a.get('data-en') and a.get('data-fr'):
            self.rows.append(dict(path=h[3:],en=a['data-en'],fr=a['data-fr'],group='views'))
def redirect_only(p):
    """A small page whose head immediately sends the visitor to another address."""
    f=ROOT/p
    if f.stat().st_size>4000: return False
    head=f.read_text(errors='replace').split('</head>')[0].lower()
    return 'http-equiv="refresh"' in head or 'location.replace(' in head
def title_of(p):
    m=re.search(r'<title[^>]*>(.*?)</title>',(ROOT/p).read_text(errors='replace')[:200000],re.S|re.I)
    if not m: return None
    title=html.unescape(re.sub(r'\s+',' ',m.group(1))).strip()
    title=title.split(' | ')[0].split(' · ')[0].split(' / ')[0].strip()
    return title or None
def entry(p):
    route='./' if p=='index.html' else p[:-10] if p.endswith('/index.html') else p
    r=org.get(route)
    if route in CURATED_LABELS:
        en,fr,group=CURATED_LABELS[route]
        return dict(path=route,en=en,fr=fr,group=group)
    if route in CURATED_HISTORY:
        return dict(path=route,en=title_of(p) or previous[route]['en'],fr=CURATED_HISTORY[route],group='equity')
    kept=previous.get(route)
    if kept and (kept.get('fr') or r): return kept
    group=kept['group'] if kept else 'departments' if r or route.startswith('isc/') else 'systemic' if route.startswith('systemic-change/') else 'rights' if route.startswith(('recourse/','duty-to-accommodate/','career-development/')) else 'other'
    label=Path(route.rstrip('/')).stem.replace('-',' ').replace('_',' ')
    return dict(path=route,en=r['en'] if r else title_of(p) or label,fr=r['fr'] if r else None,group=group)
# These old URLs remain reachable for saved bookmarks, not as separate directory entries.
RETIRED_FILES={'youth/index.html','equity-history/employee-networks/historical-research/index.html','equity.html'}
# Independently managed network site: keep direct links without adding a directory entry.
NOT_LISTED=('racialized-executives/',)
# Language variants are reached from one bilingual logical directory entry.
LANGUAGE_VARIANTS={'racialized-racises/asian/fr.html','isc/black-employees/fr.html','isc/indigenous-employees/fr.html','communities/indigenous/fr.html','career-development/index-fr.html','racism-hazard-prevention/index-fr.html'}
RETIRED_ROUTES={'youth/','equity-history/employee-networks/historical-research/','equity.html'}
rows=[entry(p) for p in sorted(paths) if p!='404.html' and p not in RETIRED_FILES and p not in LANGUAGE_VARIANTS and not redirect_only(p) and not p.startswith(NOT_LISTED)]
links=Links();links.feed((ROOT/'website-directory/index.html').read_text())
known={r['path'] for r in rows}
for r in links.rows:
    if r['path'] not in known and urlsplit(r['path']).path not in RETIRED_ROUTES and urlsplit(r['path']).path not in LANGUAGE_VARIANTS:
        target=urlsplit(r['path']).path
        if not target or not (ROOT/target).exists(): continue
        rows.append(r);known.add(r['path'])
OUT.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
print(f'{len(rows)} direct links')
