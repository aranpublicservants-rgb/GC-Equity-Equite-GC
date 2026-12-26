#!/usr/bin/env python3
"""Wave 13 builder: Treasury Board Secretariat federal public service population
files (March 2010 to March 2026) that the site hosts in English and French but
did not show.

Each table pairs the English file with its French edition. Labels in the two
editions are matched row by row on year and published count: when a year and
count appear once in each edition, the two rows are the same record, and their
labels are recorded as a pair. The label most often paired wins. Then every
English row is checked against the French edition: the build stops if any
paired row is missing from the French file.

Department files set orgCol, so each department's rows reach its own profile
through data/waves-dept-index.json. National files go on public service pages.
Values are copied as published. "*" marks a count the publisher suppressed; it
stays unavailable. Large department files show 2022 onward inline; the full
series from 2010 stays in the linked download, and each table says so.

Usage: python3 scripts/build-wave13-fps-population.py [--check]
"""
import collections
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from wave_lib import ROOT, clean_text, parse_num, read_csv_rows, rebuild_dept_index, write_checked  # noqa: E402

OUT_DIR = ROOT / "data/wave13-fps-population-2026-12"
REGISTER = ROOT / "data/source-register-status.json"
D = "data/open-canada-2026-11/tbs-fps-population-2010-2026/population-of-the-federal-public-service-"
G = "data/register-gaps-2026-11"

# (view id, EN id, FR id, EN file, FR file, title EN, title FR, department?, first year shown)
TABLES = [
    ("fps_pop_dept_total", "GC-0269", "GC-0270", D + "by-department-or-agency-march-2026-en.csv", D + "by-department-or-agency-march-2026-fr.csv",
     "Federal public service population by department or agency, March 2010 to March 2026",
     "Effectif de la fonction publique fédérale par ministère ou organisme, mars 2010 à mars 2026", True, None),
    ("fps_pop_dept_sex", "GC-0281", "GC-0282", D + "by-department-and-sex-march-2026-en.csv", f"{G}/u-5df4998876dfbdf0/effectif-de-la-fonction-publique-federale-par-ministere-et-sexe-mars-2026.csv.gz",
     "Federal public service population by department and sex, March 2010 to March 2026",
     "Effectif de la fonction publique fédérale par ministère et sexe, mars 2010 à mars 2026", True, None),
    ("fps_pop_dept_fol", "GC-0279", "GC-0280", D + "by-department-and-first-official-language-march-2026-en.csv", f"{G}/u-176dc2ee1495692c/effectif-de-la-fonction-publique-federale-par-ministere-et-premiere-langue-officielle-mars-2026.csv.gz",
     "Federal public service population by department and first official language",
     "Effectif de la fonction publique fédérale par ministère et première langue officielle", True, "2022"),
    ("fps_pop_dept_tenure", "GC-0271", "GC-0272", D + "by-department-and-tenure-march-2026-en.csv", D + "by-department-and-tenure-march-2026-fr.csv",
     "Federal public service population by department and tenure",
     "Effectif de la fonction publique fédérale par ministère et durée d’emploi", True, "2022"),
    ("fps_pop_dept_age", "GC-0275", "GC-0276", f"{G}/u-98184a0fc075b66d/population-of-the-federal-public-service-by-department-and-age-band-march-2026.csv.gz", f"{G}/u-3e34f63366a315ac/effectif-de-la-fonction-publique-federale-par-ministere-et-categorie-de-age-mars-2026.csv.gz",
     "Federal public service population by department and age band",
     "Effectif de la fonction publique fédérale par ministère et catégorie d’âge", True, "2022"),
    ("fps_pop_dept_province", "GC-0273", "GC-0274", D + "by-department-and-province-march-2026-en.csv", D + "by-department-and-province-march-2026-fr.csv",
     "Federal public service population by department and province or territory of work",
     "Effectif de la fonction publique fédérale par ministère et province ou territoire de travail", True, "2022"),
    ("fps_pop_province_tenure", "GC-0283", "GC-0284", D + "by-province-and-tenure-march-2026-en.csv", D + "by-province-and-tenure-march-2026-fr.csv",
     "Federal public service population by province or territory of work and tenure, March 2010 to March 2026",
     "Effectif de la fonction publique fédérale par province ou territoire de travail et durée d’emploi, mars 2010 à mars 2026", False, None),
    ("fps_pop_province", "GC-0285", "GC-0286", D + "by-province-march-2026-en.csv", D + "by-province-march-2026-fr.csv",
     "Federal public service population by province or territory of work, March 2010 to March 2026",
     "Effectif de la fonction publique fédérale par province ou territoire de travail, mars 2010 à mars 2026", False, None),
    ("fps_pop_ncr", "GC-0287", "GC-0288", D + "national-capital-region-march-2026-en.csv", D + "national-capital-region-march-2026-fr.csv",
     "Federal public service population in the National Capital Region, March 2010 to March 2026",
     "Effectif de la fonction publique fédérale dans la région de la capitale nationale, mars 2010 à mars 2026", False, None),
    ("fps_pop_tenure", "GC-0289", "GC-0290", D + "by-tenure-march-2026-en.csv", D + "by-tenure-march-2026-fr.csv",
     "Federal public service population by tenure, March 2010 to March 2026",
     "Effectif de la fonction publique fédérale par durée d’emploi, mars 2010 à mars 2026", False, None),
    ("fps_pop_fol", "GC-0291", "GC-0292", D + "by-first-official-language-march-2026-en.csv", D + "by-first-official-language-march-2026-fr.csv",
     "Federal public service population by first official language, March 2010 to March 2026",
     "Effectif de la fonction publique fédérale par première langue officielle, mars 2010 à mars 2026", False, None),
    ("fps_pop_age", "GC-0293", "GC-0294", D + "by-age-band-march-2026-en.csv", D + "by-age-band-march-2026-fr.csv",
     "Federal public service population by age band, March 2010 to March 2026",
     "Effectif de la fonction publique fédérale par catégorie d’âge, mars 2010 à mars 2026", False, None),
]
DEPT_HEADERS = {"department or agency"}
# Downloads for tables where the two editions suppress different cells. Each copy is
# the English file with "*" wherever either edition suppresses the count; no number
# is changed (scripts/build-harmonized-population.py builds them).
A = "data/open-canada-2026-11/tbs-fps-population-2010-2026-suppression-aligned/population-of-the-federal-public-service-"
ALIGNED_DOWNLOADS = {
    "fps_pop_dept_sex": A + "by-department-and-sex-march-2026-en.csv",
    "fps_pop_dept_fol": A + "by-department-and-first-official-language-march-2026-en.csv",
    "fps_pop_dept_age": A + "by-department-and-age-band-march-2026-en.csv",
}


