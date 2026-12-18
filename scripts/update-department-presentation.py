#!/usr/bin/env python3
"""Preservation-first update of the shared presentation on existing department profiles.

No full-page reconstruction, copied departmental data, registry changes, or
redirect rewrites. The only permitted changes are the shared shell, static
ARAN assets/body classes, the bilingual data-library noscript fallback, and
the three named French section headings. Default mode reports candidate
changes without writing. The explicit --write mode is for a reviewed
development branch, never main.
"""
import argparse
import html
import importlib.util
import json
import collections
import os
from html.parser import HTMLParser
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('shared_shell', ROOT / 'scripts/apply-shared-shell.py')
SHELL = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SHELL)
# The only exempted markup is a verified pair of external shell assets in <head>.
# Never exempt arbitrary inline code, unrelated links or extra attributes.
TAG = re.compile(r'<link\b[^>]*\bdata-gce-shared-shell=["\x27][^"\x27]+["\x27][^>]*>|<script\b[^>]*\bdata-gce-shared-shell=["\x27][^"\x27]+["\x27][^>]*>\s*</script\s*>', re.I)
HEAD = re.compile(r'<head\b[^>]*>[\s\S]*?</head\s*>', re.I)

# Static ARAN presentation contract. Keep these values identical in
# build-department-pages.py and check-all-department-pages.py.
ARAN_VERSION = '20261216-polish1'
ARAN_CSS = ('aran-design.css', 'aran-shell.css', 'aran-department.css')
ARAN_BODY_CLASSES = ('gce-aran', 'gce-aran-shell', 'gce-aran-dept')
DATA_LIBRARY_NOSCRIPT = {
    'en': 'The dataset picker needs JavaScript. The tables, source notes and direct download links already shown on this page remain available without it.',
    'fr': 'Le sélecteur de jeux de données exige JavaScript. Les tableaux, les notes sur les sources et les liens de téléchargement direct déjà affichés sur cette page restent accessibles sans JavaScript.',
}
FRENCH_HEADINGS = {
    'guide-donnees': ('Trouver des données sur cet organisme', 'Trouver des données : {fr}'),
    'qui-travaille': ('L’effectif de cet organisme', 'Effectif : {fr}'),
    'bibliotheque': ('Tous les jeux de données de cet organisme', 'Jeux de données : {fr}'),
}
ARAN_TAG = re.compile(
    r'<link\b[^>]*(?:\bdata-gce-aran=["\x27](?:aran-design|aran-shell|aran-department)\.css["\x27]|'
    r'\bhref=["\x27][^"\x27]*/assets/(?:aran-design|aran-shell|aran-department)\.css(?:\?[^"\x27]*)?["\x27])[^>]*>'
    r'|<script\b[^>]*(?:\bdata-gce-aran-shell=["\x27]js["\x27]|'
    r'\bsrc=["\x27][^"\x27]*/assets/aran-shell\.js(?:\?[^"\x27]*)?["\x27])[^>]*>\s*</script\s*>',
    re.I,
)
NOSCRIPT_TAG = re.compile(
    r'<noscript\b[^>]*>\s*<p\b[^>]*\bdata-gce-department-noscript=["\x27]data-library["\x27][^>]*>[\s\S]*?</p\s*>\s*</noscript\s*>',
    re.I,
)
BODY_TAG = re.compile(r'<body\b([^>]*)>', re.I)

class Markup(HTMLParser):
    def __init__(self, raw):
        super().__init__(convert_charrefs=True)
        self.tags = []
        self.ids = set()
        self.sections = set()
        self.scripts = set()
        self.feed(raw)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, attrs))
        if a.get('id'):
            self.ids.add(a['id'])
        if tag == 'section':
            self.sections.update(filter(None, (a.get('id'), a.get('aria-labelledby'))))
        if tag == 'script' and a.get('src'):
            self.scripts.add(a['src'].split('?')[0].rsplit('/', 1)[-1])

