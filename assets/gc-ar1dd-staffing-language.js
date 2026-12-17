(() => {
  "use strict";
  const SHA = "1ba448041236b09f0ee2016d9b6fd76f9e6531eda1db6df04d0c083738ba7332";
  const HEADER = "fiscal_year,geo_region_e,geo_region_f,first_official_language_e,first_official_language_f,description_e,description_f,n";
  const NCR = "National Capital Region (NCR)";
  const YEAR = /^(?:201[5-9]|202[0-4])-20\d{2}$/;
  const LANGUAGES = new Map([["Anglophones", "Anglophones"], ["Francophones", "Francophones"], ["Unknown", "Langue inconnue"]]);
  const ACTIVITIES = new Map([
    ["Hiring activity to the Public Service", "Nominations externes"],
    ["Promotions", "Promotions"],
    ["Lateral transfers (same classification), Lateral transfers (different classification) or Downward transfers", "Mutations latérales (même classification), mutations latérales (différente classification) ou mutations régressives"],
    ["Acting appointments", "Nominations intérimaires"]
  ]);
  const fields = /"(?:[^"]|"")*"|[^",]+/gy;
  function split(line) {
    fields.lastIndex = 0;
    const out = [];
    for (;;) {
      const match = fields.exec(line);
      if (!match) throw Error("Invalid AR1DD CSV field");
      const v = match[0], edge = fields.lastIndex;
      out.push(v.startsWith('"') ? v.slice(1,-1).replace(/""/g,'"') : v);
      if (edge === line.length) return out;
      if (line[edge] !== ",") throw Error("Invalid AR1DD delimiter");
      fields.lastIndex++;
    }
  }
  function parse(text) {
    const raw = text.replace(/^\uFEFF/,"").trimEnd().split(/\r?\n/).map(split);
    if (raw.shift().join(",") !== HEADER || raw.length !== 1377) throw Error("Unexpected AR1DD scope");
    const regions = new Map(), byYear = new Map(), keys = new Set();
    for (const r of raw) {
      const [year, region, regionFr, language, languageFr, activity, activityFr, count] = r;
      if (r.length !== 8 || !YEAR.test(year) || Number(year.slice(0,4))+1 !== Number(year.slice(5)) ||
        !region || !regionFr || LANGUAGES.get(language) !== languageFr || ACTIVITIES.get(activity) !== activityFr ||
        !/^\d+$/.test(count) || !Number.isSafeInteger(Number(count))) throw Error("Invalid AR1DD record");
      if (regions.has(region) && regions.get(region) !== regionFr) throw Error("Conflicting AR1DD region");
      regions.set(region, regionFr);
      const key = [year, region, language, activity].join("\0");
      if (keys.has(key)) throw Error("Duplicate AR1DD record");
      keys.add(key);
      if (!byYear.has(year)) byYear.set(year, new Map());
      const group = byYear.get(year);
      if (!group.has(region)) group.set(region, []);
      group.get(region).push(r);
    }
    const years = [...byYear.keys()].sort();
    if (years.length !== 10 || years[0] !== "2015-2016" || years.at(-1) !== "2024-2025" || regions.size !== 16 || !regions.has(NCR) ||
        [...byYear.values()].some(g => g.size !== regions.size || [...g.values()].some(r => r.length > 12))) throw Error("Incomplete AR1DD scope");
    return {years, regions, byYear};
  }
  const copy = {
    en: {
      title: "Staffing by first official language and region",
      intro: "Choose a fiscal year and region to see four kinds of staffing activity by recorded first official language.",
      scope: "These are counts of staffing activities, not people, language proficiency or chances of appointment. They cover indeterminate and term staffing. Casual and student hires and acting appointments shorter than four months are excluded. Lateral and downward transfers include deployments.",
      missing: "“Unknown” means the region or first official language was not recorded, depending on the column. If a combination does not appear, no count was published for it. That does not mean zero.",
      year: "Fiscal year", region: "Region", activity: "Staffing activity", language: "First official language", count: "Published count",
      selected: "Download this year and region (CSV)", full: "Download the full published file (CSV)",
      source: "Public Service Commission dataset", method: "Publisher methodology",
      failure: "The table could not load. You can still download the full published file.",
      wait: "Loading the published staffing counts…",
      methodUrl:"https://www.canada.ca/en/public-service-commission/services/publications/hiring-staffing-activities-public-service-employment-act.html",
      sourceBase:"https://open.canada.ca/data/en/dataset/"
    },
    fr: {
      title: "Dotation selon la première langue officielle et la région",
      intro: "Choisissez un exercice et une région pour voir quatre types d’activités de dotation selon la première langue officielle consignée.",
      scope: "Les chiffres comptent des activités de dotation. Ils ne mesurent ni le nombre de personnes, ni les compétences linguistiques, ni les chances de nomination. Ils couvrent la dotation pour une durée déterminée ou indéterminée. Ils excluent les embauches de personnel occasionnel ou étudiant et les nominations intérimaires de moins de quatre mois. Les mutations latérales et régressives comprennent les déploiements.",
      missing: "« Inconnu » ou « Langue inconnue » signifie que la région ou la première langue officielle n’a pas été indiquée. Si une combinaison est absente, aucun nombre n’a été publié. Cela ne signifie pas zéro.",
      year: "Exercice", region: "Région", activity: "Activité de dotation", language: "Première langue officielle", count: "Nombre publié",
      selected: "Télécharger cet exercice et cette région (CSV)", full: "Télécharger le fichier intégral publié (CSV)",
      source: "Jeu de données de la Commission de la fonction publique", method: "Méthode de la source",
      failure: "Le tableau n’a pas pu être chargé. Vous pouvez télécharger le fichier intégral publié.",
      wait: "Chargement des nombres publiés…",
      methodUrl:"https://www.canada.ca/fr/commission-fonction-publique/services/publications/activites-embauche-dotation-loi-emploi-fonction-publique.html",
      sourceBase:"https://ouvert.canada.ca/data/fr/dataset/"
    }
  };
  const sourceId = "2fe6b7f1-fbfe-4aaf-808f-b977d40d44db/resource/f252ee8f-77bd-4c6f-9427-bfba04834e43";
  const selected = (data, year, region) => data.byYear.get(year).get(region);
  function csv(rows, lang) {
    const t = copy[lang], fr = lang === "fr";
    const out = [[t.year,t.region,t.activity,t.language,t.count], ...rows.map(r=>[r[0], r[fr?2:1], r[fr?6:5], r[fr?4:3], r[7]])];
    return "\uFEFF" + out.map(r => r.map(v=>'"' + v.replace(/"/g,'""') + '"').join(",")).join("\r\n") + "\r\n";
  }
  if (typeof module !== "undefined") module.exports = {parse, selected, csv};
  if (typeof document === "undefined") return;

  const section = document.getElementById("staffing-first-official-language-region"), script = document.currentScript;
  if (!section || !script) return;
  const area = section.querySelector("[data-ar1dd-reader]"), source = new URL("../data/psc/ar1dd.csv",script.src);
  const state = {data:null, year:"", region:NCR, started:false, failed:false};
  const E = (tag,text="") => Object.assign(document.createElement(tag),{textContent:text});
  function render() {
    const lang = document.documentElement.lang.toLowerCase().startsWith("fr") ? "fr" : "en", fr = lang === "fr", t = copy[lang];
    for (const id of ["title","intro","scope","missing","full","source","method"]) {
      section.querySelector("[data-ar1dd-"+id+"]").textContent=t[id];
    }
    section.querySelector("[data-ar1dd-source]").href=t.sourceBase+sourceId;
    section.querySelector("[data-ar1dd-method]").href=t.methodUrl;
    if (!state.data) {
      const status=E("p",state.failed?t.failure:state.started?t.wait:"");
      status.setAttribute("role","status"); area.replaceChildren(status); return;
    }
    const {data, year, region} = state, previous = document.activeElement?.id;
    const fields=E("div"); fields.className="ar1dd-controls";
    function picker(id,label,options,value,onChange) {
      const wrapper=E("label",label), pick=E("select");
      pick.id=id;
      for (const [k,caption] of options) {
        const option=E("option",caption); option.value=k; pick.append(option);
      }
      pick.value=value;
      pick.addEventListener("change",()=>{onChange(pick.value);render();});
      wrapper.append(pick);fields.append(wrapper);
    }
    picker("ar1dd-year",t.year,[...data.years].reverse().map(y=>[y,y]),year,y=>{state.year=y;});
    picker("ar1dd-region",t.region,[...data.regions].map(([en,x])=>[en,fr?x:en]),region,r=>{state.region=r;});
    const table=E("table");
    table.setAttribute("data-no-visual","");
    table.append(E("caption",t.title+" ("+year+", "+(fr?data.regions.get(region):region)+")"));
    const head=table.createTHead().insertRow();
    for (const label of [t.activity,t.language,t.count]) {
      const th=E("th",label);th.scope="col";head.append(th);
    }
    const body=table.createTBody(),fmt=new Intl.NumberFormat(fr?"fr-CA":"en-CA");
    const rows=selected(data,year,region);
    for (const r of rows) {
      const tr=body.insertRow(), activity=E("th",r[fr?6:5]);
      activity.scope="row";tr.append(activity,E("td",r[fr?4:3]),E("td",fmt.format(Number(r[7]))));
    }
    const button=E("button",t.selected);button.type="button";button.id="ar1dd-csv";
    button.setAttribute("aria-label",t.selected+": "+(t.title+" ("+year+", "+(fr?data.regions.get(region):region)+")"));
    const dlStatus=E("span");dlStatus.setAttribute("role","status");dlStatus.className="gce-download-status";
    button.addEventListener("click",()=>{
      const name="GC-0212-staffing-language-"+year+"-"+region.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-$/,"")+"-"+lang+".csv",text=csv(rows,lang);
      let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,"text/csv;charset=utf-8"):undefined;
      if(ok===undefined){const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"})),a=E("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);ok=true;}
      dlStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?"downloadStarted":"downloadFailed",lang):(fr?(ok?"Téléchargement commencé.":"Le téléchargement n’a pas pu commencer."):(ok?"Download started.":"The download could not start."));
    });
    area.replaceChildren(fields,table,button,dlStatus);
    if (["ar1dd-year","ar1dd-region","ar1dd-csv"].includes(previous)) document.getElementById(previous)?.focus({preventScroll:true});
  }
  async function start() {
    if (state.started) return;
    state.started=true;render();
    try {
      const response=await fetch(source,{credentials:"same-origin"});if(!response.ok)throw Error("Publisher file unavailable");
      const bytes=await response.arrayBuffer();if(bytes.byteLength!==242147)throw Error("Unexpected AR1DD size");
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
      if(digest!==SHA)throw Error("Unexpected AR1DD checksum");
      state.data=parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
      state.year=state.data.years.at(-1);
    }catch(_error){state.failed=true;}
    render();
  }
  render();
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  if (typeof IntersectionObserver!=="function") start();
  else {
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){observer.disconnect();start();}
    },{rootMargin:"250px"});
    observer.observe(section);
  }
})();
