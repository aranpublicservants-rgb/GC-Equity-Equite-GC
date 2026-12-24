# GC Equity public data staging / Données publiques préparées pour Équité GC

Start with [the public catalogue](ai-studio-catalog.json). It lists each CSV or plain-text JSON dataset, its official source, checksum and bilingual disclosure. Read the [latest incremental update](ai-studio-incremental-update-20261224-01.txt) as plain-text JSON. Only files listed in this catalogue are part of this mirror.

Consultez d’abord [le catalogue public](ai-studio-catalog.json). Il indique chaque fichier CSV ou ensemble de données JSON en texte brut, sa source officielle, sa somme de contrôle et sa note explicative bilingue. Lisez [la dernière mise à jour différentielle](ai-studio-incremental-update-20261224-01.txt) comme un fichier JSON en texte brut. Seuls les fichiers répertoriés dans ce catalogue font partie de cette copie.

The PSC files contain aggregate appointment percentages, not counts or individual records. The Treasury Board of Canada Secretariat files contain federal workforce counts, not salaries. Follow the population, comparison and suppression notes for each file. Keep blanks blank and show the bilingual notes next to charts and downloads. GitHub staging does not confirm that AI Studio has imported or used a file.

Les fichiers de la CFP présentent des pourcentages agrégés de nominations, et non des nombres de nominations ou des dossiers individuels. Les fichiers du Secrétariat du Conseil du Trésor du Canada présentent des effectifs de la fonction publique fédérale, et non des salaires. Respectez les précisions sur la population, les comparaisons et la suppression propres à chaque fichier. Laissez vides les cellules sans valeur et affichez les notes bilingues à côté des graphiques et des téléchargements. La présence d’un fichier dans GitHub ne confirme pas qu’AI Studio l’a importé ou utilisé.

Current site reference / Page de référence actuelle : [Sources and methodology / Sources et méthodologie](https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/sources.html).

Approved footer template / Modèle de pied de page approuvé :

```html
<footer><p>GC Equity is an independent project. Government of Canada material remains under the Open Government Licence – Canada or publisher terms and is not relicensed here. / Équité GC est un projet indépendant. Le contenu du gouvernement du Canada demeure sous la Licence du gouvernement ouvert – Canada ou les conditions de l’éditeur et n’est pas réaccordé ici. <a href="/sources-methodology-contributors/">Sources, methodology and contributors / Sources, méthodologie et contributeurs</a></p></footer>
```

### 2023 staffing survey / Sondage sur la dotation de 2023

GC-0140 and GC-0142 are national survey response estimates, not appointment rates or department results. A share of 0.544 means 54.4%. Weighted response counts are rounded estimates, not headcounts. Compare the same question and eligible response group. Missing combinations are not zero.

GC-0140 et GC-0142 présentent des estimations nationales de réponses au sondage, et non des taux de nomination ou des résultats ministériels. Une proportion de 0,544 correspond à 54,4 %. Les nombres de réponses pondérés sont des estimations arrondies, et non des effectifs réels. Comparer la même question et le même groupe admissible de répondants. Une combinaison absente n’est pas un zéro.

### Student hiring / Embauche étudiante

GC-0214 counts student hiring activities, not distinct people or equity outcomes. Keep publisher organization labels separate and do not use them to join datasets.

GC-0214 compte les activités d’embauche étudiante, et non les personnes distinctes ou les résultats en matière d’équité. Conserver séparément les noms publiés des organisations et ne pas les utiliser pour relier des ensembles de données.

### Hiring activities by age / Activités d’embauche selon l’âge

GC-0230 counts activities, not people or rates. Show April to September 2026 separately from completed years; do not annualize the partial period. Keep published totals and averages separate from organization counts.

GC-0230 compte des activités, et non des personnes ou des taux. Présenter avril à septembre 2026 séparément des exercices terminés; ne pas annualiser la période partielle. Présenter les totaux et moyennes publiés séparément des nombres par organisation.

### Hiring by occupation / Embauche selon le groupe professionnel

GC-0233 counts activities, not people. Keep the April to September 2026 period separate from completed years. A group not shown may be included in Other; use publisher totals as published.

GC-0233 compte les activités, et non les personnes. Présenter avril à septembre 2026 séparément des exercices terminés. Un groupe non affiché peut être compris dans Autre; conserver les totaux publiés.

