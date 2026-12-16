"""Enrich generated profiles with scoped publication routes and compact repeated gaps."""
import argparse
import html
import json
import re
from collections import OrderedDict
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote

R=Path(__file__).resolve().parents[1]
E=lambda x:html.escape(str(x),quote=True)
REG=json.loads((R/'assets/department-pages.json').read_text())
INDEX=(R/'official-employer-publications/index.html').read_text()
ENTRIES=dict(re.findall(r'<details id="([^"]+)"[^>]*>([\s\S]*?)</details>',INDEX))
assert len(ENTRIES)==len(REG['organizations']), (len(ENTRIES),len(REG['organizations']))
args=argparse.ArgumentParser()
args.add_argument('--check',action='store_true')
check=args.parse_args().check
changed=[]; compacted=0; direct=0; scope=0
for rec in REG['organizations']:
    slug=rec['id']
    if rec.get('specialized') or slug in REG.get('redirects',{}) or slug=='youth':
        continue
    path=R/rec['path']/'index.html'
    original=path.read_text()
    if 'id="dp-data"' not in original:
        continue
    entry=ENTRIES[slug]
    sources=[]
    for group in re.findall(r'<ul>([\s\S]*?)</ul>',entry):
        sources+=re.findall(r'<a href="([^"]+)">([\s\S]*?)</a>',group)
    parent=re.search(r'<p class="scope-note">([\s\S]*?)</p>',entry)
    if sources:direct+=1
    if parent:scope+=1
    text=original
    for lang in ['en','fr']:
        fr=lang=='fr'
        pub='publications-fr' if fr else 'publications'
        gap='lacunes' if fr else 'missing'
        guide='guide-donnees' if fr else 'data-guide'
        # Keep hosted same-profile links in the visitor's current language.
        start=original.index('id="lang-'+lang+'"')
        end=original.index('id="lang-fr"') if not fr else len(original)
        ids=set(re.findall(r'\bid="([^"]+)"',original[start:end]))
        own='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/'+rec['path'].rstrip('/')+'/'
        # Keep these verified publisher editions in French on the CSIS profile.
        csis_french_sources = {
            "https://www.canada.ca/en/security-intelligence-service/corporate/publications/csis-public-report-20232/people-focused.html":
                "https://www.canada.ca/fr/service-renseignement-securite/organisation/publications/rapport-public-du-scrs-2023/centre-avant-tout-sur-les-personnes.html",
            "https://www.canada.ca/en/security-intelligence-service/corporate/publications/addressing-misconduct-and-wrongdoing-at-csis-2023-2024.html":
                "https://www.canada.ca/fr/service-renseignement-securite/organisation/publications/traiter-les-cas-dinconduite-et-dactes-reprehensibles-au-scrs-2023-2024.html",
            "https://open.canada.ca/data/en/dataset/e7db3b72-e459-44a6-a749-5d64b57dc3d9":
                "https://ouvert.canada.ca/data/fr/dataset/e7db3b72-e459-44a6-a749-5d64b57dc3d9",
        } if fr and slug == "canadian-security-intelligence-service" else {}
        def local_source(u,t):
            u = csis_french_sources.get(u, u)
            parsed=urlsplit(urljoin(own,html.unescape(u)))
            here=urlsplit(own)
            if (parsed.scheme,parsed.netloc,parsed.path)==(here.scheme,here.netloc,here.path) and parsed.fragment:
                anchor=unquote(parsed.fragment)
                localized=('bibliotheque' if anchor=='data-library' else anchor if anchor.endswith('-fr') else anchor+'-fr') if fr else anchor
                if localized in ids:
                    u='#'+localized
                    if fr and t=='Hosted report downloads and source notes':
                        t='Téléchargements des rapports et notes sur les sources'
                elif anchor in ids:
                    u='#'+anchor
                else:
                    raise ValueError((slug,lang,'missing same-profile target',anchor))
            return u,t
        localized_sources=[local_source(u,t) for u,t in sources]
        def enrich(match):
            section=match.group(0)
            section=re.sub(r'<!-- profile-publications:start -->[\s\S]*?<!-- profile-publications:end -->','',section)
            href='../official-employer-publications/?lang='+lang+'#'+slug
            label='Consulter les publications officielles de cet organisme' if fr else 'Find official publications for this organization'
            block='<div class="profile-publications"><p><strong><a href="'+E(href)+'">'+label+'</a></strong></p>'
            new=[(u,t) for u,t in localized_sources if ('href="'+u+'"') not in section]
            if new:
                block+='<ul>'+''.join('<li><a href="'+u+'">'+t.replace('\u2014','–')+'</a></li>' for u,t in new)+'</ul>'
            if parent:
                block+='<p>'+parent.group(1).replace('\u2014','–')+'</p>'
            if not sources and not parent:
                block+='<p>'+('Aucun rapport propre à cet organisme n’a été vérifié dans le répertoire. Consulter les sources originales ou demander les données; les chiffres nationaux ne remplacent pas les données manquantes.' if fr else 'No employer-specific report has been verified in the index. Consult original sources or request the evidence; national figures do not replace missing organization data.')+'</p>'
            block+='</div>'
            return section.replace('<div class="section-tools">','<!-- profile-publications:start -->'+block+'<!-- profile-publications:end --><div class="section-tools">',1)
        pat=r'<section aria-labelledby="'+pub+r'">[\s\S]*?</section>'
        text,n=re.subn(pat,enrich,text,count=1)
        assert n==1,(slug,pub)
        def compact(match):
            section=match.group(0)
            def tbody(m):
                nonlocal_dummy=None
                inner=m.group(1)
                rows=re.findall(r'<tr><th scope="row">([\s\S]*?)</th><td>([\s\S]*?)</td></tr>',inner)
                if not rows or ''.join('<tr><th scope="row">'+a+'</th><td>'+b+'</td></tr>' for a,b in rows)!=inner:
                    return m.group(0)
                grouped=OrderedDict()
                for label,note in rows:grouped.setdefault(note,[]).append(label)
                return '<tbody>'+''.join('<tr><th scope="row">'+'; '.join(labels)+'</th><td>'+note+'</td></tr>' for note,labels in grouped.items())+'</tbody>'
            return re.sub(r'<tbody>([\s\S]*?)</tbody>',tbody,section,count=1)
        prev=text
        text=re.sub(r'<section aria-labelledby="'+gap+r'">[\s\S]*?</section>',compact,text,count=1)
        if prev!=text:compacted+=1
    if text!=original:
        changed.append(str(path.relative_to(R)))
        if not check:path.write_text(text)
print(json.dumps({'profiles':len(REG['organizations']),'updated':len(changed),'compacted_language_sections':compacted,'direct_report_profiles':direct,'parent_scope_profiles':scope}))
if check and changed:raise SystemExit('Profile publications need regeneration: '+', '.join(changed[:5]))
