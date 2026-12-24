#!/usr/bin/env python3
"""Apply or verify the recourse-based shared presentation without replacing page content."""
import argparse, hashlib, os, re, subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
MARK = 'data-gce-shared-shell'
STYLE_VERSION = '20261130-recourse-2'
SCRIPT_VERSION = '20261127-2'
STYLE_MARK = 'data-recourse-reference-style'
EXCLUDED = {'data','assets','archive-source','lib','vendor','tests','node_modules','qa-screenshots','dist','.github'}
# Separately managed network pages share the visual stylesheet, but not GC Equity navigation.
SEPARATE = {'racialized-executives'}
# Owner-scoped held tracker: never inject data loaders into the exact neutral status page.
HELD_NETWORK_TRACKER = 'equity-history/employee-networks/support-tracker/index.html'
HELD_NETWORK_TRACKER_SHA256 = '00e3b76a4306e089b7325ad81b0116b742d16ddd2ca18e7edfb80e5e2b0b7d86'
def visitor_page(path, html):
    parts = path.relative_to(ROOT).parts
    if any(p in EXCLUDED or p.startswith('.') for p in parts[:-1]):
        return False
    if not re.search(r'</head\s*>',html,re.I) or not re.search(r'<body(?:\s[^>]*)?>',html,re.I):
        return False
    return not re.search(r'<meta\b[^>]*http-equiv\s*=\s*["\']?refresh',html,re.I)
def eligible(path, html):
    return visitor_page(path, html) and path.relative_to(ROOT).parts[0] not in SEPARATE
def apply(path, html):
    rel = os.path.relpath(ROOT, path.parent).replace(os.sep,'/')
    if MARK in html:
        # Refresh old stylesheet URLs so returning visitors do not retain the previous design.
        return re.sub(r'(gc-shared-shell\.css)(?:\?v=[^"\'\s>]+)?',
                      lambda m:m.group(1)+'?v='+STYLE_VERSION,html)
    block = f'<link rel="stylesheet" href="{rel}/gc-shared-shell.css?v={STYLE_VERSION}" {MARK}="css"><script src="{rel}/gc-shared-shell.js?v={SCRIPT_VERSION}" defer {MARK}="js"></script>'
    return re.sub(r'</head\s*>',lambda m:block+m.group(0),html,count=1,flags=re.I)
def apply_separate(path, html):
    rel = os.path.relpath(ROOT, path.parent).replace(os.sep,'/')
    # Do not mount a GC Equity header or attach GC Equity selection logic to a separate network.
    if MARK in html:
        html = re.sub(r'<link[^>]*'+MARK+r'="css"[^>]*>\s*<script[^>]*'+MARK+r'="js"[^>]*>\s*</script>','',html)
    if STYLE_MARK in html:
        return re.sub(r'(gc-shared-shell\.css)(?:\?v=[^"\'\s>]+)?',
                      lambda m:m.group(1)+'?v='+STYLE_VERSION,html)
    block = f'<link rel="stylesheet" href="{rel}/gc-shared-shell.css?v={STYLE_VERSION}" {STYLE_MARK}="1">'
    return re.sub(r'</head\s*>',lambda m:block+m.group(0),html,count=1,flags=re.I)
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    names=subprocess.check_output(['git','ls-files','-z','--','*.html'],cwd=ROOT).decode().split('\0')
    count=changed=skipped=separate=0
    failures=[]
    for name in filter(None,names):
        path=ROOT/name
        html=path.read_bytes().decode('utf-8')
        if name == HELD_NETWORK_TRACKER:
            if hashlib.sha256(path.read_bytes()).hexdigest() != HELD_NETWORK_TRACKER_SHA256 or 'data-gce-held-network-tracker="1"' not in html or MARK in html:
                failures.append(name+' (held tracker must remain the pinned neutral notice)')
            skipped+=1
            continue
        is_separate=path.relative_to(ROOT).parts[0] in SEPARATE
        if not visitor_page(path,html):
            skipped+=1
            continue
        if is_separate:
            separate+=1
            result=apply_separate(path,html)
            valid=MARK not in result and result.count(STYLE_MARK)==1
        else:
            count+=1
            result=apply(path,html)
            valid=result.count(MARK)==2
        if not valid:
            failures.append(name+' (missing or duplicated design assets)')
            continue
        if result!=html:
            changed+=1
            if args.check: failures.append(name)
            else: path.write_bytes(result.encode('utf-8'))
    print(f'Recourse design: {count} shared pages, {separate} independent network pages, {changed} needing changes, {skipped} excluded redirects/source pages.')
    if failures: raise SystemExit('Missing, outdated or duplicated shared format: '+', '.join(failures[:30]))
if __name__=='__main__': main()
