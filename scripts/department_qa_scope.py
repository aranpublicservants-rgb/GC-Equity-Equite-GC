#!/usr/bin/env python3
"""Limit PR browser QA to existing registered department landing pages.
Shared changes, route changes, unknown scope and non-PR events remain full-site.
"""
import argparse
import json
import os
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = 'assets/department-pages.json'
SAFE_PATH = re.compile(r'[a-z0-9][a-z0-9-]*/index\.html\Z')
REDIRECT = re.compile(r'http-equiv\s*=\s*["\x27]?refresh|location\s*\.\s*replace\s*\(', re.I)

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)

def registered(registry):
    return {o['path'].rstrip('/') + '/index.html' for o in registry['organizations']}

def classify(changes, before, after, read):
    if not changes:
        return []
    permitted = registered(before) & registered(after)
    selected = []
    for status, path in changes:
        if status != 'M' or not SAFE_PATH.fullmatch(path) or path not in permitted:
            return []
        for version in ('base', 'head'):
            html = read(version, path)
            if REDIRECT.search(html) or not all(
                re.search(r'id=["\x27]lang-' + lang + r'["\x27]', html)
                for lang in ('en', 'fr')
            ):
                return []
        selected.append(path)
    return sorted(set(selected))

def determine(base):
    if not re.fullmatch(r'[0-9a-f]{40}', base or ''):
        return []
    try:
        raw = git('diff', '--name-status', '--no-renames', '-z', base, 'HEAD', '--')
        fields = raw.decode('utf-8').rstrip('\0').split('\0') if raw else []
        if len(fields) % 2:
            return []
        changes = list(zip(fields[::2], fields[1::2]))
        before = json.loads(git('show', f'{base}:{REGISTRY}'))
        after = json.loads(git('show', f'HEAD:{REGISTRY}'))
        def read(version, path):
            return git('show', f'{base if version == "base" else "HEAD"}:{path}').decode('utf-8')
        return classify(changes, before, after, read)
    except (subprocess.CalledProcessError, UnicodeError, ValueError, KeyError, TypeError):
        return []

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='')
    args = parser.parse_args()
    selected = determine(args.base)
    scope = 'department-pages' if selected else 'full-site'
    print(f'QA scope: {scope}; changed departmental pages: {len(selected)}')
    for path in selected:
        print(path)
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as out:
            print(f'scope={scope}', file=out)
            print('pages=' + ','.join(selected), file=out)

if __name__ == '__main__':
    main()
