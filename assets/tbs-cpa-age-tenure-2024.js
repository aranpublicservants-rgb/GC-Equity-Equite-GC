(() => {
  "use strict";
  const root = document.getElementById("tbs-age-employment-2024");
  if (!root) return;
  const editions = {
    "2024": {len:4995, hash:"5197dfc5fb25573bbb33a62015ff9210ae707f4f22cce84684e81a88b9cbb4ec",
      receipt:"e9999f46304391c3da6f5f765d116dfbca503f2d91feba7b994ecf2071dc646b",total:"266433", bands:12, rows:[12,12], missing:36},
    "2023": {len:4989, hash:"7e0d7c38c2301826a8748efb7b1f93a9dd46d43ee5a30c768464a81dc2e4edbc",
      receipt:"700575122b5b26e0ecab7998ffa98099127420baaea877f8f39ec6c71bbd16dc",total:"253411", bands:12, rows:[12,12], missing:36},
    "2022": {receipt:"64e7bfd06fa5f7d65a8f177fd3aa799a1da087ebb224fe7ba7ef8b3baaf6422b",total:"236133", bands:13, rows:[13,12], missing:36},
    "2021": {receipt:"fb72a80e0c672d6c1d5ecf4be61edbe65445f322ac50a8308cf4a7b6a7f9a515",total:"228345", bands:13, rows:[13,12], missing:36},
    "2020": {receipt:"4862220922864300bc568ebbf212afb1df77a11661bd4a052ddf49830d2964da",total:"214120", bands:13, rows:[13,12], missing:39},
    "2019": {receipt:"af6350879a948de6bd31234b62aa26368f4f87cefa7174e7339f3c27ad07c00f",total:"203268", bands:12, rows:[12,11], missing:9},
    "2018": {receipt:"bcfbfe09de66df941341f6fe122d88c12f4c8c7868b0cc1d0b194ef72b7bc54e",total:"192467", bands:12, rows:[12,12], missing:36},
    "2017": {receipt:"ce4d66b93364068037e81d7adf8040912785358fa64c7bcd531614f68cabcc05",total:"185484", bands:12, rows:[12,12], missing:48}
  };
  const historicYears = ["2022","2021","2020","2019","2018","2017"];
  const historicFile = {len:21961, hash:"f93ad18a01100eaad7b9924cfee6a736d0bdf853847f021bc939aede6056b8d9"};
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
        entry.age_bands?.length !== spec.bands || entry.rows?.length !== spec.rows[0]+spec.rows[1]) throw Error("Unverified scope");
    const keys = new Set();
    const sizes = [0,0];
    const vectors = [...entry.rows.map((row) => {
      if (!Number.isInteger(row[0]) || row[0] < 0 || row[0] > 1 || !Number.isInteger(row[1]) || row[1] < 0 || row[1] >= spec.bands)
        throw Error("Unverified age and tenure");
      keys.add(row[0] + ":" + row[1]);
      sizes[row[0]]++;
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
    if (keys.size !== entry.rows.length || sizes.some((n,i) => n !== spec.rows[i]) || suppressed !== spec.missing || entry.published_total.values[0] !== spec.total)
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
    status.textContent = rows.length + (lang() ? " lignes affichées." : " rows shown.");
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
  async function loadFile(filename, spec) {
    const response = await fetch("data/tbs-cpa-age-tenure-" + filename + ".json", {credentials:"same-origin",redirect:"error"});
    if (!response.ok || !globalThis.crypto?.subtle) throw Error("Source inaccessible");
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== spec.len) throw Error("Unverified length");
    const sha = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buffer)), (b) => b.toString(16).padStart(2,"0")).join("");
    if (sha !== spec.hash) throw Error("Unverified checksum");
    return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(buffer));
  }
  async function loadRecent(selectedYear) {
    const entry = await loadFile(selectedYear, editions[selectedYear]);
    verifyShape(entry, selectedYear);
    return entry;
  }
  function sameScope(current, other) {
    for (const key of ["groups","tenures","metric_order","population"]) {
      if (JSON.stringify(current[key]) !== JSON.stringify(other[key])) throw Error("Snapshot scope changed");
    }
  }
  async function loadHistory(current) {
    const archive = await loadFile("history",historicFile);
    if (archive.schema !== 3 || !Array.isArray(archive.snapshots) || archive.snapshots.length !== historicYears.length)
      throw Error("Historical editions have changed");
    sameScope(current, archive);
    const {snapshots: older, ...shared} = archive;
    return older.map((one, i) => {
      const data = {...shared, ...one, schema:1};
      verifyShape(data,historicYears[i]);
      return [historicYears[i],data];
    });
  }
  (async () => {
    data = await loadRecent("2024");
    const latest = data;
    snapshots.set("2024", latest);
    localized();
    controls.hidden = false;
    all.hidden = false;
    const [earlier, older] = await Promise.allSettled([loadRecent("2023").then((snapshot) => {
      sameScope(latest, snapshot);
      if (JSON.stringify(latest.age_bands) !== JSON.stringify(snapshot.age_bands)) throw Error("Recent age ranges changed");
      return snapshot;
    }), loadHistory(latest)]);
    if (earlier.status === "fulfilled") snapshots.set("2023", earlier.value);
    else root.setAttribute("data-age-employment-2023-unavailable","");
    if (older.status === "fulfilled") for (const [year, snapshot] of older.value) snapshots.set(year,snapshot);
    else root.setAttribute("data-age-employment-history-unavailable","");
    fill(year, [...snapshots.keys()].map((v) => [v,v]), data.snapshot.slice(0,4));
    find("[data-age-employment-year-picker]").hidden = snapshots.size < 2;
  })().catch(() => {
    root.setAttribute("data-age-employment-unavailable","");
  });
})();
