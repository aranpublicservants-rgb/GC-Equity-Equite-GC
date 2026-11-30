# Pride: 2SLGBTQIA+ employees in the federal public service
# Fierté : employés 2ELGBTQIA+ dans la fonction publique fédérale

Live site / Site en ligne: https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/pride-fierte/

An independent, bilingual and accessible site that brings together published Government of Canada data on 2SLGBTQIA+ employees in the federal public service: workplace experience by sexual orientation and gender identity, change since 2022, staffing, and results by organization and branch.

Site indépendant, bilingue et accessible qui rassemble des données publiées du gouvernement du Canada sur les employés 2ELGBTQIA+ de la fonction publique fédérale : expérience au travail selon l’orientation sexuelle et l’identité de genre, évolution depuis 2022, dotation, et résultats par organisation et par direction générale.

## Contents / Contenu

- `index.html`: the whole site on one page, in English and French / tout le site sur une page, en anglais et en français
- `data/csv/`: every table as a CSV file / chaque tableau en fichier CSV
- `data/survey-2024.json`, `data/survey-2022.json`: survey results used by the page and the question explorer / résultats de sondage utilisés par la page et l’explorateur de questions
- `data/snps-sogi.json`, `data/snps-orgs.json`: Public Service Commission staffing survey results by sexual orientation, identity and 2SLGBTQIA+ identity (2023 and 2025), including racial and Indigenous subgroups / résultats des sondages de la CFP sur la dotation selon l’orientation sexuelle, l’identité et l’identité 2ELGBTQIA+ (2023 et 2025), y compris les sous-groupes raciaux et autochtones
- `data/pses-orgs-2024.json`, `data/branches/`: data for the organization and branch tools / données des outils par organisation et par direction générale
- `assets/`: style sheet and scripts, with no outside libraries, fonts or tracking / feuille de style et scripts, sans bibliothèque, police ni suivi externes

## Rebuilding / Reconstruction

`python3 scripts/build-group-hubs-data.py --pses-cache DIR` rebuilds the data files from the 2024 PSES open data (the `pses-data` branch), the TBS 2022 results tables, the TBS pages saved in `data/tbs-source-pages-2026-11-30` and the PSC files in `data/psc`. `python3 scripts/build-pride-snps-data.py` rebuilds the staffing survey files from the PSC open data held in `data/register-gaps-2026-11`. `python3 scripts/build-group-hubs-pages.py` rebuilds the page. `python3 scripts/verify-group-hubs.py --pses-cache DIR` checks every published survey value against the raw files.

## Sources

Each figure comes from a published Government of Canada source listed in the Sources and methods section of the site. Suppressed results stay suppressed. This is not an official Government of Canada website.

Chaque chiffre provient d’une source publiée du gouvernement du Canada indiquée dans la section Sources et méthode du site. Les résultats supprimés restent supprimés. Ce n’est pas un site Web officiel du gouvernement du Canada.

Date modified / Date de modification : 2026-11-30