def validate_shell(path, text, required=False):
    count = text.count(SHELL.MARK)
    if not count and not required:
        return
    matches = list(TAG.finditer(text))
    head = HEAD.search(text)
    if count != 2 or len(matches) != 2 or not head:
        raise ValueError(f'{path}: invalid or duplicate shared-shell elements')
    rel = os.path.relpath(ROOT, path.parent).replace(os.sep, '/')
    seen = set()
    for match in matches:
        if not (head.start() <= match.start() < match.end() <= head.end()):
            raise ValueError(f'{path}: shared-shell element outside head')
        tags = Markup(match.group()).tags
        if len(tags) != 1:
            raise ValueError(f'{path}: unexpected shared-shell markup')
        tag, attrs = tags[0]
        a = dict(attrs)
        kind = a.get(SHELL.MARK)
        if kind in seen or len(a) != len(attrs):
            raise ValueError(f'{path}: duplicated shared-shell asset or attribute')
        seen.add(kind)
        if kind == 'css' and tag == 'link':
            key, suffix, expected = 'href', 'css', {'rel', 'href', SHELL.MARK}
            valid = a.get('rel') == 'stylesheet'
        elif kind == 'js' and tag == 'script':
            key, suffix, expected = 'src', 'js', {'src', 'defer', SHELL.MARK}
            valid = a.get('defer') in (None, '', 'defer')
        else:
            raise ValueError(f'{path}: unknown shared-shell asset')
        if not valid or set(a) != expected or not re.fullmatch(
                re.escape(rel + '/gc-shared-shell.' + suffix) + r'(?:\?v=[A-Za-z0-9._-]+)?', a.get(key) or ''):
            raise ValueError(f'{path}: unapproved shared-shell URL or attributes')

def _body_classes(text):
    match = BODY_TAG.search(text)
    if not match:
        return []
    class_match = re.search(r'\sclass=(["\'])(.*?)\1', match.group(1) or '', re.I | re.S)
    return class_match.group(2).split() if class_match else []

def _add_body_classes(text):
    def replace(match):
        attrs = match.group(1) or ''
        class_match = re.search(r'\sclass=(["\'])(.*?)\1', attrs, re.I | re.S)
        classes = class_match.group(2).split() if class_match else []
        for name in ARAN_BODY_CLASSES:
            if name not in classes:
                classes.append(name)
        if class_match:
            attrs = attrs[:class_match.start()] + ' class="' + ' '.join(classes) + '"' + attrs[class_match.end():]
        else:
            attrs += ' class="' + ' '.join(classes) + '"'
        return '<body' + attrs + '>'
    updated, count = BODY_TAG.subn(replace, text, count=1)
    if count != 1:
        raise ValueError('body element could not be located')
    return updated

def _static_aran_block(path):
    rel = os.path.relpath(ROOT, path.parent).replace(os.sep, '/')
    return ''.join(
        f'<link rel="stylesheet" href="{rel}/assets/{name}?v={ARAN_VERSION}" data-gce-aran="{name}">'
        for name in ARAN_CSS
    ) + f'<script src="{rel}/assets/aran-shell.js?v={ARAN_VERSION}" defer data-gce-aran-shell="js"></script>'

def _apply_static_aran(path, text):
    # Replace only the exact ARAN presentation assets. Other stylesheets,
    # scripts, inline code and page content are preserved and checked below.
    text = ARAN_TAG.sub('', text)
    if '</head>' not in text.lower():
        raise ValueError(f'{path}: head element could not be located')
    text = re.sub(r'</head\s*>', lambda m: _static_aran_block(path) + m.group(0), text, count=1, flags=re.I)
    return _add_body_classes(text)

def _noscript_block(language):
    return (
        '<noscript><p class="note" data-gce-department-noscript="data-library">'
        + html.escape(DATA_LIBRARY_NOSCRIPT[language], quote=True)
        + '</p></noscript>'
    )

