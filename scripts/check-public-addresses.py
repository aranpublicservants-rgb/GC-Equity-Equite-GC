#!/usr/bin/env python3
"""Keep every public page address working without shortcut aliases.

data/public-addresses.json lists every current published page address. A deliberate
approved deletion removes the address and file together. Every other listed address must
keep its substantive page file. Meta-refresh shortcut pages are not permitted: internal
links must point directly to the real page. Substantive pages that use script only for
language routing are not meta-refresh shortcuts and remain permitted. Run by check-site.py.

  python3 scripts/check-public-addresses.py            check (default)
  python3 scripts/check-public-addresses.py --update   add new pages to the list (never removes)
  python3 scripts/check-public-addresses.py --live     also request every address on the public site
"""
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
LIST = ROOT / 'data/public-addresses.json'
SKIP = {'.git', 'node_modules', 'archive-source', 'docs', 'tests', 'scripts', '.github'}
BASE = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/'


def current_pages():
    out = set()
    for path in ROOT.rglob('*.html'):
        rel = path.relative_to(ROOT)
        if SKIP.intersection(rel.parts):
            continue
        s = rel.as_posix()
        out.add(s[:-len('index.html')] if s.endswith('index.html') else s)
    return out


def file_for(address):
    p = ROOT / address
    return p / 'index.html' if address == '' or address.endswith('/') else p


def redirect_target(path):
    text = path.read_text(encoding='utf-8', errors='replace')
    for tag in re.findall(r'<meta\b[^>]*>', text, re.I):
        if not re.search(r'http-equiv\s*=\s*(["\'])refresh\1', tag, re.I):
            continue
        content = re.search(r'content\s*=\s*(["\'])(.*?)\1', tag, re.I | re.S)
        if not content:
            return ''
        target = re.search(r'\burl\s*=\s*(.+)$', content.group(2).strip(), re.I | re.S)
        return target.group(1).strip(' \t\r\n"\'') if target else ''
    return None


def main():
    listed = json.loads(LIST.read_text(encoding='utf-8'))['addresses'] if LIST.exists() else []
    pages = current_pages()
    if '--update' in sys.argv or not listed:
        merged = sorted(set(listed) | pages)
        LIST.write_text(json.dumps({'schema': 1, 'purpose': 'Every current published page address. A deliberate approved deletion removes the address and file together; meta-refresh shortcut addresses are not permitted and internal links point directly to the real page.',
                                    'addresses': merged}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(f'Public addresses: {len(merged)} listed ({len(merged) - len(listed)} added).')
        listed = merged
    missing, broken, redirects = [], [], []
    for address in listed:
        if not file_for(address).is_file():
            missing.append(address)
    for address in sorted(pages):
        f = file_for(address)
        target = redirect_target(f)
        if target is None:
            continue
        redirects.append(f'{address or "(home)"} -> {target or "(no target)"}')
        if target and not target.startswith(('http:', 'https:')):
            dest = (f.parent / target.split('?')[0].split('#')[0]).resolve()
            if dest.is_dir():
                dest = dest / 'index.html'
            if not dest.is_file():
                broken.append(f'{address} -> {target}')
    unlisted = sorted(pages - set(listed))
    print(f'Public addresses: {len(listed)} listed, {len(redirects)} meta-refresh shortcut pages, {len(missing)} missing, {len(broken)} broken redirects, {len(unlisted)} new pages not yet listed.')
    for a in missing:
        print('MISSING (keep a page or a redirect file):', a or '(home)')
    for r in redirects:
        print('META-REFRESH SHORTCUT (link directly to the real page):', r)
    for b in broken:
        print('BROKEN REDIRECT:', b)
    if '--live' in sys.argv:
        def get(address):
            # A transient CDN/service response is not proof of a broken route.
            # Retry only transient errors, with bounded backoff; persistent
            # failures still fail the release check. Never retry a 404/403.
            attempts = 5
            backoff = (5, 10, 20, 30)
            for attempt in range(attempts):
                try:
                    url = BASE + address
                    if attempt:
                        url += ('&' if '?' in url else '?') + f'checkretry={attempt}'
                    req = urllib.request.Request(url, headers={'User-Agent': 'GC Equity address check', 'Cache-Control': 'no-cache'})
                    with urllib.request.urlopen(req, timeout=30) as r:
                        return address, r.status
                except Exception as e:  # noqa: BLE001 - report every failure
                    status = getattr(e, 'code', str(e)[:80])
                    # GitHub Pages answers 503 under short bursts of load right
                    # after a deployment. One such response is not proof that a
                    # route is broken, so transient errors get a longer, bounded
                    # retry window before the release check fails.
                    transient = (status in {429, 500, 502, 503, 504}
                                 or isinstance(e, (TimeoutError, ConnectionError))
                                 or (isinstance(e, urllib.error.URLError)
                                     and not isinstance(e, urllib.error.HTTPError)))
                    if not transient or attempt == attempts - 1:
                        return address, status
                    wait = backoff[min(attempt, len(backoff) - 1)]
                    print(f'LIVE RETRY: {address or "(home)"} {status} (attempt {attempt + 2}/{attempts}, waiting {wait}s)', flush=True)
                    time.sleep(wait)
        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(get, listed))
        bad = [(a, s) for a, s in results if s != 200]
        print(f'Live: {len(results) - len(bad)} of {len(results)} addresses answer 200.')
        for a, s in bad:
            print('LIVE FAILURE:', a or '(home)', s)
        if bad:
            return 1
    return 1 if (missing or broken or redirects) else 0


if __name__ == '__main__':
    sys.exit(main())
