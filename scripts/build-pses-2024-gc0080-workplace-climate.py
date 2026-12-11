#!/usr/bin/env python3
"""Build the verified GC-0080 workplace climate extract from checked-in Treasury Board rows."""
import argparse
import csv
import gzip
import hashlib
import io
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = Path("data/open-canada-2026-11/pses-2024/HRINFO.csv.gz")
COPY = Path("data/wave2-pses-2026-12/pses-2024-hrinfo-org-size-mandate-exec.csv")
DEST = Path("data/pses-2024-gc-0080-workplace-climate")
SOURCE = "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/pses-2024/HRINFO.csv"
RAW_SHA = "1c3096f53525cfa057bb08ebc7f0a4efc0bfbdeb64769611aee3519f04590c39"
COPY_SHA = "409ceba5bb78bc86457ccfcf5e8468cde0bdcbe7273df7b9e32b1dd1c81b2a85"
QUESTIONS = {
    "Q24": ["Feeling safe speaking about racism", "Aisance à parler de racisme sans crainte"],
    "Q42": ["Starting a formal recourse process", "Amorcer un recours officiel"],
    "Q47": ["Respect for individual differences", "Respect des différences individuelles"],
    "Q49": ["Initiatives against racism at work", "Initiatives de lutte contre le racisme au travail"],
    "Q53": ["Being treated with respect", "Se sentir traité avec respect"],
    "Q81": ["A psychologically healthy workplace", "Un milieu de travail sain sur le plan psychologique"],
    "Q88": ["Feeling comfortable asking for accommodation", "Aisance à demander des mesures d’adaptation"],
    "Q08": ["Job satisfaction", "Satisfaction au travail"],
    "Q52": ["Perceived impact of the Call to Action", "Impact perçu de l’Appel à l’action"],
}
GROUPS = {
    "2155": ["Executives (EX and equivalent)", "Cadres supérieurs (EX et équivalents)"],
    "2156": ["Middle managers", "Gestionnaires intermédiaires"],
    "2157": ["Other employees", "Autres employés"],
}
HEADER = "survey_year source_id organization_id organization_en organization_fr group_code group_en group_fr question_code question_en question_fr published_positive_pct published_rounded_responses publisher_source_url".split()

def build(root):
    raw_bytes, derived_bytes = ((root/path).read_bytes() for path in (RAW,COPY))
    assert hashlib.sha256(raw_bytes).hexdigest() == RAW_SHA, "Unreviewed publisher source changes"
    assert hashlib.sha256(derived_bytes).hexdigest() == COPY_SHA, "Unreviewed existing extract changes"
    raw, derived = {}, {}
    for r in csv.DictReader(io.StringIO(gzip.decompress(raw_bytes).decode("cp1252"))):
        org, group, q = (r[k] for k in ("LEVEL1ID","DEMCODE","QUESTION"))
        if org == "00" or group not in GROUPS or q not in QUESTIONS or r["SURVEYR"] != "2024" or any(
                r[f"LEVEL{k}ID"] != "0" for k in range(2,6)):
            continue
        assert org.isascii() and org.isdigit()
        assert r["BYCOND"] == "M_D101X3 = " + str(int(group) - 2154)
        assert (org,group,q) not in raw
        raw[org,group,q] = r
    for r in csv.DictReader(io.StringIO(derived_bytes.decode("utf-8-sig"))):
        org, group, q = (r[k] for k in ("level1_id","demcode","question"))
        if org != "00" and group in GROUPS and q in QUESTIONS and r["survey_year"]=="2024":
            assert (org,group,q) not in derived and r["register_id"] == "GC-0080"
            derived[org,group,q]=r
    assert len(raw)==1872 and raw.keys()==derived.keys()
    orgs, labels = {}, {}
    out = {q:[] for q in QUESTIONS}
    suppressed=0
    for (org,group,q), r in raw.items():
        d=derived[org,group,q]
        names = [r["DEPT_E"].strip(),r["DEPT_F"].strip()]
        assert names == [d["organization_en"],d["organization_fr"]], (org,names)
        assert orgs.setdefault(org,names) == names
        wording=[r["TITLE_E"].strip(),r["TITLE_F"].strip()]
        assert labels.setdefault(q,wording) == wording
        assert [d["category_en"],d["category_fr"]] == GROUPS[group]
        if r["POSITIVE"]=="X":
            assert not r["ANSCOUNT"] and not d["result_pct"] and not d["response_count"]
            suppressed+=1
            continue
        p,n=int(r["POSITIVE"]),int(r["ANSCOUNT"])
        assert 0<= p == int(r["AGREE"]) == int(d["result_pct"]) <=100
        assert n>0 and n == int(d["response_count"])
        out[q].append([org,group,p,n])
    assert all(len(v)==202 for v in out.values()) and len(orgs)==70 and suppressed==54
    assert Counter(r[1] for v in out.values() for r in v)==Counter({"2155":558,"2156":630,"2157":630})
    source_index={ "schema":1,"surveyYear":2024,"sourceId":"GC-0080","publisherCsv":SOURCE,
                  "total":1818,"excludedSuppressed":54,"organizations":orgs,"groups":GROUPS,
                  "questions":{q:{"name":QUESTIONS[q],"wording":labels[q],"rows":out[q]} for q in QUESTIONS} }
    csvout=io.StringIO(newline="")
    writer=csv.writer(csvout,quoting=csv.QUOTE_ALL)
    writer.writerow(HEADER)
    for q, org_rows in out.items():
        for org,group,p,n in org_rows:
            writer.writerow([2024,"GC-0080",org,*orgs[org],group,*GROUPS[group],q,*labels[q],p,n,SOURCE])
    return {"workplace-climate.json":(json.dumps(source_index,ensure_ascii=False,separators=(",",":"))+"\n").encode(),
            "workplace-climate.csv":csvout.getvalue().encode("utf-8-sig")}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--root",type=Path,default=ROOT)
    parser.add_argument("--check",action="store_true")
    a=parser.parse_args()
    result=build(a.root)
    target=a.root/DEST
    if a.check:
        assert set(result)=={p.name for p in target.iterdir()}
        for name,data in result.items():
            assert (target/name).read_bytes()==data, name
    else:
        target.mkdir(parents=True,exist_ok=True)
        for name,data in result.items(): (target/name).write_bytes(data)
    print("1,818 publisher-matched records, 54 suppressed omitted, 70 organizations, 9 questions")

if __name__=="__main__":
    main()
