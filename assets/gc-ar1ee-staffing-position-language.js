(() => {
  "use strict";
  const SHA = "b71303c0733b2320f02410b14521888cbe2b6a0b85733c45bd7d50e779882a79";
  const HEADER = "fiscal_year,geo_region_e,geo_region_f,language_requirement_e,language_requirement_f,first_official_language_e,first_official_language_f,description_e,description_f,n";
  const NCR = "National Capital Region (NCR)";
  const YEAR = /^201[56]_201[67]$/;
  const LANGUAGES = new Map([["Anglophones", "Anglophones"], ["Francophones", "Francophones"], ["Unknown", "Langue inconnue"]]);
  const ACTIVITIES = new Map([
    ["Appointments to the public service", "Nominations externes à la fonction publique"],
    ["Staffing activities within the public service", "Activités de dotation internes à la fonction publique"]
  ]);
  const REQUIREMENTS = new Map([
    ["Bilingual imperative", "Bilingue impérative"],
    ["Bilingual non-imperative met", "Bilingue non-impérative: Satisfait"],
    ["Bilingual non-imperative must meet", "Bilingue non-impérative: Doit satisfaire"],
    ["Bilingual non-imperative not required to meet", "Bilingue non-impérative: Pas tenu de satisfaire"],
    ["English essential", "Anglais essentiel"],
    ["English or French essential", "Français ou anglais essentiel"],
    ["French  essential", "Français essentiel"],
    ["Unknown", "Inconnue"]
  ]);
  const fields = /"(?:[^"]|"")*"|[^",]+/gy;
  function split(line) {
    fields.lastIndex = 0;
    const out = [];
    for (;;) {
      const match = fields.exec(line);
      if (!match) throw Error("Invalid AR1EE CSV field");
      const v = match[0], edge = fields.lastIndex;
      out.push(v.startsWith('"') ? v.slice(1,-1).replace(/""/g,'"') : v);
      if (edge === line.length) return out;
      if (line[edge] !== ",") throw Error("Invalid AR1EE delimiter");
      fields.lastIndex++;
    }
  }
  function parse(text) {
    const raw = text.replace(/^\uFEFF/,"").trimEnd().split(/\r?\n/).map(split);
    if (raw.shift().join(",") !== HEADER || raw.length !== 567) throw Error("Unexpected AR1EE scope");
    const regions = new Map(), byYear = new Map(), keys = new Set();
    for (const r of raw) {
      const [publishedYear, region, regionFr, requirement, requirementFr, language, languageFr, activity, activityFr, count] = r;
      const year = publishedYear.replace("_","-");
      if (r.length !== 10 || !YEAR.test(publishedYear) || Number(year.slice(0,4))+1 !== Number(year.slice(5)) ||
        !region || !regionFr || REQUIREMENTS.get(requirement) !== requirementFr ||
        LANGUAGES.get(language) !== languageFr || ACTIVITIES.get(activity) !== activityFr ||
        !/^\d+$/.test(count) || !Number.isSafeInteger(Number(count))) throw Error("Invalid AR1EE record");
      if (regions.has(region) && regions.get(region) !== regionFr) throw Error("Conflicting AR1EE region");
      regions.set(region, regionFr);
      const key = [year, region, requirement, language, activity].join("\0");
      if (keys.has(key)) throw Error("Duplicate AR1EE record");
      keys.add(key);
      if (!byYear.has(year)) byYear.set(year, new Map());
      const group = byYear.get(year);
      if (!group.has(region)) group.set(region, []);
      group.get(region).push(r);
    }
    const years = [...byYear.keys()].sort();
    if (years.length !== 2 || years[0] !== "2015-2016" || years.at(-1) !== "2016-2017" || regions.size !== 16 || !regions.has(NCR) ||
        [...byYear.values()].some(g => g.size !== regions.size || [...g.values()].some(r => r.length > 39))) throw Error("Incomplete AR1EE scope");
    return {years, regions, byYear};
  }
  const copy = {
    en: {
      title: "Position language requirements in staffing, 2015 to 2017",
      intro: "Choose a fiscal year and region to see how the published staffing activities break down by the language requirements of the position and the employee’s recorded first official language.",
      scope: "The Commission stopped publishing this table after 2016–17 because it changed how it collected the data. Use it as a historical snapshot. Do not compare these counts with the table above as a trend. The two tables show different breakdowns and may count some of the same activities.",
      limits: "These counts cover indeterminate and term staffing activities, not individual people or measures of language proficiency. They exclude casual and student hires and acting appointments shorter than four months. Internal staffing includes lateral and downward movements, including deployments.",
      missing: "The Commission reported unknown position language requirements for 32% of external hires in 2016–17 (5,541), compared with 2.7% in 2015–16 (374), after the switch to the Phoenix pay system. Unknown region and unknown first official language are separate fields. An absent combination has no published count. It does not mean zero.",
      year: "Fiscal year", region: "Region", activity: "Staffing activity", requirement: "Position language requirements", language: "Employee’s first official language", count: "Published count",
      selected: "Download this year and region (CSV)", full: "Download the full published file (CSV)",
      source: "Public Service Commission dataset", method: "Publisher methodology",
      failure: "The table could not load. You can still download the full published file.",
      wait: "Loading the published historical counts…",
      methodUrl:"https://www.canada.ca/en/public-service-commission/services/publications/hiring-staffing-activities-public-service-employment-act.html",
      sourceBase:"https://open.canada.ca/data/en/dataset/"
    },
    fr: {
      title: "Exigences linguistiques des postes dans la dotation, 2015 à 2017",
      intro: "Choisissez un exercice et une région pour voir la répartition des activités de dotation publiées selon les exigences linguistiques du poste et la première langue officielle consignée de la personne.",
      scope: "La Commission a cessé de publier ce tableau après 2016–2017 parce qu’elle a changé sa méthode de collecte. Le tableau présente des données historiques. Ne comparez pas ces nombres à ceux du tableau précédent pour établir une tendance. Les deux tableaux présentent des répartitions différentes et peuvent compter certaines des mêmes activités.",
      limits: "Ces nombres portent sur les activités de dotation pour une durée déterminée ou indéterminée. Ils ne mesurent ni le nombre de personnes ni les compétences linguistiques. Ils excluent les embauches de personnel occasionnel ou étudiant et les nominations intérimaires de moins de quatre mois. La dotation interne comprend les mutations latérales et régressives, y compris les déploiements.",
      missing: "Après le passage au système de paye Phénix, la Commission a indiqué que les exigences linguistiques du poste étaient inconnues pour 32 % des embauches externes en 2016–2017 (5 541), contre 2,7 % en 2015–2016 (374). Une région inconnue et une première langue officielle inconnue sont deux champs distincts. Si une combinaison est absente, aucun nombre n’a été publié. Cela ne signifie pas zéro.",
      year: "Exercice", region: "Région", activity: "Activité de dotation", requirement: "Exigences linguistiques du poste", language: "Première langue officielle de la personne", count: "Nombre publié",
      selected: "Télécharger cet exercice et cette région (CSV)", full: "Télécharger le fichier intégral publié (CSV)",
      source: "Jeu de données de la Commission de la fonction publique", method: "Méthode de la source",
      failure: "Le tableau n’a pas pu être chargé. Vous pouvez télécharger le fichier intégral publié.",
      wait: "Chargement des nombres historiques publiés…",
      methodUrl:"https://www.canada.ca/fr/commission-fonction-publique/services/publications/activites-embauche-dotation-loi-emploi-fonction-publique.html",
      sourceBase:"https://ouvert.canada.ca/data/fr/dataset/"
    }
  };
  const sourceId = "2fe6b7f1-fbfe-4aaf-808f-b977d40d44db/resource/427d9c22-091b-455b-856a-9ceb43e672b1";
  const selected = (data, year, region) => data.byYear.get(year).get(region);
  function csv(rows, lang) {
    const t = copy[lang], fr = lang === "fr";
    const out = [[t.year,t.region,t.activity,t.requirement,t.language,t.count], ...rows.map(r=>[r[0].replace("_","-"), r[fr?2:1], r[fr?8:7], r[fr?4:3], r[fr?6:5], r[9]])];
    return "\uFEFF" + out.map(r => r.map(v=>'"' + v.replace(/"/g,'""') + '"').join(",")).join("\r\n") + "\r\n";
  }
  if (typeof module !== "undefined") module.exports = {parse, selected, csv};
  if (typeof document === "undefined") return;

  const section = document.getElementById("historical-staffing-position-language-requirements"), script = document.currentScript;
  if (!section || !script) return;
  const area = section.querySelector("[data-ar1ee-reader]"), source = new URL("../data/psc/CFPPSC_AR1EE.csv",script.src);
  const state = {data:null, year:"", region:NCR, started:false, failed:false};
  const E = (tag,text="") => Object.assign(document.createElement(tag),{textContent:text});
  function render() {
    const lang = document.documentElement.lang.toLowerCase().startsWith("fr") ? "fr" : "en", fr = lang === "fr", t = copy[lang];
    for (const id of ["title","intro","scope","limits","missing","full","source","method"]) {
      section.querySelector("[data-ar1ee-"+id+"]").textContent=t[id];
    }
    section.querySelector("[data-ar1ee-source]").href=t.sourceBase+sourceId;
    section.querySelector("[data-ar1ee-method]").href=t.methodUrl;
    if (!state.data) {
      const status=E("p",state.failed?t.failure:state.started?t.wait:"");
      status.setAttribute("role","status"); area.replaceChildren(status); return;
    }
    const {data, year, region} = state, previous = document.activeElement?.id;
    const fields=E("div"); fields.className="ar1ee-controls";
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
    picker("ar1ee-year",t.year,[...data.years].reverse().map(y=>[y,y]),year,y=>{state.year=y;});
    picker("ar1ee-region",t.region,[...data.regions].map(([en,x])=>[en,fr?x:en]),region,r=>{state.region=r;});
    const table=E("table");
    table.setAttribute("data-no-visual","");
    table.append(E("caption",t.title+" ("+year+", "+(fr?data.regions.get(region):region)+")"));
    const head=table.createTHead().insertRow();
    for (const label of [t.requirement,t.language,t.count]) {
      const th=E("th",label);th.scope="col";head.append(th);
    }
    const fmt=new Intl.NumberFormat(fr?"fr-CA":"en-CA");
    const rows=selected(data,year,region);
    for (const [activity,activityFr] of ACTIVITIES) {
      const activityRows=rows.filter(r=>r[7]===activity);
      if (!activityRows.length) continue;
      const body=table.createTBody(), group=E("th",fr?activityFr:activity);
      group.scope="rowgroup";group.colSpan=3;body.insertRow().append(group);
      for (const r of activityRows) {
        const tr=body.insertRow(), requirement=E("th",r[fr?4:3]);
        requirement.scope="row";tr.append(requirement,E("td",r[fr?6:5]),E("td",fmt.format(Number(r[9]))));
      }
    }
    const button=E("button",t.selected);button.type="button";button.id="ar1ee-csv";
    button.setAttribute("aria-label",t.selected+": "+(t.title+" ("+year+", "+(fr?data.regions.get(region):region)+")"));
    const dlStatus=E("span");dlStatus.setAttribute("role","status");dlStatus.className="gce-download-status";
    button.addEventListener("click",()=>{
      const name="GC-0213-historical-position-language-"+year+"-"+region.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-$/,"")+"-"+lang+".csv",text=csv(rows,lang);
      let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,"text/csv;charset=utf-8"):undefined;
      if(ok===undefined){const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"})),a=E("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);ok=true;}
      dlStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?"downloadStarted":"downloadFailed",lang):(fr?(ok?"Téléchargement commencé.":"Le téléchargement n’a pas pu commencer."):(ok?"Download started.":"The download could not start."));
    });
    area.replaceChildren(fields,table,button,dlStatus);
    if (["ar1ee-year","ar1ee-region","ar1ee-csv"].includes(previous)) document.getElementById(previous)?.focus({preventScroll:true});
  }
  async function start() {
    if (state.started) return;
    state.started=true;render();
    try {
      const response=await fetch(source,{credentials:"same-origin"});if(!response.ok)throw Error("Publisher file unavailable");
      const bytes=await response.arrayBuffer();if(bytes.byteLength!==130703)throw Error("Unexpected AR1EE size");
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
      if(digest!==SHA)throw Error("Unexpected AR1EE checksum");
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
