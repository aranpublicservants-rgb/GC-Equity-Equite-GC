#!/usr/bin/env python3
"""Build the shared converging-evidence index used by assets/gc-converging-evidence.js.

The index lets a visitor choose one organization, one employment equity group and one
period, then read the matching published rows from several source families side by side:
Treasury Board representation, PSES 2022-23 and 2024, and Public Service Commission
staffing data. It is a derived lookup over files already in this repository. It adds no
new source, copies values exactly as they appear in those files and keeps blank values
blank. Each section keeps its own register IDs, population, period and measure labels.

Inputs (all existing reviewed repository derivatives):
  data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv
  data/wave4-tbs-employers-2026-12/tbs-executives-levels-region-fol-wfa.csv
  data/pses-2022-23-equity-2026-12/pses-2022-23-ee-subgroups-by-department.csv
  data/pses-2022-23-equity-2026-12/pses-2022-23-ee-subgroups-fps.csv
  data/wave5-silos-fte-2026-12/dta-intersectional-by-department-cross-placed.csv
  data/wave2-pses-2026-12/pses-2024-hrinfo-org-size-mandate-exec.csv
  data/wave2-pses-2026-12/pses-2019-2024-departmental-trends.csv
  data/wave3-psc-staffing-2026-12/psc-dashboard-inflow-outflow-reappointments-ads.csv
  data/wave2-pses-2026-12/wave2-summary.json (pses2024_ee_intersectional, with its reader hold)
  data/wave3-psc-staffing-2026-12/wave3-summary.json (psc_ar4_equity_funnel)
  data/wave8-pses-data-2026-12/wave8-summary.json (snps_2023_vs_2025_subgroups)
  data/wave5-silos-fte-2026-12/wave5-summary.json (racialized_exec_subgroups)
  assets/department-pages.json (canonical organization registry)

Outputs:
  data/converging-evidence/index.json
  data/converging-evidence/org/<registry-id>.json and public-service.json

Run: python3 scripts/build-converging-evidence.py [--check]
--check rebuilds in memory and fails if the committed files differ.
"""
from __future__ import annotations

import csv
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "converging-evidence"

TBS_REP = "data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv"
TBS_EX = "data/wave4-tbs-employers-2026-12/tbs-executives-levels-region-fol-wfa.csv"
PSES22_ORG = "data/pses-2022-23-equity-2026-12/pses-2022-23-ee-subgroups-by-department.csv"
PSES22_FPS = "data/pses-2022-23-equity-2026-12/pses-2022-23-ee-subgroups-fps.csv"
DTA = "data/wave5-silos-fte-2026-12/dta-intersectional-by-department-cross-placed.csv"
HRINFO = "data/wave2-pses-2026-12/pses-2024-hrinfo-org-size-mandate-exec.csv"
TRENDS = "data/wave2-pses-2026-12/pses-2019-2024-departmental-trends.csv"
PSC_FLOWS = "data/wave3-psc-staffing-2026-12/psc-dashboard-inflow-outflow-reappointments-ads.csv"
WAVE2 = "data/wave2-pses-2026-12/wave2-summary.json"
WAVE3 = "data/wave3-psc-staffing-2026-12/wave3-summary.json"
WAVE5 = "data/wave5-silos-fte-2026-12/wave5-summary.json"
WAVE8 = "data/wave8-pses-data-2026-12/wave8-summary.json"
REGISTRY = "assets/department-pages.json"

PUBLIC_SERVICE = "public-service"

# Exact source labels that name the whole public service in each file. Each keeps its own
# population; the reader labels them separately and never treats them as interchangeable.
PUBLIC_SERVICE_LABELS = {
    TBS_REP: {"Public Service", "Total"},
    DTA: {"Public Service"},
    HRINFO: {"Federal Public Service"},
    TRENDS: {"Public Service"},
    PSC_FLOWS: {"Public Service - Total"},
}

# Source names that differ from every registry alias. Each was checked by hand against the
# registry entry named here; anything not listed and not matched is reported as unplaced.
EXTRA_ALIASES = {
    "Natural Sciences and Engineering Research Council": "natural-sciences-and-engineering-research-council-of-canada",
    "Office of the Governor General’s Secretary": "office-of-the-secretary-to-the-governor-general",
    "Royal Canadian Mounted Police (RCMP)": "rcmp",
}

# Aggregates that are neither one organization nor the whole public service.
NOT_AN_ORGANIZATION = {
    "Micro-organizations combined",
    "Statistical Survey Operations",
    "Public Service - Average",
    "Large - Average",
    "Medium - Average",
    "Small - Average",
    "Micro - Average",
}

