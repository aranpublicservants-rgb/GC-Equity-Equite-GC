#!/usr/bin/env python3
"""Pure-stdlib helpers for reproducible Waves 2 to 6 dataset extraction and verification."""
import csv
import gzip
import io
import json
import re
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NS_XL = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
NS_REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
NS_W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
NS_A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"

SUPPRESSED_TOKENS = {
    "", "x", "X", "*", "..", "...", "n/a", "N/A", "S", "s", "-", "--",
    "—", "–", "-1", "9999", "9999.0", "#VALUE!", "#N/A", "#DIV/0!", "#REF!",
    "Suppressed", "Supprimé", "Not available", "Non disponible",
    "Not applicable", "Sans objet", "F", "E"
}


def clean_text(s):
    if s is None:
        return ""
    s = str(s).replace("\u2014", " - ").replace("\u2013", "-").replace("\xa0", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def norm_org(s):
    s = unicodedata.normalize("NFD", str(s or ""))
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]", "", s.lower())


def parse_num(val, scale_100=False):
    if val is None:
        return None
    s = str(val).strip()
    if s in SUPPRESSED_TOKENS:
        return None
    s = s.replace(",", "").replace("%", "").replace("$", "").replace("\xa0", "").replace(" ", "")
    if not s or s in SUPPRESSED_TOKENS:
        return None
    try:
        n = float(s)
    except ValueError:
        return None
    if scale_100 and abs(n) <= 1.0001:
        n = n * 100.0
    r = round(n, 2)
    return int(r) if r == int(r) else r


def read_text_file(path, prefer_cp1252=False):
    p = Path(path)
    raw = gzip.open(p, "rb").read() if p.suffix == ".gz" else p.read_bytes()
    if not prefer_cp1252:
        try:
            return raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            pass
    return raw.decode("cp1252", errors="replace")


def read_csv_rows(path, prefer_cp1252=False, delimiter=None):
    txt = read_text_file(path, prefer_cp1252=prefer_cp1252)
    if delimiter is None:
        first_line = txt.splitlines()[0] if txt else ""
        delimiter = ";" if first_line.count(";") > first_line.count(",") else ","
    return list(csv.reader(io.StringIO(txt), delimiter=delimiter))


def read_csv_dicts(path, prefer_cp1252=False):
    txt = read_text_file(path, prefer_cp1252=prefer_cp1252)
    return list(csv.DictReader(io.StringIO(txt)))


def _col_idx(cell_ref):
    letters = "".join(ch for ch in cell_ref if ch.isalpha()).upper()
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return max(0, idx - 1)


def read_xlsx(path):
    """Return ordered dict {sheet_name: list[list[str]]} preserving exact sparse columns."""
    p = Path(path)
    raw = gzip.open(p, "rb").read() if p.suffix == ".gz" else p.read_bytes()
    out = {}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rmap = {rel.attrib["Id"]: rel.attrib["Target"] for rel in rels}
        ss = []
        if "xl/sharedStrings.xml" in z.namelist():
            sroot = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in sroot.findall(f"{NS_XL}si"):
                ss.append("".join(t.text or "" for t in si.iter(f"{NS_XL}t")))
        for sh in wb.findall(f".//{NS_XL}sheet"):
            name = sh.attrib["name"]
            rid = sh.attrib[f"{NS_REL}id"]
            target = rmap[rid].lstrip("/")
            if not target.startswith("xl/"):
                target = "xl/" + target
            if target not in z.namelist():
                continue
            root = ET.fromstring(z.read(target))
            rows = []
            for r in root.findall(f".//{NS_XL}row"):
                row_map = {}
                max_c = -1
                seq_c = 0
                for c in r.findall(f"{NS_XL}c"):
                    ref = c.attrib.get("r", "")
                    ci = _col_idx(ref) if ref else seq_c
                    seq_c = ci + 1
                    t = c.attrib.get("t")
                    v = c.find(f"{NS_XL}v")
                    if v is None:
                        is_el = c.find(f"{NS_XL}is")
                        val = "".join(x.text or "" for x in is_el.iter()) if is_el is not None else ""
                    elif t == "s":
                        val = ss[int(v.text)] if v.text and v.text.isdigit() else ""
                    else:
                        val = v.text or ""
                    row_map[ci] = val
                    if ci > max_c:
                        max_c = ci
                if max_c >= 0:
                    rows.append([row_map.get(i, "") for i in range(max_c + 1)])
            out[name] = rows
    return out