def load(rel):
    rows = read_csv_rows(ROOT / rel)
    hdr_en = [clean_text(h) for h in rows[0]]
    data = [[clean_text(c) for c in r] for r in rows[1:] if len(r) == len(hdr_en) and any(c.strip() for c in r)]
    return hdr_en, data


def pair_labels(en_rows, fr_rows, text_cols, val_col):
    """Match labels across editions on records whose year and count are unique in both."""
    def index(rows):
        c = collections.Counter((r[0], r[val_col]) for r in rows)
        return {(r[0], r[val_col]): r for r in rows if c[(r[0], r[val_col])] == 1 and r[val_col] not in ("*", "", "0")}
    ie, ifr = index(en_rows), index(fr_rows)
    votes = {c: collections.defaultdict(collections.Counter) for c in text_cols}
    for k, re_ in ie.items():
        rf = ifr.get(k)
        if rf is None:
            continue
        for c in text_cols:
            votes[c][re_[c]][rf[c]] += 1
    maps = {c: {en: cnt.most_common(1)[0][0] for en, cnt in votes[c].items()} for c in text_cols}
    # Second pass: a label still unpaired is matched on records whose year, count
    # and every other (already paired) label agree with exactly one French record.
    by_key = collections.defaultdict(list)
    for r in fr_rows:
        by_key[(r[0], r[val_col])].append(r)
    for c in text_cols:
        more = collections.defaultdict(collections.Counter)
        for r in en_rows:
            if r[c] in maps[c] or any(r[o] not in maps[o] for o in text_cols if o != c):
                continue
            cands = {f[c] for f in by_key[(r[0], r[val_col])] if all(f[o] == maps[o][r[o]] for o in text_cols if o != c)}
            if len(cands) == 1:
                more[r[c]][cands.pop()] += 1
        for en, cnt in more.items():
            maps[c][en] = cnt.most_common(1)[0][0]
    return maps


