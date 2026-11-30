#!/usr/bin/env python3
"""Read-only current-tree inventory. Static evidence, not browser certification.
Usage: python scripts/scan-project-inventory.py --output /tmp/gc-equity-inventory.json
No website files are modified. Run in a clean Git checkout.
"""
import argparse, collections, json, re, subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
ROOT=Path(__file__).resolve().parents[1]
def git(*args):return subprocess.check_output(['git',*args],cwd=ROOT)
def read(path):return json.loads((ROOT/path).read_text(encoding='utf-8'))
class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True);self.title=[];self.headings=[];self.links=set();self.scripts=set();self.controls=collections.Counter();self.ids=set();self.canonical=None;self.capture=None;self.buf=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag in ('title','h1','h2','h3','h4'):self.capture=tag;self.buf=[]
        if a.get('id'):self.ids.add(a['id'])
        if tag=='a' and a.get('href'):self.links.add(a['href'])
        if tag=='script' and a.get('src'):self.scripts.add(a['src'])
        if tag in ('input','button','select','textarea','table','canvas','svg'):self.controls[tag]+=1
        if tag=='link' and a.get('rel')=='canonical':self.canonical=a.get('href')
    def handle_data(self,data):
        if self.capture:self.buf.append(data)
    def handle_endtag(self,tag):
        if self.capture==tag:
            v=' '.join(''.join(self.buf).split())
            if tag=='title':self.title.append(v)
            elif v:self.headings.append({'level':tag,'text':v})
            self.capture=None
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output',required=True);args=parser.parse_args()
    tracked=[p.decode('utf-8') for p in git('ls-files','-z').split(b'\0') if p]
    files=set(tracked);pages=[]
    for name in tracked:
        if not name.endswith('.html'):continue
        p=ROOT/name;raw=p.read_text(encoding='utf-8',errors='replace');doc=Page();doc.feed(raw)
        pages.append({'path':name,'title':doc.title,'headings':doc.headings,'canonical':doc.canonical,'has_redirect_marker':bool(re.search(r'http-equiv\s*=\s*["\']?refresh|location\.replace\(',raw[:12000],re.I)),'controls_in_html':dict(doc.controls),'script_refs':sorted(doc.scripts),'links':sorted(doc.links),'ids':sorted(doc.ids)})
    routes=read('website-directory/routes.json');reg=read('assets/department-pages.json');source=read('data/source-register-status.json')
    route_checks=[]
    for row in routes:
        target=unquote(urlsplit(row['path']).path)
        name='index.html' if target in ('','./') else target+'index.html' if target.endswith('/') else target
        route_checks.append({**row,'file':name,'tracked':name in files})
    orgs=[dict(o,redirect_to=reg.get('redirects',{}).get(o['id']),file_exists=o['path']+'index.html' in files) for o in reg['organizations']]
    result={'schema':1,'commit':git('rev-parse','HEAD').decode().strip(),'working_tree_dirty':bool(git('status','--porcelain')),'scope':'Tracked main checkout, parsed static HTML. Dynamic controls and external publications require separate checks.','counts':{'tracked_files':len(tracked),'html_files':len(pages),'directory_routes':len(routes),'organization_routes':len(orgs),'canonical_organizations':sum(not o['redirect_to'] for o in orgs)},'all_tracked_files':tracked,'pages':pages,'routes':route_checks,'organizations':orgs,'source_register':source,'tests':[p for p in tracked if p.startswith(('tests/','.github/workflows/')) or p.startswith('scripts/check-')],'missing_route_files':[r for r in route_checks if not r['tracked']],'missing_french_labels':[r['path'] for r in routes if not r.get('fr')]}
    dest=Path(args.output);dest.parent.mkdir(parents=True,exist_ok=True);dest.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'counts':result['counts'],'missing_route_files':len(result['missing_route_files']),'missing_french_labels':len(result['missing_french_labels']),'output':str(dest)}))
if __name__=='__main__':main()
