#!/usr/bin/env python3
"""Build the 2019 PSES historic reader using exact GC-0040 published cells."""
import argparse
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path
import re

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
BOOK = "data/open-canada-2026-11/pses-2019/pses2019-diversity-inclusion-tables.xlsx"
DICT = "data/open-canada-2026-11/pses-supporting-documentation/pses2019-supporting-documentation.xlsx"
OUT = "data/pses-history/pses-2019-equity-results.json"
PIN = "d93a783492b8bd2f874b73244ce29f460f9e474c2ca3ba163fb6d627de98ecf9"
DICTIONARY_PIN = "6a69b6eccb62d309a1e09e9ed8b63c00ed2322a1943456aad377620eeaf9fb3b"
QUESTION = re.compile(r"^Question ([0-9]+[a-z]?)\.")
SOURCE = "GC-0040"
LABEL_OVERRIDE = {
    "Métis": ["Métis", "Métis"], "Inuit": ["Inuit", "Inuit"],
    "LGBTQ2": ["Sexual orientation group (2019 survey definition)", "Groupe d’orientation sexuelle (définition du sondage de 2019)"],
}
TOPICS = [
    "Employee Engagement", "Senior Management", "Workplace Well-Being",
    "Empowerment", "Career Development", "Harassment", "Discrimination", "Diversity and Inclusion",
]

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

def norm(s):
    return " ".join(s.split())

def code(m):
    return "Q" + m.group(1).zfill(2) if m.group(1).isdigit() else "Q" + m.group(1)

def build(root):
    assert digest(root / BOOK) == PIN, "Unexpected GC-0040 publisher workbook"
    assert digest(root / DICT) == DICTIONARY_PIN, "Unexpected 2019 response documentation"
    doc = load_workbook(root / DICT, data_only=True, read_only=True)
    options = {row[0]: row for row in doc["RESPONSE OPTIONS DE RÉPONSES"].values}
    agrees = {row[0]: row[6] for row in doc["POSITIVE_NEUTRAL_NEGATIVE_AGREE"].values}
    workbook = load_workbook(root / BOOK, data_only=True, read_only=True)
    groups, questions, topics = [], {}, []
    for name in workbook.sheetnames[1:]:
        sheet = workbook[name]
        rows = list(sheet.values)
        assert rows[1][2] == "Agree /D'accord"
        raw_label = norm(rows[0][2])
        labels = LABEL_OVERRIDE.get(name) or [norm(x) for x in raw_label.split(" / ", 1)]
        assert len(labels) == 2
        group_rows = []
        topic_cursor = -1
        for line, r in enumerate(rows[2:], 3):
            if not (match := QUESTION.match(r[0])):
                topic_cursor += 1
                assert norm(r[0]) == TOPICS[topic_cursor] and r[2] is None
                topic = [norm(r[0]), norm(r[1])]
                if len(topics) <= topic_cursor:
                    topics.append(topic)
                else:
                    assert topics[topic_cursor] == topic
                continue
            key = code(match)
            en, fr = norm(r[0]), norm(r[1])
            if key not in questions:
                a = agrees[key]
                if a == "Option selected":
                    assert re.fullmatch(r"Q(?:60|68)[a-z]", key)
                    labels_en = "Selected this option"
                    labels_fr = "Cette option a été sélectionnée"
                else:
                    ix = [int(i) for i in str(a).split(",")]
                    assert all(1 <= i <= 5 for i in ix)
                    labels_en = " / ".join(norm(options[key][i]) for i in ix)
                    labels_fr = " / ".join(norm(options[key][7+i]) for i in ix)
                questions[key] = [en, fr, labels_en, labels_fr, topic_cursor]
            else:
                assert questions[key][4] == topic_cursor
                assert questions[key][:2] == [en, fr] or key == "Q75"
            v = r[2]
            if v is not None:
                assert type(v) in (float, int) and 0 <= v <= 1
                fraction = Decimal(str(v)) * 100
                assert fraction == fraction.to_integral_value(), (name, line, v)
                v = int(fraction)
            group_rows.append([key,v,f"C{line}"])
        assert len(group_rows) == 53 and len({g[0] for g in group_rows}) == 53
        groups.append({"sheet": name, "sourceLabel": raw_label, "label": labels, "results": group_rows})
    values = [item[1] for g in groups for item in g["results"]]
    assert (len(groups),len(questions),len(topics),len(values),values.count(None),values.count(0)) == (25,53,8,1325,45,18)
    return {"cycle":2019,"sourceId":SOURCE,"sourceSha256":PIN,"sourcePath":BOOK,
            "dictionaryId":"GC-0039","dictionarySha256":DICTIONARY_PIN,
            "topics":topics,"questions":questions,"groups":groups}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root", default=ROOT, type=Path)
    p.add_argument("--check", action="store_true")
    args=p.parse_args()
    blob=(json.dumps(build(args.root),ensure_ascii=False,separators=(",",":"))+"\n").encode("utf-8")
    out=args.root / OUT
    if args.check:
        if not out.is_file() or blob != out.read_bytes():
            raise SystemExit("Regenerate the 2019 PSES historical reader payload.")
    else:
        out.parent.mkdir(parents=True,exist_ok=True)
        out.write_bytes(blob)
    print("25 groups × 53 questions: 1,280 published percentages, including 18 zeros; 45 suppressed.")

if __name__ == "__main__":
    main()
