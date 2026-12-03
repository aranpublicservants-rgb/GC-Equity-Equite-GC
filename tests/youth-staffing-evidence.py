"""Verify the youth staffing summary against GC-0151's published weighted shares."""
import csv
from decimal import Decimal
import gzip
import html
import io
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
RAW = 'data/register-gaps-2026-11/u-02b6a6a4e9c7c458/cfppsc_snps09-1.csv.gz'
BANDS = ('24 years or under', '25 to 29 years', '30 to 34 years', 'All respondents')
QUESTIONS = ('STA_14A', 'STA_13')
source = ROOT / RAW
if source.exists():
    contents = gzip.open(source, 'rt', encoding='utf-8-sig', newline='')
else:
    raw = subprocess.check_output(['git', 'show', 'HEAD:' + RAW], cwd=ROOT)
    contents = io.TextIOWrapper(gzip.GzipFile(fileobj=io.BytesIO(raw)), encoding='utf-8-sig')
with contents as f:
    cells = {}
    for r in csv.DictReader(f):
        band, question = r['agg_35_e'], r['question']
        if (r['dept_e'] == 'Federal Public Service' and band in BANDS
                and question in QUESTIONS and r['question_value_e'] == 'Yes'):
            assert (band, question) not in cells
            cells[(band, question)] = r
assert len(cells) == 8

page = (ROOT / 'youth-and-students/index.html').read_text()
section = page.split('<section id="staffing-experiences">', 1)[1].split('</section>', 1)[0]
assert 'restored=GC-0151' in section
assert 'restored=GC-0129' in section
for lang in ('en', 'fr'):
    panel = section.split(f'<div data-lang="{lang}"', 1)[1].split('</div>', 1)[0]
    rows = dict(re.findall(r'<tr data-age-band="([^"]+)">(.*?)</tr>', panel))
    assert tuple(rows) == BANDS
    for band, row in rows.items():
        label = re.search(r'<th scope="row">([^<]+)</th>', row)[1]
        assert html.unescape(label) == cells[(band, QUESTIONS[0])]['agg_35_' + lang[0]]
        shown = dict(re.findall(r'<td data-question="([^"]+)">([^<]+)</td>', row))
        assert tuple(shown) == QUESTIONS
        for question, value in shown.items():
            pct = f'{Decimal(cells[(band, question)]["shr_w_resp"]) * 100:.1f}'
            assert value == (pct.replace('.', ',') + '\u202f%' if lang == 'fr' else pct + '%')
print('GC-0151: all displayed youth age labels and 16 bilingual shares match the published source.')
