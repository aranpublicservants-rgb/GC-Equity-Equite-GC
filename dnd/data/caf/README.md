# Canadian Armed Forces tables | Tableaux des Forces armées canadiennes

Extracted 2026-12-14. This release candidate has 13 CSVs and 186 data rows per language. Five additional extracts (76 rows per language) are held off main pending publisher validation review; the complete 18-table version and original provenance are preserved on branch `hold/caf-publisher-warning-extracts-20261215` at `bed06e10165c0e5506397ae8e841a43e5cb3bbac`. Each CSV includes the population or table title, source URL and relevant cautions. These are separate from the civilian catalogue. No rates, suppressed values or counts were inferred.

Cette version candidate comprend 13 fichiers CSV et 186 lignes de données par langue. Cinq tableaux supplémentaires (76 lignes par langue) sont conservés dans la branche de vérification en attendant la clarification du statut des sources. Chaque fichier indique la source, le titre du tableau et les limites. Les données militaires sont distinctes des données civiles. Aucun taux ni effectif manquant n’a été estimé.

## Reproduction notes

* HELD — Women’s Regular Force intake, February 2026 edition. Transpose source records 2–7. Labels are fiscal year ends. All 29 sums and rounded percentages reproduce. The portal flags the file as invalid. Do not splice this series with the older strategy (for example, 2017–18 has 279 women officers in the intake file and 277 in the strategy).

* HELD — Open Government dataset 8fd0f79b-2165-4206-aeda-d1477a97bfbe. Both downloaded files matched the decompressed repository files byte for byte. Parse as Windows-1252 with quoted newlines. In each 26-record block, use records 3, 5–15 and 17–25 (one-based) for goals, components and uniforms. Read the five Part A percentages separately from the right-hand columns in label order. The portal marks both files invalid without a cause. Matching the files and checking bilingual agreement does not resolve validation. Keep the warning with every extract.
* Women in the CAF, December 2024. Both tables in source order.
* State of the CAF, October 31, 2026. Tables 1–4. Transpose table 4 and retain the published total. The Primary Reserve measure is average paid strength. Table 3 covers completed years. French table 4 prints the total strength as `69,582`; normalize to `69 582` in the French table and CSV, as confirmed by table 1, footnote 1, the English edition and the sum of the four occupation-authority counts. No numeric change (verified December 15, 2026).
* Retention strategy, Annex E. Figures 1 and 6 give separate service-year series. Figures 2 and 3 use fiscal years 1998/99 to 2017/18. Figures 4, 5 and 7 retain the source asterisks. French label edits follow the English equivalents for job dissatisfaction, deployment dissatisfaction, workplace fairness and retirement. No numeric edits. Table 3 on selected occupations is outside this extract.
* For each matched table, compare numeric cells in source order after normalizing decimal and grouping separators and keeping sampling flags in the displays. Run python dnd/scripts/check-site.py to check page-to-download parity. The checks below identify the source bytes at retrieval. Publisher pages can change.

## SHA-256
* [raw en](https://open.canada.ca/data/en/dataset/8fd0f79b-2165-4206-aeda-d1477a97bfbe) dd6d857bd9258b04dee431443ab7c719d779f477b4604e619c488b6c25df8e05
* [raw fr](https://open.canada.ca/data/fr/dataset/8fd0f79b-2165-4206-aeda-d1477a97bfbe) 8839a489320fa73f597cd2f5484f300df14ed50d6cbc6e59cb072df68b727283
* [women en](https://www.canada.ca/en/department-national-defence/services/women-in-the-forces/statistics.html) 89e58c3e176ca141f7272d6bd73a55183d0ae940a0efa9c4f01904344006d9ee
* [women fr](https://www.canada.ca/fr/ministere-defense-nationale/services/femmes-dans-les-forces/statistiques.html) e12aa5d1aed00ee958aae97d1e30f57ccdb4626c7f882c5078f4500bfd3e0aef
* [state en](https://www.canada.ca/en/department-national-defence/corporate/organizational-structure/military-personnel-command/state-of-the-canadian-armed-forces.html) 0777a356b6a02f072052f99b13f0c53b70a0fbb09c1607cb2369631117082d77
* [state fr](https://www.canada.ca/fr/ministere-defense-nationale/organisation/structure-organisationnelle/commandement-personnel-militaire/etat-des-forces-armees-canadiennes.html) 7faf83892d05bb5ab11f8b07bce359c02f7b0dfe3d711840cdae3bef9a2e8942
* [ret en](https://www.canada.ca/en/department-national-defence/corporate/reports-publications/caf-retention-strategy/annex-e-data-details.html) 8d29a35a441b90dfa95a7ec2228b9189c86a91b9a04085a5bee70f6f41491d2c
* [ret fr](https://www.canada.ca/fr/ministere-defense-nationale/organisation/rapports-publications/strategie-de-maintein-des-effectifs/annexe-e-details-des-donnees.html) 83046c00d39bc12aa05fba528f609c592924b512d844404bf31c9866b4d8a606
* [Women’s intake](https://open.canada.ca/data/en/dataset/b3443f6f-5eac-49f2-83b7-c1b747b060db) 67631a2263864dda042e65ad377be8c1c75d312d4cb9411897de88b9efa10f3d
