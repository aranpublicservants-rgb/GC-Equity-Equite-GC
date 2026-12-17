(() => {
  "use strict";
  const HEADER = "fiscal_year,month_end_date,geo_region_e,geo_region_f,description_e,description_f,n";
  const SHA = "08fbb0026e04460b81120fb9dc57380c4ea8e132132107865722f56b5dacc592";
  const fields = /"(?:[^"]|"")*"|[^",]+/gy;
  function row(line) {
    const out = [];
    fields.lastIndex = 0;
    for (;;) {
      const m = fields.exec(line);
      if (!m) throw Error("Invalid AR1B field");
      const v = m[0];
      out.push(v.startsWith('"') ? v.slice(1, -1).replace(/""/g, '"') : v);
      const edge = fields.lastIndex;
      if (edge === line.length) return out;
      if (line[edge] !== ",") throw Error("Invalid AR1B separator");
      fields.lastIndex++;
    }
  }
  function parse(contents) {
    const rows = contents.replace(/^\uFEFF/, "").trimEnd().split(/\r?\n/).map(row);
    if (rows.shift().join(",") !== HEADER || rows.length !== 320) throw Error("Unexpected AR1B scope");
    const data = new Map(), names = new Map();
    for (const [rawYear, date, region, regionFr, measure, measureFr, rawCount, ...extra] of rows) {
      const match = /^([0-9]{4})[-_]([0-9]{4})$/.exec(rawYear);
      const end = match && match[2], year = match && match[1] + "-" + end;
      const hiring = measure === "Hiring Activity" && measureFr === "Activité d'embauche" && date === " ";
      const population = measure === "Population" && measureFr === "Effectif" && date === end + "-03-31";
      if (!year || Number(end) !== Number(match[1]) + 1 || !region || !regionFr || extra.length ||
          !/^\d+$/.test(rawCount) || !Number.isSafeInteger(Number(rawCount)) || (!hiring && !population)) {
        throw Error("Invalid AR1B record");
      }
      if (names.has(region) && names.get(region) !== regionFr) throw Error("Conflicting AR1B region");
      names.set(region, regionFr);
      if (!data.has(year)) data.set(year, new Map());
      const areas = data.get(year);
      if (!areas.has(region)) areas.set(region, {region, regionFr});
      const option = areas.get(region);
      const field = hiring ? "hiring" : "population";
      if (field in option) throw Error("Duplicate AR1B record");
      option[field] = Number(rawCount);
      if (population) option.date = date;
    }
    const years = [...data.keys()].sort();
    if (years.length !== 10 || years[0] !== "2015-2016" || years.at(-1) !== "2024-2025" ||
        names.size !== 16 || [...data.values()].some(areas => areas.size !== names.size ||
          [...areas.values()].some(x => !("hiring" in x) || !("population" in x)))) {
      throw Error("Incomplete AR1B scope");
    }
    return {data, years};
  }
  const copy = {
    en: {
      title: "Hiring and workforce size by region",
      intro: "See how much hiring took place in each region and how many people were in its workforce on March 31.",
      scope: "Hiring counts activities during the fiscal year. Workforce counts people on March 31. These figures use different measures. Do not divide one by the other to calculate a hiring rate. Both cover organizations subject to the Public Service Employment Act and include indeterminate and term employees, casual workers and students. The National Capital Region is separate from the rest of Ontario and Quebec. Unknown means the region was not recorded.",
      year: "Fiscal year", region: "Region", hiring: "Hiring activities during the year", population: "Workforce on March 31",
      populationDate: "Workforce snapshot date", full: "Download the full published file (CSV)",
      selected: "Download this fiscal year (CSV)", source: "Public Service Commission dataset",
      method: "Publisher methodology", loading: "Loading the published regional counts…",
      failed: "This table could not load. You can still download the published file below.",
      url: "https://open.canada.ca/data/en/dataset/", methodUrl: "https://www.canada.ca/en/public-service-commission/services/publications/hiring-staffing-activities-public-service-employment-act.html"
    },
    fr: {
      title: "Embauche et effectif par région",
      intro: "Voyez combien d’activités d’embauche ont eu lieu dans chaque région et combien de personnes y travaillaient le 31 mars.",
      scope: "Les chiffres de l’embauche comptent les activités de l’exercice. Les chiffres de l’effectif comptent les personnes le 31 mars. Ces chiffres mesurent des choses différentes. Ne divisez pas l’un par l’autre pour calculer un taux d’embauche. Les deux séries couvrent les organismes assujettis à la Loi sur l’emploi dans la fonction publique et comprennent le personnel nommé pour une durée déterminée ou indéterminée, le personnel occasionnel et les étudiants. La région de la capitale nationale est distincte du reste de l’Ontario et du Québec. « Inconnu » signifie que la région n’a pas été indiquée.",
      year: "Exercice", region: "Région", hiring: "Activités d’embauche pendant l’exercice", population: "Effectif au 31 mars",
      populationDate: "Date de référence de l’effectif", full: "Télécharger le fichier intégral publié (CSV)",
      selected: "Télécharger cet exercice (CSV)", source: "Jeu de données de la Commission de la fonction publique",
      method: "Méthode de la source", loading: "Chargement des nombres régionaux publiés…",
      failed: "Le tableau n’a pas pu être chargé. Vous pouvez télécharger le fichier publié ci-dessous.",
      url: "https://ouvert.canada.ca/data/fr/dataset/", methodUrl: "https://www.canada.ca/fr/commission-fonction-publique/services/publications/activites-embauche-dotation-loi-emploi-fonction-publique.html"
    }
  };
  const resource = "2fe6b7f1-fbfe-4aaf-808f-b977d40d44db/resource/76a47801-dbda-422c-bc4b-0a0304b05bb9";
  const rowsFor = (data, year) => [...data.get(year).values()];
  const csv = (rows, year, lang) => {
    const t = copy[lang];
    return "\uFEFF" + [[t.year, t.region, t.hiring, t.population, t.populationDate],
      ...rows.map(x => [year, lang === "fr" ? x.regionFr : x.region, x.hiring, x.population, x.date])]
      .map(r => r.map(s => '"' + String(s).replace(/"/g, '""') + '"').join(",")).join("\r\n") + "\r\n";
  };
  if (typeof module !== "undefined") module.exports = {parse, rowsFor, csv};
  if (typeof document === "undefined") return;

  const section = document.getElementById("regional-hiring-and-workforce"), script = document.currentScript;
  if (!section || !script) return;
  const source = new URL("../data/psc/ar1b.csv", script.src);
  const mount = section.querySelector("[data-ar1b-reader]");
  const state = {loaded: null, year: "", started: false, failed: false, downloadStatus: ""};
  const E = (tag, text = "") => Object.assign(document.createElement(tag), {textContent: text});
  function render() {
    const lang = document.documentElement.lang.toLowerCase().startsWith("fr") ? "fr" : "en", t = copy[lang];
    for (const k of ["title", "intro", "scope", "source", "method", "full"]) {
      section.querySelector("[data-ar1b-" + k + "]").textContent = t[k];
    }
    section.querySelector("[data-ar1b-source]").href = t.url + resource;
    section.querySelector("[data-ar1b-method]").href = t.methodUrl;
    if (!state.loaded) {
      const status = E("p", state.failed ? t.failed : state.started ? t.loading : "");
      status.setAttribute("role", "status");
      mount.replaceChildren(status);
      return;
    }
    const previousId = document.activeElement?.id;
    const year = state.year;
    const label = E("label", t.year), picker = E("select");
    picker.id = "ar1b-fiscal-year";
    for (const y of [...state.loaded.years].reverse()) {
      const option = E("option", y);
      option.value = y;
      picker.append(option);
    }
    picker.value = year;
    label.append(picker);
    picker.addEventListener("change", () => { state.year = picker.value; render(); });
    const table = E("table");
    table.append(E("caption", t.title + " (" + year + ")"));
    const heads = table.createTHead().insertRow();
    for (const label of [t.region, t.hiring, t.population]) {
      const th = E("th", label); th.scope = "col"; heads.append(th);
    }
    const body = table.createTBody(), nf = new Intl.NumberFormat(lang === "fr" ? "fr-CA" : "en-CA");
    const rows = rowsFor(state.loaded.data, year);
    for (const x of rows) {
      const tr = body.insertRow(), name = E("th", lang === "fr" ? x.regionFr : x.region);
      name.scope = "row";
      tr.append(name, E("td", nf.format(x.hiring)), E("td", nf.format(x.population)));
    }
    const button = E("button", t.selected);
    button.id = "ar1b-year-csv"; button.type = "button";
    button.setAttribute("aria-label", t.selected + ": " + t.title + " (" + year + ")");
    const dlStatus = E("span", state.downloadStatus);
    dlStatus.setAttribute("role", "status"); dlStatus.className = "gce-download-status";
    button.addEventListener("click", () => {
      const name = "GC-0185-regional-" + year + "-" + lang + ".csv", text = csv(rows, year, lang);
      let ok = window.GCEDownloads ? window.GCEDownloads.downloadText(name, text, "text/csv;charset=utf-8") : undefined;
      if (ok === undefined) {
        const url = URL.createObjectURL(new Blob([text], {type: "text/csv;charset=utf-8"}));
        const anchor = E("a");
        anchor.href = url; anchor.download = name;
        document.body.append(anchor); anchor.click(); anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000); ok = true;
      }
      state.downloadStatus = window.GCEDownloads ? window.GCEDownloads.statusText(ok ? "downloadStarted" : "downloadFailed", lang) : (lang === "fr" ? (ok ? "Téléchargement commencé." : "Le téléchargement n’a pas pu commencer.") : (ok ? "Download started." : "The download could not start."));
      dlStatus.textContent = state.downloadStatus;
    });
    mount.replaceChildren(label, table, button, dlStatus);
    if (previousId === picker.id || previousId === button.id) document.getElementById(previousId)?.focus({preventScroll: true});
  }
  async function start() {
    if (state.started) return;
    state.started = true;
    render();
    try {
      const response = await fetch(source, {credentials: "same-origin"});
      if (!response.ok) throw Error("AR1B is unavailable");
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength !== 30948) throw Error("Unexpected AR1B file size");
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), x => x.toString(16).padStart(2, "0")).join("");
      if (digest !== SHA) throw Error("Unexpected AR1B checksum");
      state.loaded = parse(new TextDecoder("utf-8", {fatal: true}).decode(bytes));
      state.year = state.loaded.years.at(-1);
    } catch (_error) {
      state.failed = true;
    }
    render();
  }
  render();
  new MutationObserver(render).observe(document.documentElement, {attributes: true, attributeFilter: ["lang"]});
  if (typeof IntersectionObserver !== "function") start();
  else {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); start(); }
    }, {rootMargin: "250px"});
    observer.observe(section);
  }
})();
