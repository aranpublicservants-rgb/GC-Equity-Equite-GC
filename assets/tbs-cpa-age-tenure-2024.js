(() => {
  "use strict";
  const root = document.getElementById("tbs-age-employment-2024");
  if (!root) return;
  const editions = {
    "2024": {len:5024, hash:"cd37f2ae2fbb6be4ee220ef73eb61b2fa0931cb508ac051b92de7b034619c899",
      receipt:"e9999f46304391c3da6f5f765d116dfbca503f2d91feba7b994ecf2071dc646b",total:"266433"},
    "2023": {len:5018, hash:"bf4dfaef3aa81664439c15b085b3cf087d25bf021ab7802a94b2031f2183861e",
      receipt:"700575122b5b26e0ecab7998ffa98099127420baaea877f8f39ec6c71bbd16dc",total:"253411"}
  };
  const snapshots = new Map();
  const find = (q) => root.querySelector(q);
  const controls = find("[data-age-employment-controls]");
  const year = find("#tbs-age-employment-year");
  const group = find("#tbs-age-employment-group");
  const tenure = find("#tbs-age-employment-tenure");
  const measure = find("#tbs-age-employment-measure");
  const table = find("table");
  const filtered = find("[data-age-employment-download]");
  const all = find("[data-age-employment-full-download]");
  const status = find("[data-age-employment-status]");
  const lang = () => /^fr\b/i.test(document.documentElement.lang);
  const wording = {
    count: ["Number of employees", "Nombre de personnes"],
    all_share: ["Share of all employees", "Part de l’ensemble du personnel"],
    cohort_share: ["Group share of this age range and employment type", "Part dans cette tranche d’âge et ce type d’emploi"],
    group_share: ["Share of the selected equity group", "Part de l’ensemble du groupe sélectionné"]
  };
  const byGroup = ["all", "women", "indigenous", "disability", "racialized"];
  const fields = ["all_count", "all_share", ...byGroup.slice(1).flatMap((g) => ["count", "cohort_share", "group_share"].map((m) => g + "_" + m))];
  /* Canadian data labels are immutable in the dataset. Display aliases preserve terminological context. */
  const common = {
    indeterminate: ["Permanent (indeterminate)", "Emploi à durée indéterminée"],
    term: ["Term", "Durée déterminée"],
    racialized: ["Racialized employees", "Personnel racisé"]
  };
  const of = (pair) => pair[Number(lang())];
  const measureKeys = (g) => g === "all" ? ["count", "all_share"] : ["count", "cohort_share", "group_share"];
  const label = (entry) => of(common[entry[0]] || entry.slice(1));
  let data;
  function verifyShape(entry, selectedYear) {
    const spec = editions[selectedYear];
    if (entry?.schema !== 1 || entry.publication !== "TBS-CPA-EE-AGE-TENURE" ||
        entry.snapshot !== selectedYear + "-03-31" || entry.edition !== "2026-06-24" ||
        entry.numeric_receipt_sha256 !== spec.receipt ||
        JSON.stringify(entry.metric_order) !== JSON.stringify(fields) ||
        JSON.stringify(entry.groups?.map((x) => x[0])) !== JSON.stringify(byGroup) ||
        JSON.stringify(entry.tenures?.map((x) => x[0])) !== JSON.stringify(["indeterminate", "term"]) ||
        entry.age_bands?.length !== 12 || entry.rows?.length !== 24) throw Error("Unverified scope");
    const keys = new Set();
    const vectors = [...entry.rows.map((row) => {
      if (!Number.isInteger(row[0]) || row[0] < 0 || row[0] > 1 || !Number.isInteger(row[1]) || row[1] < 0 || row[1] > 11)
        throw Error("Unverified age and tenure");
      keys.add(row[0] + ":" + row[1]);
      return row[2];
    }), entry.published_total?.values];
    let suppressed = 0;
    for (const v of vectors) {
      if (!Array.isArray(v) || v.length !== fields.length) throw Error("Unverified dimensions");
      for (let i = 0; i < fields.length; i++) {
        if (v[i] === null) { suppressed++; continue; }
        if (typeof v[i] !== "string" || !(fields[i].endsWith("_count") ? /^\d+$/ : /^\d+(?:\.\d+)?$/).test(v[i]))
          throw Error("Unverified published cell");
      }
    }
    if (keys.size !== 24 || suppressed !== 36 || entry.published_total.values[0] !== spec.total)
      throw Error("Unverified observations");
  }
  function nameOfField(key) {
    if (key === "all_share") return wording.all_share;
    if (key.endsWith("_cohort_share")) return wording.cohort_share;
    if (key.endsWith("_group_share")) return wording.group_share;
    return wording.count;
  }
  function fill(select, items, previous) {
    select.replaceChildren(...items.map(([id, text]) => {
      const o = document.createElement("option");
      o.value = id; o.textContent = text; return o;
    }));
    if (items.some((x) => x[0] === previous)) select.value = previous;
  }
  function fieldIndex(g, m) {
    const k = m === "all_share" ? m : g + "_" + m;
    return fields.indexOf(k);
  }
  function surfaceValue(v, k) {
    if (v === null) return lang() ? "Non publié" : "Not published";
    const percent = k !== "count";
    const digits = percent ? (v.split(".")[1] || "").length : 0;
    const l = lang() ? "fr-CA" : "en-CA";
    return new Intl.NumberFormat(l, {minimumFractionDigits: digits, maximumFractionDigits: digits}).format(Number(v)) +
      (percent ? (lang() ? "\u00a0%" : "%") : "");
  }
  function selectedRows() {
    const t = data.tenures.findIndex((item) => item[0] === tenure.value);
    return data.rows.filter((r) => r[0] === t);
  }
  function localized() {
    if (!data) return;
    const selectedYear = data.snapshot.slice(0,4);
    fill(year, [...snapshots.keys()].map((v) => [v,v]), selectedYear);
    for (const el of root.querySelectorAll("[data-age-employment-total]"))
      el.textContent = new Intl.NumberFormat(el.lang === "fr" ? "fr-CA" : "en-CA").format(Number(data.published_total.values[0]));
    for (const el of root.querySelectorAll("[data-age-employment-year-label]")) el.textContent = selectedYear;
    for (const el of root.querySelectorAll("[data-age-employment-source]")) {
      el.href = data.source_urls[el.lang];
      el.textContent = el.lang === "fr" ? "Tableau de " + selectedYear + " du Conseil du Trésor" : "Treasury Board’s " + selectedYear + " table";
    }
    fill(group, data.groups.map((g) => [g[0], label(g)]), group.value);
    fill(tenure, data.tenures.map((t) => [t[0], label(t)]), tenure.value);
    render(true);
  }
  function render(refreshMeasures) {
    if (refreshMeasures) fill(measure, measureKeys(group.value).map((m) => [m, of(wording[m])]), measure.value);
    const name = of(wording[measure.value]);
    const idx = fieldIndex(group.value, measure.value);
    const rows = selectedRows();
    table.caption.textContent = group.selectedOptions[0].textContent + " · " +
      tenure.selectedOptions[0].textContent + " · " + (lang() ? "31 mars " : "March 31, ") + data.snapshot.slice(0,4);
    table.tHead.rows[0].cells[0].textContent = lang() ? "Tranche d’âge" : "Age range";
    table.tHead.rows[0].cells[1].textContent = name;
    table.tBodies[0].replaceChildren(...rows.map((row) => {
      const tr = document.createElement("tr");
      const h = document.createElement("th"); h.scope = "row"; h.textContent = of(data.age_bands[row[1]]);
      const v = document.createElement("td"); v.textContent = surfaceValue(row[2][idx], measure.value);
      tr.append(h,v); return tr;
    }));
    status.textContent = lang() ? "12 tranches d’âge affichées." : "12 age ranges shown.";
  }
  const fieldHead = ["snapshot", "scope_en", "scope_fr", "employment_type_en", "employment_type_fr", "age_en", "age_fr",
    "group_en", "group_fr", "measure_en", "measure_fr", "value", "unit", "publication_status_en", "publication_status_fr", "source_en", "source_fr"];
  function csvLine(row, g, idx) {
    const tc = row ? data.tenures[row[0]].slice(1) : ["Published total", "Total publié"];
    const ages = row ? data.age_bands[row[1]] : ["All ages", "Tous les âges"];
    const value = (row ? row[2] : data.published_total.values)[idx];
    const word = nameOfField(fields[idx]);
    return [data.snapshot, "Core public administration", "Administration publique centrale", ...tc, ...ages, ...g.slice(1),
      ...word, value ?? "", fields[idx].endsWith("_count") ? "count" : "percent",
      value === null ? "Not published" : "Published", value === null ? "Non publié" : "Publié",
      data.source_urls.en, data.source_urls.fr];
  }
  function makeCsv(lines, filename) {
    const q = (v) => '"' + String(v).replaceAll('"','""') + '"';
    const bytes = "\ufeff" + [fieldHead, ...lines].map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";
    const download = document.createElement("a");
    const url = URL.createObjectURL(new Blob([bytes], {type:"text/csv;charset=utf-8"}));
    download.href = url; download.download = filename;
    root.append(download); download.click(); download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  filtered.addEventListener("click", () => {
    if (!data) return;
    const g = data.groups.find((x) => x[0] === group.value);
    makeCsv(selectedRows().map((r) => csvLine(r,g,fieldIndex(group.value,measure.value))),
      "tbs-cpa-age-employment-" + data.snapshot.slice(0,4) + "-" + group.value + "-" + tenure.value + "-" + measure.value + ".csv");
  });
  all.addEventListener("click", () => {
    if (!data) return;
    const lines = [...data.rows, null].flatMap((r) => data.groups.flatMap((g) =>
      measureKeys(g[0]).map((k) => csvLine(r,g,fieldIndex(g[0],k)))));
    makeCsv(lines,"tbs-cpa-age-employment-" + data.snapshot.slice(0,4) + "-all-results.csv");
  });
  year.addEventListener("change", () => {
    if (!snapshots.has(year.value)) return;
    data = snapshots.get(year.value);
    localized();
  });
  group.addEventListener("change", () => render(true));
  tenure.addEventListener("change", () => render(false));
  measure.addEventListener("change", () => render(false));
  new MutationObserver(localized).observe(document.documentElement, {attributeFilter:["lang"]});
  async function load(selectedYear) {
    const spec = editions[selectedYear];
    const response = await fetch("data/tbs-cpa-age-tenure-" + selectedYear + ".json", {credentials:"same-origin",redirect:"error"});
    if (!response.ok || !globalThis.crypto?.subtle) throw Error("Source inaccessible");
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== spec.len) throw Error("Unverified length");
    const sha = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buffer)), (b) => b.toString(16).padStart(2,"0")).join("");
    if (sha !== spec.hash) throw Error("Unverified checksum");
    const parsed = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer));
    verifyShape(parsed, selectedYear);
    return parsed;
  }
  (async () => {
    data = await load("2024");
    const latest = data;
    snapshots.set("2024", latest);
    localized();
    controls.hidden = false;
    all.hidden = false;
    try {
      const earlier = await load("2023");
      for (const key of ["groups","tenures","age_bands","metric_order","population"]) {
        if (JSON.stringify(latest[key]) !== JSON.stringify(earlier[key])) throw Error("Snapshot scope changed");
      }
      snapshots.set("2023", earlier);
      localized();
      find("[data-age-employment-year-picker]").hidden = false;
    } catch {
      root.setAttribute("data-age-employment-history-unavailable","");
    }
  })().catch(() => {
    root.setAttribute("data-age-employment-unavailable","");
  });
})();