def read_docx_tables(path):
    """Extract all tables from a .docx or .docx.gz as list[list[list[str]]]."""
    p = Path(path)
    raw = gzip.open(p, "rb").read() if p.suffix == ".gz" else p.read_bytes()
    tables = []
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        root = ET.fromstring(z.read("word/document.xml"))
        for tbl in root.findall(f".//{NS_W}tbl"):
            trows = []
            for tr in tbl.findall(f"./{NS_W}tr"):
                cells = []
                for tc in tr.findall(f"./{NS_W}tc"):
                    txt = "".join(t.text or "" for t in tc.iter(f"{NS_W}t"))
                    cells.append(clean_text(txt))
                if any(cells):
                    trows.append(cells)
            if trows:
                tables.append(trows)
    return tables


def read_docx_paragraphs(path):
    p = Path(path)
    raw = gzip.open(p, "rb").read() if p.suffix == ".gz" else p.read_bytes()
    out = []
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        root = ET.fromstring(z.read("word/document.xml"))
        for para in root.findall(f".//{NS_W}p"):
            txt = clean_text("".join(t.text or "" for t in para.iter(f"{NS_W}t")))
            if txt:
                out.append(txt)
    return out


def write_checked(path, content_str, check_only=False):
    assert "\u2014" not in content_str, f"Em dash found in {path}"
    assert "\ufffd" not in content_str, f"Replacement char U+FFFD found in {path}"
    p = Path(path)
    if check_only:
        if not p.exists():
            raise SystemExit(f"MISSING generated file: {p}")
        actual = p.read_text(encoding="utf-8")
        if actual != content_str:
            raise SystemExit(f"OUT OF DATE generated file: {p}")
        return
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content_str, encoding="utf-8", newline="")


def format_csv(headers, rows):
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow([clean_text(h) for h in headers])
    for r in rows:
        w.writerow(["" if v is None else clean_text(v) if isinstance(v, str) else v for v in r])
    return buf.getvalue()


def rebuild_dept_index(check_only=False):
    """Scan all wave*-summary.json files and write data/waves-dept-index.json."""
    wave_files = {
        "wave2": ROOT / "data/wave2-pses-2026-12/wave2-summary.json",
        "wave3": ROOT / "data/wave3-psc-staffing-2026-12/wave3-summary.json",
        "wave4": ROOT / "data/wave4-tbs-employers-2026-12/wave4-summary.json",
        "wave5": ROOT / "data/wave5-silos-fte-2026-12/wave5-summary.json",
        "wave6": ROOT / "data/wave6-historical-2026-12/wave6-summary.json",
        "pses2022ee": ROOT / "data/pses-2022-23-equity-2026-12/pses-2022-23-equity-summary.json",
        "wave7": ROOT / "data/wave7-pdfs-html-2026-12/wave7-summary.json",
        "wave8": ROOT / "data/wave8-pses-data-2026-12/wave8-summary.json",
    }
    # Summaries registered in data/view-summaries.json reach department profiles too.
    registry = ROOT / "data/view-summaries.json"
    if registry.exists():
        for wkey, rel in json.loads(registry.read_text(encoding="utf-8")).get("summaries", {}).items():
            wave_files.setdefault(wkey, ROOT / rel)
    orgs = {}
    for wkey, fpath in wave_files.items():
        if not fpath.exists():
            continue
        data = json.loads(fpath.read_text(encoding="utf-8"))
        for vid, view in data.get("views", {}).items():
            oc = view.get("orgCol")
            if oc is None:
                continue
            seen_in_view = set()
            for r in view.get("rows", []):
                if oc >= len(r):
                    continue
                cell = r[oc]
                cands = cell if isinstance(cell, list) else [cell]
                for c in cands:
                    nk = norm_org(c)
                    if nk and nk not in seen_in_view:
                        seen_in_view.add(nk)
                        orgs.setdefault(nk, []).append([wkey, vid])
    out = {
        "generated": "2026-12-07",
        "orgs": {k: sorted(v) for k, v in sorted(orgs.items())},
    }
    write_checked(
        ROOT / "data/waves-dept-index.json",
        json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n",
        check_only=check_only,
    )