GC-0139 adds national staffing survey estimates by religion. Keep the published aggregate separate from individual communities. / GC-0139 ajoute les estimations nationales du sondage sur la dotation selon la religion. Présenter séparément le regroupement publié et les différentes communautés.

GC-0127 shows national staffing survey estimates by published region. Do not match regions to employers or work locations. / GC-0127 présente les estimations nationales du sondage sur la dotation selon la région publiée. Ne pas apparier les régions à des employeurs ou à des lieux de travail.

GC-0136 and GC-0137 add national staffing survey estimates by education and marital status. They do not measure workforce prevalence or hiring outcomes. / GC-0136 et GC-0137 ajoutent les estimations nationales du sondage sur la dotation selon le niveau de scolarité et l’état matrimonial. Elles ne mesurent ni les proportions dans l’ensemble de l’effectif ni les résultats d’embauche.

GC-0211 counts historical staffing activities through March 2018. Do not combine it with the modern AR1GG series. / GC-0211 compte les activités historiques de dotation jusqu’en mars 2018. Ne pas combiner ces résultats avec la série récente AR1GG.

### Existing public source references / Références aux sources publiques existantes

Use [the native source reference index](ai-studio-native-source-index.json) to locate nine already-hosted, checksum-verified originals: six 2025 staffing survey cuts (GC-0146 and GC-0160 to GC-0164), regional staffing activity and tenure records (GC-0215 and GC-0216), and historical student applicant and hire shares (GC-0224). These are pinned repository paths, not additional mirror files. Verify the source checksums, including compressed and decompressed bytes where applicable. Keep weighted survey responses separate from administrative activity counts and applicant/hire shares. Use only the exact source-specific organization, period, group, question or measure. Do not reconstruct missing values, copy raw originals, or use held population matches. The index neither approves derived analyses nor confirms AI Studio ingestion.

Utilisez [l’index des références aux sources natives](ai-studio-native-source-index.json) pour trouver neuf fichiers originaux déjà hébergés et vérifiés : six ventilations du sondage sur la dotation de 2025 (GC-0146 et GC-0160 à GC-0164), les activités de dotation régionales et selon la durée d’emploi (GC-0215 et GC-0216) et les parts historiques des postulants et des embauches étudiantes (GC-0224). Il s’agit de chemins figés du dépôt, non de nouveaux fichiers miroirs. Vérifiez les sommes de contrôle, y compris les octets compressés et décompressés le cas échéant. Distinguez les réponses pondérées des nombres d’activités administratives et des parts de postulants ou d’embauches. Utilisez seulement l’organisation, la période, le groupe, la question ou la mesure exacts de chaque source. Ne reconstituez pas les valeurs manquantes, ne copiez pas les originaux et n’utilisez pas les appariements de populations retenus. L’index n’approuve aucune analyse dérivée et ne confirme pas l’ingestion par AI Studio.


### Corrected evidence findings / Constats probants corrigés

Only the corrected V2 forms of Trends 11, 80 and 88 are included. Read each TXT file as plain-text JSON, follow its exact panel-specific response bases, source notes and bilingual implementation instructions, and show the disclosures beside charts and tables. Trends 11 and 80 use overlapping 2024 PSES evidence; do not add their observations or treat the separate question bases as a combined population. Trend 88 is a historical audit finding; keep its institutional context separate from survey estimates and do not chart the held RCMP numerical agreement series. No other trend or hold is cleared. The files are approved for staging only; AI Studio ingestion, implementation, testing, deployment and live verification have not been established.

Seules les versions corrigées V2 des tendances 11, 80 et 88 sont incluses. Lire chaque fichier TXT comme un fichier JSON en texte brut, respecter les bases de réponse propres à chaque panneau, les notes sur les sources et les instructions de mise en œuvre bilingues, et afficher les précisions à côté des graphiques et des tableaux. Les tendances 11 et 80 utilisent des données qui se chevauchent du SAFF de 2024; ne pas additionner leurs observations ni traiter les bases distinctes des questions comme une population combinée. La tendance 88 est un constat historique d’audit; distinguer son contexte institutionnel des estimations du sondage et ne pas tracer la série numérique des ententes de la GRC qui demeure bloquée. Aucune autre tendance ni aucun autre blocage n’est levé. Les fichiers sont approuvés pour la préparation seulement; l’ingestion par AI Studio, la mise en œuvre, les tests, le déploiement et la mise en ligne ne sont pas établis.
