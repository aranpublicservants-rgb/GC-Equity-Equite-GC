#!/usr/bin/env python3
"""Write ISC 2021 Staffing and Non-Partisanship Survey group extracts from the retained ISC source files.
Values are copied as published; blank published cells stay blank with status 'Not published'."""
import csv, gzip, io
from pathlib import Path
root = Path(__file__).resolve().parent.parent
q = {}
for r in csv.DictReader(open(root/'data/open-canada-2026-11/snps-2021/snps-2021-list-of-questions.csv', encoding='utf-8-sig')):
    q[r['question'].lower()] = r
jobs = [
  ('isc/data/source-f5061dc91470.csv.gz', 'isc/racialized-employees/isc-snps-2021-visible-minorities.csv', 'VISMINFL'),
  ('isc/data/source-d42ff91ccded.csv.gz', 'isc/employees-with-disabilities/isc-snps-2021-disability.csv', 'ddis_fl'),
]
head = ['Question code / Code de question','Question wording (EN)','Libellé de la question (FR)','Group (EN)','Groupe (FR)','Response (EN)','Réponse (FR)','Weighted share (0-1) / Part pondérée (0-1)','Weighted number / Nombre pondéré','Status / Statut']
for src, out, g in jobs:
    rows = list(csv.DictReader(io.TextIOWrapper(gzip.open(root/src), encoding='utf-8-sig')))
    with open(root/out, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f, lineterminator='\r\n'); w.writerow(head)
        for r in rows:
            d = q.get(r['question'].lower())
            if not d: raise SystemExit('no wording for ' + r['question'])
            share, num = r['shr_w_resp'].strip(), r['total_w_resp'].strip()
            w.writerow([r['question'].upper(), d['Question_E'], d['Question_F'], r[g+'_e'], r[g+'_f'], r['question_value_e'], r['question_value_f'], share, num, 'Published / Publié' if share else 'Not published / Non publié'])
    print(out, len(rows))
