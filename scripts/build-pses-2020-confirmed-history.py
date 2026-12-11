#!/usr/bin/env python3
"""Build 2020 PSES historical results corroborated by TBS workbook and public CSV."""
import argparse
import csv
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
BOOK = "data/open-canada-2026-11/pses-2020/pses2020-diversity-inclusion-tables.xlsx"
BOOK_SHA = "d3fcf2721e72c147049ded58b3d9c5d1479eb4a11ef6887c329596e9dd767b75"
METHOD = "data/open-canada-2026-11/pses-supporting-documentation/pses2020-supporting-documentation.xlsx"
METHOD_SHA = "9d8f32fbab2bf77ca37c020cc7c6b2001ae2170b4189645057ea23ddcca7384e"
AGGREGATE_SHA = "6bcc33c3ad5a736c8643228d366c4bac715321391135aac84ee64392ac62ac35"
SHARD_SHA = "fa5c7b20ab21f923758d759ff5e136aee3ca173741bf6932b0eaa88a901dd8c4"
OUT = "data/pses-history/pses-2020-confirmed-equity-results.json"
Q_PATTERN = re.compile(r"^Question ([0-9]+)([a-z]?)\.")
GROUP_CODES = {
    "Women":2012,"Gender diverse":2013,"Visible minority":2041,"Black":2043,
    "Chinese":2045,"Filipino":2047,"Japanese":2049,"Korean":2051,"S Asian-E Indian":2053,
    "SE Asian":2055,"Nonwhite W Asian N African Arab":2057,"Nonwhite Latin American":2059,"Person of mixed origin":2061,
    "Indigenous":2014,"N American Indian":2016,"Métis":2017,"Inuit":2018,"Person with a disability":2019,
    "Seeing disability":2021,"Hearing disability":2023,"Mobility disability":2025,"Flexibility disability":2027,
    "Mental health disability":2029,"Sensory disability":2031,"Chronic health disability":2033,"Cognitive disability":2035,
    "Intellectual disability ":2037,"Other disability":2039
}
DISABILITY = {
    2021:("Seeing disability","Trouble de la vision"),
    2023:("Hearing disability","Trouble de l’audition"),
    2025:("Mobility issue","Problème de mobilité"),
    2027:("Flexibility or dexterity disability","Problème de flexibilité ou de dextérité"),
    2029:("Mental health issue","Problème de santé mentale"),
    2031:("Sensory or environmental disability","Trouble sensoriel ou lié à l’environnement"),
    2033:("Chronic health condition or pain","Maladie ou douleur chroniques"),
    2035:("Cognitive disability","Trouble cognitif"),
    2037:("Intellectual disability","Handicap intellectuel"),
    2039:("Other disability","Autre handicap"),
}

def digest(p):
    return sha256(p.read_bytes()).hexdigest()

def norm(s):
    return " ".join(s.split())

def build(root, shard):
    assert digest(root/BOOK)==BOOK_SHA
    assert digest(root/METHOD)==METHOD_SHA
    assert digest(shard)==SHARD_SHA
    a={}
    with gzip.open(shard,"rt",encoding="cp1252",newline="") as f:
        for r in csv.DictReader(f):
            assert r["LEVEL1ID"]=="00" and all(r[f"LEVEL{i}ID"]=="000" for i in range(2,6))
            if r["SURVEYR"]!="2020": continue
            k=(r["DEMCODE"],r["QUESTION"])
            assert k not in a
            a[k]=r
    assert len(a)==12744
    w=load_workbook(root/BOOK,read_only=True,data_only=True)
    methods=load_workbook(root/METHOD,read_only=True,data_only=True)
    response={r[0]:r for r in methods["RESPONSE OPTIONS DE RÉPONSES"].values}
    agree={r[0]:r[6] for r in methods["POSITIVE_NEUTRAL_NEGATIVE_AGREE"].values}
    groups, topics, questions, excluded = [], [], {}, []
    for name,gcode in GROUP_CODES.items():
        s=list(w[name].values)
        meta=a[(str(gcode),"Q01")]
        col=2 if gcode in DISABILITY else 6
        assert s[1][col] is not None
        head=norm(s[1][col])
        label=list(DISABILITY.get(gcode,(meta["DESCRIP_E"],meta["DESCRIP_F"])))
        vals=[]
        topic=-1
        for i,r in enumerate(s[2:],3):
            m=Q_PATTERN.match(r[0])
            if not m:
                topic+=1
                words=[norm(r[0]),norm(r[1]) if r[1] else topics[topic][1]]
                if len(topics)<=topic:topics.append(words)
                else:assert topics[topic]==words
                continue
            q="Q"+m[1].zfill(2)+m[2]
            if q=="Q45":
                # The XLSX omits “abilities / les habiletés” from the question.
                excluded.append([name,q,"wording_mismatch"])
                continue
            row=a[(str(gcode),q)]
            colraw=row["AGREE"]
            value=int(colraw) if re.fullmatch(r"(?:\d{1,2}|100)",colraw) else None
            excel=r[col]
            bookpct=None
            if excel is not None:
                assert type(excel) in (float,int) and 0<=excel<=1
                assert abs(excel*100-round(excel*100))<1e-12
                bookpct=round(excel*100)
            if value!=bookpct:
                excluded.append([name,q,"value_or_availability_mismatch"])
                continue
            title=[norm(row[c]) for c in ("TITLE_E","TITLE_F")]
            codes=agree[q]
            if codes=="Option selected":
                assert re.fullmatch(r"Q(?:57|64)[a-z]",q)
                reply=["Selected this option","Cette option a été sélectionnée"]
            else:
                ix=[int(j) for j in str(codes).split(",")]
                assert all(1<=j<=5 for j in ix)
                reply=[" / ".join(norm(response[q][offset+j]) for j in ix) for offset in (0,7)]
            record=title+reply+[topic]
            assert q not in questions or questions[q]==record
            questions[q]=record
            vals.append([q,value,("C" if col==2 else "G")+str(i)])
        groups.append({"sheet":name,"sourceLabel":head,"label":label,"sourceCode":gcode,
                       "sourceRawLabel":[meta["DESCRIP_E"],meta["DESCRIP_F"]],"sourceCondition":meta["BYCOND"],"results":vals})
    rows=[r for g in groups for r in g["results"]]
    counts=[len(rows),sum(r[1] is None for r in rows),sum(r[1]==0 for r in rows)]
    assert (len(groups),len(topics),len(questions),len(excluded))==(28,10,64,41)
    assert (counts[:2])==[1779,55]
    return {"cycle":2020,"sourceId":"GC-0051","sourceSha256":BOOK_SHA,"sourcePath":BOOK,
            "aggregateId":"GC-0043","aggregateSha256":AGGREGATE_SHA,"shardSha256":SHARD_SHA,
            "methodId":"GC-0050","methodSha256":METHOD_SHA,"groups":groups,"topics":topics,"questions":questions,
            "excluded":excluded,"unmappedSheets":["LGBTQ2"]}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root",type=Path,default=ROOT)
    parser.add_argument("--aggregate-shard",type=Path,required=True,help="Exact national GC-0043 00-01.csv.gz shard.")
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    data=build(args.root,args.aggregate_shard)
    content=(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n").encode()
    out=args.root/OUT
    if args.check:
        assert out.read_bytes()==content
    else:
        out.parent.mkdir(parents=True,exist_ok=True)
        out.write_bytes(content)
    print(f"{len(data['groups'])} groups, {len(data['excluded'])} excluded")
if __name__=="__main__": main()