def _apply_data_library_noscript(text):
    text = NOSCRIPT_TAG.sub('', text)
    # Insert in reverse document order so earlier offsets stay valid. The
    # French panel starts at lang-fr; use its first library widget, or its
    # section heading when a hand-reviewed profile has no widget.
    french_start = text.find('id="lang-fr"')
    insertions = []
    for language, section_id, start, end in (
        ('en', 'data-library', 0, french_start if french_start >= 0 else len(text)),
        ('fr', 'bibliotheque', french_start if french_start >= 0 else len(text), len(text)),
    ):
        if start >= end:
            continue
        panel = text[start:end]
        if f'id="{section_id}"' not in panel:
            continue
        library = panel.find('<div class="dp-library">')
        if library >= 0:
            insertions.append((start + library, _noscript_block(language)))
            continue
        heading = re.search(r'<h2\b[^>]*\bid=["\']' + re.escape(section_id) + r'["\'][^>]*>[\s\S]*?</h2\s*>', panel, re.I)
        if heading:
            insertions.append((start + heading.end(), _noscript_block(language)))
    for position, block in sorted(insertions, reverse=True):
        text = text[:position] + block + text[position:]
    return text

def _apply_french_headings(text, entry):
    if not entry or not entry.get('fr'):
        return text
    for section_id, (generic, named_template) in FRENCH_HEADINGS.items():
        named = html.escape(named_template.format(fr=entry['fr']), quote=False)
        generic_escaped = html.escape(generic, quote=False)
        patterns = (
            r'(<h2\b[^>]*\bid=["\']' + re.escape(section_id) + r'["\'][^>]*>)' + re.escape(generic_escaped) + r'(</h2\s*>)',
            r'(<a\b[^>]*\bhref=["\']#' + re.escape(section_id) + r'["\'][^>]*>)' + re.escape(generic_escaped) + r'(</a\s*>)',
            r'(<option\b[^>]*\bvalue=["\']' + re.escape(section_id) + r'["\'][^>]*>)' + re.escape(generic_escaped) + r'(</option\s*>)',
        )
        for pattern in patterns:
            text = re.sub(pattern, lambda m: m.group(1) + named + m.group(2), text, flags=re.I)
    return text

def validate_presentation(path, text, entry=None):
    head = HEAD.search(text)
    matches = list(ARAN_TAG.finditer(text))
    if not head or len(matches) != len(ARAN_CSS) + 1:
        raise ValueError(f'{path}: static ARAN assets are missing or duplicated')
    rel = os.path.relpath(ROOT, path.parent).replace(os.sep, '/')
    expected = {
        (f'{rel}/assets/{name}?v={ARAN_VERSION}', name) for name in ARAN_CSS
    } | {(f'{rel}/assets/aran-shell.js?v={ARAN_VERSION}', 'js')}
    seen = set()
    for match in matches:
        if not (head.start() <= match.start() < match.end() <= head.end()):
            raise ValueError(f'{path}: static ARAN asset outside head')
        tags = Markup(match.group()).tags
        if len(tags) != 1:
            raise ValueError(f'{path}: unexpected static ARAN markup')
        tag, attrs = tags[0]
        a = dict(attrs)
        if tag == 'link':
            key = (a.get('href'), a.get('data-gce-aran'))
            valid = a.get('rel') == 'stylesheet' and set(a) == {'rel', 'href', 'data-gce-aran'}
        elif tag == 'script':
            key = (a.get('src'), a.get('data-gce-aran-shell'))
            valid = a.get('defer') in (None, '', 'defer') and set(a) == {'src', 'defer', 'data-gce-aran-shell'}
        else:
            raise ValueError(f'{path}: unknown static ARAN asset')
        if not valid or key not in expected or key in seen:
            raise ValueError(f'{path}: unapproved static ARAN URL or attributes')
        seen.add(key)
    if seen != expected:
        raise ValueError(f'{path}: incomplete static ARAN assets')
    if not set(ARAN_BODY_CLASSES).issubset(_body_classes(text)):
        raise ValueError(f'{path}: static ARAN body classes are missing')
    expected_noscript = int('id="data-library"' in text) + int('id="bibliotheque"' in text)
    noscript = NOSCRIPT_TAG.findall(text)
    if len(noscript) != expected_noscript:
        raise ValueError(f'{path}: data-library noscript fallback is missing or duplicated')
    for language in ('en', 'fr'):
        section_id = 'data-library' if language == 'en' else 'bibliotheque'
        if f'id="{section_id}"' in text and html.escape(DATA_LIBRARY_NOSCRIPT[language], quote=True) not in text:
            raise ValueError(f'{path}: {language} data-library noscript text is missing')
    if entry and entry.get('fr'):
        for section_id, (generic, named_template) in FRENCH_HEADINGS.items():
            if section_id not in entry.get('sections', []) and f'id="{section_id}"' not in text:
                continue
            named = html.escape(named_template.format(fr=entry['fr']), quote=False)
            if named not in text or html.escape(generic, quote=False) in text:
                raise ValueError(f'{path}: French heading does not name the organization: {section_id}')

