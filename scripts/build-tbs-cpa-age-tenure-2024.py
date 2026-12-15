#!/usr/bin/env python3
"""Offline TBS CPA age and employment type. Only independently verified snapshots are enabled."""
from pathlib import Path
from hashlib import sha256, sha1
from lxml import html
import argparse, json,re,sys
# Numeric receipt, publisher total, literal anchor, published slots and suppressions,
# then source age-band counts overall / indeterminate / term.
WITNESSES = {
 "2024": ("e9999f46304391c3da6f5f765d116dfbca503f2d91feba7b994ecf2071dc646b","266433","toc2024",314,36,12,12,12),
 "2023": ("700575122b5b26e0ecab7998ffa98099127420baaea877f8f39ec6c71bbd16dc","253411","toc2023",314,36,12,12,12),
 "2022": ("64e7bfd06fa5f7d65a8f177fd3aa799a1da087ebb224fe7ba7ef8b3baaf6422b","236133","toc2022",328,36,13,13,12),
 "2021": ("fb72a80e0c672d6c1d5ecf4be61edbe65445f322ac50a8308cf4a7b6a7f9a515","228345","toc2021",328,36,13,13,12),
 "2020": ("4862220922864300bc568ebbf212afb1df77a11661bd4a052ddf49830d2964da","214120","toc00",325,39,13,13,12),
 "2019": ("af6350879a948de6bd31234b62aa26368f4f87cefa7174e7339f3c27ad07c00f","203268","toc01",327,9,12,12,11),
 "2018": ("bcfbfe09de66df941341f6fe122d88c12f4c8c7868b0cc1d0b194ef72b7bc54e","192467","toc02",314,36,12,12,12),
 "2017": ("ce4d66b93364068037e81d7adf8040912785358fa64c7bcd531614f68cabcc05","185484","toc03",302,48,12,12,12),
}
HISTORICAL = ("2022","2021","2020","2019","2018","2017")
URL={
 "en":"https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-group-tenure-employment-type-age-range.html#toc2024",
 "fr":"https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-groupe-designe-duree-emploi-tranche-age.html#toc2024"
}
RAW={
 "en":(276778,"399ce3c48e6d8b83a7cdd13d60cfb9be67aaa098fad22ad8afaf690e8d1cee4a"),
 "fr":(283688,"deaf125028e04ee086a28495de81defa202f18094034a35eb2973704d24e418c")
}
METRIC=["all_count","all_share","women_count","women_cohort_share","women_group_share",
 "indigenous_count","indigenous_cohort_share","indigenous_group_share",
 "disability_count","disability_cohort_share","disability_group_share",
 "racialized_count","racialized_cohort_share","racialized_group_share"]
COUNT_COL={0,2,5,8,11}
GROUPS=["all","women","indigenous","disability","racialized"]
TENURES=[["indeterminate","Indeterminate"],["term","Term"]]
HOLD={"2025":{"reason":"publisher-language-disagreement","cells":14,"group":"indigenous","measure":"group_share"}}
PENDING_COMPARABILITY=[]
def demand(ok,message):
 if not ok:raise ValueError(message)
def parse(path,locale,year):
 raw=path.read_bytes()
 want,wanted=RAW[locale]
 demand((len(raw),sha256(raw).hexdigest())==(want,wanted),"Unapproved source body for "+locale+"; stop. Reverification of a different publisher wrapper requires separate authorization.")
 doc=html.fromstring(raw)
 demand(doc.xpath('//meta[@name="dcterms.modified"]/@content')==["2026-06-24"],"Unexpected publisher edition")
 table=doc.get_element_by_id(WITNESSES[year][2]).xpath("following::table[1]")[0]
 labels=[" ".join(x.text_content().split()) for x in table.xpath("./thead/tr[1]/*[self::th or self::td]")]
 demand(len(labels)==7 and all(labels),"Unexpected original group header")
 out=[]
 for row in table.xpath("./tbody/tr"):
  cells=row.xpath("./td|./th")
  total=len(cells)==15
  demand(len(cells) in (15,16),"Unexpected column layout")
  vals=[];named=[]
  for i,e in enumerate(cells):
   markers=e.xpath(".//sup")
   withheld=any("*" in sub.text_content() for sub in markers)
   for sub in markers:sub.drop_tree()
   if i<(1 if total else 2):
    named.append(" ".join(e.text_content().split()))
    continue
   t="".join(e.text_content().split()).replace(",","." if locale=="fr" else "")
   j=len(vals)
   if withheld:
    demand(not t,"Suppression and number in same cell")
    vals.append("SUPPRESSED")
   else:
    demand(re.fullmatch(r"[0-9]+" if j in COUNT_COL else r"[0-9]+(?:\.[0-9]+)?",t),"Invalid number cell")
    vals.append(t)
  out.append((total,named,vals))
 demand(len(out)==1+sum(WITNESSES[year][-2:]) and sum(x[0] for x in out)==1 and out[-1][0],"Wrong total or row scope")
 return labels[2:],out