# Employment equity groups offered by the selector. Each source keeps its own published
# labels; "main" labels are shown by default and "more" labels (subgroups and published
# intersections) when the visitor asks for them. Labels must match the source exactly.
GROUPS = [
    {
        "key": "women",
        "en": "Women",
        "fr": "Femmes",
        "tbs": ["Women"],
        "tbsEx": 0,
        "pses22": {"main": ["Woman"], "more": ["Person with Disability, Women", "Indigenous person, Women", "Racialized group, Women", "Executives, Women", "Non-Person with Disability, Women", "Non-Indigenous, Women", "Non-Racialized Women", "Non-Executives, Women"], "ref": ["Man"]},
        "dta": {"main": ["Woman"], "more": ["Racialized, Woman", "Non-racialized, Woman"]},
        "pses24": {"main": ["Woman"], "more": ["Person with a disability, Woman", "Indigenous, Woman", "Racialized, Woman", "Executives, Woman"]},
        "ar4": ["Women"],
        "snps": [],
        "rex": [],
    },
    {
        "key": "indigenous",
        "en": "Indigenous employees",
        "fr": "Personnel autochtone",
        "tbs": ["Indigenous peoples"],
        "tbsEx": 1,
        "pses22": {"main": ["First Nation Employees", "Inuk (Inuit) employees", "Métis employees"], "more": ["Indigenous person, Women", "Indigenous person, Executives", "Non-Indigenous, Women", "Non-Indigenous person, Executives"], "ref": []},
        "dta": {"main": [], "more": []},
        "pses24": {"main": ["Indigenous"], "more": ["First Nation", "Inuk (Inuit)", "Métis", "Indigenous, Woman", "Indigenous, Executives"]},
        "ar4": ["Indigenous peoples"],
        "snps": [],
        "rex": [],
    },
    {
        "key": "disability",
        "en": "Persons with disabilities",
        "fr": "Personnes en situation de handicap",
        "tbs": ["Persons with disabilities"],
        "tbsEx": 2,
        "pses22": {"main": ["Persons with a seeing disability", "Persons with a hearing disability", "Persons with a speech disability", "Persons with a mobility disability", "Persons with challenges with flexibility or dexterity", "Persons with a mental health condition", "Persons with a sensory or environmental disability", "Persons with a chronic health condition or pain disability", "Persons with a cognitive disability", "Persons with an intellectual disability", "Persons with another disability"], "more": ["Person with Disability, Women", "Person with Disability, Executives", "Non-Person with Disability, Women", "Non-Person with Disability, Executives"], "ref": []},
        "dta": {"main": [], "more": []},
        "pses24": {"main": ["Person with a disability"], "more": ["Person with a seeing disability", "Person with a hearing disability", "Person with a speech or communication disability", "Person with a mobility disability", "Person with a flexibility disability", "Person with a dexterity disability", "Person with a mental health-related disability", "Person with a sensory or environmental disability", "Person with a chronic health condition", "Person with a pain-related disability", "Person with a cognitive disability", "Person with a learning disability", "Person with a memory disability", "Person with a developmental disability", "Person with a disability n.i.e.", "Person with a disability, Woman", "Person with a disability, Executives"]},
        "ar4": ["Persons with disabilities"],
        "snps": {"dimension": "Type of disability"},
        "rex": [],
    },
    {
        "key": "racialized",
        "en": "Racialized employees",
        "fr": "Personnel racisé",
        "tbs": ["Members of visible minorities"],
        "tbsEx": 3,
        "pses22": {"main": ["Racialized"], "more": ["Black employees", "East/Southeast Asian employees", "Latino/Latina/Latinx employees", "Middle Eastern employees", "South Asian employees", "Other racialized group employees", "Multiple racialized group employees", "Racialized group, Women", "Racialized group, Executives", "Non-Racialized Women", "Non-Racialized group, Executives", "White"], "ref": []},
        "dta": {"main": ["Racialized"], "more": ["Non-racialized", "Racialized, Woman", "Non-racialized, Woman", "Black", "Not Black"]},
        "pses24": {"main": ["Racialized"], "more": ["Black", "East Asian", "Southeast Asian", "Latin American", "Arab", "South Asian", "West Asian", "Another racial group", "White", "Racialized, Woman", "Racialized, Executives"]},
        "ar4": ["Members of visible minorities"],
        "snps": {"dimension": "Visible minority subgroup"},
        "rex": ["Black", "Chinese", "Filipino", "Japanese", "Korean", "Non-White Latin American", "Non-White West Asian, North African or Arab", "Other visible minority groups", "Person of mixed origin", "South Asian / East Indian", "Southeast Asian", "Total"],
    },
    {
        "key": "black",
        "en": "Black employees",
        "fr": "Personnel noir",
        "tbs": ["Black employees"],
        "tbsEx": None,
        "pses22": {"main": ["Black employees"], "more": [], "ref": []},
        "dta": {"main": ["Black"], "more": ["Not Black"]},
        "pses24": {"main": ["Black"], "more": []},
        "ar4": [],
        "snps": {"dimension": "Visible minority subgroup", "labels": ["Black"]},
        "rex": ["Black", "Black executives (EX-01)", "Black executives (EX-02)", "Black executives (EX-03)", "Black executives (EX-04)", "Black executives (EX-05)", "Black executives (Executives)"],
    },
    {
        "key": "asian",
        "en": "Asian employees",
        "fr": "Personnel asiatique",
        "tbs": [],
        "tbsEx": None,
        "pses22": {"main": ["East/Southeast Asian employees", "South Asian employees"], "more": [], "ref": []},
        "dta": {"main": [], "more": []},
        "pses24": {"main": ["East Asian", "Southeast Asian", "South Asian", "West Asian"], "more": []},
        "ar4": [],
        "snps": {"dimension": "Visible minority subgroup", "labels": ["Chinese", "Filipino", "Japanese", "Korean", "South Asian", "Southeast Asian", "West Asian"]},
        "rex": ["Chinese", "Filipino", "Japanese", "Korean", "South Asian / East Indian", "Southeast Asian", "Non-White West Asian, North African or Arab"],
    },
    {
        "key": "2slgbtqia",
        "en": "2SLGBTQIA+ employees",
        "fr": "Personnel 2ELGBTQIA+",
        "tbs": [],
        "tbsEx": None,
        "pses22": {"main": ["Two-spirit employees", "Lesbian employees", "Gay employees", "Bisexual employees", "Transgender employees", "Queer employees", "Questioning employees", "Asexual employees", "Intersex employees"], "more": [], "ref": []},
        "dta": {"main": [], "more": []},
        "pses24": {"main": ["2SLGBTQIA+"], "more": ["Lesbian", "Gay", "Bisexual", "Asexual", "Pansexual", "Two-Spirit", "Transgender", "Queer", "Questioning", "Intersex", "Another sexual orientation", "Another identity"]},
        "ar4": [],
        "snps": [],
        "rex": [],
    },
]


