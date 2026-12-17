#!/usr/bin/env python3
"""Read-only retirement preflight: find static references before deleting routes.

Use --route for a proposed deletion or --base for HTML deletions in a PR.
No files are changed. A zero finding count is not proof of functional parity.
"""
import argparse
import json
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/'
HOST = urlsplit(BASE).netloc
PREFIX = urlsplit(BASE).path
SKIP = {'.git', 'node_modules', 'archive-source', 'lib', 'vendor', 'docs'}
MAINTENANCE = {'scripts', 'tests', '.github'}
REGISTRIES = {
    'data/public-addresses.json', 'data/department-identity-crosswalk.json',
    'data/department-duplicate-routes.json', 'data/source-page-coverage.json',
    'assets/department-pages.json', 'assets/department-profile-index.json',
    'assets/organization-acronyms.json', 'assets/local-search-pages.json',
    'assets/search-index.json', 'website-directory/routes.json',
}
LITERALS = re.compile(r"(['\"`])([^\r\n'\"`]{1,2048})\1")


def canonical(path):
    path = path.lstrip('/')
    return path[:-10] if path.endswith('/index.html') else '' if path == 'index.html' else path


def local_route(value, origin=''):
    if not isinstance(value, str) or not value.strip() or value.startswith('#'):
        return None
    try:
        u = urlsplit(urljoin(BASE + origin, value.strip()))
    except ValueError:
        return None
    if u.scheme not in ('http', 'https') or u.netloc != HOST or not u.path.startswith(PREFIX):
        return None
    return canonical(unquote(u.path[len(PREFIX):]))


def matching_route(value, origin, targets, root_fallback=False):
    for base in dict.fromkeys((origin, '') if root_fallback else (origin,)):
        route = local_route(value, base)
        if route in targets:
            return route
        if route and route + '/' in targets:
            return route + '/'
    return None


def git_paths(root, *args):
    return subprocess.check_output(['git', *args], cwd=root).decode('utf-8').split('\0')[:-1]


def deleted_routes(root, base):
    return {canonical(p) for p in git_paths(root, 'diff', '--no-renames', '--diff-filter=D',
            '--name-only', '-z', base, '--', '*.html') if not SKIP.intersection(Path(p).parts)
            and not MAINTENANCE.intersection(Path(p).parts)}


class Links(HTMLParser):
    def __init__(self, emit):
        super().__init__(convert_charrefs=True)
        self.emit = emit
        self.in_script = False

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if not value:
                continue
            if name in ('href', 'src', 'action', 'formaction') or (name.startswith('data-') and ('href' in name or 'url' in name or name.endswith('-link'))):
                self.emit(value, f'{tag}:{name}', self.getpos()[0], name.startswith('data-'))
        a = dict(attrs)
        if tag == 'meta' and (a.get('http-equiv') or '').lower() == 'refresh':
            m = re.search(r'\burl\s*=\s*(.+)', a.get('content') or '', re.I)
            if m:
                self.emit(m.group(1).strip(" '\""), 'meta:refresh', self.getpos()[0], False)
        if tag == 'script':
            self.in_script = True

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_script = False

    def handle_data(self, value):
        if self.in_script:
            for m in LITERALS.finditer(value):
                self.emit(m.group(2), 'inline-script-literal', self.getpos()[0] + value.count('\n', 0, m.start()), True)


def json_values(value, pointer=''):
    if isinstance(value, str):
        yield value, pointer
    elif isinstance(value, list):
        for i, child in enumerate(value):
            yield from json_values(child, f'{pointer}/{i}')
    elif isinstance(value, dict):
        for key, child in value.items():
            escaped = key.replace('~', '~0').replace('/', '~1')
            if '/' in key or key.endswith('.html'):
                yield key, f'{pointer}/{escaped} (key)'
            yield from json_values(child, f'{pointer}/{escaped}')


def audit(root, paths, targets):
    findings, errors = set(), []
    scanned = 0
    for rel in sorted(set(paths)):
        p = Path(rel)
        if SKIP.intersection(p.parts) or canonical(rel) in targets or not (root / p).is_file():
            continue
        maintenance = bool(MAINTENANCE.intersection(p.parts))
        suffix = p.suffix.lower()
        if not (rel in REGISTRIES or rel == 'sitemap.xml' or suffix in ('.html', '.js', '.mjs', '.cjs') or (maintenance and suffix in ('.py', '.yml', '.yaml'))):
            continue
        scanned += 1
        try:
            source = (root / p).read_text(encoding='utf-8-sig')
            def emit(value, kind, location, root_fallback=False):
                target = matching_route(value, rel, targets, root_fallback)
                if target is not None:
                    findings.add((target, rel, str(location), kind, value, maintenance))
            if rel in REGISTRIES:
                for value, pointer in json_values(json.loads(source)):
                    # Registry routes are relative to the site root, not the JSON file.
                    target = matching_route(value, '', targets)
                    if target is not None:
                        findings.add((target, rel, pointer, 'registry', value, False))
            elif rel == 'sitemap.xml':
                for element in ElementTree.fromstring(source).iter():
                    if element.tag.rsplit('}', 1)[-1] == 'loc':
                        emit(element.text or '', 'sitemap', '', True)
            elif suffix == '.html':
                Links(emit).feed(source)
            else:
                for m in LITERALS.finditer(source):
                    emit(m.group(2), 'literal', source.count('\n', 0, m.start()) + 1, True)
        except (UnicodeError, ValueError, OSError, ElementTree.ParseError) as exc:
            errors.append({'file': rel, 'error': str(exc)})
    return {'targets': sorted(targets), 'files_scanned': scanned,
            'visitor_reference_candidates': sum(not row[-1] for row in findings),
            'maintenance_reference_candidates': sum(row[-1] for row in findings),
            'findings': [dict(route=r, file=f, location=l, kind=k, value=v, maintenance=m)
                         for r, f, l, k, v, m in sorted(findings)], 'scan_errors': errors,
            'limits': 'Static literal references only; computed URLs, unlisted registries, external sites and evidence/function parity require separate review. Literal candidates can be false positives.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--route', action='append', default=[])
    parser.add_argument('--base', help='Git base commit for detecting deleted HTML routes')
    parser.add_argument('--strict', action='store_true', help='Fail on visitor reference candidates or scan errors')
    args = parser.parse_args()
    if not args.route and not args.base:
        parser.error('provide --route or --base')
    targets = set()
    for route in args.route:
        normalized = local_route(route)
        if normalized is None or not normalized:
            parser.error(f'not a non-home site route: {route!r}')
        targets.add(normalized)
    if args.base:
        targets |= deleted_routes(ROOT, args.base)
    report = audit(ROOT, git_paths(ROOT, 'ls-files', '-z'), targets) if targets else audit(ROOT, [], targets)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return int(bool(args.strict and (report['visitor_reference_candidates'] or report['scan_errors'])))


if __name__ == '__main__':
    raise SystemExit(main())