def presentation_status(text, entry=None):
    try:
        validate_presentation(Path(entry['path']) / 'index.html' if entry else Path('index.html'), text, entry)
        return True
    except (ValueError, KeyError, TypeError):
        return False

def preserved_content(text, entry=None):
    text = TAG.sub('', text)
    text = ARAN_TAG.sub('', text)
    text = NOSCRIPT_TAG.sub('', text)
    # Normalize only the presentation body classes added by this updater.
    def replace_body(match):
        attrs = match.group(1) or ''
        class_match = re.search(r'\sclass=(["\'])(.*?)\1', attrs, re.I | re.S)
        if not class_match:
            return match.group(0)
        classes = [name for name in class_match.group(2).split() if name not in ARAN_BODY_CLASSES]
        if classes:
            attrs = attrs[:class_match.start()] + ' class="' + ' '.join(classes) + '"' + attrs[class_match.end():]
        else:
            attrs = attrs[:class_match.start()] + attrs[class_match.end():]
        return '<body' + attrs + '>'
    text = BODY_TAG.sub(replace_body, text, count=1)
    # Normalize only the three named French headings in their exact heading,
    # contents-link and mobile-option contexts.
    if entry and entry.get('fr'):
        named_patterns = {
            section_id: (re.escape(html.escape(template.format(fr=entry['fr']), quote=False)), generic)
            for section_id, (generic, template) in FRENCH_HEADINGS.items()
        }
    else:
        named_patterns = {
            'guide-donnees': (r'Trouver des données : [^<]+', FRENCH_HEADINGS['guide-donnees'][0]),
            'qui-travaille': (r'Effectif : [^<]+', FRENCH_HEADINGS['qui-travaille'][0]),
            'bibliotheque': (r'Jeux de données : [^<]+', FRENCH_HEADINGS['bibliotheque'][0]),
        }
    for section_id, (named, generic) in named_patterns.items():
        generic_escaped = html.escape(generic, quote=False)
        patterns = (
            r'(<h2\b[^>]*\bid=["\']' + re.escape(section_id) + r'["\'][^>]*>)' + named + r'(</h2\s*>)',
            r'(<a\b[^>]*\bhref=["\']#' + re.escape(section_id) + r'["\'][^>]*>)' + named + r'(</a\s*>)',
            r'(<option\b[^>]*\bvalue=["\']' + re.escape(section_id) + r'["\'][^>]*>)' + named + r'(</option\s*>)',
        )
        for pattern in patterns:
            text = re.sub(pattern, lambda m: m.group(1) + generic_escaped + m.group(2), text, flags=re.I)
    return text

def candidate(path, original, entry=None):
    if not SHELL.eligible(path, original):
        return original
    if entry and entry.get('specialized'):
        return original
    validate_shell(path, original)
    updated = SHELL.apply(path, original)
    validate_shell(path, updated, required=True)
    updated = _apply_static_aran(path, updated)
    updated = _apply_data_library_noscript(updated)
    updated = _apply_french_headings(updated, entry)
    validate_presentation(path, updated, entry)
    if preserved_content(original, entry) != preserved_content(updated, entry):
        raise ValueError(f'{path}: unexpected content change outside the presentation contract')
    return updated