def nm(value: str) -> str:
    value = unicodedata.normalize("NFD", str(value or ""))
    value = "".join(ch for ch in value if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]", "", value.lower())


def read_csv(rel: str) -> list[dict]:
    with (ROOT / rel).open(encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))


def load_json(rel: str):
    return json.loads((ROOT / rel).read_text(encoding="utf-8"))


def num(value):
    """Return the published number unchanged in value, or None for a blank cell."""
    value = (value or "").strip()
    if value == "":
        return None
    try:
        parsed = float(value)
    except ValueError:
        return value
    return int(parsed) if parsed.is_integer() and "." not in value else parsed


def bi(cell):
    if isinstance(cell, list):
        return [cell[0], cell[1] if len(cell) > 1 else cell[0]]
    return [cell, cell]


class Resolver:
    def __init__(self):
        registry = load_json(REGISTRY)
        self.orgs = {o["id"]: o for o in registry["organizations"]}
        self.by_alias: dict[str, set[str]] = defaultdict(set)
        for org in registry["organizations"]:
            for alias in [org["en"], org["fr"], *org.get("aliases", [])]:
                self.by_alias[nm(alias)].add(org["id"])
        for alias, org_id in EXTRA_ALIASES.items():
            if org_id not in self.orgs:
                raise SystemExit(f"Extra alias target {org_id} is not in the registry")
            self.by_alias[nm(alias)].add(org_id)
        self.unplaced: dict[str, set[str]] = defaultdict(set)

    def resolve(self, source: str, name: str):
        if name in PUBLIC_SERVICE_LABELS.get(source, set()):
            return PUBLIC_SERVICE
        if name in NOT_AN_ORGANIZATION:
            self.unplaced[name].add(source)
            return None
        ids = self.by_alias.get(nm(name), set())
        if len(ids) == 1:
            return next(iter(ids))
        self.unplaced[name].add(source)
        return None


