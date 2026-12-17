/* Shared bilingual inline evidence block for Wave 1 SNPS 2023 and 2025 equity subgroups and trends.
 * Reads verified PSC open data extracts from data/snps-wave1-2026-12/snps-wave1-summary.json.
 * Preserves published suppression (never converts missing values to zero) and direct CSV downloads.
 */
(() => {
  "use strict";
  const current = document.currentScript;
  if (!current) return;
  const BASE = new URL("../", current.src);
  const DATA_URL = new URL("data/snps-wave1-2026-12/snps-wave1-summary.json", BASE).href;
  const FPS = "Federal Public Service";
  const frTypo = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const v = n.nodeValue.replace(/ ([:;?!%»$])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
      if (v !== n.nodeValue) n.nodeValue = v;
    }
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const csvCell = (v) => {
    let s = String(v ?? "");
    if (/^\s*[=+@]/.test(s) || /^\s*-(?!\d+(?:[.,]\d+)?$)/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const isFr = (node) => {
    const fixed = node && node.getAttribute && node.getAttribute("data-gce-w1-lang");
    if (fixed === "fr") return true;
    if (fixed === "en") return false;
    const langHost = node && node.closest && node.closest("[lang]");
    if (langHost && langHost !== document.documentElement) {
      return (langHost.getAttribute("lang") || "").toLowerCase().startsWith("fr");
    }
    const qs = new URLSearchParams(location.search).get("lang");
    if (qs === "fr") return true;
    if (qs === "en") return false;
    return (document.documentElement.lang || "").toLowerCase().startsWith("fr");
  };
  const fmtNum = (n, fr) => (n === null || n === undefined || n === "" ? (fr ? "Supprimé / non publié" : "Suppressed / unpublished") : Number(n).toLocaleString(fr ? "fr-CA" : "en-CA"));
  const fmtPct = (n, fr) => (n === null || n === undefined || n === "" ? (fr ? "Supprimé / non publié" : "Suppressed / unpublished") : (fr ? Number(n).toLocaleString("fr-CA") + " %" : Number(n).toLocaleString("en-CA") + "%"));
  const fmtDiff = (d, fr) => {
    if (d === null || d === undefined) return fr ? "Non comparable" : "Not comparable";
    const sign = d > 0 ? "+" : "";
    return sign + Number(d).toLocaleString(fr ? "fr-CA" : "en-CA") + (fr ? " pt" : " pp");
  };

  function injectStyles() {
    if (document.getElementById("gce-w1-style")) return;
    const st = document.createElement("style");
    st.id = "gce-w1-style";
    st.textContent = [
      ".gce-w1-block{margin:1.75rem 0;padding:1.25rem 1.25rem 1.35rem;border-top:2px solid #B23844;border-right:1px solid #C9D8E8;border-bottom:1px solid #C9D8E8;border-left:1px solid #C9D8E8;border-radius:6px;background:#FFFFFF;color:#1B263B;box-sizing:border-box;max-width:100%}",
      ".gce-w1-head{background:#EAF3FB;margin:-1.25rem -1.25rem 1rem;padding:0.9rem 1.25rem;border-bottom:1px solid #D4E4F4;border-radius:4px 4px 0 0}",
      ".gce-w1-head h2,.gce-w1-head h3{margin:0 0 0.35rem;color:#2D6099;font-size:1.22rem;line-height:1.3}",
      ".gce-w1-head p{margin:0;font-size:0.94rem;line-height:1.45;color:#26374A}",
      ".gce-w1-controls{display:flex;flex-wrap:wrap;gap:0.75rem 1rem;align-items:flex-end;margin:0.75rem 0 1rem}",
      ".gce-w1-field{display:flex;flex-direction:column;gap:0.25rem;min-width:180px;flex:1 1 210px}",
      ".gce-w1-field label{font-weight:600;font-size:0.88rem;color:#1B263B}",
      ".gce-w1-field select{padding:0.45rem 0.55rem;border:1px solid #8EA7C2;border-radius:4px;background:#FFFFFF;color:#1B263B;font-size:0.94rem;max-width:100%}",
      ".gce-w1-bars{display:flex;flex-direction:column;gap:0.42rem;margin:0.75rem 0 1rem}",
      ".gce-w1-bar-row{display:grid;grid-template-columns:minmax(130px,220px) 1fr auto;gap:0.5rem;align-items:center;font-size:0.9rem}",
      ".gce-w1-bar-row.is-focus{font-weight:700;background:#F2F7FC;padding:0.2rem 0.35rem;border-radius:4px}",
      ".gce-w1-bar-track{height:14px;background:#E8F0F8;border-radius:3px;overflow:hidden;position:relative}",
      ".gce-w1-bar-fill{height:100%;background:#2D6099;border-radius:3px}",
      ".gce-w1-bar-row.is-focus .gce-w1-bar-fill{background:#1B4370}",
      ".gce-w1-bar-val{font-variant-numeric:tabular-nums;white-space:nowrap;color:#1B263B}",
      ".gce-w1-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0.75rem 0;border:1px solid #D4E4F4;border-radius:4px}",
      ".gce-w1-table{width:100%;border-collapse:collapse;font-size:0.9rem;background:#FFFFFF}",
      ".gce-w1-table caption{text-align:left;font-weight:600;padding:0.55rem 0.7rem;background:#F5F9FD;color:#1B263B;border-bottom:1px solid #D4E4F4}",
      ".gce-w1-table th,.gce-w1-table td{padding:0.5rem 0.65rem;border-bottom:1px solid #E2ECF5;text-align:left;vertical-align:top}",
      ".gce-w1-table thead th{background:#EAF3FB;color:#1B263B;font-weight:700}",
      ".gce-w1-table tbody tr.is-focus{background:#F2F7FC;font-weight:600}",
      ".gce-w1-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".gce-w1-actions{display:flex;flex-wrap:wrap;gap:0.6rem;align-items:center;margin:0.75rem 0 0.5rem}",
      ".gce-w1-btn{display:inline-block;padding:0.42rem 0.78rem;border:1px solid #2D6099;border-radius:4px;background:#2D6099;color:#FFFFFF;font-size:0.88rem;font-weight:600;text-decoration:none;cursor:pointer}",
      ".gce-w1-btn.secondary{background:#FFFFFF;color:#2D6099}",
      ".gce-w1-btn:hover,.gce-w1-btn:focus-visible{outline:2px solid #2D6099;outline-offset:2px}",
      ".gce-w1-note{font-size:0.86rem;line-height:1.45;color:#3B4D61;margin:0.45rem 0 0}",
      ".gce-w1-note a{color:#2D6099}",
      "@media (max-width:640px){.gce-w1-bar-row{grid-template-columns:1fr auto}.gce-w1-bar-track{grid-column:1 / -1}}",
      "html[data-theme='dark'] .gce-w1-block,html.dark .gce-w1-block{background:#121A24;color:#E6EEF7;border-color:#35506B;border-top-color:#D95C68}",
      "html[data-theme='dark'] .gce-w1-head,html.dark .gce-w1-head{background:#1A2838;border-bottom-color:#35506B}",
      "html[data-theme='dark'] .gce-w1-head h2,html.dark .gce-w1-head h2,html[data-theme='dark'] .gce-w1-head h3,html.dark .gce-w1-head h3{color:#9CC4EC}",
      "html[data-theme='dark'] .gce-w1-head p,html.dark .gce-w1-head p,html[data-theme='dark'] .gce-w1-note,html.dark .gce-w1-note,html[data-theme='dark'] .gce-w1-field label,html.dark .gce-w1-field label,html[data-theme='dark'] .gce-w1-bar-val,html.dark .gce-w1-bar-val{color:#DCE6F2}",
      "html[data-theme='dark'] .gce-w1-field select,html.dark .gce-w1-field select,html[data-theme='dark'] .gce-w1-table,html.dark .gce-w1-table{background:#162230;color:#E6EEF7;border-color:#35506B}",
      "html[data-theme='dark'] .gce-w1-table caption,html.dark .gce-w1-table caption,html[data-theme='dark'] .gce-w1-table thead th,html.dark .gce-w1-table thead th{background:#1D2E42;color:#E6EEF7}",
      "html[data-theme='dark'] .gce-w1-table tbody tr.is-focus,html.dark .gce-w1-table tbody tr.is-focus,html[data-theme='dark'] .gce-w1-bar-row.is-focus,html.dark .gce-w1-bar-row.is-focus{background:#1E334A}",
      "html[data-theme='dark'] .gce-w1-bar-track,html.dark .gce-w1-bar-track{background:#24384E}",
      "html[data-theme='dark'] .gce-w1-bar-fill,html.dark .gce-w1-bar-fill{background:#6AA6E0}",
      "html[data-theme='dark'] .gce-w1-btn.secondary,html.dark .gce-w1-btn.secondary{background:#162230;color:#9CC4EC;border-color:#6AA6E0}"
    ].join("");
    document.head.appendChild(st);
  }

  let dataPromise = null;
  function loadData() {
    if (!dataPromise) {
      dataPromise = fetch(DATA_URL).then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      });
    }
    return dataPromise;
  }

  let historicalPromise = null;
  function loadHistorical() {
    if (!historicalPromise) {
      historicalPromise = fetch(new URL("data/snps-2023-subgroup-barriers.json", BASE)).then(async response => {
        if (!response.ok) throw new Error("Historical staffing survey unavailable");
        const raw = await response.arrayBuffer();
        const bytes = [...new Uint8Array(await crypto.subtle.digest("SHA-256", raw))];
        if (raw.byteLength !== 54296 || bytes.map(n => n.toString(16).padStart(2, "0")).join("") !==
          "e5f888911412dcb370265ceaa38ed5d34bfa642a19e41d9b9694c8f84ab81346") {
          throw new Error("Historical staffing survey did not match verified source");
        }
        return JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(raw));
      });
    }
    return historicalPromise;
  }

  function downloadCsv(filename, headers, rows) {
    const body = "\ufeff" + [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
    if (window.GCEDownloads) return window.GCEDownloads.downloadText(filename, body, "text/csv;charset=utf-8");
    const blob = new Blob([body], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  }
  function downloadStatus(ok, fr) {
    return window.GCEDownloads ? window.GCEDownloads.statusText(ok ? "downloadStarted" : "downloadFailed", fr ? "fr" : "en")
      : (fr ? (ok ? "Téléchargement commencé." : "Le téléchargement n’a pas pu commencer.")
            : (ok ? "Download started." : "The download could not start."));
  }

  function initMount(mount, data) {
    const allowedViews = (mount.getAttribute("data-gce-w1-views") || "vmsub,indsub,disability,orient,ident,vm_trend,ind_trend")
      .split(",").map((s) => s.trim()).filter(Boolean);
    const focusGroup = (mount.getAttribute("data-gce-w1-focus") || "").trim();
    const headingTag = mount.getAttribute("data-gce-w1-heading") || "h2";

    let state = {
      view: allowedViews[0] || "vmsub",
      org: FPS,
      measure: "STA_14A",
      historyAnswer: 0,
    };

    const queryView = new URLSearchParams(location.search).get('staffing-subgroup');
    if (mount.id === "snps-wave1-subgroups" && ["vmsub2023", "disability2023", "region2023", "religion2023"].includes(queryView) && allowedViews.includes(queryView)) {
      state.view = queryView;
    }
    const viewCatalog = {
      vmsub: { kind: "dim", en: "Visible minority subgroups (SNPS 2025, GC-0165)", fr: "Sous-groupes de minorités visibles (SDIP 2025, GC-0165)" },
      vmsub2023: { kind: "history", family: "racialized",
        en: "Staffing barriers by racialized subgroup (2023)", fr: "Obstacles à la dotation par sous-groupe racisé (2023)" },
      disability2023: { kind: "history", family: "disability",
        en: "Staffing barriers by disability response (2023)", fr: "Obstacles à la dotation selon les réponses à la question sur le handicap (2023)" },
      region2023: { kind: "history", family: "region",
        en: "Staffing barriers by official work region (2023)", fr: "Obstacles à la dotation selon la région officielle de travail (2023)" },
      religion2023: { kind: "history", family: "religion",
        en: "Staffing barriers by religion response (2023)", fr: "Obstacles à la dotation selon la réponse sur la religion (2023)" },
      indsub: { kind: "dim", en: "Indigenous subgroups (SNPS 2025, GC-0166)", fr: "Sous-groupes autochtones (SDIP 2025, GC-0166)" },
      disability: { kind: "dim", en: "Type of disability (SNPS 2025, GC-0167)", fr: "Type d'incapacité (SDIP 2025, GC-0167)" },
      orient: { kind: "dim", en: "Sexual orientation (SNPS 2025, GC-0161)", fr: "Orientation sexuelle (SDIP 2025, GC-0161)" },
      ident: { kind: "dim", en: "Gender identity (SNPS 2025, GC-0162)", fr: "Identité de genre (SDIP 2025, GC-0162)" },
      vm_trend: { kind: "trend", en: "Racialized (visible minority): 2023 vs 2025 (GC-0124, GC-0146)", fr: "Personnes racisées (minorités visibles) : 2023 contre 2025 (GC-0124, GC-0146)" },
      ind_trend: { kind: "trend", en: "Indigenous and Indigenous subgroups: 2023 vs 2025 (GC-0125, GC-0141, GC-0147, GC-0166)", fr: "Autochtones et sous-groupes autochtones : 2023 contre 2025 (GC-0125, GC-0141, GC-0147, GC-0166)" },
    };

    function viewField(fr, uid) {
      return allowedViews.length > 1
        ? '<div class="gce-w1-field"><label for="' + uid + '-view">' + (fr ? "Série de données" : "Dataset cut") + '</label><select id="' + uid + '-view">' + allowedViews.map((v) => '<option value="' + esc(v) + '"' + (v === state.view ? " selected" : "") + ">" + esc(fr ? viewCatalog[v].fr : viewCatalog[v].en) + "</option>").join("") + "</select></div>"
        : "";
    }

    function connectView(uid) {
      const control = mount.querySelector("#" + uid + "-view");
      if (control) control.addEventListener("change", () => {
        state.view = control.value;
        render();
        document.getElementById(uid + "-view")?.focus({preventScroll:true});
      });
    }

    function renderHistorical() {
      const expectedView = state.view;
      const family = viewCatalog[expectedView].family;
      const fr = isFr(mount);
      const lang = fr ? 1 : 0;
      const uid = mount.id;
      const text = (en, french) => fr ? french : en;
      const title = viewCatalog[expectedView][fr ? "fr" : "en"];
      const source = text(
        "https://www.canada.ca/en/public-service-commission/services/staffing-and-non-partisanship-survey/2023-staffing-non-partisanship-survey.html",
        "https://www.canada.ca/fr/commission-fonction-publique/services/sondage-dotation-et-impartialite-politique/sondage-dotation-impartialite-politique-2023.html"
      );
      const report = text(
        "https://www.canada.ca/en/public-service-commission/services/publications/2023-staffing-non-partisanship-survey-report-results-federal-public-service.html",
        "https://www.canada.ca/fr/commission-fonction-publique/services/publications/sondage-dotation-impartialite-politique-2023-rapport-fonction-publique-federale.html"
      );
      const resource = text(
        "https://open.canada.ca/data/en/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039",
        "https://ouvert.canada.ca/data/fr/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039"
      );
      const notPublished = text("Not published", "Non publié");
      const noWeightedResponses = text("No weighted responses", "Aucune réponse pondérée");
      const scope = family === "region" ? text(
        "The official work region is where respondents officially report for work, whether or not they physically work there. It is not where the staffing process took place.",
        "La région indiquée est celle du bureau de travail officiel des répondants, même s’ils travaillent physiquement ailleurs. Elle n’indique pas où le processus de dotation s’est déroulé."
      ) : family === "religion" ? text(
        "The categories reflect how people answered the survey question about religion. The results do not show that religion caused the reported barriers.",
        "Les catégories reflètent les réponses à la question du sondage sur la religion. Les résultats ne montrent pas que la religion a causé les obstacles signalés."
      ) : "";
      const status = mount.querySelector('[data-w1-history-status]');
      let target = status;
      if (!status || status.dataset.w1HistoryStatus !== expectedView || status.dataset.lang !== String(lang)) {
        mount.className = "gce-w1-block";
        mount.innerHTML =
          '<div class="gce-w1-head"><' + headingTag + '>' + esc(title) + '</' + headingTag + '><p>' +
          esc(text(
            "People who took part in an advertised staffing process from September 16, 2022 to September 15, 2023 were asked whether bias or barriers put them at a disadvantage.",
            "On a demandé aux personnes qui ont participé à un processus de dotation annoncé du 16 septembre 2022 au 15 septembre 2023 si des préjugés ou des obstacles les avaient désavantagées."
          )) + '</p>' + (scope ? '<p>' + esc(scope) + '</p>' : '') + '</div><div class="gce-w1-controls">' + viewField(fr, uid) +
          '</div><div data-w1-history-status="' + esc(expectedView) + '" data-lang="' + lang + '"><p role="status">' +
          esc(text("Loading published results…", "Chargement des résultats publiés…")) + '</p></div>';
        connectView(uid);
        target = mount.querySelector('[data-w1-history-status]');
      }
      loadHistorical().then((bundle) => {
        if (state.view !== expectedView || isFr(mount) !== fr || !target.isConnected) return;
        const view = bundle.families[family];
        const allOrgs = bundle.organizations;
        // Use the literal public-service label in this source, without renaming any employer.
        const national = "Federal public service";
        const all = allOrgs.map((org, index) => [org, index]);
        const order = [...all].sort((a, b) => a[0][0] === national ? -1 : b[0][0] === national ? 1 : a[0][lang].localeCompare(b[0][lang], fr ? 'fr-CA' : 'en-CA'));
        const selected = all.find(([org]) => org[0] === state.org) || all.find(([org]) => org[0] === national);
        const familyLabels = {
          disability: ["Disability response", "Réponse sur le handicap"],
          region: ["Official work region", "Région officielle de travail"],
          religion: ["Religion response", "Réponse sur la religion"],
          racialized: ["Subgroup", "Sous-groupe"]
        };
        const groupLabel = familyLabels[family][lang];
        const baseLabel = text("Weighted total for the question", "Total pondéré pour la question");
        const weightLabel = text("Weighted total for this answer", "Total pondéré pour cette réponse");
        const pctLabel = text("Share who gave this answer", "Proportion ayant choisi cette réponse");
        const groupN = view.groups.length;
        const measurement = (entry, asCSV) => entry === null ? (asCSV ? "" : notPublished) :
          (asCSV ? String(entry / 10) : (entry / 10).toLocaleString(fr ? "fr-CA" : "en-CA",
            { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + (fr ? " %" : "%"));
        const weight = (entry) => entry === null ? notPublished : entry.toLocaleString(fr ? "fr-CA" : "en-CA");
        const answer = state.historyAnswer;
        const selection = (o) => view.groups.map((pair, index) => [pair, view.rows[o * groupN + index]]);
        const rows = selection(selected[1]).map(([group, entry]) =>
          '<tr><th scope="row">' + esc(group[lang]) + '</th><td class="gce-w1-num">' + esc(entry && entry[3] === 0 ? noWeightedResponses : measurement(entry && entry[answer], false)) +
          '</td><td class="gce-w1-num">' + esc(weight(entry && entry[4 + answer])) + '</td><td class="gce-w1-num">' +
          esc(weight(entry && entry[3])) + '</td></tr>').join("");
        const statusLabel = text("Publication status", "État de publication");
        const organization = text("Organization", "Organisation");
        const answerLabel = text("Answer", "Réponse");
        const accessibleTitle = title + ": " + selected[0][lang] + ", " + bundle.answer_labels[answer][lang];
        const focusedId = target.contains(document.activeElement) ? document.activeElement.id : "";
        target.innerHTML =
          '<div class="gce-w1-controls"><div class="gce-w1-field"><label for="' + uid + '-hist-org">' + esc(organization) +
          '</label><select id="' + uid + '-hist-org">' + order.map(([g, i]) =>
            '<option value="' + i + '"' + (i === selected[1] ? " selected" : "") + '>' + esc(g[lang]) + '</option>').join("") +
          '</select></div><div class="gce-w1-field"><label for="' + uid + '-hist-answer">' + esc(answerLabel) +
          '</label><select id="' + uid + '-hist-answer">' + bundle.answer_labels.slice(0,3).map((g, i) =>
            '<option value="' + i + '"' + (i === answer ? " selected" : "") + '>' + esc(g[lang]) + '</option>').join('') +
          '</select></div></div><div class="gce-w1-scroll" tabindex="0" role="region" aria-label="' + esc(accessibleTitle) +
          '"><table class="gce-w1-table"><caption>' + esc(accessibleTitle) +
          '</caption><thead><tr><th scope="col">' + esc(groupLabel) + '</th><th scope="col">' + esc(pctLabel) +
          '</th><th scope="col">' + esc(weightLabel) + '</th><th scope="col">' + esc(baseLabel) +
          '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
          '<div class="gce-w1-actions"><button type="button" class="gce-w1-btn" data-w1-hist-download aria-label="' +
          esc(text("Download displayed results (CSV)", "Télécharger les résultats affichés (CSV)") + ": " + accessibleTitle) + '">' +
          esc(text("Download displayed results (CSV)", "Télécharger les résultats affichés (CSV)")) +
          '</button><button type="button" class="gce-w1-btn secondary" data-w1-hist-all aria-label="' +
          esc(text("Download all 2023 results in this view (CSV)", "Télécharger tous les résultats de 2023 de cette vue (CSV)") + ": " + title) + '">' +
          esc(text("Download all 2023 results in this view (CSV)", "Télécharger tous les résultats de 2023 de cette vue (CSV)")) +
          '</button><span role="status" class="gce-download-status" data-w1-download-status></span></div>' +
          '<p class="gce-w1-note">' + esc(text(
            "Weights are used to calculate survey results. Weighted totals are not counts of people. Groups can overlap, so do not add them together. These are survey answers, not complaint or hiring outcomes. A result may not be published for a group.",
            "Les résultats du sondage sont pondérés. Les totaux pondérés ne sont pas des nombres de personnes. Les groupes peuvent se chevaucher, alors ne les additionnez pas. Il s’agit de réponses au sondage, et non de décisions d’embauche ou de résultats de plaintes. Un résultat peut ne pas être publié pour un groupe."
          )) + (family === "region" || family === "religion" ? ' ' + esc(text(
            "When the weighted total is zero, no percentage can be interpreted. This is different from a result the publisher did not release.",
            "Lorsque le total pondéré est nul, le pourcentage ne peut pas être interprété. Ce cas est distinct d’un résultat que la source n’a pas publié."
          )) : '') + '</p><p class="gce-w1-note">' +
          '<a href="' + esc(source) + '">' + esc(text("2023 survey questions", "Questions du sondage de 2023")) + '</a> · ' +
          '<a href="' + esc(report) + '">' + esc(text("2023 survey report", "Rapport du sondage de 2023")) + '</a> · ' +
          '<a href="' + esc(resource) + '">' + esc(text("Original published data", "Données originales publiées")) + '</a> (' + esc(view.source) + ').</p>';
        if (fr) frTypo(target);
        document.getElementById(uid + '-hist-org').addEventListener('change', (e) => {
          state.org = allOrgs[Number(e.target.value)][0]; renderHistorical();
        });
        document.getElementById(uid + '-hist-answer').addEventListener('change', (e) => {
          state.historyAnswer = Number(e.target.value); renderHistorical();
        });
        if (focusedId) document.getElementById(focusedId)?.focus({preventScroll:true});
        const exportData = (complete) => {
          const sourceId = text("Source ID", "Identifiant de la source");
          const headers = [organization, groupLabel, answerLabel, pctLabel, weightLabel, baseLabel, statusLabel, sourceId,
            text("Survey year", "Année du sondage"), text("Reference period starts", "Début de la période de référence"),
            text("Reference period ends", "Fin de la période de référence")];
          const groups = complete ? order : [selected];
          const answers = complete ? [0, 1, 2] : [answer];
          const selectedRows = groups.flatMap(([o, i]) => selection(i).flatMap(([g, entry]) =>
            answers.map(a => [o[lang], g[lang], bundle.answer_labels[a][lang],
              entry && entry[3] === 0 ? '' : measurement(entry && entry[a], true), entry ? entry[4 + a] : '', entry ? entry[3] : '',
              entry ? (entry[3] === 0 ? noWeightedResponses : text("Published", "Publié")) : notPublished, view.source, 2023, bundle.period_start, bundle.period_end])));
          const ok = downloadCsv("gc-equity-staffing-barriers-2023-" + family + "-" + (complete ? "all" : "selected") + "-" + (fr ? "fr" : "en") + ".csv", headers, selectedRows);
          const statusEl = target.querySelector("[data-w1-download-status]");
          if (statusEl) statusEl.textContent = downloadStatus(ok, fr);
        };
        target.querySelector('[data-w1-hist-download]').onclick = () => exportData(false);
        target.querySelector('[data-w1-hist-all]').onclick = () => exportData(true);
      }).catch(() => {
        if (state.view !== expectedView || isFr(mount) !== fr || !target.isConnected) return;
        target.innerHTML = '<p role="status">' + esc(text(
          "The 2023 table is unavailable right now. You can still open the original survey data.",
          "Le tableau de 2023 n’est pas accessible pour le moment. Vous pouvez toujours consulter les données originales du sondage."
        )) + '</p><p><a href="' + esc(resource) + '">' + esc(text("Open published data", "Ouvrir les données publiées")) + '</a></p>';
      });
    }

    function render() {
      if (viewCatalog[state.view]?.kind === "history") return renderHistorical();
      const fr = isFr(mount);
      const spec = viewCatalog[state.view] || viewCatalog.vmsub;
      const isTrend = spec.kind === "trend";
      const obj = isTrend ? data.trends[state.view] : data.dimensions[state.view];
      const measureList = isTrend ? data.trendMeasureOrder : data.measureOrder;
      if (!measureList.includes(state.measure)) state.measure = measureList[0];

      const orgList = Object.keys(obj.orgs).sort((a, b) => (a === FPS ? -1 : b === FPS ? 1 : (fr ? (data.orgLabelsFr[a] || a) : a).localeCompare(fr ? (data.orgLabelsFr[b] || b) : b, fr ? "fr" : "en")));
      if (!orgList.includes(state.org)) state.org = orgList[0] || FPS;

      const mDef = data.measures[state.measure];
      const orgLabel = fr ? (data.orgLabelsFr[state.org] || state.org) : state.org;
      const orgData = obj.orgs[state.org] || {};
      const baseCell = !isTrend ? (data.all2025[state.org]?.[state.measure] || null) : null;

      let rowsHtml = "";
      let barsHtml = "";
      let exportHeaders = [];
      let exportRows = [];

      if (!isTrend) {
        const entries = Object.keys(orgData).map((gEn) => {
          const cell = orgData[gEn]?.[state.measure];
          const pct = cell ? cell[0] : null;
          const n = cell ? cell[1] : null;
          const diff = pct !== null && baseCell && baseCell[0] !== null ? pct - baseCell[0] : null;
          return { gEn, gFr: obj.groupLabelsFr[gEn] || gEn, pct, n, diff };
        }).sort((a, b) => {
          if (a.pct === null && b.pct === null) return a.gEn.localeCompare(b.gEn);
          if (a.pct === null) return 1;
          if (b.pct === null) return -1;
          return mDef.dir === "neg" ? (b.pct - a.pct) : (a.pct - b.pct);
        });

        barsHtml = entries.map((r) => {
          const lbl = fr ? r.gFr : r.gEn;
          const isF = focusGroup && r.gEn.toLowerCase() === focusGroup.toLowerCase();
          const w = r.pct !== null ? Math.max(0, Math.min(100, r.pct)) : 0;
          return '<div class="gce-w1-bar-row' + (isF ? " is-focus" : "") + '"><span>' + esc(lbl) + '</span><div class="gce-w1-bar-track" aria-hidden="true"><div class="gce-w1-bar-fill" style="width:' + w + '%"></div></div><span class="gce-w1-bar-val">' + esc(fmtPct(r.pct, fr)) + "</span></div>";
        }).join("");

        exportHeaders = fr
          ? ["Organisme", "Sous-groupe", "Question", "Indicateur", "Pourcentage (%)", "Répondants pondérés (n)", "Ensemble de l'organisme (%)", "Écart (points de pourcentage)", "Identifiant registre"]
          : ["Organization", "Subgroup", "Question", "Measure", "Percentage (%)", "Weighted respondents (n)", "Organization overall (%)", "Difference (pp)", "Register ID"];

        rowsHtml = entries.map((r) => {
          const lbl = fr ? r.gFr : r.gEn;
          const isF = focusGroup && r.gEn.toLowerCase() === focusGroup.toLowerCase();
          exportRows.push([orgLabel, lbl, state.measure, fr ? mDef.fr : mDef.en, r.pct ?? "", r.n ?? "", baseCell ? baseCell[0] : "", r.diff ?? "", obj.registerId]);
          return '<tr' + (isF ? ' class="is-focus"' : "") + '><th scope="row">' + esc(lbl) + '</th><td class="gce-w1-num">' + esc(fmtPct(r.pct, fr)) + '</td><td class="gce-w1-num">' + esc(fmtNum(r.n, fr)) + '</td><td class="gce-w1-num">' + esc(fmtPct(baseCell ? baseCell[0] : null, fr)) + '</td><td class="gce-w1-num">' + esc(fmtDiff(r.diff, fr)) + "</td></tr>";
        }).join("");
      } else {
        const entries = Object.keys(orgData).map((gEn) => {
          const cell = orgData[gEn]?.[state.measure];
          const p23 = cell ? cell[0] : null;
          const n23 = cell ? cell[1] : null;
          const p25 = cell ? cell[2] : null;
          const n25 = cell ? cell[3] : null;
          const chg = p23 !== null && p25 !== null ? p25 - p23 : null;
          return { gEn, gFr: obj.groupLabelsFr[gEn] || gEn, p23, n23, p25, n25, chg };
        });

        barsHtml = entries.map((r) => {
          const lbl = fr ? r.gFr : r.gEn;
          const w = r.p25 !== null ? Math.max(0, Math.min(100, r.p25)) : 0;
          return '<div class="gce-w1-bar-row"><span>' + esc(lbl) + '</span><div class="gce-w1-bar-track" aria-hidden="true"><div class="gce-w1-bar-fill" style="width:' + w + '%"></div></div><span class="gce-w1-bar-val">' + esc(fmtPct(r.p25, fr)) + " (" + (fr ? "2023 : " : "2023: ") + esc(fmtPct(r.p23, fr)) + ")</span></div>";
        }).join("");

        exportHeaders = fr
          ? ["Organisme", "Groupe", "Question", "Indicateur", "2023 (%)", "2023 n", "2025 (%)", "2025 n", "Variation 2023-2025 (pt)", "Identifiants registre"]
          : ["Organization", "Group", "Question", "Measure", "2023 (%)", "2023 n", "2025 (%)", "2025 n", "Change 2023-2025 (pp)", "Register IDs"];

        rowsHtml = entries.map((r) => {
          const lbl = fr ? r.gFr : r.gEn;
          exportRows.push([orgLabel, lbl, state.measure, fr ? mDef.fr : mDef.en, r.p23 ?? "", r.n23 ?? "", r.p25 ?? "", r.n25 ?? "", r.chg ?? "", obj.registerIds]);
          return '<tr><th scope="row">' + esc(lbl) + '</th><td class="gce-w1-num">' + esc(fmtPct(r.p23, fr)) + '</td><td class="gce-w1-num">' + esc(fmtNum(r.n23, fr)) + '</td><td class="gce-w1-num">' + esc(fmtPct(r.p25, fr)) + '</td><td class="gce-w1-num">' + esc(fmtNum(r.n25, fr)) + '</td><td class="gce-w1-num">' + esc(fmtDiff(r.chg, fr)) + "</td></tr>";
        }).join("");
      }

      const fullCsvHref = new URL(obj.csv, BASE).href;
      const srcHref = isTrend ? (fr ? obj.source2025Fr : obj.source2025En) : (fr ? obj.sourceUrlFr : obj.sourceUrlEn);
      const src23Href = isTrend ? (fr ? obj.source2023Fr : obj.source2023En) : null;
      const uid = mount.id || ("gce-w1-" + Math.random().toString(36).slice(2, 8));

      const viewControl = viewField(fr, uid);

      const orgControl = '<div class="gce-w1-field"><label for="' + uid + '-org">' + (fr ? "Organisme (" + orgList.length + " publiés)" : "Organization (" + orgList.length + " published)") + '</label><select id="' + uid + '-org">' + orgList.map((o) => '<option value="' + esc(o) + '"' + (o === state.org ? " selected" : "") + ">" + esc(fr ? (data.orgLabelsFr[o] || o) : o) + "</option>").join("") + "</select></div>";

      const measureControl = '<div class="gce-w1-field"><label for="' + uid + '-q">' + (fr ? "Indicateur du sondage" : "Survey measure") + '</label><select id="' + uid + '-q">' + measureList.map((q) => '<option value="' + esc(q) + '"' + (q === state.measure ? " selected" : "") + ">" + esc(q + ": " + (fr ? data.measures[q].fr : data.measures[q].en)) + "</option>").join("") + "</select></div>";

      const thead = !isTrend
        ? "<tr><th scope='col'>" + (fr ? "Sous-groupe" : "Subgroup") + "</th><th scope='col' class='gce-w1-num'>" + (fr ? "Résultat 2025" : "2025 result") + "</th><th scope='col' class='gce-w1-num'>" + (fr ? "Répondants (n)" : "Weighted n") + "</th><th scope='col' class='gce-w1-num'>" + (fr ? "Ensemble" : "All respondents") + "</th><th scope='col' class='gce-w1-num'>" + (fr ? "Écart" : "Difference") + "</th></tr>"
        : "<tr><th scope='col'>" + (fr ? "Groupe" : "Group") + "</th><th scope='col' class='gce-w1-num'>2023</th><th scope='col' class='gce-w1-num'>2023 n</th><th scope='col' class='gce-w1-num'>2025</th><th scope='col' class='gce-w1-num'>2025 n</th><th scope='col' class='gce-w1-num'>" + (fr ? "Variation" : "Change") + "</th></tr>";

      mount.className = "gce-w1-block";
      mount.innerHTML =
        '<div class="gce-w1-head">' +
          "<" + headingTag + ">" + esc(fr ? obj.titleFr : obj.titleEn) + "</" + headingTag + ">" +
          "<p>" + esc(orgLabel) + " · " + esc(state.measure + ": " + (fr ? mDef.fr : mDef.en)) + " (" + esc(fr ? mDef.baseFr : mDef.baseEn) + ")</p>" +
        "</div>" +
        '<div class="gce-w1-controls">' + viewControl + orgControl + measureControl + "</div>" +
        '<div class="gce-w1-bars" aria-label="' + esc(fr ? "Graphique à barres des pourcentages publiés" : "Bar chart of published percentages") + '">' + barsHtml + "</div>" +
        '<div class="gce-w1-scroll" role="region" tabindex="0" aria-label="' + esc(fr ? "Tableau de données du sondage de dotation" : "Staffing survey data table") + '">' +
          '<table class="gce-w1-table"><caption>' + esc((fr ? obj.titleFr : obj.titleEn) + " (" + orgLabel + ", " + state.measure + ")") + "</caption><thead>" + thead + "</thead><tbody>" + rowsHtml + "</tbody></table>" +
        "</div>" +
        '<div class="gce-w1-actions">' +
          '<button type="button" class="gce-w1-btn" data-w1-dl-view="1" aria-label="' + esc((fr ? "Télécharger les lignes affichées (CSV)" : "Download displayed rows (CSV)") + ": " + (fr ? obj.titleFr : obj.titleEn) + " (" + orgLabel + ", " + state.measure + ")") + '">' + (fr ? "Télécharger les lignes affichées (CSV)" : "Download displayed rows (CSV)") + "</button>" +
          '<a class="gce-w1-btn secondary" href="' + esc(fullCsvHref) + '" download>' + (fr ? "Télécharger le fichier complet vérifié (CSV)" : "Download full verified dataset (CSV)") + "</a>" +
          '<span role="status" class="gce-download-status" data-w1-download-status></span>' +
        "</div>" +
        '<p class="gce-w1-note">' + esc(fr ? data.method.fr : data.method.en) + "</p>" +
        '<p class="gce-w1-note">' + (fr ? "Source officielle : " : "Official source: ") +
          '<a href="' + esc(srcHref) + '" target="_blank" rel="noopener noreferrer">' + (fr ? "Commission de la fonction publique, SDIP 2025" : "Public Service Commission, SNPS 2025") + "</a>" +
          (src23Href ? ' · <a href="' + esc(src23Href) + '" target="_blank" rel="noopener noreferrer">' + (fr ? "SDIP 2023" : "SNPS 2023") + "</a>" : "") +
          " (" + esc(obj.registerId || obj.registerIds) + ").</p>";
      if (fr) frTypo(mount);

      connectView(uid);
      const oSel = mount.querySelector("#" + uid + "-org");
      if (oSel) oSel.addEventListener("change", () => { state.org = oSel.value; render(); });
      const qSel = mount.querySelector("#" + uid + "-q");
      if (qSel) qSel.addEventListener("change", () => { state.measure = qSel.value; render(); });
      const dlBtn = mount.querySelector("[data-w1-dl-view]");
      if (dlBtn) dlBtn.addEventListener("click", () => {
        const safeOrg = state.org.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        const ok = downloadCsv("GC-Equity-" + state.view + "-" + safeOrg + "-" + state.measure + "-" + (fr ? "fr" : "en") + ".csv", exportHeaders, exportRows);
        const statusEl = mount.querySelector("[data-w1-download-status]");
        if (statusEl) statusEl.textContent = downloadStatus(ok, fr);
      });
    }

    render();
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

  function boot() {
    const mounts = Array.from(document.querySelectorAll("[data-gce-w1-views]"));
    if (!mounts.length) return;
    injectStyles();
    loadData().then((data) => {
      mounts.forEach((m) => initMount(m, data));
    }).catch(() => {
      /* Preserve static fallback links already present inside the mount container. */
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
