#!/usr/bin/env python3
"""Verify and project publisher Subset 2, 2024 Q43/Q45 by federal service length."""
import argparse
import collections
import csv
import hashlib
import json
from pathlib import Path
import subprocess

SOURCE = "https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-2-sous-ensemble-2.csv"
PIN = "19dc6606f3e360442a428454b9b82fa0e609ec57299455950863e200a4244431"
KEY = "pses2024_career_by_service"
OUT = "pses-2024-gc-0067-career-by-service"
QS = {
    "Q43": ["Support for career development", "Soutien au développement de carrière"],
    "Q45": ["Perceived promotion opportunities", "Possibilités de promotion perçues"],
}
LABELS = [
    ("Question", "Question", "text"),
    ("Organization", "Organisme", "text"),
    ("Years in the federal public service", "Années dans la fonction publique fédérale", "text"),
    ("Agreed (%)", "En accord (%)", "pct"),
    ("Rounded responses to this question", "Réponses arrondies à cette question", "num"),
]
BASE = [
    [70, 30585], [54, 70500], [48, 46875], [51, 34350],
    [61, 30570], [52, 70475], [46, 46830], [45, 34305],
]
SUPPRESSED = {("61", q, group) for q in QS for group in (3, 4)}

def collect(stream):
    digest = hashlib.sha256()
    def lines():
        for raw in stream:
            digest.update(raw)
            yield raw.decode("cp1252")
    rows, titles, groups = {}, {}, {}
    for line, src in enumerate(csv.DictReader(lines()), 2):
        q = src["QUESTION"]
        if (q not in QS or src["SURVEYR"] != "2024"
                or any(src[k] != "0" for k in ("LEVEL2ID", "LEVEL3ID", "LEVEL4ID", "LEVEL5ID"))
                or src["BYCOND"] not in {f"D104 = {g}" for g in range(1, 5)}):
            continue
        group = int(src["BYCOND"][-1])
        org = src["LEVEL1ID"]
        code = src["DEMCODE"]
        assert code == str(1895 + group)
        key = (org, q, group)
        assert key not in rows
        title = [src["TITLE_E"], src["TITLE_F"]]
        assert titles.setdefault(q, title) == title
        org_label = [src["DEPT_E"], src["DEPT_F"]]
        group_label = [src["DESCRIP_E"], src["DESCRIP_F"]]
        assert groups.setdefault(group, group_label) == group_label
        assert all(x and "\ufffd" not in x for x in [*title, *org_label, *group_label])
        share, base = src["AGREE"], src["ANSCOUNT"]
        if key in SUPPRESSED:
            assert (share, base) == ("X", "")
            v, n = None, None
        else:
            assert share.isdigit() and 0 < int(share) <= 100 and base.isdigit() and int(base) >= 10
            v, n = int(share), int(base)
        rows[key] = ([QS[q], org_label, group_label, v, n], line, code)
    assert digest.hexdigest() == PIN
    orgs = sorted({k[0] for k in rows})
    assert len(orgs) == 71 and orgs[0] == "00"
    assert set(rows) == {(org, q, g) for org in orgs for q in QS for g in range(1,5)}
    assert [rows["00",q,g][0][3:] for q in QS for g in range(1,5)] == BASE
    assert sum(v[0][3] is None for v in rows.values()) == len(SUPPRESSED)
    labels = {org:rows[org,"Q43",1][0][1] for org in orgs}
    assert len({x[0] for x in labels.values()}) == len(labels)
    assert all(r[0][1] == labels[k[0]] for k,r in rows.items())
    return orgs, rows, titles

def write(out, orgs, rows, titles):
    csvpath = OUT + ".csv"
    ordered = [(o,q,g) for q in QS for o in orgs for g in range(1,5)]
    view = dict(
        titleEn="Career support and promotion opportunities by years of service",
        titleFr="Soutien à la carrière et possibilités de promotion selon les années de service",
        subtitleEn="Compare responses to two questions from the 2024 employee survey. Choose a question and an organization.",
        subtitleFr="Comparez les réponses à deux questions du sondage de 2024 auprès des fonctionnaires. Choisissez une question et un organisme.",
        noteEn="The survey groups people by years in the federal public service, not years at their current organization. These are respondents’ views, not records of promotions. The federal result comes directly from the publisher. The rounded count is the publisher’s number of responses to this question, not an employee headcount. Where the publisher withheld results, the percentage and response count are both blank in the CSV.",
        noteFr="Le sondage regroupe les personnes selon leurs années dans la fonction publique fédérale, et non dans leur organisme actuel. Les résultats reflètent l’avis des répondants, pas les promotions réelles. Le résultat fédéral provient directement de la source. Le nombre arrondi correspond aux réponses à cette question selon la source, pas au nombre d’employés. Lorsque la source a supprimé un résultat, le pourcentage et le nombre de réponses sont tous deux absents du fichier CSV.",
        sourceIds=["GC-0067"], sourceUrl=SOURCE,
        sourceLabelEn="Treasury Board Secretariat: 2024 survey Subset 2 (original bilingual CSV)",
        sourceLabelFr="Secrétariat du Conseil du Trésor : sous-ensemble 2 du sondage de 2024 (CSV bilingue original)",
        csvPath="data/"+csvpath, labelCol=2, filterCol=0, filterLabelEn="Survey question", filterLabelFr="Question du sondage",
        filterAllowAll=False, filterDefault=QS["Q43"][0],
        filter2Col=1, filter2LabelEn="Organization", filter2LabelFr="Organisme", filter2AllowAll=False,
        filter2Default="Public Service", searchable=False, preserveSecondFilter=True, filteredCsvBilingual=True,
        cols=[dict(en=en,fr=fr,type=t) for en,fr,t in LABELS],
        rows=[rows[k][0] for k in ordered],
    )
    out.mkdir(parents=True, exist_ok=True)
    with (out/(OUT+".json")).open("w",encoding="utf-8",newline="\n") as f:
        f.write(json.dumps({"wave":"pses2024careerService","views":{KEY:view}},ensure_ascii=False,separators=(",",":"))+"\n")
    with (out/csvpath).open("w",encoding="utf-8-sig",newline="") as f:
        w=csv.writer(f)
        w.writerow(["question_code","question_en","question_fr","organization_code","organization_en","organization_fr","service_group_code","service_group_en","service_group_fr","agree_pct","published_rounded_response_count","publisher_status","publisher_csv_line","source_id"])
        for o,q,g in ordered:
            row,line,demcode=rows[o,q,g]
            w.writerow([q,*titles[q],o,*row[1],demcode,*row[2],row[3],row[4],"X" if row[3] is None else "published",line,"GC-0067"])

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--out",type=Path,default=Path("data"))
    p.add_argument("--source-file",type=Path,help="Optional local copy; checksum is still required")
    args=p.parse_args()
    if args.source_file:
        with args.source_file.open("rb") as f:
            result=collect(f)
    else:
        proc=subprocess.Popen(["curl","-fsSL","--max-time","180",SOURCE],stdout=subprocess.PIPE)
        with proc.stdout as f:
            result=collect(f)
        assert proc.wait()==0
    write(args.out,*result)
    print(json.dumps(result[2],ensure_ascii=False))

if __name__=="__main__": main()
