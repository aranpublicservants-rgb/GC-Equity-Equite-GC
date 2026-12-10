/* GC-0227: one fixed-group inline reader using the existing PSC appointments data. */
(function () {
  "use strict";

  const GROUPS = new Set(["w", "d", "i", "v"]);
  const SOURCE = Object.freeze({
    en: "https://open.canada.ca/data/en/dataset/6857a6e6-4e50-4b0e-ba8c-3ad890fa2f2a",
    fr: "https://ouvert.canada.ca/data/fr/dataset/6857a6e6-4e50-4b0e-ba8c-3ad890fa2f2a"
  });
  const COPY = Object.freeze({
    en: {
      title: "Share of appointments by region", year: "Fiscal year", region: "Region",
      group: "Publisher group", share: "Share of appointments (%)", id: "Source register ID",
      missing: "Not published", download: "Download this table (CSV)",
      source: "Public Service Commission data", compare: "Compare all four groups on Staffing",
      scope: "This table shows the group’s share of appointments to indeterminate positions and terms of at least three months in the federal public service, by region. It does not show an appointment success rate, workforce representation, or appointments by department. People can be counted in more than one group.",
      unavailable: "The table did not load. Use the source link or the Staffing comparison."
    },
    fr: {
      title: "Part des nominations par région", year: "Exercice", region: "Région",
      group: "Groupe selon la source", share: "Part des nominations (%)", id: "Identifiant au registre des sources",
      missing: "Non publié", download: "Télécharger ce tableau (CSV)",
      source: "Données de la Commission de la fonction publique", compare: "Comparer les quatre groupes dans la page Dotation",
      scope: "Ce tableau indique la part des nominations de ce groupe à des postes de durée indéterminée ou à des postes de trois mois ou plus dans la fonction publique fédérale, par région. Il ne donne ni un taux de réussite, ni la représentation dans l’effectif, ni les nominations par ministère. Une personne peut appartenir à plus d’un groupe.",
      unavailable: "Le tableau n’a pas pu être chargé. Consultez la source ou la comparaison dans la page Dotation."
    }
  });
  const fiscal = y => y.replace("-", "–");
  const escapeCsv = value => {
    let text = String(value ?? "");
    if (/^\s*[=+@]/.test(text) || /^\s*-(?!\d+(?:[.,]\d+)?$)/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  function view(data, group, year, lang) {
    if (!GROUPS.has(group) || !Object.hasOwn(data.by_region, year) || !["en", "fr"].includes(lang))
      throw new Error("Unknown GC-0227 selection");
    const groupLabel = data.groups[group][lang === "fr" ? 1 : 0];
    const regions = Object.entries(data.by_region[year]).map(([region, values]) => {
      if (!Object.hasOwn(values, group) || !Object.hasOwn(data.regions, region)) throw new Error("Missing GC-0227 cell");
      const value = values[group];
      if (value !== null && (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100))
        throw new Error("Invalid GC-0227 share");
      return [lang === "fr" ? data.regions[region] : region, value];
    });
    return { groupLabel, regions };
  }
  function csv(data, group, year, lang) {
    const copy = COPY[lang], result = view(data, group, year, lang);
    const rows = [[copy.year, copy.region, copy.group, copy.share, copy.id],
      ...result.regions.map(([region, value]) => [year, region, result.groupLabel, value, "GC-0227"])];
    return "\ufeff" + rows.map(row => row.map(escapeCsv).join(",")).join("\r\n") + "\r\n";
  }

  if (typeof module === "object" && module.exports) module.exports = { view, csv, COPY, SOURCE };
  if (typeof document === "undefined" || !document.currentScript) return;
  const base = new URL("../", document.currentScript.src);
  const panels = document.querySelectorAll("[data-gce-ar4-region-group]");
  if (!panels.length) return;
  const load = fetch(new URL("data/psc/psc-equity.json", base)).then(response => {
    if (!response.ok) throw new Error("GC-0227 source not available");
    return response.json();
  });
  function element(tag, text, attrs = {}) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  }
  const applyLang = raw => String(raw || "").toLowerCase().startsWith("fr") ? "fr" : "en";
  for (const panel of panels) {
    const group = panel.dataset.gceAr4RegionGroup;
    if (!GROUPS.has(group)) continue;
    const fixed = panel.dataset.gceAr4RegionLang || "";
    const query = new URLSearchParams(location.search).get("lang");
    let locale = fixed || (["en", "fr"].includes(query) ? query : applyLang(document.documentElement.lang));
    let year = null, data;
    const title = panel.querySelector("h3"), fallback = panel.querySelector("p");
    function draw() {
      const copy = COPY[locale];
      const yearId = panel.id + "-year";
      const titleText = copy.title;
      panel.lang = locale === "fr" ? "fr-CA" : "en-CA";
      title.textContent = titleText;
      fallback.replaceChildren(
        element("a", copy.compare, { href: new URL("staffing.html?lang=" + locale + "#detail", base).href }),
        document.createTextNode(" · "), element("a", copy.source, { href: SOURCE[locale], hreflang: locale })
      );
      if (!data) return;
      const years = Object.keys(data.by_region).sort();
      if (!years.includes(year)) year = years[years.length - 1];
      const result = view(data, group, year, locale);
      let content = panel.querySelector("[data-gce-ar4-region-content]");
      if (!content) {
        content = element("div", "", {"data-gce-ar4-region-content": ""});
        panel.append(content);
      }
      const priorFocus = document.activeElement && content.contains(document.activeElement)
        ? document.activeElement.getAttribute("data-gce-ar4-control") : null;
      const blurb = element("p", copy.scope);
      const control = element("div");
      const select = element("select", "", { id: yearId, "data-gce-ar4-control": "year" });
      for (const y of years) select.append(element("option", fiscal(y), { value: y }));
      select.value = year;
      select.addEventListener("change", () => { year = select.value; draw(); });
      control.append(element("label", copy.year + " ", {for: yearId}), select);
      const captionId = panel.id + "-caption";
      const wrapper = element("div", "", {role: "region", "aria-labelledby": captionId, tabindex: "0", style: "overflow-x:auto;max-width:100%", "data-gce-ar4-control": "table", "data-no-visual": ""});
      const table = element("table", "", {class: "gce-wv-table"});
      table.append(element("caption", result.groupLabel + " · " + fiscal(year), {id: captionId}));
      const thead = element("thead"), thRow = element("tr"), body = element("tbody");
      for (const lbl of [copy.region,copy.share]) thRow.append(element("th", lbl, {scope:"col"}));
      thead.append(thRow); table.append(thead);
      const nfmt = new Intl.NumberFormat(locale === "fr" ? "fr-CA" : "en-CA", {maximumFractionDigits: 3});
      for (const [region, value] of result.regions) {
        const row = element("tr");
        row.append(element("th", region, {scope:"row"}),
          element("td", value === null ? copy.missing : nfmt.format(value) + (locale === "fr" ? "\u00a0%" : "%"),
            {"data-label": copy.share}));
        body.append(row);
      }
      table.append(body); wrapper.append(table);
      const button = element("button", copy.download, {type:"button", class:"gce-wv-btn", "data-gce-ar4-control":"download"});
      button.addEventListener("click", () => {
        const href = URL.createObjectURL(new Blob([csv(data, group, year, locale)], {type:"text/csv;charset=utf-8"}));
        const anchor = element("a", "", { href, download:"gc-0227-" + group + "-" + year + "-" + locale + ".csv" });
        document.body.append(anchor); anchor.click(); anchor.remove();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
      });
      content.replaceChildren(blurb, control, wrapper, button);
      if (priorFocus) content.querySelector('[data-gce-ar4-control="' + priorFocus + '"]')?.focus({preventScroll:true});
    }
    draw();
    load.then(value => { data = value; draw(); }).catch(() => {
      data = null;
      panel.querySelector("[data-gce-ar4-region-content]")?.remove();
      if (!panel.querySelector("[data-gce-ar4-unavailable]"))
        panel.append(element("p", COPY[locale].unavailable, {"data-gce-ar4-unavailable":""}));
    });
    if (!fixed) {
      new MutationObserver(() => {
        locale = applyLang(document.documentElement.lang);
        const status = panel.querySelector("[data-gce-ar4-unavailable]");
        if (status) status.textContent = COPY[locale].unavailable;
        draw();
      }).observe(document.documentElement, {attributes:true,attributeFilter:["lang"]});
    }
  }
}());

