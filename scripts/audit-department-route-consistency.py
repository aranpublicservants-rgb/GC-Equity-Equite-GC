#!/usr/bin/env python3
"""Read-only audit of committed department routes; never runs the generator."""
import json
from collections import Counter
from pathlib import Path
from html.parser import HTMLParser
R=Path(__file__).resolve().parents[1]
registry=json.loads((R/'assets/department-pages.json').read_text())
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=set(); self.assets=set(); self.canonical=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if a.get('id'): self.ids.add(a['id'])
        if tag=='link' and a.get('rel')=='canonical': self.canonical=a.get('href')
        if tag=='script' and a.get('src'): self.assets.add(a['src'].split('?')[0])
sections=Counter(); actual=Counter(); issues=[]; profiles=0; aliases=0
for org in registry['organizations']:
    p=R/org['path']/'index.html'
    if not p.is_file(): issues.append({'id':org['id'],'issue':'missing file'}); continue
    if org['id'] in registry.get('redirects',{}): aliases+=1; continue
    page=Page(); page.feed(p.read_text()); profiles+=1
    for s in org.get('sections',[]):
        sections[s]+=1
        if s in page.ids: actual[s]+=1
        elif not org.get('specialized'): issues.append({'id':org['id'],'issue':'registry section ID not found','section':s})
    for asset in page.assets:
        if asset.startswith(('http:','https:','//','/')): continue
        if not (p.parent/asset).is_file(): issues.append({'id':org['id'],'issue':'missing relative script','asset':asset})
print(json.dumps({'registered':len(registry['organizations']),'canonical_profiles_scanned':profiles,'redirects_skipped':aliases,'declared_sections':dict(sections),'matching_section_ids':dict(actual),'issues':issues,'scope':'Static route and section-ID audit only; presence does not establish evidence completeness or browser functionality. Specialized pages may use different heading IDs.'},ensure_ascii=False,indent=2))