def all_pses22_labels():
    labels = set()
    for group in GROUPS:
        for kind in ("main", "more", "ref"):
            labels.update(group["pses22"].get(kind, []))
    return labels


def build():
    res = Resolver()
    shards: dict[str, dict] = defaultdict(lambda: defaultdict(list))
    question_text: dict[str, dict] = {"pses22": {}, "hrinfo": {}, "trends": {}, "pses24": {}}

    # A. Treasury Board representation and workforce availability, by organization.
    for r in read_csv(TBS_REP):
        org = res.resolve(TBS_REP, r["organization_en"])
        if not org:
            continue
        shards[org]["tbsRep"].append([
            r["year"], r["group_en"], num(r["population"]), num(r["group_count"]),
            num(r["representation_pct"]), num(r["wfa_pct"]), num(r["gap_pp"]), r["source_series"],
        ])

    # B. PSES 2022-23 results by employee group, by organization.
    wanted22 = all_pses22_labels()
    for rel, scope in ((PSES22_ORG, "org"), (PSES22_FPS, "fps")):
        for r in read_csv(rel):
            if scope == "org":
                org = res.resolve(PSES22_ORG, r["organization_en"])
                if not org:
                    continue
                total_label = r["organization_en"]
            else:
                org = PUBLIC_SERVICE
                total_label = "Public Service"
            label = r["group_en"]
            if label == total_label:
                label = "__total__"
            elif label not in wanted22:
                continue
            question_text["pses22"].setdefault(r["question"], [r["question_en"], r["question_fr"], r["measure_en"], r["measure_fr"]])
            shards[org]["pses22"].append([
                label, r["group_fr"] if label != "__total__" else "", r["question"],
                num(r["result_pct"]), num(r["responses"]), r["register_id"],
            ])

    # C. PSES 2024 accommodation questions by group, by organization (GC-0068).
    for r in read_csv(DTA):
        org = res.resolve(DTA, r["organization_en"])
        if not org:
            continue
        shards[org]["dta"].append([
            r["group_en"], r["group_fr"], num(r["q84_requested_pct"]), num(r["q86_implemented_pct"]),
            num(r["q87_satisfied_pct"]), num(r["q88_comfortable_pct"]), num(r["q84_responses"]),
        ])

    # D. PSES 2024 results by role group, by organization (HRINFO, GC-0080).
    role_categories = {"Executives (EX and equivalent)", "Middle managers", "Other employees"}
    for r in read_csv(HRINFO):
        org = res.resolve(HRINFO, r["organization_en"])
        if not org or r["category_en"] not in role_categories:
            continue
        question_text["hrinfo"].setdefault(r["question"], [r["question_en"], r["question_fr"]])
        shards[org]["hrinfo"].append([
            r["category_en"], r["category_fr"], r["question"], num(r["result_pct"]), num(r["response_count"]),
        ])

    # E. PSES 2019 to 2024 trends, by organization (GC-0064).
    for r in read_csv(TRENDS):
        org = res.resolve(TRENDS, r["organization_en"])
        if not org:
            continue
        question_text["trends"].setdefault(r["question"], [r["question_en"], r["question_fr"]])
        shards[org]["trends"].append([
            r["question"], num(r["y2019_pct"]), num(r["y2020_pct"]), num(r["y2022_pct"]), num(r["y2024_pct"]),
            num(r["change_2019_2024_pp"]), num(r["y2024_responses"]),
        ])

    # F. PSC staffing dashboard flows, by organization.
    for r in read_csv(PSC_FLOWS):
        org = res.resolve(PSC_FLOWS, r["organization_en"])
        if not org:
            continue
        shards[org]["pscFlows"].append([
            r["fiscal_year"], r["dataset_en"], r["dataset_fr"], r["category_en"], r["category_fr"], num(r["count"]), r["register_id"],
        ])

    # G. Treasury Board executive and non-executive headcounts, by organization.
    for r in read_csv(TBS_EX):
        if r["dimension_en"] != "Department & EX level":
            continue
        org = res.resolve(TBS_EX, r["category_en"])
        if not org:
            continue
        shards[org]["tbsEx"].append([r["period"], r["level_or_cut"], num(r["headcount"]), r["register_id"]])

    # Public-service-wide group context.
    ps = shards[PUBLIC_SERVICE]
    wave2 = load_json(WAVE2)["views"]["pses2024_ee_intersectional"]
    hold = wave2.get("readerHold") or {}
    for row in wave2["rows"]:
        group, question = bi(row[0]), bi(row[1])
        cells = list(row[2:5])
        held = bool(hold) and group[0] == hold.get("group") and question[0].startswith(hold.get("question", "") + ":")
        if held:
            for col in hold.get("columns", []):
                cells[col - 2] = "__held__"
        code = question[0].split(":", 1)[0].strip()
        question_text["pses24"].setdefault(code, [question[0].split(":", 1)[1].strip(), question[1].split(":", 1)[1].strip()])
        group_fr = re.sub(r"^Résultats pour ", "", group[1])
        ps["pses24"].append([group[0], group_fr, code, *cells])

    ar4 = load_json(WAVE3)["views"]["psc_ar4_equity_funnel"]
    for row in ar4["rows"]:
        stage, group = bi(row[1]), bi(row[2])
        ps["ar4"].append([row[0], stage[0], stage[1], group[0], group[1], row[3]])

    wave8 = load_json(WAVE8)["views"]["snps_2023_vs_2025_subgroups"]
    for row in wave8["rows"]:
        dim, sub, measure = bi(row[0]), bi(row[1]), bi(row[2])
        ps["snps"].append([dim[0], sub[0], sub[1], measure[0], measure[1], row[3], row[4], row[5], row[6]])

    rex = load_json(WAVE5)["views"]["racialized_exec_subgroups"]
    for row in rex["rows"]:
        series, sub = bi(row[0]), bi(row[1])
        if "Barriers" in series[0]:
            continue
        ps["rex"].append([series[0], series[1], sub[0], sub[1], row[2], row[3], row[4], row[5]])

    for r in read_csv(TBS_EX):
        if r["dimension_en"] == "National EX equity":
            ps["tbsExEquity"].append([r["period"], r["level_or_cut"], num(r["headcount"]), num(r["metric_1_pct"]), num(r["metric_2_pct"]), num(r["metric_3_pct"]), num(r["metric_4_pct"]), r["register_id"]])

    # Organization list for the selector.
    org_list = []
    for org_id, data in sorted(shards.items()):
        if org_id == PUBLIC_SERVICE:
            continue
        entry = res.orgs[org_id]
        org_list.append({
            "id": org_id,
            "en": entry["en"],
            "fr": entry["fr"],
            "path": entry["path"],
            "sections": sorted(k for k, v in data.items() if v),
        })
    org_list.sort(key=lambda o: nm(o["en"]))

    index = {
        "schema": "gc-equity-converging-evidence/1",
        "builtBy": "scripts/build-converging-evidence.py",
        "inputs": [TBS_REP, TBS_EX, PSES22_ORG, PSES22_FPS, DTA, HRINFO, TRENDS, PSC_FLOWS, WAVE2, WAVE3, WAVE5, WAVE8, REGISTRY],
        "groups": GROUPS,
        "questions": question_text,
        "pses24Hold": hold,
        "organizations": org_list,
        "unplacedSourceNames": {k: sorted(v) for k, v in sorted(res.unplaced.items())},
    }
    files = {"index.json": index}
    for org_id, data in shards.items():
        name = "public-service.json" if org_id == PUBLIC_SERVICE else f"org/{org_id}.json"
        files[name] = {"id": org_id, **{k: v for k, v in sorted(data.items())}}
    return files


def dump(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), sort_keys=False) + "\n"


def main(argv):
    files = build()
    if "--check" in argv:
        bad = []
        for name, obj in files.items():
            path = OUT / name
            if not path.exists() or path.read_text(encoding="utf-8") != dump(obj):
                bad.append(name)
        existing = {str(p.relative_to(OUT)) for p in OUT.rglob("*.json")} if OUT.exists() else set()
        extra = existing - set(files)
        if bad or extra:
            print("Converging-evidence index is out of date:", ", ".join(sorted(bad + list(extra))[:20]))
            return 1
        print(f"Converging-evidence index matches its inputs ({len(files)} files).")
        return 0
    (OUT / "org").mkdir(parents=True, exist_ok=True)
    for stale in (OUT / "org").glob("*.json"):
        if f"org/{stale.name}" not in files:
            stale.unlink()
    for name, obj in files.items():
        (OUT / name).write_text(dump(obj), encoding="utf-8")
    orgs = files["index.json"]["organizations"]
    print(f"Wrote {len(files)} files for {len(orgs)} organizations plus the public service.")
    print("Source names not placed on a profile:", files["index.json"]["unplacedSourceNames"])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
