#!/usr/bin/env python3
"""Rebuild GC-0252 aggregate-only department cards and CSVs."""
import csv,difflib,hashlib,io,sys
from pathlib import Path
REPO=Path(__file__).resolve().parents[1]
assert len(sys.argv) in (1,3)
base,out=map(Path,sys.argv[1:]) if len(sys.argv)==3 else (REPO,REPO)
src='data/open-canada-2026-11/psc-advertisements-by-year/psc-advertisements-2026-2027.csv'
sha='9f52c2e02587d1a00237c504c383f9127b3bb0e0b985ab7a5e7505400fcb5d28'
resource='dataset/e61c8587-2cc9-4775-b34e-f1041ad00410/resource/7df1073a-d291-4ca8-a863-8b171d1fc322'
assert hashlib.sha256((base/src).read_bytes()).hexdigest()==sha
with (base/src).open(encoding='utf-8-sig',newline='') as f: rows=list(csv.DictReader(f))
assert max(r['OPEN_DATE'].strip() for r in rows)=='2026-10-30'
# Independently checked archived internal/external flag pairs for the additional profiles.
expected_flags={'DOE': {'10': 19, '01': 17}, 'CSD': {'10': 12, '01': 5}, 'EXT': {'10': 20, '01': 5}, 'SHC': {'10': 21, '01': 7}, 'IRB': {'10': 5, '01': 3}, 'DUS': {'10': 45, '01': 2}, 'AGR': {'10': 27, '01': 66}, 'BSF': {'10': 63, '01': 5}, 'PEN': {'10': 32, '01': 94}, 'JUS': {'10': 31, '01': 16}, 'DIS': {'10': 29, '01': 41}, 'AHS': {'10': 24, '01': 6}, 'PSP': {'10': 4, '01': 1}, 'SVC': {'10': 65, '01': 23}}
# These seven cards have exact scoped downloads. Do not add generic export buttons beside them.
scoped_only={'RSN': {'10': 50, '01': 61}, 'SIF': {'10': 17, '01': 29}, 'GSS': {'10': 37}, 'STC': {'10': 5, '01': 6}, 'MOT': {'10': 60, '01': 46}, 'TBD': {'10': 21, '01': 19}, 'DVA': {'10': 10, '01': 7}}
expected_flags.update(scoped_only)
for slug,code,en,fr,count,early in (
 ('dfo','DFO','Fisheries and Oceans Canada','Pêches et Océans Canada',38,11),
 ('immigration-refugees-and-citizenship-canada','IMC','Immigration, Refugees and Citizenship Canada','Immigration, Réfugiés et Citoyenneté Canada',48,2),
 ('environment-and-climate-change-canada', 'DOE', 'Environment and Climate Change Canada', 'Environnement et Changement climatique Canada', 36, 7),
 ('esdc', 'CSD', 'Employment and Social Development Canada', 'Emploi et Développement social Canada', 17, 2),
 ('global-affairs-canada', 'EXT', 'Global Affairs Canada', 'Affaires mondiales Canada', 25, 3),
 ('health-canada', 'SHC', 'Health Canada', 'Santé Canada', 28, 2),
 ('immigration-and-refugee-board-of-canada', 'IRB', 'Immigration and Refugee Board of Canada', "Commission de l'immigration et du statut de réfugié du Canada", 8, 2),
 ('innovation-science-and-economic-development-canada', 'DUS', 'Innovation, Science and Economic Development Canada', 'Innovation, Sciences et Développement économique Canada', 47, 0),
 ('agriculture-and-agri-food-canada', 'AGR', 'Agriculture and Agri-Food Canada', 'Agriculture et Agroalimentaire Canada', 93, 5),
 ('canada-border-services-agency', 'BSF', 'Canada Border Services Agency', 'Agence des services frontaliers du Canada', 68, 2),
 ('correctional-service-canada', 'PEN', 'Correctional Service Canada', 'Service correctionnel Canada', 126, 28),
 ('department-of-justice-canada', 'JUS', 'Department of Justice Canada', 'Ministère de la Justice Canada', 47, 1),
 ('isc', 'DIS', 'Indigenous Services Canada', 'Services aux Autochtones Canada', 70, 18),
 ('public-health-agency-of-canada', 'AHS', 'Public Health Agency of Canada', 'Agence de la santé publique du Canada', 30, 0),
 ('public-safety-canada', 'PSP', 'Public Safety Canada', 'Sécurité publique Canada', 5, 0),
 ('public-services-and-procurement-canada', 'SVC', 'Public Services and Procurement Canada', 'Services publics et Approvisionnement Canada', 88, 9),
 ('natural-resources-canada', 'RSN', 'Natural Resources Canada', 'Ressources naturelles Canada', 111, 1),
 ('office-of-the-superintendent-of-financial-institutions-canada', 'SIF', 'Office of the Superintendent of Financial Institutions Canada', 'Bureau du surintendant des institutions financières Canada', 46, 1),
 ('shared-services-canada', 'GSS', 'Shared Services Canada', 'Services partagés Canada', 37, 1),
 ('statistics-canada', 'STC', 'Statistics Canada', 'Statistique Canada', 11, 3),
 ('transport-canada', 'MOT', 'Transport Canada', 'Transports Canada', 106, 14),
 ('treasury-board-of-canada-secretariat', 'TBD', 'Treasury Board of Canada Secretariat', 'Secrétariat du Conseil du Trésor du Canada', 40, 1),
 ('veterans-affairs-canada', 'DVA', 'Veterans Affairs Canada', 'Anciens Combattants Canada', 17, 2),
):
 report=[r for r in rows if r['organization_code'].strip()==code]
 assert all((r['organization_e'].strip(),r['organization_f'].strip())==(en,fr) for r in report)
 ids={r['CAR_CHC_ID'].strip() for r in report}
 assert '' not in ids and len(ids)==len(report)==count
 assert {r['FISCAL_YEAR'].strip() for r in report}=={'2026-2027'}
 assert sum(r['OPEN_DATE'].strip()<'2026-04-01' for r in report)==early
 if code in expected_flags:
  from collections import Counter
  flags=Counter(r['INTERNAL_INDICATOR'].strip()+r['EXTERNAL_INDICATOR'].strip() for r in report)
  assert flags==expected_flags[code], code
 import re
 csvpath='data/gc-0252-profile-snapshots/'+code.lower()+'.csv'
 target=out/csvpath;target.parent.mkdir(parents=True,exist_ok=True)
 buf=io.StringIO();w=csv.writer(buf,lineterminator='\n')
 w.writerow(['source_id','publisher_organization_code','organization_en','organisation_fr','publisher_file_label','distinct_posting_ids_in_file','opened_before_2026_04_01','latest_opening_date_in_full_source_file','scope_en','portee_fr','source_sha256'])
 w.writerow(['GC-0252',code,en,fr,'2026-2027',count,early,'2026-10-30','Published file snapshot, not annual openings or closures','Fichier publié à une date donnée, et non le total annuel des ouvertures ou fermetures',sha])
 target.write_bytes(buf.getvalue().encode('utf-8-sig'))
 p=slug+'/index.html'; before=(base/p).read_bytes(); page=before
 for lang,anchor in [('en','hiring'),('fr','embauche')]:
  fr_mode=lang=='fr'; x=lambda a,b:b if fr_mode else a
  title=x('Job advertisements in the published 2026–27 file','Annonces d’emploi dans le fichier publié de 2026–2027')
  note=x('This is a count of distinct postings in the published file. Some opened before April 1, 2026. October 30, 2026 is the latest opening date in the full file, not a reporting cutoff. This is not an annual count of openings or closures, or a count of applications or hires.','Il s’agit du nombre d’annonces distinctes dans le fichier publié. Certaines ont été ouvertes avant le 1er avril 2026. Le 30 octobre 2026 est la date d’ouverture la plus récente dans le fichier complet, et non une date limite de déclaration. Il ne s’agit ni du total annuel des ouvertures ou des fermetures ni d’un nombre de candidatures ou d’embauches.')
  source=x('https://open.canada.ca/data/','https://ouvert.canada.ca/data/fr/')+resource
  source_label=x("Original file and publisher record (all organizations)","Fichier original et fiche de l’éditeur (tous les organismes)")
  if code in expected_flags:
   source=x("https://www.canada.ca/en/public-service-commission/services/publications/advertisements-public-service.html","https://www.canada.ca/fr/commission-fonction-publique/services/publications/annonces-fonction-publique.html")
   source_label=x("Public Service Commission methodology","Méthode de la Commission de la fonction publique")
  uid='gc-0252-postings-'+lang
  explicit_export=' data-export-ready="true"' if code in scoped_only else ''
  card=f'<section data-gc0252-snapshot="{lang}" aria-labelledby="{uid}" style="border-top:2px solid #b23844;margin:1.2rem 0;padding-top:.8rem"><h3 id="{uid}">{title}</h3><p>{note}</p><div class="table-scroll"{explicit_export} role="region" tabindex="0" aria-labelledby="{uid}"><table><caption>{x(en,fr)} · GC-0252</caption><thead><tr><th scope="col">{x("Distinct postings in the file","Annonces distinctes dans le fichier")}</th><th scope="col">{x("Opened before April 1, 2026","Ouvertes avant le 1er avril 2026")}</th></tr></thead><tbody><tr><td>{count}</td><td>{early}</td></tr></tbody></table></div><p class="source"><a href="{source}">{source_label}</a> · <a download href="../{src}">{x("Download the original archive (all organizations, CSV)","Télécharger le fichier d’archives original (tous les organismes, CSV)") if code in expected_flags else x("Download the original archive (CSV)","Télécharger le fichier d’archives original (CSV)")}</a></p><p><a download href="../{csvpath}">{x("Download this department’s summary (CSV)","Télécharger le sommaire du ministère (CSV)")}</a></p></section>'.encode()
  hook=rb'(<h2 id="'+anchor.encode()+rb'">[^<]+</h2>)'
  assert len(re.findall(hook,page))==1
  page=re.sub(rb'<section data-gc0252-snapshot="'+lang.encode()+rb'".*?</section>',b'',page,count=1,flags=re.S)
  if code=='RSN':
   # NRCan leads with current staffing. The posting file is separate
   # from appointments and belongs before the first archived dataset.
   first_archive=x('Published staffing records and student hiring','Données publiées sur la dotation et l’embauche étudiante').encode()
   cutoff=rb'(<details><summary>'+re.escape(first_archive)+rb'</summary>)'
   scoped=hook+rb'((?:(?!\n<section aria-labelledby=|\n</article>)[\s\S])*?)'+cutoff
   assert len(re.findall(scoped,page))==1,(code,lang,'reviewed staffing archive missing or ambiguous')
   page=re.sub(scoped,lambda m:m[1]+m[2]+card+m[3],page,count=1)
  else:
   page=re.sub(hook,lambda m:m[0]+card,page,count=1)
 dest=out/p;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(page)