def plan():
    registry = json.loads((ROOT / 'assets/department-pages.json').read_text(encoding='utf-8'))
    seen = set()
    changes, preserved, skipped = [], [], []
    for entry in registry['organizations']:
        relative = Path(entry['path']) / 'index.html'
        path = (ROOT / relative).resolve()
        if not path.is_relative_to(ROOT) or path in seen:
            raise ValueError(f'invalid or duplicate registered path: {relative}')
        seen.add(path)
        original = path.read_bytes().decode('utf-8')
        if entry['id'] in registry.get('redirects', {}) or entry.get('specialized') or not SHELL.eligible(path, original):
            skipped.append(relative.as_posix())
            continue
        updated = candidate(path, original, entry)
        if candidate(path, updated, entry) != updated:
            raise ValueError(f'{relative}: update is not idempotent')
        preserved.append(relative.as_posix())
        if original != updated:
            changes.append((path, original, updated))
    return changes, preserved, skipped

def inventory():
    """Report structural feature differences; never infer data availability."""
    registry = json.loads((ROOT / 'assets/department-pages.json').read_text(encoding='utf-8'))
    profiles = []
    for entry in registry['organizations']:
        path = ROOT / entry['path'] / 'index.html'
        raw = path.read_bytes().decode('utf-8')
        if not SHELL.eligible(path, raw):
            continue
        doc = Markup(raw)
        registered = entry.get('sections', [])
        profiles.append({
            'id': entry['id'], 'path': entry['path'], 'en': entry['en'], 'fr': entry['fr'],
            'specialized': bool(entry.get('specialized')),
            'registered_sections': registered,
            'registered_targets_not_found': sorted(set(registered) - doc.ids - doc.sections),
            'section_targets': sorted(doc.sections),
            'bilingual_panel_ids': {'en': 'lang-en' in doc.ids, 'fr': 'lang-fr' in doc.ids},
            'scripts': sorted(doc.scripts),
            'static_aran_presentation': presentation_status(raw, entry),
            'aran_body_classes': sorted(set(ARAN_BODY_CLASSES).intersection(_body_classes(raw))),
            'data_library_noscript_count': len(NOSCRIPT_TAG.findall(raw)),
        })
    counts = collections.Counter(k for profile in profiles for k in profile['registered_sections'])
    return {'profiles': profiles, 'registered_section_counts': dict(sorted(counts.items())),
            'profiles_with_static_aran_presentation': sum(p['static_aran_presentation'] for p in profiles),
            'profiles_with_unmatched_registered_targets': sum(bool(p['registered_targets_not_found']) for p in profiles),
            'note': 'Structural inventory only. An absent section or script is a review lead, not proof of missing published data. Preserve unique sections and verify exact employer, source and population before adding evidence.'}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='Apply only verified presentation changes on a development branch.')
    parser.add_argument('--report', type=Path, help='Write a read-only structural coverage report outside the repository.')
    args = parser.parse_args()
    if args.report and args.report.resolve().is_relative_to(ROOT):
        raise SystemExit('Choose a report path outside the repository.')
    if args.write:
        branch = subprocess.run(['git','branch','--show-current'],cwd=ROOT,text=True,capture_output=True,check=True).stdout.strip()
        if not branch or branch == 'main':
            raise SystemExit('Use a development branch, not main or a detached checkout.')
        if subprocess.check_output(['git','status','--porcelain'],cwd=ROOT,text=True).strip():
            raise SystemExit('Use a clean development branch.')
    changes, preserved, skipped = plan()
    if args.write:
        for path, old, new in changes:
            if path.read_bytes().decode('utf-8') != old:
                raise SystemExit(f'Profile changed during planning: {path}')
        for path, old, new in changes:
            path.write_bytes(new.encode('utf-8'))
    if args.report:
        report = inventory()
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(json.dumps({k: v for k, v in report.items() if k != 'profiles'}, ensure_ascii=False))
    print(json.dumps({'profiles_checked':len(preserved),'redirects_or_ineligible_skipped':skipped,
        'changed_candidates':[str(p.relative_to(ROOT)) for p,_,_ in changes],
        'body_and_non_shell_content_preserved':True,'wrote_profiles':args.write},ensure_ascii=False))

if __name__ == '__main__':
    main()
