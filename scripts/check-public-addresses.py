#!/usr/bin/env python3
"""Keep the public page address list honest.

data/public-addresses.json lists every page address the site currently publishes. A listed
address must keep a file: the page itself or a redirect page that sends visitors on, so an
accidental deletion fails. A deliberate deletion approved by the owner is expressed by
removing the address from the list in the same pull request: empty and entirely redundant
pages are deleted altogether, not kept as redirects (Ali, December 14, 2026; the site has
not been shared out, so bookmarks are not a concern). Move anything unique first and point
internal links to the real page. Redirect pages must point to a page that exists. Run by
check-site.py.

  python3 scripts/check-public-addresses.py            check (default)
  python3 scripts/check-public-addresses.py --update   add new pages to the list (never removes; deliberate deletions remove entries in the same pull request)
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
    text = path.read_text(encoding='utf-8', errors='replace')[:4000]
    m = re.search(r'http-equiv="refresh" content="\d+;\s*url=([^"]+)"', text, re.I)
    return m.group(1) if m else None


def main():
    listed = json.loads(LIST.read_text(encoding='utf-8'))['addresses'] if LIST.exists() else []
    pages = current_pages()
    if '--update' in sys.argv or not listed:
        merged = sorted(set(listed) | pages)
        LIST.write_text(json.dumps({'schema': 1, 'purpose': 'Every published page address. A deliberate deletion approved by the owner is expressed by removing the address in the same pull request; an accidental deletion still fails the check. Empty and entirely redundant pages are deleted altogether, not kept as redirects (Ali, December 14, 2026).',
                                    'addresses': merged}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(f'Public addresses: {len(merged)} listed ({len(merged) - len(listed)} added).')
        listed = merged
    missing, broken = [], []
    redirects = 0
    for address in listed:
        f = file_for(address)
        if not f.is_file():
            missing.append(address)
            continue
        target = redirect_target(f)
        if target and not target.startswith(('http:', 'https:')):
            redirects += 1
            dest = (f.parent / target.split('?')[0].split('#')[0]).resolve()
            if dest.is_dir():
                dest = dest / 'index.html'
            if not dest.is_file():
                broken.append(f'{address} -> {target}')
    unlisted = sorted(pages - set(listed))
    print(f'Public addresses: {len(listed)} listed, {redirects} redirect pages, {len(missing)} missing, {len(broken)} broken redirects, {len(unlisted)} new pages not yet listed.')
    for a in missing:
        print('MISSING (restore the page, or remove the address in the same pull request if the deletion is deliberate and approved):', a or '(home)')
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
    return 1 if (missing or broken) else 0


if __name__ == '__main__':
    sys.exit(main())
