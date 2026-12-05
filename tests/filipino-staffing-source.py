"""Verify the Filipino staffing survey extract/summary against the hosted PSC data."""
import csv
from decimal import Decimal
import gzip
import html
import io
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'data/register-gaps-2026-11/u-ef5190c33dd0919e/cfppsc_snps22.csv.gz'

def hosted():
    p = ROOT / SOURCE
    if p.exists():
        return gzip.open(p, 'rt', encoding='utf-8-sig', newline='')
    return io.TextIOWrapper(
        gzip.GzipFile(fileobj=io.BytesIO(subprocess.check_output(
            ['git', 'show', 'HEAD:' + SOURCE], cwd=ROOT))),
        encoding='utf-8-sig', newline='')

with hosted() as f:
    source = [row for row in csv.DictReader(f)
              if row['dept_e'] == 'Federal Public Service' and row['pg_05_e'] == 'Filipino']
with (ROOT / 'assets/filipino-snps-2025-federal.csv').open(encoding='utf-8-sig', newline='') as f:
    extract = list(csv.DictReader(f))
assert len(extract) == 844 and len({r['question'] for r in extract}) == 237
assert extract == source, 'Every published cell, including zeros, must exactly match the source.'

page = (ROOT / 'communities/filipino/index.html').read_text(encoding='utf-8')
# The survey contains nested organization sections; stop at the outer close.
survey = page.split('<section id="staffing-survey"', 1)[1]
depth = 1
for tag in re.finditer(r'</?section\b[^>]*>', survey):
    depth += -1 if tag[0].startswith('</') else 1
    if depth == 0:
        section = survey[:tag.start()]
        break
else:
    raise AssertionError('Missing end of the Filipino staffing survey section')
codes = {'STA_14A', 'STA_13', 'STA_01E', 'STA_01F', 'STA_01A', 'STA_09C', 'STA_04'}
for lang in ('en', 'fr'):
    body = section.split(f'<div class="body {lang}"', 1)[1]
    body = body.split('<div class="body fr"', 1)[0] if lang == 'en' else body
    rows = dict(re.findall(r'<tr data-source-question="([^"]+)">(.*?)</tr>', body))
    assert set(rows) == codes
    for code, markup in rows.items():
        records = [r for r in source if r['question'] == code]
        base, = [r for r in records if r['question_value_e'] == 'All respondents']
        selected = ({'To a great extent', 'To a moderate extent'}
                    if code.startswith('STA_01') else {'Yes'})
        take = [r for r in records if r['question_value_e'] in selected]
        assert len(take) == len(selected)
        share = sum(Decimal(r['shr_w_resp']) for r in take) * 100
        pct = f'{share:.1f}'
        weighted = f'{int(base["total_w_resp"]):,}'
        if lang == 'fr':
            pct = pct.replace('.', ',') + '\u202f'
            weighted = weighted.replace(',', '\u202f')
        nums = re.findall(r'<td class="num"[^>]*>([^<]+)</td>', markup)
        assert list(map(html.unescape, nums)) == [pct + '%', weighted], (lang, code, nums)
    assert 'GC-0165, cfppsc_snps22.csv' in body
    assert 'href="../../assets/filipino-snps-2025-federal.csv" download' in body
    assert 'href="#occupations"' in body and 'href="#executives"' in body
assert '<a href="#staffing-survey">' in page
print('Filipino staffing survey: all 844 source rows and 14 displayed summary rows match the hosted PSC file.')
