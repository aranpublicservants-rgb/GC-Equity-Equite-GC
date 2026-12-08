# Forensic audit of archive-source/chunks/ (December 7, 2026)

## Verdict

All 31 files under `archive-source/chunks/` (`part1-000.b64` through `part1-007.b64` and `part4-000.b64` through `part4-022.b64`) are **obsolete, incomplete legacy split-ZIP bundle chunks** with **zero unique datasets** and **zero site or build-script references**.

They can be treated as superseded legacy artifacts and safely retired in a dedicated cleanup pull request (updating the seven validation scripts that currently exclude `archive-source/` from their scans).

## Forensic findings

1. **Archive structure:** Concatenating and Base64-decoding `part1-*.b64` yields exactly `12,582,912` bytes (12 MiB) beginning with a ZIP local header (`PK\x03\x04`). Concatenating and Base64-decoding `part4-*.b64` yields `27,087,925` bytes ending with a ZIP Central Directory (`PK\x01\x02`). Parts 2 and 3 of the original 4-part split archive are not present in the repository.
2. **Decoded payload contents:** Direct header scanning and DEFLATE decompression across `part1` and `part4` recovered **198** legacy DOM-injection files (`assets/dataset-*.js`), each setting `document.getElementById("...").textContent="<gzip-base64>"`:
   - **171 PSES slices (`ps-86-*` through `ps-95-*`, years 2019, 2020, 2022, and 2024):** Completely superseded by the full hash-verified PSES open datasets hosted in `data/` and on the `pses-data` branch.
   - **27 non-PSES datasets:** Every single one is already hosted as a clean, hash-verified original file in `data/restored/`, `data/psc/`, `data/october-source-recovery/`, or `data/register-gaps-2026-11/`:
     - `csis-fixed` -> `GC-0392` (`data/october-source-recovery/representation-designated-groups_occupational-groups.csv`)
     - `ar4e`, `ar1hh`, `ar1z` -> `data/psc/ar4e.csv`, `data/psc/ar1hh.csv`, `data/psc/ar1z.csv`
     - `7a743875...equite_en_maitre_d_emploi-2025-2026` and `aae683dc...employment-equity-2025-2026` -> `data/restored/`
     - `90739ef5...`, `9ceb08ca...`, `b9b8a079...`, `75d1070e...` (TBS March 2026 executive and non-executive population files) -> `data/restored/`
     - 17 SNPS 2023 and SNPS 2025 files (`snps01-1`, `snps03-1`, `snps03-2`, `snps05`, `snps06`, `snps06-1`, `snps07-1`, `snps08`, `snps09`, `snps09-1`, `snps10`, `snps13-1`, `snps20` x2, `snps21`, `snps23`, and `snps-combined-2025`) -> `data/restored/` and `data/register-gaps-2026-11/`
3. **Current repository references:** Zero HTML pages, site scripts, or data-build scripts load `archive-source/`. Only seven audit/check scripts reference the folder name in order to skip it: `scripts/apply-shared-shell.py`, `scripts/audit-page-evidence-search.py`, `scripts/check-bilingual.py`, `scripts/check-design-standard.py`, `scripts/check-internal-links.py`, `scripts/check-open-government-links.py`, and `scripts/check-public-addresses.py`.

## Recommended action

Keep `archive-source/chunks/` untouched in data-wiring pull requests so checksums and unrelated diffs stay minimal, and schedule a separate cleanup PR to remove the 31 obsolete `.b64` files once confirmed by the repository owner.
