"""Trace scoped bilingual exports to the official PSC subgroup rows."""
from pathlib import Path
from decimal import Decimal
import csv,gzip,os,json,re
ROOT=Path(__file__).resolve().parents[1]
BASE=Path(os.environ.get('GCE_WAVE_SOURCE_BASE',ROOT))
scopes={
 'public-health-agency-of-canada':'Public Health Agency of Canada',
 'agriculture-and-agri-food-canada':'Agriculture and Agri-Food Canada',
 'public-safety-canada':'Public Safety Canada',
 'canadian-heritage':'Canadian Heritage',
 'housing-infrastructure-and-communities-canada':'Housing, Infrastructure and Communities Canada',
 'canadian-space-agency':'Canadian Space Agency',
 'public-service-commission-of-canada':'Public Service Commission of Canada',
 'veterans-affairs-canada':'Veteran Affairs Canada',
 'elections-canada':'Office of the Chief Electoral Officer (Elections Canada)',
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
 expected_profile={'veterans-affairs-canada':['Veterans Affairs Canada','Anciens Combattants Canada'],'elections-canada':['Elections Canada','Élections Canada']}
 assert [profile['en'],profile['fr']]==expected_profile.get(path,down[0][:2])
 assert profile['staffing']['black']['STA_14A'] is not None
 assert html.count(f'{path}-black-staffing-2025.csv" download')==2
dept_list=BASE/'data/register-gaps-2026-11/u-27747a03fba1d21a/cfppsc_snps15-1.csv.gz'
with gzip.open(dept_list,'rt',encoding='utf-8-sig',newline='') as f:
    by_name={r['dept_e']:(r['Dept_number'],r['dept_f']) for r in csv.DictReader(f)}
elections=scopes['elections-canada']
assert by_name[elections]==('18','Bureau du directeur général des élections (Élections Canada)')
assert by_name['Office of the Commissioner of Canada Elections']==('19','Bureau du Commissaire aux élections fédérales')
assert by_name[scopes['veterans-affairs-canada']][1]=='Anciens Combattants Canada'
print('PASS original source, organization identity and two-scope CSVs for all nine sites')
