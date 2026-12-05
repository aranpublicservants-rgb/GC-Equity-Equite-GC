"""Trace scoped bilingual exports to the official PSC subgroup rows."""
from pathlib import Path
from decimal import Decimal
import csv,gzip,os,json,re
ROOT=Path(__file__).resolve().parents[1]
BASE=Path(os.environ.get('GCE_WAVE_SOURCE_BASE',ROOT))
scopes={
 'statistics-canada':'Statistics Canada',
 'innovation-science-and-economic-development-canada':'Innovation, Science and Economic Development Canada',
 'environment-and-climate-change-canada':'Environment and Climate Change Canada',
 'natural-resources-canada':'Natural Resources Canada',
 'immigration-and-refugee-board-of-canada':'Immigration and Refugee Board of Canada',
 'transport-canada':'Transport Canada',
 'department-of-justice-canada':'Department of Justice Canada',
 'treasury-board-of-canada-secretariat':'Treasury Board of Canada Secretariat',
}
benchmark='Federal Public Service'
raw=BASE/'data/register-gaps-2026-11/u-ef5190c33dd0919e/cfppsc_snps22.csv.gz'
responses={n:{} for n in [*scopes.values(),benchmark]}
with gzip.open(raw,'rt',encoding='utf-8-sig',newline='') as s:
 for r in csv.DictReader(s):
  if (r['pg_05_e'],r['question'])!=('Black','STA_14A') or r['dept_e'] not in responses:continue
  d=responses[r['dept_e']];assert r['question_value_e'] not in d;d[r['question_value_e']]=r
answer=('Yes','No',"Don't know")
def expected(name):
 data=responses[name]
 assert set(data)==set(answer)|{'All respondents'}
 return [name,data['Yes']['dept_f'],'2025','STA_14A',
  *[format(Decimal(data[k]['shr_w_resp'])*100,'.1f') for k in answer],data['All respondents']['total_w_resp']]
for path,name in scopes.items():
 with (ROOT/'assets/department-black-staffing-2025'/f'{path}-black-staffing-2025.csv').open(encoding='utf-8-sig',newline='') as s:
  _,*down=csv.reader(s)
 assert down==[expected(name),expected(benchmark)]
 html=(ROOT/path/'index.html').read_text()
 profile=json.loads(re.search(r'<script[^>]+id="dp-data"[^>]*>(.*?)</script>',html,re.S)[1])
 assert [profile['en'],profile['fr']]==down[0][:2]
 assert profile['staffing']['black']['STA_14A'] is not None
 assert html.count(f'{path}-black-staffing-2025.csv" download')==2
print('PASS original source, organization identity and two-scope CSVs for all eight sites')