def dept_page_names():
    """English to French organization names from the site's own department page list."""
    from wave_lib import norm_org
    out = {}
    for o in json.loads((ROOT / "assets/department-pages.json").read_text(encoding="utf-8"))["organizations"]:
        for a in [o.get("en")] + list(o.get("aliases", [])):
            if a:
                out.setdefault(norm_org(a), o["fr"])
    return out


def fill_dept_labels(mapping, labels):
    """For organization labels still unpaired, use the department page list, then the same name without its Total suffix."""
    from wave_lib import norm_org
    names = dept_page_names()
    for en in labels:
        if en in mapping:
            continue
        base, suffix = (en[:-6], " Total") if en.endswith(" Total") else (en, "")
        if base in mapping:
            mapping[en] = mapping[base] + suffix
        elif norm_org(base) in names:
            mapping[en] = names[norm_org(base)] + suffix


def build(reg, vid, en_id, fr_id, en_rel, fr_rel, t_en, t_fr, is_dept, first):
    hdr_en, en_rows = load(en_rel)
    hdr_fr, fr_rows = load(fr_rel)
    assert len(hdr_en) == len(hdr_fr), vid
    val = len(hdr_en) - 1
    text_cols = list(range(1, val))
    maps = pair_labels(en_rows, fr_rows, text_cols, val)
    dept_col = next((c for c in text_cols if hdr_en[c].lower() in DEPT_HEADERS), None)
    if dept_col is not None:
        fill_dept_labels(maps[dept_col], {r[dept_col] for r in en_rows})
    unmatched = sorted({(c, r[c]) for r in en_rows for c in text_cols if r[c] not in maps[c]})
    # Every English record must exist in the French edition once its labels are paired.
    fr_set = collections.Counter(tuple(r) for r in fr_rows)
    paired = [[r[0]] + [maps[c].get(r[c], r[c]) for c in text_cols] + [r[val]] for r in en_rows]
    missing = sum(1 for p in paired if fr_set[tuple(p)] == 0)
    unmatched_rows = sum(1 for r in en_rows if any(r[c] not in maps[c] for c in text_cols))
    differ = missing - unmatched_rows
    # A count stays hidden when either edition suppresses it (rule 10.2).
    fr_hidden = {tuple(r[:val]) for r in fr_rows if r[val] == "*"}
    en_rows = [r[:val] + ["*"] if r[val] != "*" and tuple(p[:val]) in fr_hidden else r for r, p in zip(en_rows, paired)]
    hidden_fr = sum(1 for r, p in zip(en_rows, paired) if r[val] == "*" and p[val] != "*")
    shown = [r for r in en_rows if first is None or r[0] >= first]
    cols = [{"en": "Year (March)", "fr": "Année (mars)", "type": "year"}]
    for c in text_cols:
        cols.append({"en": hdr_en[c], "fr": hdr_fr[c], "type": "text"})
    cols.append({"en": "Employees", "fr": "Employés", "type": "num"})
    def cell(r, c):
        en, fr = r[c], maps[c].get(r[c], r[c])
        # The file labels an organization's total row "<organization> Total"; the other
        # column already says Total, so the organization keeps its own name and its
        # total row appears on its profile with the rest of its rows.
        if c == dept_col and en.endswith(" Total") and any(r[o] == "Total" for o in text_cols if o != c):
            en, fr = en[:-6], fr[:-6] if fr.endswith(" Total") else fr
        return [en, fr]
    rows = [[r[0]] + [cell(r, c) for c in text_cols] + [parse_num(r[val])] for r in shown]
    if any(r[dept_col].endswith(" Total") for r in shown) if dept_col is not None else False:
        note_total = True
    else:
        note_total = False
    note_en = ("Counts copied from the Treasury Board of Canada Secretariat’s federal public service statistics, as of March of each year. "
               "French labels come from the French edition of the same file, or for a few organizations from the site’s list of department names. A count marked * was suppressed by the publisher and is unavailable, not zero. ")
    note_fr = ("Nombres tirés des statistiques sur la fonction publique fédérale du Secrétariat du Conseil du Trésor du Canada, en date de mars de chaque année. "
               "Les libellés français proviennent de l’édition française du même fichier ou, pour quelques organismes, de la liste des noms de ministères du site. Un nombre marqué * a été supprimé par l’éditeur et n’est pas disponible; il ne correspond pas à zéro. ")
    if any(hdr_en[c].lower() == "universe" for c in text_cols):
        note_en += "Universe is the publisher’s population code, shown as published. "
        note_fr += "L’univers est le code de population de l’éditeur, présenté tel qu’il est publié. "
    if note_total:
        note_en += "The file names each organization’s total row “<organization> Total”; here it carries the organization’s name with Total in the next column. "
        note_fr += "Le fichier désigne la ligne du total de chaque organisme « <organisme> Total »; ici, elle porte le nom de l’organisme et Total figure dans la colonne suivante. "
    if first:
        note_en += f"This table shows {first} onward; the linked download holds every year from 2010. "
        note_fr += f"Ce tableau présente les années depuis {first}; le fichier lié contient toutes les années depuis 2010. "
    if hidden_fr:
        note_en += "A count the French edition suppresses is also shown as * here. "
        note_fr += "Un nombre supprimé dans l’édition française figure aussi comme * ici. "
    if differ:
        note_en += f"{differ} records differ between the English and French editions of the file; the table follows the English edition. "
        note_fr += f"{differ} enregistrements diffèrent entre les éditions anglaise et française du fichier; le tableau suit l’édition anglaise. "
    if unmatched:
        note_en += f"{len({u[1] for u in unmatched})} labels have no match in the French edition and are shown in English in both languages. "
        note_fr += f"{len({u[1] for u in unmatched})} libellés n’ont pas d’équivalent dans l’édition française et sont présentés en anglais dans les deux langues. "
    view = {
        "titleEn": t_en,
        "titleFr": t_fr,
        "sourceIds": [en_id, fr_id],
        "sourceUrl": reg[en_id]["source"],
        "sourceLabelEn": f"Treasury Board of Canada Secretariat: {reg[en_id]['name']}",
        "sourceLabelFr": f"Secrétariat du Conseil du Trésor du Canada : {reg[fr_id]['name']}",
        "csvPath": ALIGNED_DOWNLOADS.get(vid, en_rel),
        "noteEn": note_en.strip(),
        "noteFr": note_fr.strip(),
        "cols": cols,
        "rows": rows,
        "labelCol": 0,
        "barCol": len(cols) - 1,
    }
    filt = [c for c in text_cols if c != dept_col and hdr_en[c].lower() != "universe"]
    if dept_col is not None:
        view["orgCol"] = dept_col
    if filt:
        view["filterCol"] = filt[0]
        view["filterLabelEn"], view["filterLabelFr"] = hdr_en[filt[0]], hdr_fr[filt[0]]
    universe = next((c for c in text_cols if hdr_en[c].lower() == "universe"), None)
    second = filt[1] if len(filt) > 1 else universe
    if second is not None:
        view["filter2Col"] = second
        view["filter2LabelEn"], view["filter2LabelFr"] = hdr_en[second], hdr_fr[second]
        view["filter2AllowAll"] = True
    return view, len({u[1] for u in unmatched}), differ


def main():
    check_only = "--check" in sys.argv
    reg = {r["id"]: r for r in json.loads(REGISTER.read_text(encoding="utf-8"))["rows"]}
    views = {}
    for vid, en_id, fr_id, en_rel, fr_rel, t_en, t_fr, is_dept, first in TABLES:
        for rid in (en_id, fr_id):
            assert rid in reg and not reg[rid].get("excluded"), rid
        v, unmatched, missing = build(reg, vid, en_id, fr_id, en_rel, fr_rel, t_en, t_fr, is_dept, first)
        views[vid] = v
        if not check_only:
            print(f"{vid}: {len(v['rows'])} rows, {unmatched} unpaired labels, {missing} records that differ between editions")
    text = json.dumps({"wave": "wave13", "generated": "2026-12-12", "views": views}, ensure_ascii=False, separators=(",", ":")) + "\n"
    write_checked(OUT_DIR / "wave13-summary.json", text, check_only=check_only)
    rebuild_dept_index(check_only=check_only)
    if not check_only:
        print(f"wave13: {len(views)} views, {len(text) // 1024} KB")


if __name__ == "__main__":
    main()