# PSES 2011: for the harassment and discrimination questions below, answer 1 is
# "Never" (Statistics Canada 2011 questionnaire; pses2011-supporting-documentation.xls,
# "Pos-Neg Specs": POSITIVE = 1, NEGATIVE = 2,3). The published POSITIVE value is
# therefore the share who answered "Never". Without saying so, a result such as
# 71% beside "have you been the victim of harassment?" reads backwards.
PSES_2011_NEVER_CODES = frozenset(
    ["H_Q59"] + [f"H_Q60{c}" for c in "abcdef"]
    + ["J_Q66"] + [f"J_Q67{c}" for c in "abcdef"]
    + [f"J_Q68{c}" for c in "abcdefghijk"]
)
PSES_2011_NEVER_EN = "% who answered \u201cNever\u201d"
PSES_2011_NEVER_FR = "% ayant r\u00e9pondu \u00ab\u00a0Jamais\u00a0\u00bb"


def pses_2011_question_labels(code, title_en, title_fr, limit=None):
    """Return (en, fr) question labels; Never-coded 2011 questions say what the result counts."""
    te = title_en if limit is None else title_en[:limit]
    tf = title_fr if limit is None else title_fr[:limit]
    if code in PSES_2011_NEVER_CODES:
        return (f"{code} ({PSES_2011_NEVER_EN}): {te}", f"{code} ({PSES_2011_NEVER_FR})\u00a0: {tf}")
    return (f"{code}: {te}", f"{code} : {tf}")


def pses_2011_full_titles(code, title_en, title_fr):
    """Full CSV titles: published wording, prefixed with what the result counts when Never-coded."""
    if code in PSES_2011_NEVER_CODES:
        return (f"[Result: {PSES_2011_NEVER_EN}] {title_en}", f"[R\u00e9sultat\u00a0: {PSES_2011_NEVER_FR}] {title_fr}")
    return (title_en, title_fr)


# PSES 2017: questions whose published POSITIVE value counts an answer that a
# reader would not assume from the question text. Coding and answer labels are
# from pses2017-supporting-documentation.xlsx ("POSITIVE_NEUTRAL_NEGATIVE_AGREE"
# and "RESPONSE OPTIONS DE RÉPONSES"): G_Q63 and I_Q75 POSITIVE = 2 (No);
# J_Q83a-r POSITIVE = 1,2 (Not at all, To a small extent); J_Q84 POSITIVE = 1,2
# (Very low, Low).
_NO = ("% who answered \u201cNo\u201d", "% ayant r\u00e9pondu \u00ab\u00a0Non\u00a0\u00bb")
_STRESS = ("% who answered \u201cNot at all\u201d or \u201cTo a small extent\u201d",
           "% ayant r\u00e9pondu \u00ab\u00a0Aucunement\u00a0\u00bb ou \u00ab\u00a0Dans une faible mesure\u00a0\u00bb")
_LOW = ("% who answered \u201cVery low\u201d or \u201cLow\u201d",
        "% ayant r\u00e9pondu \u00ab\u00a0Tr\u00e8s faible\u00a0\u00bb ou \u00ab\u00a0Faible\u00a0\u00bb")
PSES_2017_MEASURES = {"G_Q63": _NO, "I_Q75": _NO, "J_Q84": _LOW}
PSES_2017_MEASURES.update({f"J_Q83{c}": _STRESS for c in "abcdefghijklmnopqr"})


def pses_2017_question_labels(code, title_en, title_fr, limit=None):
    """Return (en, fr) question labels; listed 2017 questions say what the result counts."""
    te = title_en if limit is None else title_en[:limit]
    tf = title_fr if limit is None else title_fr[:limit]
    m = PSES_2017_MEASURES.get(code)
    if m:
        return (f"{code} ({m[0]}): {te}", f"{code} ({m[1]})\u00a0: {tf}")
    return (f"{code}: {te}", f"{code} : {tf}")


def pses_2017_full_titles(code, title_en, title_fr):
    """Full CSV titles: published wording, prefixed with what the result counts when listed."""
    m = PSES_2017_MEASURES.get(code)
    if m:
        return (f"[Result: {m[0]}] {title_en}", f"[R\u00e9sultat\u00a0: {m[1]}] {title_fr}")
    return (title_en, title_fr)
