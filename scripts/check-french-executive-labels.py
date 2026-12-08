#!/usr/bin/env python3
"""Check French executive labels and, with --base, exact page preservation."""
import argparse
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PATTERN = re.compile(r'(<tr><th scope="row">\d{4}</th><td>)(CPA|SA)(</td><td>)Executives(</td><td>[^<]+</td></tr>)')


def translate(text):
    index = text.find('<h2 id="apercu">')
    if index < 0:
        return text, 0
    def row(match):
        return match[1] + {'CPA': 'APC', 'SA': 'OD'}[match[2]] + match[3] + 'Cadres' + match[4]
    french, count = PATTERN.subn(row, text[index:])
    return text[:index] + french, count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', help='Compare pages with this reviewed Git commit.')
    args = parser.parse_args()
    pages = rows = 0
    for path in sorted(ROOT.glob('*/index.html')):
        current = path.read_text(encoding='utf-8')
        assert translate(current)[1] == 0, f'English executive labels remain in French: {path}'
        if not args.base:
            continue
        relative = path.relative_to(ROOT).as_posix()
        original = subprocess.check_output(['git', 'show', args.base + ':' + relative], cwd=ROOT).decode('utf-8')
        expected, count = translate(original)
        if count:
            assert current == expected, f'Unexpected content change: {relative}'
            pages += 1
            rows += count
    if args.base:
        assert pages and rows, 'The reviewed base has no matching label correction.'
        print(f'PASS: {rows:,} French rows in {pages} pages; all other page bytes, including English, data, IDs and links, are unchanged.')
    else:
        print('PASS: no untranslated English universe/category labels in French executive rows.')


if __name__ == '__main__':
    main()
