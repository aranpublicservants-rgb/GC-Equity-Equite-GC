# Treasury Board workforce by age, employment type and equity group

This national source is separate from department workforce totals, staffing appointments and Public Service Employee Survey responses. Published March 31, 2024 snapshot of the core public administration population in the employment equity scope. The publisher excludes students, casual workers and terms under three months, among other exclusions. The displayed 2024 age-by-type rows are permanent and term only. No separate seasonal estimate was constructed. The reported 266,433 is the publisher's total. Groups can overlap. Both percentage denominators are named separately from counts and the published all-employees percentage uses the overall total.

- [Treasury Board 2024 table in English](https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-group-tenure-employment-type-age-range.html#toc2024)
- [Tableau de 2024 du Conseil du Trésor en français](https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-groupe-designe-duree-emploi-tranche-age.html#toc2024)

Both canonical pages responded HTTPS 200 and show publisher edition 2026-06-24 in page metadata. The HTML wrapper can vary. The reviewed source bodies for this extraction were: English 276,778 bytes SHA-256 399ce3c48e6d8b83a7cdd13d60cfb9be67aaa098fad22ad8afaf690e8d1cee4a; French 283,688 bytes SHA-256 deaf125028e04ee086a28495de81defa202f18094034a35eb2973704d24e418c. Two independent parsers matched the two 2024 publisher tables across all 25 rows and 14 fields (24 age and type rows plus the published total). The exact normalized numerical and suppression-state footprint in source row order is SHA-256 e9999f46304391c3da6f5f765d116dfbca503f2d91feba7b994ecf2071dc646b. There are 314 published figures and 36 explicitly suppressed cells. Four printed 0.0 percentages are preserved and do not denote zero employees.

The 2025 snapshot is withheld from this reader: 14 numbers in the Indigenous designated-group-share column differ between the publisher's English and French tables. No 2025 cells were reselected, derived or copied into the reader. The 2017 to 2022 dates are displayed separately, with their original age and employment-type rows. The source age ranges are not constant, so the reader does not join or chart them as a trend. No new source identifier was assigned.

Reproduce from the two exact publisher HTML bodies with `python3 scripts/build-tbs-cpa-age-tenure-2024.py EN.html FR.html > data/tbs-cpa-age-tenure-2024.json`. The extractor checks exact body identity, edition, selected table structure, published total and independent numerical fingerprint. If publisher wrappers differ, retain the old result or independently prove literal label, scope and numeric parity before approving a newly pinned pair. The raw pages are not committed. The 2024 JSON is 4,995 bytes, SHA-256 5197dfc5fb25573bbb33a62015ff9210ae707f4f22cce84684e81a88b9cbb4ec. The metadata reflects the reviewed earlier years; the original 2024 cell values and source labels did not change. The original official tables remain linked, not replaced by GC Equity exports.


## Separately selectable 2023 snapshot

The same authenticated Treasury Board pages contain the [English 2023 table](https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-group-tenure-employment-type-age-range.html#toc2023) and [tableau de 2023 en français](https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-groupe-designe-duree-emploi-tranche-age.html#toc2023). Their March 31, 2023 coverage and the March 31, 2024 coverage share the page's published population notes, employment type, all 12 age bands, group definitions and 14 measure labels and denominators. Minor footnote typography does not change the denominators. The 2023 source total is 253,411 employees. The 2023 numeric fingerprint is SHA-256 700575122b5b26e0ecab7998ffa98099127420baaea877f8f39ec6c71bbd16dc: 314 printed numeric values and 36 explicit suppressions, no zero counts and seven published 0.0% shares. The earliest age row for permanent employees reports 84 employees and 0.0% of the national scope; its Indigenous count and associated percentages are suppressed and not derived.

Use `--year 2023` with the same exact extractor and verified publisher bodies to get 4,989 bytes SHA-256 7e0d7c38c2301826a8748efb7b1f93a9dd46d43ee5a30c768464a81dc2e4edbc. Each dataset, filter and CSV remains explicitly dated. The original 2024 view remains the default. No 2025 figures, comparison lines, year-over-year arithmetic or causal inference.


## Earlier published snapshots: 2017 to 2022

The same exact publisher pages include six earlier dated tables. The reader fetches one compact historical bundle, 21,961 bytes SHA-256 f93ad18a01100eaad7b9924cfee6a736d0bdf853847f021bc939aede6056b8d9. Generate it with the same sealed source inputs and `--year history`. The original 2023 and 2024 observations remain intact. No archived source pages have been added to the repository.

| Date (March 31) | Source anchor | Publisher total (employees) | Published numerical cells | Suppressed cells | Numerical receipt SHA-256 |
|---|---|---:|---:|---:|---|
| 2017 | toc03 | 185484 | 302 | 48 | ce4d66b93364068037e81d7adf8040912785358fa64c7bcd531614f68cabcc05 |
| 2018 | toc02 | 192467 | 314 | 36 | bcfbfe09de66df941341f6fe122d88c12f4c8c7868b0cc1d0b194ef72b7bc54e |
| 2019 | toc01 | 203268 | 327 | 9 | af6350879a948de6bd31234b62aa26368f4f87cefa7174e7339f3c27ad07c00f |
| 2020 | toc00 | 214120 | 325 | 39 | 4862220922864300bc568ebbf212afb1df77a11661bd4a052ddf49830d2964da |
| 2021 | toc2021 | 228345 | 328 | 36 | fb72a80e0c672d6c1d5ecf4be61edbe65445f322ac50a8308cf4a7b6a7f9a515 |
| 2022 | toc2022 | 236133 | 328 | 36 | 64e7bfd06fa5f7d65a8f177fd3aa799a1da087ebb224fe7ba7ef8b3baaf6422b |

Both languages agree on all 2,128 historical slots, including 204 explicitly suppressed by the publisher. A 65-and-older category is published in 2017 to 2019; newer separate categories were not applied retrospectively. The publisher lists Unknown ages for both employment types in 2017 and 2018, and only permanent employees in 2019 to 2022. Unknown is a published category, not a substituted or suppressed number. Use each year's own rows and exact source links. No 2025 result can load, and no trend, inferred category, data replacement or spending information is added.