def make(en,fr,year):
 fingerprint,headcount,anchor,published,suppressed,bands,indeterminate,term=WITNESSES[year]
 ag,a=parse(en,"en",year); bg,b=parse(fr,"fr",year)
 vec=[x[2] for x in a]
 demand(vec==[x[2] for x in b],"EN/FR numeric parity failed")
 compact=json.dumps(vec,separators=(",",":")).encode()
 demand(sha256(compact).hexdigest()==fingerprint,"Published numeric fingerprint changed")
 demand(sum(x=="SUPPRESSED" for row in vec for x in row)==suppressed and sum(x!="SUPPRESSED" for row in vec for x in row)==published and vec[-1][0]==headcount,"Scope/suppressions changed")
 rows=[]; ages=[]; witnessed={}; tenure_labels={}; printed_total=None
 for (total,e,v),(ftotal,f,fv) in zip(a,b,strict=True):
  demand(total==ftotal and all(e) and all(f),"Bilingual row structure differs")
  nums=[None if x=="SUPPRESSED" else x for x in v]
  if total:
   demand(printed_total is None,"Duplicate source total")
   printed_total={"label_en":e[0],"label_fr":f[0],"values":nums}
   continue
  matches=[(i,t) for i,t in enumerate(TENURES) if e[0]==t[1]]
  demand(len(matches)==1,"Unapproved age-tenure cohort")
  idx,defn=matches[0]
  label=[defn[0],e[0],f[0]]
  demand(idx not in tenure_labels or tenure_labels[idx]==label,"Inconsistent original tenure label")
  tenure_labels[idx]=label
  age=[e[1],f[1]]
  if age not in ages:ages.append(age)
  key=(idx,ages.index(age))
  demand(key not in witnessed,"Duplicate native cohort")
  witnessed[key]=True
  rows.append([*key,nums])
 demand(len(ages)==bands and [sum(x[0]==i for x in rows) for i in (0,1)]==[indeterminate,term] and len(rows)==len(witnessed),"Wrong displayed cross-section")
 o={"schema":1,"publication":"TBS-CPA-EE-AGE-TENURE","snapshot":year+"-03-31","edition":"2026-06-24",
    "source_urls":{lang:url.replace("#toc2024","#"+anchor) for lang,url in URL.items()},"numeric_receipt_sha256":fingerprint,"metric_order":METRIC,
    "groups":[[g,en,fr] for g,en,fr in zip(GROUPS,ag,bg,strict=True)],
    "tenures":[tenure_labels[i] for i in range(len(TENURES))],"age_bands":ages,"rows":rows,"published_total":printed_total,
    "population":{"en":"Core public administration employees in the employment equity scope. Students and casual employees are excluded.",
                  "fr":"Personnel de l’administration publique centrale visé par l’équité en matière d’emploi. Les étudiants et le personnel occasionnel sont exclus."},
    "measures_note":{"en":"Cohort shares use the specified age and employment type. Equity-group shares use the full equity group.",
                     "fr":"La part dans la tranche d’âge et le type d’emploi utilise cette population comme référence. La part du groupe visé par l’équité utilise le groupe entier."},
    "withheld_years":HOLD,"years_awaiting_comparability":PENDING_COMPARABILITY}
 return o
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("verified_en",type=Path);p.add_argument("verified_fr",type=Path);p.add_argument("--year",choices=(*WITNESSES,"history"),default="2024");a=p.parse_args()
 if a.year=="history":
  snapshots=[make(a.verified_en,a.verified_fr,year) for year in HISTORICAL]
  common=("publication","edition","population","groups","tenures","metric_order","withheld_years")
  selected=("snapshot","source_urls","numeric_receipt_sha256","age_bands","rows","published_total")
  demand(all(all(row[key]==snapshots[0][key] for key in common) for row in snapshots),
         "Common historical framing changed; publish no bundle")
  o={**{key:snapshots[0][key] for key in common},"schema":3,
     "snapshots":[{key:s[key] for key in selected} for s in snapshots]}
 else:
  o=make(a.verified_en,a.verified_fr,a.year)
 b=(json.dumps(o,ensure_ascii=False,separators=(",",":"),sort_keys=True)+"\n").encode()
 print("Exact generated bytes:",len(b),"SHA-256",sha256(b).hexdigest(),"Git blob",sha1(f"blob {len(b)}\0".encode()+b).hexdigest(),file=sys.stderr)
 sys.stdout.buffer.write(b)

