"""Keep the direct-link inventory synchronized with tracked HTML pages.

Pages that only forward visitors to a new address are left out, so the directory lists
each destination once. Pages without a curated bilingual label use their own title."""
import html, json, re, subprocess, unicodedata
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'website-directory/routes.json'
old=json.loads(OUT.read_text())
previous={r['path']:r for r in old}
CURATED_LABELS={
  'accessibility-inclusion/disability-data.html': ('People with Disabilities in the Federal Public Service', 'Personnes en situation de handicap dans la fonction publique fédérale', 'equity'),
  'racialized-racises/': ('Racialized employees in the federal public service', 'Employés racisés dans la fonction publique fédérale', 'equity'),
  'pride-fierte/': ('Pride: 2SLGBTQIA+ employees in the federal public service', 'Fierté : employés 2ELGBTQIA+ dans la fonction publique fédérale', 'equity'),
}
CURATED_HISTORY={
  "equity-history/employee-networks/historical-research/": "Histoire de la défense des intérêts des employés",
  "equity-history/employee-networks/": "Histoire de la défense des intérêts des employés dans la fonction publique fédérale",
  "equity-history/employee-networks/support-tracker/": "Suivi du soutien aux réseaux d’employés et de la reddition de comptes, 2024 à 2026"
}
registry=json.loads((ROOT/'assets/department-pages.json').read_text())
reg=registry['organizations']
org={r['path']:r for r in reg if r['id']!='youth'}
by_id={r['id']:r for r in reg}
redirect_aliases={}
for old_id,new_id in registry.get('redirects',{}).items():
    old_org=by_id.get(old_id)
    if old_org:
        redirect_aliases.setdefault(new_id,[]).extend([*old_org.get('aliases',[]),old_org['en'],old_org['fr'],old_id])
GROUP_ROUTES={'racialized-racises/','pride-fierte/','women-femmes/','communities/black/','communities/indigenous/','accessibility-inclusion/disability-data.html','youth-and-students/'}
def norm(value):
    text=unicodedata.normalize('NFD',str(value or '').lower())
    text=re.sub(r'[\u0300-\u036f]','',text)
    return re.sub(r'[^a-z0-9]+',' ',text).strip()
def enrich(row):
    row=dict(row)
    if row['path'] in GROUP_ROUTES:
        row['group']='groups'
    row.pop('aliases',None)
    r=org.get(row['path'])
    if r and r['id'] not in registry.get('redirects',{}):
        existing=norm(' '.join([row['en'],row.get('fr') or '',row['path']]))
        seen=set()
        aliases=[]
        for a in [*r.get('aliases',[]),*redirect_aliases.get(r['id'],[])]:
            n=norm(a)
            if n and n not in existing and n not in seen:
                seen.add(n)
                aliases.append(a)
        if aliases:
            row['aliases']=aliases
    return row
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
# Pages kept at their old addresses but no longer part of GC Equity navigation.
NOT_LISTED=('communities/filipino/','racialized-executives/')
# These old URLs remain reachable for saved bookmarks, not as separate directory entries.
RETIRED_FILES={'youth/index.html','equity-history/employee-networks/historical-research/index.html','equity.html'}
# Language variants are reached from one bilingual logical directory entry.
LANGUAGE_VARIANTS={'communities/indigenous/fr.html','career-development/index-fr.html','racism-hazard-prevention/index-fr.html'}
RETIRED_ROUTES={'youth/','equity-history/employee-networks/historical-research/','equity.html'}
rows=[entry(p) for p in sorted(paths) if p!='404.html' and p not in RETIRED_FILES and p not in LANGUAGE_VARIANTS and not redirect_only(p) and not p.startswith(NOT_LISTED)]
links=Links();links.feed((ROOT/'companion-sites/index.html').read_text())
known={r['path'] for r in rows}
for r in links.rows:
    if r['path']=='?orgTopic=branches#department-data':
        r=dict(r,path='index.html?orgTopic=branches#department-data',group='comparisons')
    if r['path'] not in known and urlsplit(r['path']).path not in RETIRED_ROUTES and urlsplit(r['path']).path not in LANGUAGE_VARIANTS:
        target=urlsplit(r['path']).path
        if not target or not (ROOT/target).exists(): continue
        rows.append(r);known.add(r['path'])
rows=[enrich(r) for r in rows]
OUT.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
print(f'{len(rows)} direct links')
