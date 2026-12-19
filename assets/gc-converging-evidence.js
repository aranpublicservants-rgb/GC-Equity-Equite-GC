/* Converging evidence across source families, bilingual.
 * One organization, one employment equity group and one reporting year are chosen once;
 * each source family then shows its own published rows in its own block, with its own
 * population, period, measure and register IDs. Nothing is averaged or combined across
 * sources. Blank cells stay blank and are labelled; a reader hold stays a hold.
 *
 * Mounts:
 *   <section class="gce-ce-mount" data-gce-ce-group="black" data-gce-ce-heading="h2"></section>
 *     data-gce-ce-group  fixes the group and hides that selector (optional)
 *     data-gce-ce-org    fixes the organization by registry id, or "public-service" (optional)
 *     data-gce-ce-lazy   "1" shows a load button first (used on department profiles)
 *   Department profiles get a lazy mount automatically after the depth and wave blocks.
 * Data: data/converging-evidence/ built by scripts/build-converging-evidence.py
 */
(() => {
  "use strict";
  const current = document.currentScript;
  if (!current || window.__gceConvergingInit) return;
  window.__gceConvergingInit = true;

  const BASE = new URL("../", current.src);
  const DATA = "data/converging-evidence/";
  const PS = "public-service";
  const cache = new Map();
  let uid = 0;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isFr = (node) => {
    const host = node && node.closest && node.closest("[lang]");
    if (host && host !== document.documentElement) return (host.getAttribute("lang") || "").toLowerCase().startsWith("fr");
    const page = (document.documentElement.lang || "").toLowerCase();
    if (page) return page.startsWith("fr");
    return new URLSearchParams(location.search).get("lang") === "fr";
  };
  const frTypo = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (n.parentElement && n.parentElement.closest("option,select")) continue;
      const v = n.nodeValue.replace(/ ([:;?!%»$])/g, " $1").replace(/« /g, "« ");
      if (v !== n.nodeValue) n.nodeValue = v;
    }
  };
  const load = (rel) => {
    if (!cache.has(rel)) {
      cache.set(rel, fetch(new URL(rel, BASE).href).then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }));
    }
    return cache.get(rel);
  };
  const csvCell = (v) => {
    let s = String(v ?? "");
    if (/^\s*[=+@]/.test(s) || /^\s*-(?!\d+(?:[.,]\d+)?$)/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const downloadCsv = (name, header, rows) => {
    const body = "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const MISSING = ["Suppressed or not published", "Supprimé ou non publié"];
  const HELD = ["Result not shown", "Résultat non affiché"];
  const blank = (v) => v === null || v === undefined || v === "";
  const fmt = (v, type, fr) => {
    if (v === "__held__") return HELD[fr ? 1 : 0];
    if (blank(v)) return MISSING[fr ? 1 : 0];
    if (typeof v !== "number") return String(v);
    const loc = fr ? "fr-CA" : "en-CA";
    if (type === "pct") return v.toLocaleString(loc, { maximumFractionDigits: 1 }) + (fr ? " %" : "%");
    if (type === "pp") return (v > 0 ? "+" : "") + v.toLocaleString(loc, { maximumFractionDigits: 1 }) + (fr ? " pt" : " pp");
    return v.toLocaleString(loc);
  };
  const csvVal = (v) => (v === "__held__" ? HELD[0] : blank(v) ? "" : v);

  /* Years covered by a period label: "2025", "2025-03-31" and fiscal "2024-2025" end in 2025.
     A survey cycle such as "2022-23" covers both years. */
  const years = (label) => {
    const s = String(label);
    let m = s.match(/^(\d{4})-(\d{4})$/);
    if (m) return [Number(m[2])];
    m = s.match(/^(\d{4})-(\d{2})$/);
    if (m) return [Number(m[1]), Number(m[1]) + 1];
    m = s.match(/^(\d{4})/);
    return m ? [Number(m[1])] : [];
  };
  const coversYear = (label, y) => years(label).includes(y);

  const T = {
    title: ["Compare published sources for one organization, group and year", "Comparer les sources publiées pour un organisme, un groupe et une année"],
    intro: [
      "Each block below comes from a different source. Populations, periods, questions and definitions differ, so the results sit side by side and are never added, averaged or ranked together. A blank published cell stays blank.",
      "Chaque bloc ci-dessous provient d’une source différente. Les populations, les périodes, les questions et les définitions diffèrent; les résultats sont donc présentés côte à côte, sans être additionnés, moyennés ni classés ensemble. Une case publiée vide reste vide.",
    ],
    org: ["Organization", "Organisme"],
    ps: ["Public service (all organizations in each source)", "Fonction publique (tous les organismes de chaque source)"],
    group: ["Employment equity group", "Groupe visé par l’équité en emploi"],
    period: ["Reporting year", "Année de référence"],
    latest: ["Latest year in each source", "Année la plus récente de chaque source"],
    periodNote: [
      "Fiscal years and Treasury Board counts as of March 31 are matched by the year they end. The PSES 2022-23 cycle matches 2022 and 2023.",
      "Les exercices et les effectifs du Conseil du Trésor au 31 mars sont associés à l’année où ils se terminent. Le cycle 2022-2023 du SAFF correspond à 2022 et à 2023.",
    ],
    summary: ["What each source publishes for this selection", "Ce que chaque source publie pour cette sélection"],
    yes: ["Published", "Publié"],
    noGroup: ["Not published for this group", "Non publié pour ce groupe"],
    noOrg: ["No rows for this organization", "Aucune ligne pour cet organisme"],
    noYear: ["No result for this year", "Aucun résultat pour cette année"],
    psOnly: ["Published for the public service only", "Publié pour l’ensemble de la fonction publique seulement"],
    scope: ["Scope", "Portée"],
    show: ["Group as published in this source", "Groupe tel que publié dans cette source"],
    question: ["Question", "Question"],
    dataset: ["Table", "Tableau"],
    measure: ["Staffing measure", "Indicateur de dotation"],
    dl: ["Download these rows (CSV)", "Télécharger ces lignes (CSV)"],
    full: ["Full source file (CSV)", "Fichier source complet (CSV)"],
    reg: ["Register IDs", "IDs du registre"],
    limits: ["What this cannot show", "Ce que ces données ne peuvent pas montrer"],
    unavailableYear: ["No result is published in this source for", "Aucun résultat n’est publié dans cette source pour"],
    available: ["Published years", "Années publiées"],
    psContext: ["Public service as a whole for this group (not filtered to the organization)", "Ensemble de la fonction publique pour ce groupe (non filtré selon l’organisme)"],
    orgWide: ["Organization-wide context (not broken down by equity group)", "Contexte pour l’ensemble de l’organisme (sans ventilation par groupe d’équité)"],
    load: ["Compare sources for this organization", "Comparer les sources pour cet organisme"],
    loading: ["Loading published sources…", "Chargement des sources publiées…"],
    failed: ["The source files could not be loaded. No figures were inferred.", "Les fichiers sources n’ont pas pu être chargés. Aucun chiffre n’a été déduit."],
    retry: ["Try again", "Réessayer"],
    allOthers: ["All others", "Autres"],
  };
  const t = (k, fr) => T[k][fr ? 1 : 0];
  const L = (en, fr2, fr) => (fr ? fr2 : en);

  /* ---------- Source blocks ---------- */
  // Each block: id, scope ("group" or "org"), psOnly, title, sub(ctx) options, rows(ctx, sub), cols, bar, limits, reg, csv
  const BLOCKS = [
    {
      id: "tbsRep",
      kind: "group",
      title: ["Representation and workforce availability (Treasury Board)", "Représentation et disponibilité au sein de la population active (Conseil du Trésor)"],
      measure: ["Employees as of March 31, group share of employees and workforce availability", "Effectif au 31 mars, part du groupe dans l’effectif et disponibilité au sein de la population active"],
      csv: "data/wave4-tbs-employers-2026-12/tbs-departmental-representation-women-indigenous-pwd-vm-black.csv",
      reg: "GC-0341, GC-0342",
      labels: (g) => g.tbs,
      notCovered: ["Treasury Board employment equity tables do not publish this group.", "Les tableaux d’équité en emploi du Conseil du Trésor ne publient pas ce groupe."],
      cols: [["As of March 31", "Au 31 mars", "text"], ["Group as published", "Groupe tel que publié", "text"], ["Employees", "Effectif", "num"], ["Group count", "Nombre dans le groupe", "num"], ["Representation", "Représentation", "pct"], ["Workforce availability", "Disponibilité", "pct"], ["Gap", "Écart", "pp"]],
      raw: (d) => d.tbsRep || [],
      rowLabel: (r) => r[1],
      period: (r) => r[0],
      out: (r, fr, ix) => [r[0], ix.tbsFr[r[1]] && fr ? ix.tbsFr[r[1]] : r[1], r[2], r[3], r[4], r[5], r[6]],
      bars: (rows, fr) => {
        if (!rows.length) return [];
        const last = rows.reduce((m, r) => (String(r[0]) > String(m[0]) ? r : m), rows[0]);
        return [[L("Representation", "Représentation", fr) + " " + last[0], last[4], "pct"], [L("Workforce availability", "Disponibilité", fr) + " " + last[0], last[5], "pct"]];
      },
      limits: [
        "Counts are employees as of March 31, as published by the Treasury Board of Canada Secretariat. Workforce availability is the employer’s estimate of the group’s share of the Canadian workforce in the same occupations. No availability estimate is published for Black employees, and women appear for 2025 only. These counts describe who is employed, not why.",
        "Les effectifs sont ceux du 31 mars publiés par le Secrétariat du Conseil du Trésor du Canada. La disponibilité au sein de la population active est l’estimation de l’employeur de la part du groupe dans la population active canadienne pour les mêmes professions. Aucune estimation de disponibilité n’est publiée pour le personnel noir, et les femmes ne figurent que pour 2025. Ces effectifs décrivent qui est employé, et non pourquoi.",
      ],
    },
    {
      id: "pses22",
      kind: "group",
      title: ["Employee experience by group, PSES 2022-23", "Expérience du personnel par groupe, SAFF 2022-2023"],
      measure: ["Share of respondents giving the answer named for each question, compared with all respondents in the same organization", "Part des répondants ayant donné la réponse indiquée pour chaque question, comparée à l’ensemble des répondants du même organisme"],
      csv: "data/pses-2022-23-equity-2026-12/pses-2022-23-ee-subgroups-by-department.csv",
      csvPs: "data/pses-2022-23-equity-2026-12/pses-2022-23-ee-subgroups-fps.csv",
      reg: "GC-0061, GC-0062",
      labels: (g) => [...g.pses22.main, ...g.pses22.more],
      notCovered: ["This PSES 2022-23 file publishes no result for this group.", "Ce fichier du SAFF 2022-2023 ne publie aucun résultat pour ce groupe."],
      fixedPeriod: "2022-23",
      sub: "label",
      cols: [["Question", "Question", "text"], ["What is counted", "Ce qui est compté", "text"], ["Group result", "Résultat du groupe", "pct"], ["All respondents", "Ensemble des répondants", "pct"], ["Group responses", "Réponses du groupe", "num"]],
      raw: (d) => d.pses22 || [],
      rowLabel: (r) => r[0],
      build: (d, label, fr, ix) => {
        const totals = {};
        for (const r of d.pses22 || []) if (r[0] === "__total__") totals[r[2]] = r[3];
        return (d.pses22 || []).filter((r) => r[0] === label).map((r) => {
          const q = ix.questions.pses22[r[2]] || [r[2], r[2], "", ""];
          return [r[2] + ". " + (fr ? q[1] : q[0]).replace(/^Question \d+\. /, ""), fr ? q[3] : q[2], r[3], totals[r[2]], r[4]];
        });
      },
      labelFr: (d, label) => ((d.pses22 || []).find((r) => r[0] === label) || [])[1],
      bars: (rows) => rows.map((r) => [r[0].split(".")[0], r[2], "pct"]),
      limits: [
        "Each question has its own base of respondents. Some questions count a negative answer, so a higher result is not always better: read “What is counted”. Results that the publisher suppressed for small counts are not in the file and are not estimated. A survey result describes respondents, not the whole workforce.",
        "Chaque question a sa propre base de répondants. Certaines questions comptent une réponse négative; un résultat plus élevé n’est donc pas toujours meilleur : lire « Ce qui est compté ». Les résultats supprimés par l’éditeur en raison de petits nombres ne figurent pas dans le fichier et ne sont pas estimés. Un résultat de sondage décrit les répondants, et non l’ensemble de l’effectif.",
      ],
    },
    {
      id: "dta",
      kind: "group",
      title: ["Workplace accommodation by group, PSES 2024", "Mesures d’adaptation par groupe, SAFF 2024"],
      measure: ["Questions 84, 86, 87 and 88 on asking for, receiving and being satisfied with accommodation", "Questions 84, 86, 87 et 88 sur la demande, l’obtention et la satisfaction à l’égard des mesures d’adaptation"],
      csv: "data/wave5-silos-fte-2026-12/dta-intersectional-by-department-cross-placed.csv",
      reg: "GC-0068",
      labels: (g) => [...g.dta.main, ...g.dta.more],
      notCovered: ["This PSES 2024 accommodation file publishes no result for this group.", "Ce fichier du SAFF 2024 sur les mesures d’adaptation ne publie aucun résultat pour ce groupe."],
      fixedPeriod: "2024",
      cols: [["Group as published", "Groupe tel que publié", "text"], ["Q84 asked for accommodation", "Q84 a demandé une mesure", "pct"], ["Q84 responses", "Réponses à la Q84", "num"], ["Q86 measures put in place", "Q86 mesures mises en place", "pct"], ["Q87 satisfied", "Q87 satisfait", "pct"], ["Q88 comfortable asking", "Q88 à l’aise de demander", "pct"]],
      raw: (d) => d.dta || [],
      rowLabel: (r) => r[0],
      out: (r, fr) => [fr ? r[1] : r[0], r[2], r[6], r[3], r[4], r[5]],
      bars: (rows, fr) => rows.map((r) => [r[0] + " · Q86", r[3], "pct"]),
      limits: [
        "Q84, Q86, Q87 and Q88 have different eligible respondents: Q86 and Q87 count only those who asked for accommodation. Q86 does not show that every need was met. Blank cells were not published for this organization and group.",
        "Les Q84, Q86, Q87 et Q88 ont des répondants admissibles différents : les Q86 et Q87 ne comptent que les personnes qui ont demandé une mesure. La Q86 ne démontre pas que tous les besoins ont été satisfaits. Les cases vides n’ont pas été publiées pour cet organisme et ce groupe.",
      ],
    },
    {
      id: "pses24",
      kind: "group",
      psOnly: true,
      title: ["Employee experience by group compared with all others, PSES 2024", "Expérience du personnel par groupe comparée aux autres, SAFF 2024"],
      measure: ["Share of respondents in the group and among all other respondents, public service", "Part des répondants du groupe et de tous les autres répondants, fonction publique"],
      csv: "data/wave2-pses-2026-12/pses-2024-ee-intersectional-fps.csv",
      reg: "GC-0075",
      labels: (g) => [...g.pses24.main, ...g.pses24.more],
      notCovered: ["PSES 2024 publishes no public-service result for this group.", "Le SAFF 2024 ne publie aucun résultat pour ce groupe dans la fonction publique."],
      fixedPeriod: "2024",
      sub: "label",
      cols: [["Question", "Question", "text"], ["Group result", "Résultat du groupe", "pct"], ["All others", "Autres", "pct"], ["Gap", "Écart", "pp"]],
      raw: (d) => d.pses24 || [],
      rowLabel: (r) => r[0],
      build: (d, label, fr, ix) => (d.pses24 || []).filter((r) => r[0] === label).map((r) => {
        const q = ix.questions.pses24[r[2]] || [r[2], r[2]];
        return [r[2] + ". " + (fr ? q[1] : q[0]), r[3], r[4], r[5]];
      }),
      labelFr: (d, label) => ((d.pses24 || []).find((r) => r[0] === label) || [])[1],
      bars: (rows) => rows.map((r) => [r[0].split(".")[0], r[1], "pct"]),
      limits: [
        "The comparison is with all other respondents, not with a specific group. One result, Black employees on question 87, is not shown while a source check is open; it is not zero.",
        "La comparaison se fait avec tous les autres répondants, et non avec un groupe précis. Un résultat, celui du personnel noir à la question 87, n’est pas affiché pendant qu’une vérification de la source est en cours; il ne vaut pas zéro.",
      ],
    },
    {
      id: "tbsExEquity",
      kind: "group",
      psOnly: true,
      title: ["Executive representation by level (Treasury Board)", "Représentation chez les cadres par niveau (Conseil du Trésor)"],
      measure: ["Executives as of March 31, 2025, and the group’s share at each level, core public administration", "Cadres au 31 mars 2025 et part du groupe à chaque niveau, administration publique centrale"],
      csv: "data/wave4-tbs-employers-2026-12/tbs-executives-levels-region-fol-wfa.csv",
      reg: "TBS-EX-2025",
      labels: (g) => (g.tbsEx === null || g.tbsEx === undefined ? [] : ["*"]),
      notCovered: ["The Treasury Board executive table does not publish this group.", "Le tableau des cadres du Conseil du Trésor ne publie pas ce groupe."],
      cols: [["As of", "Au", "text"], ["Level", "Niveau", "text"], ["Executives", "Cadres", "num"], ["Group share", "Part du groupe", "pct"]],
      raw: (d) => d.tbsExEquity || [],
      rowLabel: () => "*",
      period: (r) => r[0],
      out: (r, fr, ix, g) => [r[0], r[1], r[2], r[3 + g.tbsEx]],
      bars: (rows) => rows.map((r) => [r[1], r[3], "pct"]),
      limits: [
        "These are counts of executives in the core public administration, including the LC group, not the whole public service. Shares are as published; no availability estimate is shown here.",
        "Il s’agit des cadres de l’administration publique centrale, y compris le groupe LC, et non de toute la fonction publique. Les parts sont celles publiées; aucune estimation de disponibilité n’est présentée ici.",
      ],
    },
    {
      id: "rex",
      kind: "group",
      psOnly: true,
      title: ["Racialized executives by subgroup (Treasury Board)", "Cadres racisés par sous-groupe (Conseil du Trésor)"],
      measure: ["Executives in each subgroup in 2025, share of the workforce and share of executives", "Cadres de chaque sous-groupe en 2025, part de l’effectif et part des cadres"],
      csv: "data/wave5-silos-fte-2026-12/wave5-summary.json",
      reg: "TBS-EX-2025",
      labels: (g) => g.rex,
      notCovered: ["This executive subgroup table does not cover this group.", "Ce tableau des sous-groupes de cadres ne couvre pas ce groupe."],
      fixedPeriod: "2025",
      cols: [["Series", "Série", "text"], ["Subgroup or level", "Sous-groupe ou niveau", "text"], ["Count", "Nombre", "num"], ["Workforce share", "Part de l’effectif", "pct"], ["Executive share", "Part des cadres", "pct"], ["Gap", "Écart", "pp"]],
      raw: (d) => d.rex || [],
      rowLabel: (r) => r[2],
      out: (r, fr) => [fr ? r[1] : r[0], fr ? r[3] : r[2], r[4], r[5], r[6], r[7]],
      bars: (rows) => rows.filter((r) => !blank(r[4])).map((r) => [r[1], r[4], "pct"]),
      limits: [
        "Subgroups follow the Treasury Board’s visible minority categories. A person of mixed origin is counted once. These figures do not show the cause of any gap.",
        "Les sous-groupes suivent les catégories de minorités visibles du Conseil du Trésor. Une personne d’origine mixte est comptée une fois. Ces chiffres ne montrent pas la cause d’un écart.",
      ],
    },
    {
      id: "ar4",
      kind: "group",
      psOnly: true,
      title: ["Applicants and appointments by group (Public Service Commission)", "Candidatures et nominations par groupe (Commission de la fonction publique)"],
      measure: ["Group share at each published staffing stage, by fiscal year", "Part du groupe à chaque étape de dotation publiée, par exercice"],
      csv: "data/wave3-psc-staffing-2026-12/wave3-summary.json",
      reg: "GC-0223, GC-0224, GC-0225",
      labels: (g) => g.ar4,
      notCovered: ["The Public Service Commission annual report tables do not publish this group.", "Les tableaux du rapport annuel de la Commission de la fonction publique ne publient pas ce groupe."],
      cols: [["Fiscal year", "Exercice", "text"], ["Staffing stage", "Étape de dotation", "text"], ["Group share", "Part du groupe", "pct"]],
      raw: (d) => d.ar4 || [],
      rowLabel: (r) => r[3],
      period: (r) => r[0],
      out: (r, fr) => [r[0], fr ? r[2] : r[1], r[5]],
      bars: (rows) => {
        if (!rows.length) return [];
        const y = rows.reduce((m, r) => (String(r[0]) > m ? String(r[0]) : m), "");
        return rows.filter((r) => r[0] === y).map((r) => [r[1] + " " + y, r[2], "pct"]);
      },
      limits: [
        "Each stage is a separate measure with its own population. The shares are not a hiring rate and do not follow the same people from application to appointment.",
        "Chaque étape est une mesure distincte avec sa propre population. Les parts ne constituent pas un taux d’embauche et ne suivent pas les mêmes personnes de la candidature à la nomination.",
      ],
    },
    {
      id: "snps",
      kind: "group",
      psOnly: true,
      title: ["Staffing experience by subgroup, Staffing and Non-Partisanship Survey", "Expérience de la dotation par sous-groupe, Sondage sur la dotation et l’impartialité politique"],
      measure: ["Share of respondents in 2023 and 2025, by subgroup", "Part des répondants en 2023 et en 2025, par sous-groupe"],
      csv: "data/wave8-pses-data-2026-12/wave8-summary.json",
      reg: "GC-0165, GC-0166, GC-0167",
      labels: () => null,
      notCovered: ["This survey publishes no subgroup result for this group.", "Ce sondage ne publie aucun résultat par sous-groupe pour ce groupe."],
      sub: "measure",
      cols: [["Subgroup", "Sous-groupe", "text"], ["2023", "2023", "pct"], ["2025", "2025", "pct"], ["Change", "Variation", "pp"]],
      raw: (d) => d.snps || [],
      snpsRows: (d, g) => {
        if (!g.snps || !g.snps.dimension) return [];
        return (d.snps || []).filter((r) => r[0] === g.snps.dimension && (!g.snps.labels || g.snps.labels.includes(r[1])));
      },
      bars: (rows) => rows.filter((r) => !blank(r[2])).map((r) => [r[0], r[2], "pct"]),
      limits: [
        "Survey results describe respondents’ views of staffing, not staffing outcomes. A blank 2023 or change cell means no result is available here, not zero.",
        "Les résultats décrivent l’opinion des répondants sur la dotation, et non les résultats de la dotation. Une case vide pour 2023 ou la variation signifie qu’aucun résultat n’est disponible ici, et non zéro.",
      ],
    },
    {
      id: "tbsEx",
      kind: "org",
      title: ["Executives and other employees by level (Treasury Board)", "Cadres et autres employés par niveau (Conseil du Trésor)"],
      measure: ["Headcount by executive level and non-executives, by year", "Effectif par niveau de direction et non-cadres, par année"],
      csv: "data/wave4-tbs-employers-2026-12/tbs-executives-levels-region-fol-wfa.csv",
      reg: "GC-0295, GC-0296",
      cols: [["Year", "Année", "text"], ["Level", "Niveau", "text"], ["Headcount", "Effectif", "num"]],
      raw: (d) => d.tbsEx || [],
      period: (r) => r[0],
      latestOnly: true,
      out: (r) => [r[0], r[1].replace(/^ex (\d+)$/i, "EX-$1"), r[2]],
      bars: (rows) => rows.filter((r) => r[1] !== "Non-EX").map((r) => [r[1], r[2], "num"]),
      limits: [
        "These counts are not broken down by equity group. Organizations that merged or were renamed appear under the name the source used.",
        "Ces effectifs ne sont pas ventilés par groupe d’équité. Les organismes fusionnés ou renommés figurent sous le nom utilisé par la source.",
      ],
    },
    {
      id: "pscFlows",
      kind: "org",
      title: ["Hiring, departures and advertisements (Public Service Commission)", "Embauches, départs et annonces (Commission de la fonction publique)"],
      measure: ["Counts by category for the chosen table and fiscal year", "Nombres par catégorie pour le tableau et l’exercice choisis"],
      csv: "data/wave3-psc-staffing-2026-12/psc-dashboard-inflow-outflow-reappointments-ads.csv",
      reg: "GC-0235",
      sub: "dataset",
      cols: [["Fiscal year", "Exercice", "text"], ["Category", "Catégorie", "text"], ["Count", "Nombre", "num"]],
      raw: (d) => d.pscFlows || [],
      period: (r) => r[0],
      latestOnly: true,
      bars: (rows) => rows.map((r) => [r[1], r[2], "num"]),
      limits: [
        "These are staffing activities under the Public Service Employment Act, not equity group results. One person can appear more than once in a year.",
        "Il s’agit d’activités de dotation régies par la Loi sur l’emploi dans la fonction publique, et non de résultats par groupe d’équité. Une même personne peut figurer plus d’une fois dans une année.",
      ],
    },
    {
      id: "trends",
      kind: "org",
      title: ["Employee experience over time, PSES 2019 to 2024", "Expérience du personnel au fil du temps, SAFF 2019 à 2024"],
      measure: ["Share of all respondents in the organization for each survey cycle", "Part de l’ensemble des répondants de l’organisme pour chaque cycle"],
      csv: "data/wave2-pses-2026-12/pses-2019-2024-departmental-trends.csv",
      reg: "GC-0064",
      fixedPeriods: [2019, 2020, 2022, 2024],
      cols: [["Question", "Question", "text"], ["2019", "2019", "pct"], ["2020", "2020", "pct"], ["2022", "2022", "pct"], ["2024", "2024", "pct"], ["Change 2019 to 2024", "Variation 2019 à 2024", "pp"]],
      raw: (d) => d.trends || [],
      out: (r, fr, ix) => {
        const q = ix.questions.trends[r[0]] || [r[0], r[0]];
        return [r[0] + ". " + (fr ? q[1] : q[0]).replace(/^Question \d+\. /, ""), r[1], r[2], r[3], r[4], r[5]];
      },
      bars: (rows) => rows.map((r) => [r[0].split(".")[0] + " 2024", r[4], "pct"]),
      limits: [
        "These are results for all respondents, not for an equity group. Question wording and the organization’s structure can change between cycles.",
        "Il s’agit des résultats de l’ensemble des répondants, et non d’un groupe d’équité. Le libellé des questions et la structure de l’organisme peuvent changer d’un cycle à l’autre.",
      ],
    },
    {
      id: "hrinfo",
      kind: "org",
      title: ["Employee experience by role, PSES 2024", "Expérience du personnel selon le rôle, SAFF 2024"],
      measure: ["Share of respondents among executives, middle managers and other employees", "Part des répondants chez les cadres, les gestionnaires intermédiaires et les autres employés"],
      csv: "data/wave2-pses-2026-12/pses-2024-hrinfo-org-size-mandate-exec.csv",
      reg: "GC-0080",
      fixedPeriod: "2024",
      sub: "question",
      cols: [["Role group", "Groupe de rôle", "text"], ["Result", "Résultat", "pct"], ["Responses", "Réponses", "num"]],
      raw: (d) => d.hrinfo || [],
      bars: (rows) => rows.map((r) => [r[0], r[1], "pct"]),
      limits: [
        "Role groups are not equity groups. A blank cell was suppressed or not published for that role group.",
        "Les groupes de rôle ne sont pas des groupes d’équité. Une case vide a été supprimée ou n’a pas été publiée pour ce groupe de rôle.",
      ],
    },
  ];

  /* ---------- Styles ---------- */
  function styles() {
    if (document.getElementById("gce-ce-style")) return;
    const st = document.createElement("style");
    st.id = "gce-ce-style";
    st.textContent = [
      ".gce-ce{margin:2rem 0;padding:1.25rem 1.35rem;border:1px solid #B9CAD8;border-radius:8px;background:#FFFFFF;color:#173044;font-family:var(--aran-font,system-ui,-apple-system,'Segoe UI',Arial,sans-serif);box-sizing:border-box;max-width:100%;line-height:1.65;box-shadow:0 2px 12px #172e3d0b}",
      ".gce-ce h2,.gce-ce h3,.gce-ce h4{color:#173044;font-weight:650;line-height:1.23;margin:0 0 .5rem}.gce-ce a{color:#0A5795}",
      ".gce-ce h2{font-size:1.25rem}.gce-ce h3{font-size:1.1rem}.gce-ce h4{font-size:1rem}",
      ".gce-ce p{line-height:1.65}",
      ".gce-ce-controls{display:flex;flex-wrap:wrap;gap:.75rem 1rem;align-items:flex-end;margin:.75rem 0 .5rem}",
      ".gce-ce-field{display:flex;flex-direction:column;gap:.25rem;min-width:0;flex:1 1 220px}",
      ".gce-ce-field label{font-weight:600;font-size:.88rem}",
      ".gce-ce select{padding:10px 12px;border:1.5px solid #82867d;border-radius:3px;background:#FFFFFF;color:#173044;font:inherit;font-size:.94rem;max-width:100%;min-height:46px;box-sizing:border-box}",
      ".gce-ce-note{font-size:.86rem;color:#3B4D61;margin:.35rem 0}",
      ".gce-ce-sum{width:100%;border-collapse:collapse;font-size:.88rem;margin:.5rem 0 0}",
      ".gce-ce-sum th,.gce-ce-sum td{overflow-wrap:anywhere}",
      ".gce-ce-scroll.gce-ce-sumwrap{border:0;max-block-size:none}",
      ".gce-ce-scroll:focus-visible{outline:3px solid var(--aran-focus,#ffbf47);outline-offset:2px}",
      ".gce-ce-sum th,.gce-ce-sum td{text-align:left;padding:.35rem .5rem;border-bottom:1px solid #E2ECF5;vertical-align:top}",
      ".gce-ce-block{border-top:2px solid #B23844;margin-top:1.4rem;padding-top:1rem}",
      ".gce-ce-scope{font-size:.88rem;color:#26374A;margin:.2rem 0 .6rem}",
      ".gce-ce-bars{display:flex;flex-direction:column;gap:.35rem;margin:.6rem 0}",
      ".gce-ce-bar{display:grid;grid-template-columns:minmax(0,260px) minmax(0,1fr) auto;gap:.5rem;align-items:center;font-size:.86rem}",
      ".gce-ce-track{height:14px;background:#E8F0F8;border-radius:3px;overflow:hidden}",
      ".gce-ce-fill{display:block;height:100%;background:#2D6099}",
      ".gce-ce-val{font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".gce-ce-scroll{overflow:auto;max-block-size:min(480px,70vh);border:1px solid #D4E4F4;border-radius:4px;margin:.6rem 0;container-type:inline-size}",
      ".gce-ce-table{width:100%;border-collapse:separate;border-spacing:0;font-size:.88rem}",
      ".gce-ce-table caption{text-align:left;font-weight:600;padding:.5rem .65rem;background:#F1F6F9}",
      ".gce-ce-table th,.gce-ce-table td{padding:.42rem .6rem;border-bottom:1px solid #E2ECF5;text-align:left;vertical-align:top}",
      ".gce-ce-table thead th{position:sticky;top:0;background:#F1F6F9;z-index:1}",
      ".gce-ce-num{text-align:right!important;font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".gce-ce-miss{color:#4A5A6C;font-style:italic}",
      ".gce-ce-actions{display:flex;flex-wrap:wrap;gap:.55rem;align-items:center;margin:.5rem 0}",
      ".gce-ce-btn{display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;border:1px solid #2D6099;border-radius:.48rem;background:#2D6099;color:#FFFFFF;font-size:.88rem;font-weight:600;text-decoration:none;cursor:pointer}",
      ".gce-ce-btn.secondary{background:#FFFFFF;color:#0A5795;border-color:#0A5795}",
      ".gce-ce-btn:focus-visible,.gce-ce select:focus-visible,.gce-ce summary:focus-visible,.gce-ce a:focus-visible{outline:3px solid var(--aran-focus,#ffbf47);outline-offset:3px}",
      ".gce-ce details{margin-top:1.4rem}.gce-ce summary{cursor:pointer;font-weight:650;color:#173044;min-height:44px;display:flex;align-items:center}",
      "@container (width < 560px){.gce-ce-table,.gce-ce-table thead,.gce-ce-table tbody,.gce-ce-table tr,.gce-ce-table th,.gce-ce-table td{display:block}.gce-ce-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}.gce-ce-table tr{border:1px solid #C9D8E8;border-radius:4px;margin:.5rem}.gce-ce-table td{text-align:left!important;white-space:normal}.gce-ce-table td::before{content:attr(data-label) ': ';font-weight:600;color:#2D6099}.gce-ce-table caption{display:block}}",
      "@media (max-width:640px){.gce-ce-bar{grid-template-columns:minmax(0,1fr) auto}.gce-ce-track{grid-column:1/-1}.gce-ce-val{white-space:normal;text-align:right}}",
      ".gce-ce-bar>span{min-width:0;overflow-wrap:anywhere}",
      ".gce-ce-bars{max-width:100%;min-width:0}",
      "html[data-theme='dark'] .gce-ce,html.dark .gce-ce{background:#121A24;color:#E6EEF7;border-color:#35506B;border-top-color:#D95C68}",
      "html[data-theme='dark'] .gce-ce h2,html.dark .gce-ce h2,html[data-theme='dark'] .gce-ce h3,html.dark .gce-ce h3,html[data-theme='dark'] .gce-ce h4,html.dark .gce-ce h4,html[data-theme='dark'] .gce-ce summary,html.dark .gce-ce summary{color:#9CC4EC}",
      "html[data-theme='dark'] .gce-ce-note,html.dark .gce-ce-note,html[data-theme='dark'] .gce-ce-scope,html.dark .gce-ce-scope,html[data-theme='dark'] .gce-ce-miss,html.dark .gce-ce-miss{color:#DCE6F2}",
      "html[data-theme='dark'] .gce-ce select,html.dark .gce-ce select,html[data-theme='dark'] .gce-ce-table,html.dark .gce-ce-table{background:#162230;color:#E6EEF7}",
      "html[data-theme='dark'] .gce-ce-table thead th,html.dark .gce-ce-table thead th,html[data-theme='dark'] .gce-ce-table caption,html.dark .gce-ce-table caption{background:#1D2E42;color:#E6EEF7}",
      "html[data-theme='dark'] .gce-ce-track,html.dark .gce-ce-track{background:#24384E}html[data-theme='dark'] .gce-ce-fill,html.dark .gce-ce-fill{background:#6AA6E0}",
      "html[data-theme='dark'] .gce-ce-btn.secondary,html.dark .gce-ce-btn.secondary{background:#162230;color:#9CC4EC;border-color:#6AA6E0}",
    ].join("");
    document.head.appendChild(st);
  }

  /* ---------- Rendering ---------- */
  const table = (caption, cols, rows, fr) => {
    let h = '<div class="gce-ce-scroll" role="region" tabindex="0" aria-label="' + esc(caption) + '"><table class="gce-ce-table" role="table" data-no-visual><caption>' + esc(caption) + "</caption><thead role=\"rowgroup\"><tr role=\"row\">";
    for (const c of cols) h += '<th scope="col" role="columnheader"' + (c[2] !== "text" ? ' class="gce-ce-num"' : "") + ">" + esc(fr ? c[1] : c[0]) + "</th>";
    h += "</tr></thead><tbody role=\"rowgroup\">";
    for (const r of rows) {
      h += "<tr role=\"row\">";
      r.forEach((v, i) => {
        const c = cols[i];
        const miss = v === "__held__" || blank(v);
        h += "<td role=\"cell\" data-label=\"" + esc(fr ? c[1] : c[0]) + '"' + (c[2] !== "text" ? ' class="gce-ce-num' + (miss ? " gce-ce-miss" : "") + '"' : "") + ">" + esc(c[2] === "text" && !miss ? v : fmt(v, c[2], fr)) + "</td>";
      });
      h += "</tr>";
    }
    return h + "</tbody></table></div>";
  };
  const bars = (items, fr) => {
    const vals = items.filter((b) => typeof b[1] === "number");
    if (!vals.length) return "";
    const max = items[0][2] === "pct" ? 100 : Math.max(...vals.map((b) => b[1]), 1);
    let h = '<div class="gce-ce-bars" aria-hidden="true">';
    for (const b of items.slice(0, 30)) {
      const ok = typeof b[1] === "number";
      const w = ok ? Math.max(0, Math.min(100, (b[1] / max) * 100)) : 0;
      h += '<div class="gce-ce-bar"><span>' + esc(b[0]) + '</span><span class="gce-ce-track"><span class="gce-ce-fill" style="width:' + w.toFixed(1) + '%"></span></span><span class="gce-ce-val' + (ok ? "" : " gce-ce-miss") + '">' + esc(fmt(b[1], b[2], fr)) + "</span></div>";
    }
    return h + "</div>";
  };

  function mountWidget(mount, ix, opts) {
    const id = "gce-ce-" + ++uid;
    const fixedGroup = mount.getAttribute("data-gce-ce-group") || "";
    const fixedOrg = mount.getAttribute("data-gce-ce-org") || "";
    const hTag = /^h[2-4]$/.test(mount.getAttribute("data-gce-ce-heading") || "") ? mount.getAttribute("data-gce-ce-heading") : "h2";
    const sub = "h" + Math.min(Number(hTag[1]) + 1, 5);
    const params = new URLSearchParams(location.search);
    const groupKeys = ix.groups.map((g) => g.key);
    const orgIds = new Set(ix.organizations.map((o) => o.id));
    const state = {
      org: fixedOrg || (orgIds.has(params.get("ce_org")) ? params.get("ce_org") : PS),
      group: groupKeys.includes(fixedGroup) ? fixedGroup : groupKeys.includes(params.get("ce_group")) ? params.get("ce_group") : groupKeys[0],
      year: /^\d{4}$/.test(params.get("ce_year") || "") ? Number(params.get("ce_year")) : null,
      subs: {},
    };
    let orgData = null;
    let psData = null;
    const lastRows = {};

    const keepUrl = () => {
      const u = new URL(location.href);
      if (!fixedOrg) state.org === PS ? u.searchParams.delete("ce_org") : u.searchParams.set("ce_org", state.org);
      if (!fixedGroup) u.searchParams.set("ce_group", state.group);
      state.year ? u.searchParams.set("ce_year", String(state.year)) : u.searchParams.delete("ce_year");
      history.replaceState(history.state, "", u.href);
    };

    async function ensure() {
      psData = await load(DATA + "public-service.json");
      orgData = state.org === PS ? psData : await load(DATA + "org/" + state.org + ".json");
    }

    /* Returns {status, rows, cols, title, scopeText, csvRows, subOptions} for one block. */
    function evaluate(b, d, fr, g, isPs) {
      const res = { b, status: "yes", rows: [], subOptions: null, subValue: null, years: [] };
      let rows = [];
      if (b.kind === "group") {
        if (b.id === "snps") {
          const all = b.snpsRows(d, g);
          if (!all.length) return { ...res, status: "noGroup" };
          const measures = [...new Map(all.map((r) => [r[3], fr ? r[4] : r[3]])).entries()];
          res.subOptions = measures;
          const chosen = measures.some((m) => m[0] === state.subs[b.id]) ? state.subs[b.id] : measures[0][0];
          res.subValue = chosen;
          res.years = [2023, 2025];
          if (state.year && !res.years.includes(state.year)) return { ...res, status: "noYear" };
          rows = all.filter((r) => r[3] === chosen).map((r) => [fr ? r[2] : r[1], r[5], r[6], r[7]]);
          res.rows = rows;
          return res;
        }
        const labels = b.labels(g);
        if (!labels || !labels.length) return { ...res, status: "noGroup" };
        const raw = b.raw(d);
        if (!raw.length) return { ...res, status: "noOrg" };
        const present = labels.filter((l) => l === "*" || raw.some((r) => b.rowLabel(r) === l));
        if (!present.length) return { ...res, status: "noGroup" };
        if (b.fixedPeriod) {
          res.years = years(b.fixedPeriod);
          if (state.year && !res.years.includes(state.year)) return { ...res, status: "noYear" };
        }
        if (b.sub === "label") {
          res.subOptions = present.map((l) => [l, fr ? b.labelFr(d, l) || l : l]);
          const chosen = present.includes(state.subs[b.id]) ? state.subs[b.id] : present[0];
          res.subValue = chosen;
          res.rows = b.build(d, chosen, fr, ix);
          return res;
        }
        rows = raw.filter((r) => present.includes(b.rowLabel(r)) || present[0] === "*");
        if (b.period) {
          res.years = [...new Set(rows.flatMap((r) => years(b.period(r))))].sort();
          if (state.year) {
            rows = rows.filter((r) => coversYear(b.period(r), state.year));
            if (!rows.length) return { ...res, status: "noYear" };
          }
        }
        res.rows = rows.map((r) => b.out(r, fr, ix, g));
        return res;
      }
      // Organization-wide blocks
      const raw = b.raw(d);
      if (!raw.length) return { ...res, status: "noOrg" };
      if (b.fixedPeriod || b.fixedPeriods) {
        res.years = b.fixedPeriods || years(b.fixedPeriod);
        if (state.year && !res.years.includes(state.year)) return { ...res, status: "noYear" };
      }
      if (b.id === "hrinfo") {
        const qs = [...new Set(raw.map((r) => r[2]))];
        res.subOptions = qs.map((q) => [q, q + ". " + ((ix.questions.hrinfo[q] || [q, q])[fr ? 1 : 0]).replace(/^Question \d+\. /, "")]);
        const chosen = qs.includes(state.subs[b.id]) ? state.subs[b.id] : qs[0];
        res.subValue = chosen;
        res.rows = raw.filter((r) => r[2] === chosen).map((r) => [fr ? r[1] : r[0], r[3], r[4]]);
        return res;
      }
      let pool = raw;
      if (b.id === "pscFlows") {
        const sets = [...new Map(raw.map((r) => [r[1], fr ? r[2] : r[1]])).entries()];
        res.subOptions = sets;
        const chosen = sets.some((s) => s[0] === state.subs[b.id]) ? state.subs[b.id] : (sets.find((s) => s[0] === "Inflow (hiring)") || sets[0])[0];
        res.subValue = chosen;
        pool = raw.filter((r) => r[1] === chosen);
      }
      if (b.period) {
        res.years = [...new Set(pool.flatMap((r) => years(b.period(r))))].sort();
        let target = state.year;
        if (!target) target = Math.max(...res.years);
        pool = pool.filter((r) => coversYear(b.period(r), target));
        if (!pool.length) return { ...res, status: "noYear" };
      }
      res.rows = b.id === "pscFlows" ? pool.map((r) => [r[0], fr ? r[4] : r[3], r[5]]) : pool.map((r) => b.out(r, fr, ix));
      return res;
    }

    function orgName(fr) {
      if (state.org === PS) return t("ps", fr);
      const o = ix.organizations.find((x) => x.id === state.org);
      return o ? (fr ? o.fr : o.en) : state.org;
    }

    function blockHtml(res, fr, g, isPsBlock) {
      const b = res.b;
      const name = isPsBlock ? t("ps", fr) : orgName(fr);
      let h = '<section class="gce-ce-block" data-ce-block="' + b.id + '"><' + sub + ">" + esc(fr ? b.title[1] : b.title[0]) + "</" + sub + ">";
      const groupTxt = b.kind === "group" ? (fr ? g.fr : g.en) : fr ? "Tous les employés" : "All employees";
      h += '<p class="gce-ce-scope"><strong>' + esc(t("scope", fr)) + "</strong> : ".replace(fr ? "" : " :", fr ? "" : ":") + esc(name) + " · " + esc(groupTxt) + " · " + esc(fr ? b.measure[1] : b.measure[0]) + "</p>";
      if (res.status !== "yes") {
        let msg;
        if (res.status === "noGroup") msg = fr ? b.notCovered[1] : b.notCovered[0];
        else if (res.status === "noOrg") msg = fr ? "Cette source ne contient aucune ligne pour cet organisme." : "This source has no rows for this organization.";
        else msg = t("unavailableYear", fr) + " " + state.year + ". " + t("available", fr) + " : ".replace(fr ? "" : " :", fr ? "" : ":") + res.years.join(", ") + ".";
        h += '<p class="gce-ce-note">' + esc(msg) + "</p>";
        return h + sourceLine(b, fr, isPsBlock, false) + "</section>";
      }
      if (res.subOptions && res.subOptions.length > 1) {
        const lab = b.sub === "label" ? t("show", fr) : b.sub === "question" ? t("question", fr) : b.sub === "measure" ? t("measure", fr) : t("dataset", fr);
        const sid = id + "-" + b.id + "-sub";
        h += '<div class="gce-ce-controls"><div class="gce-ce-field"><label for="' + sid + '">' + esc(lab) + '</label><select id="' + sid + '" data-ce-sub="' + b.id + '">';
        for (const [v, l] of res.subOptions) h += '<option value="' + esc(v) + '"' + (v === res.subValue ? " selected" : "") + ">" + esc(l) + "</option>";
        h += "</select></div></div>";
      } else if (res.subOptions && res.subOptions.length === 1 && b.sub === "label") {
        h += '<p class="gce-ce-note">' + esc(t("show", fr)) + (fr ? " : " : ": ") + esc(res.subOptions[0][1]) + "</p>";
      }
      const bs = b.bars(res.rows, fr);
      h += bars(bs, fr);
      const cap = (fr ? b.title[1] : b.title[0]) + " · " + name + (res.subValue && b.sub !== "measure" && b.sub !== "dataset" ? "" : "");
      h += table(cap, b.cols, res.rows, fr);
      h += '<p class="gce-ce-note"><strong>' + esc(t("limits", fr)) + "</strong>" + (fr ? " : " : ": ") + esc(fr ? b.limits[1] : b.limits[0]) + "</p>";
      lastRows[b.id + (isPsBlock ? "-ps" : "")] = { b, rows: res.rows, name, sub: res.subValue };
      return h + sourceLine(b, fr, isPsBlock, true) + "</section>";
    }

    function sourceLine(b, fr, isPsBlock, withDl) {
      const path = isPsBlock && b.csvPs ? b.csvPs : b.csv;
      let h = '<div class="gce-ce-actions">';
      if (withDl) h += '<button type="button" class="gce-ce-btn" data-ce-dl="' + b.id + (isPsBlock ? "-ps" : "") + '">' + esc(t("dl", fr)) + "</button>";
      h += '<a class="gce-ce-btn secondary" href="' + esc(new URL(path, BASE).href) + '" download>' + esc(path.endsWith(".json") ? (fr ? "Fichier source complet (JSON)" : "Full source file (JSON)") : t("full", fr)) + "</a>";
      h += '<span class="gce-ce-note">' + esc(t("reg", fr)) + (fr ? " : " : ": ") + esc(b.reg) + "</span></div>";
      return h;
    }

    function render() {
      const fr = isFr(mount);
      const g = ix.groups.find((x) => x.key === state.group);
      const isPs = state.org === PS;
      let h = "<" + hTag + ">" + esc(t("title", fr)) + "</" + hTag + "><p>" + esc(t("intro", fr)) + "</p>";
      h += '<div class="gce-ce-controls">';
      if (!fixedOrg) {
        h += '<div class="gce-ce-field"><label for="' + id + '-org">' + esc(t("org", fr)) + '</label><select id="' + id + '-org" data-ce="org"><option value="' + PS + '">' + esc(t("ps", fr)) + "</option>";
        const sorted = [...ix.organizations].sort((a, b2) => (fr ? a.fr : a.en).localeCompare(fr ? b2.fr : b2.en, fr ? "fr" : "en"));
        for (const o of sorted) h += '<option value="' + esc(o.id) + '"' + (o.id === state.org ? " selected" : "") + ">" + esc(fr ? o.fr : o.en) + "</option>";
        h += "</select></div>";
      }
      if (!fixedGroup) {
        h += '<div class="gce-ce-field"><label for="' + id + '-group">' + esc(t("group", fr)) + '</label><select id="' + id + '-group" data-ce="group">';
        for (const x of ix.groups) h += '<option value="' + x.key + '"' + (x.key === state.group ? " selected" : "") + ">" + esc(fr ? x.fr : x.en) + "</option>";
        h += "</select></div>";
      }
      const allYears = new Set();
      for (const b of BLOCKS) {
        for (const d of [orgData, psData]) {
          if (!d) continue;
          const raw = b.raw(d);
          if (b.period) raw.forEach((r) => years(b.period(r)).forEach((y) => allYears.add(y)));
        }
        (b.fixedPeriods || (b.fixedPeriod ? years(b.fixedPeriod) : [])).forEach((y) => allYears.add(y));
      }
      [2023, 2025].forEach((y) => allYears.add(y));
      h += '<div class="gce-ce-field"><label for="' + id + '-year">' + esc(t("period", fr)) + '</label><select id="' + id + '-year" data-ce="year"><option value="">' + esc(t("latest", fr)) + "</option>";
      for (const y of [...allYears].sort((a, b2) => b2 - a)) h += '<option value="' + y + '"' + (y === state.year ? " selected" : "") + ">" + y + "</option>";
      h += "</select></div></div>";
      h += '<p class="gce-ce-note">' + esc(t("periodNote", fr)) + "</p>";

      const groupBlocks = BLOCKS.filter((b) => b.kind === "group");
      const orgBlocks = BLOCKS.filter((b) => b.kind === "org");
      const main = [];
      const psCtx = [];
      for (const b of groupBlocks) {
        if (b.psOnly) psCtx.push(evaluate(b, psData, fr, g, true));
        else main.push(evaluate(b, orgData, fr, g, isPs));
      }
      const wide = orgBlocks.map((b) => evaluate(b, orgData, fr, g, isPs));

      // Availability summary
      h += '<div class="gce-ce-scroll gce-ce-sumwrap" role="region" tabindex="0" aria-label="' + esc(t("summary", fr)) + '"><table class="gce-ce-sum" data-no-visual><caption class="gce-ce-note" style="text-align:left;font-weight:600">' + esc(t("summary", fr)) + '</caption><tbody>';
      const label = (s) => (s === "yes" ? t("yes", fr) : s === "noGroup" ? t("noGroup", fr) : s === "noOrg" ? t("noOrg", fr) : t("noYear", fr));
      for (const r of [...main, ...(isPs ? psCtx : [])]) h += '<tr><th scope="row">' + esc(fr ? r.b.title[1] : r.b.title[0]) + "</th><td>" + esc(label(r.status)) + "</td></tr>";
      if (!isPs) for (const r of psCtx) h += '<tr><th scope="row">' + esc(fr ? r.b.title[1] : r.b.title[0]) + "</th><td>" + esc(r.status === "yes" ? t("psOnly", fr) : label(r.status)) + "</td></tr>";
      h += "</tbody></table></div>";

      for (const r of main) h += blockHtml(r, fr, g, isPs);
      if (isPs) for (const r of psCtx) h += blockHtml(r, fr, g, true);
      else {
        h += '<details><summary>' + esc(t("psContext", fr)) + "</summary>";
        for (const r of psCtx) h += blockHtml(r, fr, g, true);
        h += "</details>";
      }
      h += '<details' + (opts.openWide ? " open" : "") + "><summary>" + esc(t("orgWide", fr)) + (isPs ? "" : " · " + esc(orgName(fr))) + "</summary>";
      for (const r of wide) h += blockHtml(r, fr, g, isPs);
      h += "</details>";

      const openDetails = [...mount.querySelectorAll("details")].map((d) => d.open);
      const focusId = document.activeElement && mount.contains(document.activeElement) ? document.activeElement.id : null;
      mount.innerHTML = h;
      mount.querySelectorAll("details").forEach((d, i) => {
        if (openDetails[i]) d.open = true;
      });
      if (fr) frTypo(mount);
      if (focusId) document.getElementById(focusId)?.focus();
      mount.querySelectorAll("select[data-ce]").forEach((s) =>
        s.addEventListener("change", async () => {
          const k = s.getAttribute("data-ce");
          if (k === "year") state.year = s.value ? Number(s.value) : null;
          else state[k] = s.value;
          keepUrl();
          if (k === "org") await ensure().catch(() => {});
          render();
        })
      );
      mount.querySelectorAll("select[data-ce-sub]").forEach((s) =>
        s.addEventListener("change", () => {
          state.subs[s.getAttribute("data-ce-sub")] = s.value;
          render();
        })
      );
      mount.querySelectorAll("[data-ce-dl]").forEach((btn) =>
        btn.addEventListener("click", () => {
          const key = btn.getAttribute("data-ce-dl");
          const entry = lastRows[key];
          if (!entry) return;
          const frNow = isFr(mount);
          const header = [frNow ? "Organisme" : "Organization", frNow ? "Groupe sélectionné" : "Selected group", ...(entry.sub ? [frNow ? "Sélection dans la source" : "Selection in source"] : []), ...entry.b.cols.map((c) => (frNow ? c[1] : c[0])), frNow ? "IDs du registre" : "Register IDs"];
          const gg = ix.groups.find((x) => x.key === state.group);
          const rows = entry.rows.map((r) => [entry.name, entry.b.kind === "group" ? (frNow ? gg.fr : gg.en) : "", ...(entry.sub ? [entry.sub] : []), ...r.map(csvVal), entry.b.reg]);
          downloadCsv("GC-Equity-" + entry.b.id + "-" + (key.endsWith("-ps") ? PS : state.org) + "-" + state.group + (state.year ? "-" + state.year : "") + "-" + (frNow ? "fr" : "en") + ".csv", header, rows);
        })
      );
    }

    mount.classList.add("gce-ce");
    mount.setAttribute("aria-live", "off");
    ensure()
      .then(render)
      .catch(() => {
        const fr = isFr(mount);
        mount.innerHTML = '<p role="alert">' + esc(t("failed", fr)) + "</p>";
      });
    new MutationObserver(() => orgData && render()).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

  async function mountExplicit() {
    const mounts = [...document.querySelectorAll("section.gce-ce-mount:not([data-gce-ce-ready])")];
    if (!mounts.length) return;
    styles();
    let ix;
    try {
      ix = await load(DATA + "index.json");
    } catch (_e) {
      mounts.forEach((m) => {
        m.classList.add("gce-ce");
        m.innerHTML = '<p role="alert">' + esc(t("failed", isFr(m))) + "</p>";
      });
      return;
    }
    ix.tbsFr = { "Women": "Femmes", "Indigenous peoples": "Autochtones", "Persons with disabilities": "Personnes en situation de handicap", "Members of visible minorities": "Membres des minorités visibles", "Black employees": "Personnel noir" };
    for (const m of mounts) {
      m.setAttribute("data-gce-ce-ready", "1");
      if (m.getAttribute("data-gce-ce-lazy") === "1") {
        const prompt = () => {
          const fr = isFr(m);
          m.classList.add("gce-ce");
          m.innerHTML = "<h2>" + esc(t("title", fr)) + "</h2><p>" + esc(t("intro", fr)) + '</p><button type="button" class="gce-ce-btn">' + esc(t("load", fr)) + "</button>";
          m.querySelector("button").addEventListener("click", (ev) => {
            ev.target.disabled = true;
            ev.target.textContent = t("loading", isFr(m));
            mountWidget(m, ix, { openWide: true });
          });
        };
        prompt();
        new URLSearchParams(location.search).get("ce") === "1" ? mountWidget(m, ix, { openWide: true }) : null;
      } else {
        mountWidget(m, ix, {});
      }
    }
  }

  async function mountProfile() {
    const root = document.getElementById("gce-depth-root");
    if (!root || document.getElementById("gce-ce-profile")) return;
    const parts = location.pathname.split("/").filter(Boolean);
    const slug = parts[parts.length - 1] === "index.html" ? parts[parts.length - 2] : parts[parts.length - 1];
    try {
      const ix = await load(DATA + "index.json");
      if (!ix.organizations.some((o) => o.id === slug)) return;
      const box = document.createElement("section");
      box.id = "gce-ce-profile";
      box.className = "gce-ce-mount";
      box.setAttribute("data-gce-ce-org", slug);
      box.setAttribute("data-gce-ce-lazy", "1");
      const after = document.getElementById("gce-dept-waves-root") || root;
      after.insertAdjacentElement("afterend", box);
      mountExplicit();
    } catch (_e) {
      /* Profile comparison is optional. */
    }
  }

  const boot = () => {
    mountExplicit();
    mountProfile();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
