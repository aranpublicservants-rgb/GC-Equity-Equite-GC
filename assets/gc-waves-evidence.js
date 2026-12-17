/* Shared bilingual evidence renderer for Waves 2 to 6 verified federal datasets.
 * Supports explicit page mounts (<section class="gce-wave-mount">) and automatic
 * organization-matched mounting on department profile pages via department-depth.js.
 * Preserves published suppression (never converts missing/suppressed cells to zero),
 * provides accessible responsive tables, inline bar visuals, and direct CSV downloads.
 */
(() => {
  "use strict";
  const current = document.currentScript;
  if (!current || window.__gceWavesInit) return;
  window.__gceWavesInit = true;

  const BASE = new URL("../", current.src);
  const WAVE_PATHS = {
    wave2: "data/wave2-pses-2026-12/wave2-summary.json",
    wave3: "data/wave3-psc-staffing-2026-12/wave3-summary.json",
    wave4: "data/wave4-tbs-employers-2026-12/wave4-summary.json",
    wave5: "data/wave5-silos-fte-2026-12/wave5-summary.json",
    wave6: "data/wave6-historical-2026-12/wave6-summary.json",
    pses2024careerService: "data/pses-2024-gc-0067-career-by-service.json",
    pses2022ee: "data/pses-2022-23-equity-2026-12/pses-2022-23-equity-summary.json",
    wave7: "data/wave7-pdfs-html-2026-12/wave7-summary.json",
    wave8: "data/wave8-pses-data-2026-12/wave8-summary.json",
  };
  const DEPT_INDEX_PATH = "data/waves-dept-index.json";
  const DEPT_PAGES_PATH = "assets/department-pages.json";

  const frTypo = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const v = n.nodeValue.replace(/ ([:;?!%»$])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
      if (v !== n.nodeValue) n.nodeValue = v;
    }
  };
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const nm = (s) =>
    String(s ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

  const csvCell = (v) => {
    let s = String(v ?? "");
    if (/^\s*[=+@]/.test(s) || /^\s*-(?!\d+(?:[.,]\d+)?$)/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };

  const isFr = (node) => {
    const fixed = node && node.getAttribute && node.getAttribute("data-gce-lang");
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

  const cellText = (val, fr) => {
    if (val === null || val === undefined || val === "") return "";
    if (Array.isArray(val)) return String(fr ? (val[1] ?? val[0] ?? "") : (val[0] ?? val[1] ?? ""));
    return String(val);
  };

  const fmtCell = (val, type, fr) => {
    if (val === null || val === undefined || val === "") {
      return fr ? "Supprimé / non publié" : "Suppressed / unpublished";
    }
    if (type === "pct") {
      const n = Number(val);
      if (!Number.isFinite(n)) return cellText(val, fr);
      const s = n.toLocaleString(fr ? "fr-CA" : "en-CA", { maximumFractionDigits: 1 });
      return fr ? s + " %" : s + "%";
    }
    if (type === "pp") {
      const n = Number(val);
      if (!Number.isFinite(n)) return cellText(val, fr);
      const sign = n > 0 ? "+" : "";
      const s = n.toLocaleString(fr ? "fr-CA" : "en-CA", { maximumFractionDigits: 1 });
      return sign + s + (fr ? " pt" : " pp");
    }
    if (type === "num") {
      const n = Number(val);
      if (!Number.isFinite(n)) return cellText(val, fr);
      return n.toLocaleString(fr ? "fr-CA" : "en-CA", { maximumFractionDigits: 1 });
    }
    if (type === "currency") {
      const n = Number(val);
      if (!Number.isFinite(n)) return cellText(val, fr);
      const s = n.toLocaleString(fr ? "fr-CA" : "en-CA", { maximumFractionDigits: 0 });
      return fr ? s + " $" : "$" + s;
    }
    return cellText(val, fr);
  };

  const rawExportVal = (val, fr) => {
    if (val === null || val === undefined) return "";
    if (Array.isArray(val)) return String(fr ? (val[1] ?? val[0] ?? "") : (val[0] ?? val[1] ?? ""));
    return String(val);
  };

  const safeHref = (u) => {
    if (!u) return "";
    try {
      const z = new URL(u, BASE);
      return ["http:", "https:"].includes(z.protocol) ? z.href : "";
    } catch {
      return "";
    }
  };

  function placementSourceHref(mount, view, fr, generatedPlacement) {
    // Only opt-in generated placements can localize a matching generic source.
    const { gcePlacement, gceSourceUrlMatch, gceSourceUrlFr } = mount.dataset;
    if (!fr || !generatedPlacement || !gcePlacement
        || !gceSourceUrlMatch || view.sourceUrl !== gceSourceUrlMatch) {
      return safeHref(view.sourceUrl);
    }
    const absoluteHttps = (value) => {
      if (typeof value !== "string" || !value.startsWith("https://")
          || /[\s\x00-\x1f\x7f\\]/.test(value)) return false;
      try {
        const url = new URL(value);
        return Boolean(url.hostname && !url.username && !url.password && (!url.port || url.port === "443"));
      } catch {
        return false;
      }
    };
    if (!absoluteHttps(gceSourceUrlMatch) || !absoluteHttps(gceSourceUrlFr)
        || gceSourceUrlMatch === gceSourceUrlFr) return safeHref(view.sourceUrl);
    return safeHref(gceSourceUrlFr);
  }

  const SUMMARY_REGISTRY_PATH = "data/view-summaries.json";
  let registryPromise = null;
  // Summaries added to data/view-summaries.json become available without editing this file.
  function ensureSummaryPaths(keys) {
    if (!keys.some((k) => !WAVE_PATHS[k])) return Promise.resolve();
    if (!registryPromise) {
      registryPromise = loadJson(SUMMARY_REGISTRY_PATH)
        .then((reg) => {
          for (const [k, p] of Object.entries((reg && reg.summaries) || {})) {
            if (!WAVE_PATHS[k] && typeof p === "string" && /^data\/[A-Za-z0-9._\/-]+\.json$/.test(p)) WAVE_PATHS[k] = p;
          }
        })
        .catch(() => {});
    }
    return registryPromise;
  }

  const cache = new Map();
  function loadJson(relPath) {
    if (!cache.has(relPath)) {
      cache.set(
        relPath,
        fetch(new URL(relPath, BASE).href).then((r) => {
          if (!r.ok) throw new Error("HTTP " + r.status + " (" + relPath + ")");
          return r.json();
        })
      );
    }
    return cache.get(relPath);
  }

  function downloadCsv(filename, headers, rows) {
    const body = "\ufeff" + [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([body], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function injectStyles() {
    if (document.getElementById("gce-wv-style")) return;
    const st = document.createElement("style");
    st.id = "gce-wv-style";
    st.textContent = [
      ".gce-wv-block .gcw-number{min-width:24px;min-height:24px;padding-inline:3px}.gce-wv-block{margin:1.75rem 0;padding:1.25rem;border-top:2px solid #B23844;border-right:1px solid #C9D8E8;border-bottom:1px solid #C9D8E8;border-left:1px solid #C9D8E8;border-radius:6px;background:#FFFFFF;color:#1B263B;box-sizing:border-box;max-width:100%}",
      ".gce-wv-head{background:#EAF3FB;margin:-1.25rem -1.25rem 1rem;padding:0.9rem 1.25rem;border-bottom:1px solid #D4E4F4;border-radius:4px 4px 0 0}",
      ".gce-wv-head h2,.gce-wv-head h3{margin:0 0 0.35rem;color:#2D6099;font-size:1.2rem;line-height:1.3}",
      ".gce-wv-head p{margin:0;font-size:0.93rem;line-height:1.45;color:#26374A}",
      ".gce-wv-controls{display:flex;flex-wrap:wrap;gap:0.75rem 1rem;align-items:flex-end;margin:0.75rem 0 1rem}",
      ".gce-wv-field{display:flex;flex-direction:column;gap:0.25rem;min-width:175px;flex:1 1 210px}",
      ".gce-wv-field label{font-weight:600;font-size:0.86rem;color:#1B263B}",
      ".gce-wv-field select,.gce-wv-field input{padding:0.44rem 0.55rem;border:1px solid #8EA7C2;border-radius:4px;background:#FFFFFF;color:#1B263B;font-size:0.92rem;max-width:100%;box-sizing:border-box}",
      ".gce-wv-bars{display:flex;flex-direction:column;gap:0.4rem;margin:0.75rem 0 1rem}",
      ".gce-wv-bar-row{display:grid;grid-template-columns:minmax(140px,240px) 1fr auto;gap:0.5rem;align-items:center;font-size:0.88rem}",
      ".gce-wv-bar-row.is-focus{font-weight:700;background:#F2F7FC;padding:0.2rem 0.35rem;border-radius:4px}",
      ".gce-wv-bar-track{height:14px;background:#E8F0F8;border-radius:3px;overflow:hidden}",
      ".gce-wv-bar-fill{height:100%;background:#2D6099;border-radius:3px}",
      ".gce-wv-bar-row.is-focus .gce-wv-bar-fill{background:#1B4370}",
      ".gce-wv-bar-val{font-variant-numeric:tabular-nums;white-space:nowrap;color:#1B263B}",
      ".gce-wv-scroll{overflow:auto;max-inline-size:100%;max-block-size:min(540px,75vh);margin:0.75rem 0;border:1px solid #D4E4F4;border-radius:4px;container-type:inline-size}",
      "@media (max-width:640px){.gce-wv-scroll{max-block-size:none;overflow-y:visible}}",
      ".gce-wv-btn{min-block-size:24px}",
      ".gce-wv-table{width:100%;border-collapse:separate;border-spacing:0;font-size:0.89rem;background:#FFFFFF}",
      ".gce-wv-table caption{text-align:left;font-weight:600;padding:0.55rem 0.7rem;background:#F5F9FD;color:#1B263B;border-bottom:1px solid #D4E4F4}",
      ".gce-wv-table th,.gce-wv-table td{padding:0.48rem 0.62rem;border-bottom:1px solid #E2ECF5;text-align:left;vertical-align:top}",
      ".gce-wv-table thead th{position:sticky;inset-block-start:0;z-index:2;background:#EAF3FB;color:#1B263B;font-weight:700;border-bottom:1px solid #C9D8E8}",
      ".gce-wv-table tbody th{position:sticky;inset-inline-start:0;z-index:1;background:#FFFFFF;font-weight:600;color:#1B263B}",
      ".gce-wv-table tbody tr.is-focus,.gce-wv-table tbody tr.is-focus th{background:#F2F7FC;font-weight:700}",
      ".gce-wv-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}",
      ".gce-wv-actions{display:flex;flex-wrap:wrap;gap:0.55rem;align-items:center;margin:0.7rem 0 0.45rem}",
      ".gce-wv-btn{display:inline-block;padding:0.42rem 0.76rem;border:1px solid #2D6099;border-radius:4px;background:#2D6099;color:#FFFFFF;font-size:0.87rem;font-weight:600;text-decoration:none;cursor:pointer}",
      ".gce-wv-btn.secondary{background:#FFFFFF;color:#2D6099}",
      ".gce-wv-btn:hover,.gce-wv-btn:focus-visible{outline:2px solid #2D6099;outline-offset:2px}",
      ".gce-wv-note{font-size:0.85rem;line-height:1.45;color:#3B4D61;margin:0.45rem 0 0}",
      ".gce-wv-note a{color:#2D6099}",
      ".gce-wv-meta{font-size:0.84rem;color:#3B4D61;margin:0.35rem 0}",
      "@container (width < 580px){.gce-wv-table,.gce-wv-table thead,.gce-wv-table tbody,.gce-wv-table tr,.gce-wv-table th,.gce-wv-table td{display:block}.gce-wv-table thead{display:none}.gce-wv-table tr{margin-block-end:0.8rem;border:1px solid #C9D8E8;border-radius:4px}.gce-wv-table tbody th{position:static;background:#EAF3FB;border-bottom:1px solid #D4E4F4}.gce-wv-table td{text-align:left;white-space:normal}.gce-wv-table td::before{content:attr(data-label) ': ';font-weight:600;color:#2D6099}}",
      "@media (max-width:640px){.gce-wv-bar-row{grid-template-columns:1fr auto}.gce-wv-bar-track{grid-column:1 / -1}}",
      "html[data-theme='dark'] .gce-wv-block,html.dark .gce-wv-block{background:#121A24;color:#E6EEF7;border-color:#35506B;border-top-color:#D95C68}",
      "html[data-theme='dark'] .gce-wv-head,html.dark .gce-wv-head{background:#1A2838;border-bottom-color:#35506B}",
      "html[data-theme='dark'] .gce-wv-head h2,html.dark .gce-wv-head h2,html[data-theme='dark'] .gce-wv-head h3,html.dark .gce-wv-head h3{color:#9CC4EC}",
      "html[data-theme='dark'] .gce-wv-head p,html.dark .gce-wv-head p,html[data-theme='dark'] .gce-wv-note,html.dark .gce-wv-note,html[data-theme='dark'] .gce-wv-meta,html.dark .gce-wv-meta,html[data-theme='dark'] .gce-wv-field label,html.dark .gce-wv-field label,html[data-theme='dark'] .gce-wv-bar-val,html.dark .gce-wv-bar-val{color:#DCE6F2}",
      "html[data-theme='dark'] .gce-wv-field select,html.dark .gce-wv-field select,html[data-theme='dark'] .gce-wv-field input,html.dark .gce-wv-field input,html[data-theme='dark'] .gce-wv-table,html.dark .gce-wv-table,html[data-theme='dark'] .gce-wv-table tbody th,html.dark .gce-wv-table tbody th{background:#162230;color:#E6EEF7;border-color:#35506B}",
      "html[data-theme='dark'] .gce-wv-table caption,html.dark .gce-wv-table caption,html[data-theme='dark'] .gce-wv-table thead th,html.dark .gce-wv-table thead th{background:#1D2E42;color:#E6EEF7}",
      "html[data-theme='dark'] .gce-wv-table tbody tr.is-focus,html.dark .gce-wv-table tbody tr.is-focus,html[data-theme='dark'] .gce-wv-table tbody tr.is-focus th,html.dark .gce-wv-table tbody tr.is-focus th,html[data-theme='dark'] .gce-wv-bar-row.is-focus,html.dark .gce-wv-bar-row.is-focus{background:#1E334A}",
      "html[data-theme='dark'] .gce-wv-bar-track,html.dark .gce-wv-bar-track{background:#24384E}",
      "html[data-theme='dark'] .gce-wv-bar-fill,html.dark .gce-wv-bar-fill{background:#6AA6E0}",
      "html[data-theme='dark'] .gce-wv-btn.secondary,html.dark .gce-wv-btn.secondary{background:#162230;color:#9CC4EC;border-color:#6AA6E0}",
      "html[data-theme='dark'] .gce-wv-note a,html.dark .gce-wv-note a{color:#9CC4EC}"
    ].join("");
    document.head.appendChild(st);
  }

  let uidCounter = 0;

  let ar1Breakdowns;
  function loadAr1Breakdowns() {
    if (window.GCEAR1Breakdowns) return Promise.resolve(window.GCEAR1Breakdowns);
    if (!ar1Breakdowns) {
      ar1Breakdowns = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = new URL("assets/gc-ar1-breakdowns.js", BASE).href;
        const failed = () => {
          script.remove();
          reject(new Error("AR1 detail reader unavailable"));
        };
        script.onload = () => window.GCEAR1Breakdowns ? resolve(window.GCEAR1Breakdowns) : failed();
        script.onerror = failed;
        document.head.append(script);
      }).catch((error) => {
        ar1Breakdowns = undefined;
        throw error;
      });
    }
    return ar1Breakdowns;
  }

  const ORG22_ROOT = "data/pses-2022-23-equity-2026-12/reader-orgs/";

  async function readOrg22Json(name, integrity) {
    const options = {signal: AbortSignal.timeout(15000)};
    if (integrity) options.integrity = integrity;
    const response = await fetch(new URL(ORG22_ROOT + name, BASE), options);
    if (!response.ok) throw new Error("Organization data did not load");
    return response.json();
  }

  async function prepareOrg22Reader() {
    try {
      const index = await readOrg22Json("index.json");
      if (index.version !== 1 || index.rows !== 28977 || index.organizations.length !== 68)
        throw new Error("Unexpected organization index");
      return {index, labels: new Map(index.organizations.map(row => [row[1], row])), queues: new Map()};
    } catch {
      return {unavailable: true};
    }
  }

  function loadOrg22Rows(reader, org, onReady) {
    const id = org[0];
    if (!/^[1-9][0-9]?$/.test(id)) return {error: true};
    if (reader.queues.has(id)) return reader.queues.get(id);
    const pending = {loading: true};
    reader.queues.set(id, pending);
    if (!/^sha256-[A-Za-z0-9+/]{43}=$/.test(org[5])) {
      Object.assign(pending, {error: true, loading: false});
      return pending;
    }
    readOrg22Json(id + ".json", org[5]).then(shard => {
      if (shard.organization !== id || !Array.isArray(shard.rows) || shard.rows.length !== org[4])
        throw new Error("Unexpected organization coverage");
      const rows = shard.rows.map(([code, key, value, count]) => {
        const group = shard.groups[code], labels = reader.index.questions[key];
        if (!group || !labels || !Number.isInteger(value) || value < 0 || value > 100 ||
            !Number.isInteger(count) || count <= 0) throw new Error("Unexpected survey row");
        return [[org[1], org[2]], group, [key + ": " + labels[0], key + " : " + labels[1]],
          labels.slice(2, 4), value, count, org[3]];
      });
      Object.assign(pending, {rows, loading: false});
    }).catch(() => Object.assign(pending, {error: true, loading: false})).finally(onReady);
    return pending;
  }

  function renderViewWidget(mount, viewEntries, opts) {
    // Rendering replaces the initial mount classes. Capture its provenance once.
    const generatedPlacement = mount.classList.contains("gce-placed");
    const uid = "gce-wv-" + ++uidCounter;
    const headingTag = opts.headingTag || "h2";
    const focusTerms = (opts.focus || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const fixedOrgAliases = opts.fixedOrgAliases || null;
    const maxDisplay = opts.maxRows || 150;
    // Phones: start with a short table and let readers add rows, instead of a
    // scroll box nested inside the page. Every row stays available.
    const PHONE_ROWS = 10, PHONE_STEP = 40;
    const phoneQuery = window.matchMedia ? window.matchMedia("(max-width: 640px)") : null;
    const isPhone = () => !!(phoneQuery && phoneQuery.matches);
    let focusAfterRender = null;
    if (phoneQuery && phoneQuery.addEventListener) phoneQuery.addEventListener("change", () => render());

    const hasAr1 = viewEntries.some(({ id }) => id === "psc_ar1_org_activities");
    const detailHost = hasAr1 ? document.createElement("div") : null;
    let detailController;
    let detailPending;

    function renderAr1Detail(fr) {
      mount.append(detailHost);
      if (detailController) {
        detailController.setLanguage(fr ? "fr" : "en");
        return;
      }
      if (detailPending) return;
      detailPending = loadAr1Breakdowns().then((reader) => {
        if (detailHost.parentNode !== mount || !mount.isConnected) return;
        detailHost.replaceChildren();
        detailController = reader.mount(detailHost, {
          organization: opts.fixedOrgEnglish || "",
          fixedOrganization: Boolean(fixedOrgAliases),
          lang: isFr(mount) ? "fr" : "en",
        });
      }).catch(() => {
        detailHost.textContent = isFr(mount)
          ? "La ventilation n’est pas disponible pour le moment."
          : "Staffing breakdowns are temporarily unavailable.";
      }).finally(() => { detailPending = undefined; });
    }

    let state = {
      viewIdx: opts.initialViewId
        ? Math.max(0, viewEntries.findIndex(entry => entry.id === opts.initialViewId))
        : 0,
      f1: opts.initialGroup ? "__all__" : "__init__",
      f2: opts.initialGroup || "__init__",
      search: "",
      showAll: false,
      phoneRows: PHONE_ROWS,
    };

    function matchesFixedOrg(row, view) {
      if (!fixedOrgAliases || view.orgCol === undefined || view.orgCol === null) return true;
      const cell = row[view.orgCol];
      const candidates = Array.isArray(cell) ? cell : [cell];
      const normSet = new Set(fixedOrgAliases.map(nm));
      return candidates.some((c) => normSet.has(nm(c)));
    }

    function rowIsFocus(row) {
      if (!focusTerms.length) return false;
      const joined = row
        .map((c) => (Array.isArray(c) ? c.join(" ") : String(c ?? "")))
        .join(" ")
        .toLowerCase();
      return focusTerms.some((term) => joined.includes(term));
    }

    function render() {
      const fr = isFr(mount);
      const entry = viewEntries[state.viewIdx] || viewEntries[0];
      const view = entry.view;
      const flowPeriodView = entry.id === "psc_dashboard_org_flows";
      const isQ1Flow = (row) => flowPeriodView && ["GC-0235", "GC-0236"].includes(row[4]);
      const q1FlowLabel = fr ? "premier trimestre seulement" : "first quarter only";
      const isStaffingAdView =
        mount.id === "wave3-psc" &&
        location.pathname === new URL("staffing.html", BASE).pathname &&
        entry.id === "psc_priority_vha_drf";
      const isAdSnapshot = (row) => row[0] === "2026-2027" && row[4] === "GC-0252" && row[3] === 2429;
      const hasAdSnapshot = isStaffingAdView && view.rows.some(isAdSnapshot);
      const sourceRows = hasAdSnapshot
        ? view.rows.map((row) => {
            if (!isAdSnapshot(row)) return row;
            const snapshot = row.slice();
            snapshot[2] = ["Distinct posting IDs in the published file", "Identifiants d’annonce distincts dans le fichier publié"];
            return snapshot;
          })
        : view.rows;
      const baseRows = fixedOrgAliases ? sourceRows.filter((r) => matchesFixedOrg(r, view)) : sourceRows;

      const org22 = entry.id === "pses2022_ee_orgs" && opts.org22;
      let org22Status;
      const refreshOrg = orgLabel => {
        if (viewEntries[state.viewIdx] !== entry || state.f1 === "__all__" ||
            (orgLabel && state.f1 !== orgLabel) || !mount.isConnected) return;
        const focused = mount.contains(document.activeElement) ? document.activeElement.id : "";
        if (focused.startsWith(uid + "-")) focusAfterRender = focused.slice(uid.length + 1);
        render();
      };

      let f1Opts = [];
      if (view.filterCol !== undefined && view.filterCol !== null && !(fixedOrgAliases && view.filterCol === view.orgCol)) {
        const seen = new Map();
        for (const r of baseRows) {
          const k = cellText(r[view.filterCol], false);
          if (k && !seen.has(k)) seen.set(k, cellText(r[view.filterCol], fr));
        }
        if (org22?.index) {
          seen.clear();
          for (const [, en, français] of org22.index.organizations) seen.set(en, fr ? français : en);
        }
        f1Opts = Array.from(seen.entries());
        if (state.f1 === "__init__" || (state.f1 !== "__all__" && !seen.has(state.f1))) {
          if (view.filterDefault && seen.has(view.filterDefault)) {
            state.f1 = view.filterDefault;
          } else if (focusTerms.length) {
            const match = f1Opts.find(([en, loc]) => focusTerms.some((t) => en.toLowerCase().includes(t) || loc.toLowerCase().includes(t)));
            state.f1 = match ? match[0] : (view.filterAllowAll !== false && f1Opts.length <= 40 ? "__all__" : (f1Opts[0]?.[0] || "__all__"));
          } else {
            state.f1 = view.filterAllowAll === false || f1Opts.length > 25 ? (f1Opts[0]?.[0] || "__all__") : "__all__";
          }
        }
      } else {
        state.f1 = "__all__";
      }

      let rows1 = state.f1 === "__all__" ? baseRows : baseRows.filter((r) => cellText(r[view.filterCol], false) === state.f1);

      const org22All = org22 && state.f1 === "__all__";
      const org22Notice = org22All ? (fr
        ? "Cette vue présente 3 733 résultats sélectionnés. Choisissez un organisme pour consulter tous ses résultats publiés."
        : "This view shows 3,733 selected results. Choose one organization for all its published results.") : "";
      if (org22 && !org22All) {
        if (!org22.started) {
          org22.started = true;
          org22.loading = true;
          prepareOrg22Reader().then(data => {
            Object.assign(org22, data, {loading: false});
            refreshOrg();
          });
        }
        const activeOrg = org22.labels?.get(state.f1);
        const pending = activeOrg && loadOrg22Rows(org22, activeOrg, () => refreshOrg(activeOrg[1]));
        rows1 = pending?.rows || [];
        if (org22.loading || pending?.loading) {
          org22Status = fr ? "Chargement des résultats…" : "Loading results…";
        } else if (!pending || pending.error) {
          org22Status = fr
            ? "Les résultats ne se sont pas chargés. Téléchargez le fichier complet ci-dessous."
            : "The results did not load. Download the complete file below.";
        }
      }

      let f2Opts = [];
      if (view.filter2Col !== undefined && view.filter2Col !== null && !(fixedOrgAliases && view.filter2Col === view.orgCol)) {
        const seen2 = new Map();
        for (const r of rows1) {
          const k = cellText(r[view.filter2Col], false);
          if (k && !seen2.has(k)) seen2.set(k, cellText(r[view.filter2Col], fr));
        }
        f2Opts = Array.from(seen2.entries());
        if (state.f2 === "__init__" || (state.f2 !== "__all__" && !seen2.has(state.f2))) {
          if (view.filter2Default && seen2.has(view.filter2Default)) {
            state.f2 = view.filter2Default;
          } else if (focusTerms.length) {
            const match2 = f2Opts.find(([en, loc]) => focusTerms.some((t) => en.toLowerCase().includes(t) || loc.toLowerCase().includes(t)));
            state.f2 = match2 ? match2[0] : (f2Opts.length > 25 ? (f2Opts[0]?.[0] || "__all__") : "__all__");
          } else {
            state.f2 = view.filter2AllowAll === false || f2Opts.length > 25 ? (f2Opts[0]?.[0] || "__all__") : "__all__";
          }
        }
      } else {
        state.f2 = "__all__";
      }

      let filtered = state.f2 === "__all__" ? rows1 : rows1.filter((r) => cellText(r[view.filter2Col], false) === state.f2);

      if (state.search.trim()) {
        const q = state.search.trim().toLowerCase();
        filtered = filtered.filter((r) =>
          r.some((c) => (Array.isArray(c) ? c.join(" ") : String(c ?? "")).toLowerCase().includes(q))
        );
      }

      const shown = state.showAll ? filtered : filtered.slice(0, maxDisplay);

      let barsHtml = "";
      if (view.barCol !== undefined && view.barCol !== null && shown.length > 0) {
        const labelIdx = view.labelCol !== undefined && view.labelCol !== null ? view.labelCol : 0;
        const barType = view.cols[view.barCol]?.type || "num";
        const numericRows = shown
          .map((r) => ({
            label: cellText(r[labelIdx], fr),
            val: r[view.barCol] === null || r[view.barCol] === undefined || r[view.barCol] === "" ? null : Number(r[view.barCol]),
            focus: rowIsFocus(r),
          }))
          .filter((x) => x.val !== null && Number.isFinite(x.val) && x.val >= 0)
          .slice(0, 14);
        if (numericRows.length >= 2) {
          const maxVal = view.barMax || Math.max(...numericRows.map((x) => x.val), 1);
          barsHtml =
            '<div class="gce-wv-bars" aria-hidden="true">' +
            numericRows
              .map((x) => {
                const w = Math.max(0, Math.min(100, (x.val / maxVal) * 100));
                return (
                  '<div class="gce-wv-bar-row' +
                  (x.focus ? " is-focus" : "") +
                  '"><span>' +
                  esc(x.label) +
                  '</span><div class="gce-wv-bar-track"><div class="gce-wv-bar-fill" style="width:' +
                  w.toFixed(1) +
                  '%"></div></div><span class="gce-wv-bar-val">' +
                  esc(fmtCell(x.val, barType, fr)) +
                  "</span></div>"
                );
              })
              .join("") +
            "</div>";
        }
      }

      const colHeaders = view.cols.map((c) => (fr ? c.fr : c.en));
      const labelIdx = view.labelCol !== undefined && view.labelCol !== null ? view.labelCol : 0;

      const tableRows = isPhone() && !state.showAll ? filtered.slice(0, Math.min(state.phoneRows, maxDisplay)) : shown;
      const bodyRowsHtml = tableRows.length
        ? tableRows
            .map((r) => {
              const focusCls = rowIsFocus(r) ? ' class="is-focus"' : "";
              const cells = view.cols
                .map((c, idx) => {
                  const hold = view.readerHold;
                  const held = hold && r[idx] == null && hold.columns.includes(idx)
                    && cellText(r[0], false) === hold.group
                    && cellText(r[1], false).split(":")[0].trim() === hold.question;
                  const txt = held ? (fr ? hold.fr : hold.en) : idx === 1 && isQ1Flow(r)
                    ? fmtCell(r[idx], c.type, fr) + " · " + q1FlowLabel
                    : fmtCell(r[idx], c.type, fr);
                  const isNum = c.type === "pct" || c.type === "num" || c.type === "pp" || c.type === "currency";
                  if (idx === labelIdx) {
                    return '<th scope="row">' + esc(txt) + "</th>";
                  }
                  return (
                    '<td' +
                    (isNum ? ' class="gce-wv-num"' : "") +
                    ' data-label="' +
                    esc(colHeaders[idx]) +
                    '">' +
                    esc(txt) +
                    "</td>"
                  );
                })
                .join("");
              return "<tr" + focusCls + ">" + cells + "</tr>";
            })
            .join("")
        : '<tr><td colspan="' +
          view.cols.length +
          '">' +
          esc(fr ? "Aucune ligne publiée ne correspond aux filtres sélectionnés." : "No published rows match the selected filters.") +
          "</td></tr>";

      const title = fr ? view.titleFr : view.titleEn;
      const subtitle = flowPeriodView ? (fr
        ? "Les entrées et les sorties (GC-0235 et GC-0236) couvrent le premier trimestre seulement, quel que soit l’exercice sélectionné. Il s’agit d’activités, et non d’un nombre de personnes. Les autres séries peuvent couvrir une période différente."
        : "Inflow and outflow figures (GC-0235 and GC-0236) cover the first quarter only, regardless of the fiscal year selected. They count activities, not people. Other series may cover a different period."
      ) : (fr ? view.subtitleFr : view.subtitleEn);
      const csvHref = safeHref(view.csvPath);
      // Correct the provenance of only the existing compact DTA view.
      const isDta = entry.id === "dta_intersectional_depts" &&
        view.csvPath === "data/wave5-silos-fte-2026-12/dta-intersectional-by-department-cross-placed.csv";
      const sourceLinks = isDta ? [{
        urlEn: "https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f",
        urlFr: "https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f",
        labelEn: "2024 PSES open data (EEINFODV)",
        labelFr: "Données ouvertes du SAFF 2024 (EEINFODV)",
      }] : view.sourceLinks;
      const detailHref = isDta ? safeHref("duty-to-accommodate/?lang=" + (fr ? "fr" : "en") + "#group-evidence") : "";
      const detailHtml = detailHref ? ' <a href="' + esc(detailHref) + '">' +
        esc(fr ? "Voir les résultats détaillés et le nombre de réponses à chaque question" : "See detailed results and response counts for each question") +
        "</a>." : "";
      const srcHref = placementSourceHref(mount, view, fr, generatedPlacement);
      const srcLabel = fr ? (view.sourceLabelFr || "Source officielle publiée") : (view.sourceLabelEn || "Official published source");
      const publishedLink = (href, label) => '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + "</a>";
      const directSources = (Array.isArray(sourceLinks) ? sourceLinks : []).map((item) => {
        const href = safeHref(fr ? item?.urlFr : item?.urlEn);
        const label = fr ? item?.labelFr : item?.labelEn;
        return href && label ? publishedLink(href, label) : "";
      }).filter(Boolean);
      const sourceHtml = directSources.length
        ? esc(srcLabel) + (fr ? " : " : ": ") + directSources.join(" · ")
        : (srcHref ? publishedLink(srcHref, srcLabel) : esc(srcLabel));
      const originalNote = fr ? view.noteFr : view.noteEn;
      const note = isDta ? originalNote + (fr
        ? " La colonne « Q84 n » donne le nombre arrondi de réponses à la Q84 seulement. Les questions Q86, Q87 et Q88 ont chacune leur propre nombre de réponses."
        : " The Q84 n column shows the rounded response count for Q84 only. Q86, Q87 and Q88 each have their own response count.") : originalNote;
      const regIds = isDta ? "GC-0077" : Array.isArray(view.sourceIds) ? view.sourceIds.join(", ") : String(view.sourceIds || "");
      // Read the staffing-only download link from its page template; this shared renderer does not load that CSV.
      const adTemplate = document.getElementById("staffing-ad-snapshot-download");
      const adDownload = adTemplate?.content?.querySelector("a[download]")?.getAttribute("href");
      const adsSourceHtml = hasAdSnapshot
        ? '<p class="gce-wv-note">' +
          esc(fr
            ? "GC-0252 : le fichier 2026-2027 contient 2 429 identifiants d’annonce distincts. La dernière date d’ouverture inscrite est le 30 octobre 2026. Le fichier contient aussi des annonces ouvertes avant le 1er avril 2026. Il ne présente pas le total final de l’exercice."
            : "GC-0252: the 2026–27 file contains 2,429 distinct posting IDs. The latest recorded opening date is October 30, 2026. The file also includes postings opened before April 1, 2026. It does not show a final fiscal-year total.") +
          ' <a href="' + (fr ? "https://ouvert.canada.ca/data/fr/" : "https://open.canada.ca/data/en/") +
          'dataset/e61c8587-2cc9-4775-b34e-f1041ad00410/resource/7df1073a-d291-4ca8-a863-8b171d1fc322">' +
          esc(fr ? "Consulter la fiche officielle de ce fichier" : "Open the publisher’s record for this file") +
          '</a>' + (adDownload ? ' · <a download href="' + esc(safeHref(adDownload)) +
          '">' + esc(fr ? "Télécharger le fichier source (CSV)" : "Download the publisher’s file (CSV)") + '</a>' : '') + '</p>'
        : "";

      const viewSelHtml =
        viewEntries.length > 1
          ? '<div class="gce-wv-field"><label for="' +
            uid +
            '-view">' +
            esc(fr ? "Ensemble de données vérifié" : "Verified dataset") +
            '</label><select id="' +
            uid +
            '-view">' +
            viewEntries
              .map(
                (ve, i) =>
                  '<option value="' +
                  i +
                  '"' +
                  (i === state.viewIdx ? " selected" : "") +
                  ">" +
                  esc(fr ? ve.view.titleFr : ve.view.titleEn) +
                  "</option>"
              )
              .join("") +
            "</select></div>"
          : "";

      const f1Html =
        f1Opts.length > 1
          ? '<div class="gce-wv-field"><label for="' +
            uid +
            '-f1">' +
            esc(fr ? (view.filterLabelFr || "Filtre") : (view.filterLabelEn || "Filter")) +
            '</label><select id="' +
            uid +
            '-f1">' +
            (view.filterAllowAll !== false
              ? '<option value="__all__"' + (state.f1 === "__all__" ? " selected" : "") + ">" + esc(org22 ? (fr ? "Tous les organismes (résultats sélectionnés)" : "All organizations (selected results)") :
                (fr ? "Toutes les valeurs" : "All values")) + "</option>"
              : "") +
            f1Opts
              .map(([k, lbl]) => '<option value="' + esc(k) + '"' + (k === state.f1 ? " selected" : "") + ">" + esc(lbl) + "</option>")
              .join("") +
            "</select></div>"
          : "";

      const f2Html =
        f2Opts.length > 1
          ? '<div class="gce-wv-field"><label for="' +
            uid +
            '-f2">' +
            esc(fr ? (view.filter2LabelFr || "Sous-filtre") : (view.filter2LabelEn || "Sub-filter")) +
            '</label><select id="' +
            uid +
            '-f2">' +
            (view.filter2AllowAll !== false
              ? '<option value="__all__"' + (state.f2 === "__all__" ? " selected" : "") + ">" + esc(fr ? "Toutes les valeurs" : "All values") + "</option>"
              : "") +
            f2Opts
              .map(([k, lbl]) => '<option value="' + esc(k) + '"' + (k === state.f2 ? " selected" : "") + ">" + esc(lbl) + "</option>")
              .join("") +
            "</select></div>"
          : "";

      const searchHtml =
        view.searchable !== false && (org22 ? rows1.length : baseRows.length) > 15
          ? '<div class="gce-wv-field"><label for="' +
            uid +
            '-q">' +
            esc(fr ? "Rechercher dans ce tableau" : "Search this table") +
            '</label><input id="' +
            uid +
            '-q" type="search" value="' +
            esc(state.search) +
            '" placeholder="' +
            esc(fr ? "Filtrer par mot-clé..." : "Filter by keyword...") +
            '"></div>'
          : "";

      const phoneMore = isPhone() && !state.showAll && filtered.length > Math.min(state.phoneRows, maxDisplay) && state.phoneRows < maxDisplay;
      const moreBtn =
        (phoneMore
          ? '<button type="button" class="gce-wv-btn secondary" id="' +
            uid +
            '-phone-more" aria-controls="' +
            uid +
            '-table">' +
            esc(fr ? "Afficher plus de lignes" : "Show more rows") +
            "</button>"
          : "") +
        (!state.showAll && (filtered.length > maxDisplay || phoneMore)
          ? '<button type="button" class="gce-wv-btn secondary" id="' +
            uid +
            '-more" aria-controls="' +
            uid +
            '-table">' +
            esc(fr ? "Afficher les " + filtered.length + " lignes" : "Show all " + filtered.length + " rows") +
            "</button>"
          : "");

      const capId = uid + "-cap";
      mount.className = "gce-wv-block";
      // Preserve the same AR1 detail controls and selection across parent renders.
      if (detailHost?.parentNode === mount) detailHost.remove();
      // A keyboard user may be on a control inside this mount when it redraws (for example a download
      // link in the placeholder when the data finishes loading). Remember it so focus is not dropped
      // to the top of the page.
      const hadFocus = mount.contains(document.activeElement) ? document.activeElement : null;
      const hadFocusId = hadFocus && hadFocus.id && hadFocus.id.startsWith(uid + "-") ? hadFocus.id.slice(uid.length + 1) : "";
      mount.innerHTML =
        '<div class="gce-wv-head"><' +
        headingTag +
        ">" +
        esc(title) +
        "</" +
        headingTag +
        ">" +
        (subtitle ? "<p>" + esc(subtitle) + "</p>" : "") +
        "</div>" +
        (viewSelHtml || f1Html || f2Html || searchHtml ? '<div class="gce-wv-controls">' + viewSelHtml + f1Html + f2Html + searchHtml + "</div>" : "") +
        barsHtml + (org22Notice ? '<p class="gce-wv-note">' + esc(org22Notice) + "</p>" : "") +
        '<p class="gce-wv-meta" id="' + uid + '-meta" aria-live="polite">' +
        esc(
          org22Status || (fr
            ? "Affichage de " + tableRows.length + " sur " + filtered.length + " lignes correspondantes."
            : "Showing " + tableRows.length + " of " + filtered.length + " matching rows.")
        ) +
        "</p>" +
        (org22Status ? "" : '<div class="gce-wv-scroll" tabindex="0" role="region" aria-labelledby="' +
        capId +
        '"><table class="gce-wv-table"' + (view.noVisual === true ? " data-no-visual" : "") + ' id="' + uid + '-table"><caption id="' +
        capId +
        '">' +
        esc(title) +
        "</caption><thead><tr>" +
        colHeaders.map((h) => '<th scope="col">' + esc(h) + "</th>").join("") +
        "</tr></thead><tbody>" +
        bodyRowsHtml +
        "</tbody></table></div>") +
        '<div class="gce-wv-actions">' + (org22Status ? "" : '<button type="button" class="gce-wv-btn" id="' +
        uid +
        '-dl">' +
        esc(fr ? "Télécharger les lignes filtrées (CSV)" : "Download filtered rows (CSV)") +
        "</button>") +
        (csvHref
          ? '<a class="gce-wv-btn secondary" href="' +
            esc(csvHref) +
            '" download>' +
            esc(fr ? "Télécharger le jeu de données complet (CSV)" : "Download entire dataset (CSV)") +
            "</a>"
          : "") +
        moreBtn +
        "</div>" +
        '<p class="gce-wv-note">' +
        (note ? esc(note) + " " : "") +
        sourceHtml +
        (regIds ? " (" + esc(regIds) + ")." : ".") +
        detailHtml +
        "</p>" +
        adsSourceHtml;
      if (fr) frTypo(mount);
      if (entry.id === "psc_ar1_org_activities") renderAr1Detail(fr);

      const selV = document.getElementById(uid + "-view");
      if (selV) {
        selV.addEventListener("change", () => {
          state.viewIdx = Number(selV.value) || 0;
          if (opts.org22 && viewEntries[state.viewIdx]?.id === "pses2022_ee_orgs") focusAfterRender = "view";
          state.f1 = "__init__";
          state.f2 = "__init__";
          state.search = "";
          state.showAll = false;
          state.phoneRows = PHONE_ROWS;
          render();
        });
      }
      const sel1 = document.getElementById(uid + "-f1");
      if (sel1) {
        sel1.addEventListener("change", () => {
          state.f1 = sel1.value;
          if (org22) focusAfterRender = "f1";
          if (!view.preserveSecondFilter) state.f2 = "__init__";
          state.showAll = false;
          state.phoneRows = PHONE_ROWS;
          render();
        });
      }
      const sel2 = document.getElementById(uid + "-f2");
      if (sel2) {
        sel2.addEventListener("change", () => {
          state.f2 = sel2.value;
          state.showAll = false;
          state.phoneRows = PHONE_ROWS;
          render();
        });
      }
      const qIn = document.getElementById(uid + "-q");
      if (qIn) {
        qIn.addEventListener("input", () => {
          state.search = qIn.value;
          state.showAll = false;
          state.phoneRows = PHONE_ROWS;
          render();
          const nextIn = document.getElementById(uid + "-q");
          if (nextIn) {
            nextIn.focus();
            nextIn.setSelectionRange(nextIn.value.length, nextIn.value.length);
          }
        });
      }
      const moreEl = document.getElementById(uid + "-more");
      if (moreEl) {
        moreEl.addEventListener("click", () => {
          state.showAll = true;
          focusAfterRender = "meta";
          render();
        });
      }
      const phoneMoreEl = document.getElementById(uid + "-phone-more");
      if (phoneMoreEl) {
        phoneMoreEl.addEventListener("click", () => {
          state.phoneRows += PHONE_STEP;
          focusAfterRender = "phone-more";
          render();
        });
      }
      if (!focusAfterRender && hadFocus && !mount.contains(document.activeElement)) {
        const same = hadFocusId && document.getElementById(uid + "-" + hadFocusId);
        if (same) {
          same.focus({preventScroll: true});
        } else {
          const firstControl = mount.querySelector("select,button,a[href],input:not([type=hidden])");
          if (firstControl) firstControl.focus({preventScroll: true});
        }
      }
      if (focusAfterRender) {
        // Keep keyboard and screen reader users where they were after the table grows.
        const target = document.getElementById(uid + "-" + focusAfterRender) || document.getElementById(uid + "-more") || document.getElementById(uid + "-meta");
        focusAfterRender = null;
        if (target) {
          if (target.tagName === "P") target.setAttribute("tabindex", "-1");
          target.focus({preventScroll: true});
        }
      }
      const dlEl = document.getElementById(uid + "-dl");
      if (dlEl) {
        dlEl.addEventListener("click", () => {
          const rowsOut = filtered.map((r) => view.cols.map((_, idx) => rawExportVal(r[idx], fr)));
          const fname = "GC-Equity-" + entry.id + "-" + (fr ? "fr" : "en") + ".csv";
          if (view.filteredCsvBilingual === true) {
            const headers = view.cols.flatMap(c => c.type === "text"
              ? [c.en + " (EN)", c.fr + " (FR)"] : [c.en + " / " + c.fr]);
            const bilingual = filtered.map(r => view.cols.flatMap((c, idx) => c.type === "text"
              ? [rawExportVal(r[idx], false), rawExportVal(r[idx], true)] : [rawExportVal(r[idx], false)]));
            downloadCsv("GC-Equity-" + entry.id + "-en-fr.csv", headers, bilingual);
          } else if (filtered.some(isQ1Flow)) {
            const periodHeader = fr ? "Période des données" : "Reporting period";
            const qualified = rowsOut.map((row, idx) => [
              ...row, isQ1Flow(filtered[idx]) ? q1FlowLabel : ""
            ]);
            downloadCsv(fname, [...colHeaders, periodHeader], qualified);
          } else {
            downloadCsv(fname, colHeaders, rowsOut);
          }
        });
      }
    }

    render();
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

  async function mountExplicitBlocks() {
    const mounts = Array.from(document.querySelectorAll(".gce-wave-mount"));
    if (!mounts.length) return;
    injectStyles();
    for (const m of mounts) {
      if (m.dataset.gceMounted === "1") continue;
      m.dataset.gceMounted = "1";
      const waveAttr = (m.getAttribute("data-gce-wave") || "").trim();
      const specs = (m.getAttribute("data-gce-views") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const waveKeys = new Set();
      const pairs = specs.map((sp) => {
        if (sp.includes(":")) {
          const [w, v] = sp.split(":");
          waveKeys.add(w);
          return [w, v];
        }
        waveKeys.add(waveAttr);
        return [waveAttr, sp];
      });
      if (!pairs.length && waveAttr) waveKeys.add(waveAttr);
      try {
        await ensureSummaryPaths(Array.from(waveKeys));
        const loaded = {};
        await Promise.all(
          Array.from(waveKeys)
            .filter((k) => WAVE_PATHS[k])
            .map(async (k) => {
              loaded[k] = await loadJson(WAVE_PATHS[k]);
            })
        );
        const entries = [];
        if (pairs.length) {
          for (const [w, v] of pairs) {
            if (loaded[w] && loaded[w].views && loaded[w].views[v]) {
              entries.push({ id: v, view: loaded[w].views[v] });
            }
          }
        } else if (loaded[waveAttr] && loaded[waveAttr].views) {
          for (const [vid, v] of Object.entries(loaded[waveAttr].views)) {
            entries.push({ id: vid, view: v });
          }
        }
        if (entries.length) {
          const scopedBlack = m.id === "pses-2022-23-black-by-organization" &&
            m.getAttribute("data-gce-scope-group") === "Black employees" &&
            !m.hasAttribute("data-gce-full-pses2022-organizations") && entries.length === 1 &&
            entries[0].id === "pses2022_ee_orgs";
          if (scopedBlack) {
            const entry = entries[0];
            entry.view = {
              ...entry.view,
              rows: entry.view.rows.filter(r => cellText(r[entry.view.filter2Col], false) === "Black employees"),
              titleEn: "Black employees’ survey results by organization, 2022 to 2023",
              titleFr: "Résultats du sondage auprès du personnel noir par organisme, 2022 à 2023",
              subtitleEn: "Choose an organization to see selected published survey results for Black employees. The full dataset includes other employee groups and questions.",
              subtitleFr: "Choisissez un organisme pour voir certains résultats publiés pour le personnel noir. Le jeu de données complet couvre d’autres groupes et questions.",
              noteEn: "Counts are published responses to each question, not headcounts. Only those who requested measures were asked if any were put in place. Only those whose measures were put in place were asked if they were satisfied.",
              noteFr: "Les nombres sont des réponses publiées pour chaque question, pas des effectifs. Seules les personnes ayant demandé des mesures ont indiqué si elles avaient été mises en place. Seules les personnes ayant obtenu des mesures ont indiqué si elles en étaient satisfaites.",
              sourceLinks: [{
                urlEn: "https://open.canada.ca/data/en/dataset/9f9501f3-8188-4386-87ba-50730a979044?res_page=2",
                urlFr: "https://open.canada.ca/data/fr/dataset/9f9501f3-8188-4386-87ba-50730a979044?res_page=2&wbdisable=true",
                labelEn: "Open data",
                labelFr: "Données ouvertes"
              }],
              filterAllowAll: false,
              barCol: null,
              noVisual: true
            };
          }
          let org22;
          const orgEntry = m.hasAttribute("data-gce-full-pses2022-organizations") &&
            entries.find(entry => entry.id === "pses2022_ee_orgs");
          if (orgEntry) {
            org22 = {};
            orgEntry.view = {...orgEntry.view, barCol: null, noVisual: true,
              subtitleEn: "Choose one organization for its full published 2022–23 results, or all organizations for selected results.",
              subtitleFr: "Choisissez un organisme pour consulter tous ses résultats publiés de 2022-2023, ou tous les organismes pour des résultats sélectionnés.",
              noteEn: "Counts are responses to each question. Unpublished results are not listed. A published zero is shown as zero.",
              noteFr: "Les nombres correspondent aux réponses à chaque question. Les résultats non publiés ne sont pas affichés. Un zéro publié est affiché comme zéro.",
              sourceLinks: [{urlEn: "https://open.canada.ca/data/en/dataset/9f9501f3-8188-4386-87ba-50730a979044",
                urlFr: "https://ouvert.canada.ca/data/fr/dataset/9f9501f3-8188-4386-87ba-50730a979044",
                labelEn: "Public Service Employee Survey open data", labelFr: "Données ouvertes du Sondage auprès des fonctionnaires fédéraux"}]};
          }
          const params = new URLSearchParams(location.search);
          const initialViewId = orgEntry && m.id === "pses-2022-23-equity" &&
            params.get("survey-view") === "organizations" ? orgEntry.id : undefined;
          const groupSlug = params.get("survey-group");
          const initialGroup = initialViewId && (groupSlug === "women" || groupSlug === "femmes")
            ? "Woman" : undefined;
          renderViewWidget(m, entries, {
            org22,
            initialViewId,
            initialGroup,
            headingTag: m.getAttribute("data-gce-heading") || "h2",
            focus: m.getAttribute("data-gce-focus") || "",
          });
        }
      } catch (_err) {
        /* Leave static fallback links intact if offline or unavailable. */
      }
    }
  }

  async function mountDepartmentProfileWaves() {
    const depthRoot = document.getElementById("gce-depth-root");
    if (!depthRoot || document.getElementById("gce-dept-waves-root")) return;
    const segments = location.pathname.split("/").filter(Boolean);
    const slug = segments[segments.length - 1] === "index.html" ? segments[segments.length - 2] || "" : segments[segments.length - 1] || "";
    if (!slug) return;
    try {
      const [reg, deptIdx] = await Promise.all([loadJson(DEPT_PAGES_PATH), loadJson(DEPT_INDEX_PATH)]);
      const org = (reg.organizations || []).find((x) => x.id === slug);
      if (!org) return;
      const aliases = [org.en, org.fr, ...(org.aliases || [])].filter(Boolean);
      if (org.id === "dnd") aliases.push("National Defence (Public service employees)", "Department of National Defence");
      if (org.id === "elections-canada") aliases.push("Office of the Chief Electoral Officer");
      const normAliases = new Set(aliases.map(nm));
      const matched = [];
      // A view already placed on this page by an explicit mount is not listed a second time.
      const seenKey = new Set();
      for (const m of document.querySelectorAll(".gce-wave-mount")) {
        const waveAttr = (m.getAttribute("data-gce-wave") || "").trim();
        for (const sp of (m.getAttribute("data-gce-views") || "").split(",").map((x) => x.trim()).filter(Boolean)) {
          seenKey.add(sp.includes(":") ? sp : waveAttr + ":" + sp);
        }
      }
      for (const [normOrg, refs] of Object.entries(deptIdx.orgs || {})) {
        if (normAliases.has(normOrg)) {
          for (const ref of refs) {
            const k = ref[0] + ":" + ref[1];
            if (!seenKey.has(k)) {
              seenKey.add(k);
              matched.push(ref);
            }
          }
        }
      }
      if (!matched.length) return;
      injectStyles();
      const box = document.createElement("section");
      box.id = "gce-dept-waves-root";
      box.className = "gce-wv-block";
      const renderPrompt = () => {
        const fr = isFr(box);
        box.innerHTML =
          '<div class="gce-wv-head"><h2>' +
          esc(fr ? "Ensembles de données fédéraux vérifiés supplémentaires pour cet organisme" : "Additional verified federal datasets for this organization") +
          "</h2><p>" +
          esc(
            fr
              ? matched.length + " tableaux vérifiés supplémentaires (SAFF, dotation de la CFP, cadres supérieurs, effectifs ETP et SDIP) contiennent des lignes publiées pour " + (org.fr || org.en) + "."
              : matched.length + " additional verified federal tables (PSES, PSC staffing, executive data, FTE workforce counts, and SNPS) contain published rows for " + org.en + "."
          ) +
          '</div><div class="gce-wv-actions"><button type="button" class="gce-wv-btn" id="gce-dept-waves-load">' +
          esc(fr ? "Charger les tableaux vérifiés de cet organisme" : "Load verified tables for this organization") +
          "</button></div>";
        const btn = document.getElementById("gce-dept-waves-load");
        if (btn) btn.addEventListener("click", loadAndShow);
      };

      const loadAndShow = async () => {
        const btn = document.getElementById("gce-dept-waves-load");
        if (btn) {
          btn.disabled = true;
          btn.textContent = isFr(box) ? "Chargement des données vérifiées..." : "Loading verified datasets...";
        }
        try {
          await ensureSummaryPaths(Array.from(new Set(matched.map((x) => x[0]))));
          const waveKeys = Array.from(new Set(matched.map((x) => x[0]))).filter((k) => WAVE_PATHS[k]);
          const loaded = {};
          await Promise.all(
            waveKeys.map(async (k) => {
              loaded[k] = await loadJson(WAVE_PATHS[k]);
            })
          );
          const entries = [];
          for (const [w, vid] of matched) {
            if (loaded[w] && loaded[w].views && loaded[w].views[vid]) {
              entries.push({ id: vid, view: loaded[w].views[vid] });
            }
          }
          if (entries.length) {
            renderViewWidget(box, entries, { headingTag: "h2", fixedOrgAliases: aliases, fixedOrgEnglish: org.en });
          }
        } catch (_err) {
          renderPrompt();
        }
      };

      depthRoot.insertAdjacentElement("afterend", box);
      renderPrompt();
      // Keep the prompt in the page language until the reader loads the tables, which follow the language themselves.
      new MutationObserver(() => {
        if (box.querySelector(".gce-wv-actions #gce-dept-waves-load:not([disabled])")) renderPrompt();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
      if (new URLSearchParams(location.search).get("waves") === "1") {
        loadAndShow();
      }
    } catch (_err) {
      /* Department index optional when not on a profile page */
    }
  }

  function boot() {
    mountExplicitBlocks();
    mountDepartmentProfileWaves();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
