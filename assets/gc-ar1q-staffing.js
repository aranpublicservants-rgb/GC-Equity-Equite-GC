/* GC-0200: render the publisher's regional staffing activity counts without aggregation. */
(function () {
  "use strict";
  const HEADERS = ["fiscal_year", "geo_region_e", "geo_region_f", "description_e", "description_f", "n"];
  function parseCells(text) {
    const records = [];
    let fields = [], cell = "", quoted = false;
    const s = text.replace(/^\uFEFF/, "");
    for (let i=0; i<s.length; i++) {
      const ch=s[i];
      if (ch==='"') {
        if (quoted && s[i+1]==='"') { cell+='"'; i++; }
        else quoted=!quoted;
      } else if (ch===',' && !quoted) {
        fields.push(cell); cell="";
      } else if ((ch==='\n' || ch==='\r') && !quoted) {
        if (ch==='\r' && s[i+1]==='\n') i++;
        fields.push(cell);
        if (fields.some(x=>x!=="")) records.push(fields);
        fields=[]; cell="";
      } else cell+=ch;
    }
    if (quoted) throw Error("Invalid AR1q CSV");
    if (cell || fields.length) records.push([...fields,cell]);
    return records;
  }
  const key=(year,region,activity)=>JSON.stringify([year,region,activity]);
  function model(text) {
    const [headers,...matrix] = parseCells(text);
    if (!headers || HEADERS.some((h,i)=>headers[i]!==h) || headers.length!==HEADERS.length) throw Error("Unexpected AR1q columns");
    const years=new Set(), regions=new Map(), activities=new Map(), cells=new Map();
    function parity(map, en, fr) {
      if (map.has(en) && map.get(en)!==fr) throw Error("Inconsistent AR1q label");
      map.set(en, fr);
    }
    for (const [year,region,regionFr,activity,activityFr,n,...remaining] of matrix) {
      if (remaining.length || !/^\d{4}-\d{4}$/.test(year) || !region || !regionFr || !activity || !activityFr || !/^\d+$/.test(n) || !Number.isSafeInteger(Number(n))) throw Error("Invalid AR1q record");
      const k=key(year,region,activity);
      if (cells.has(k)) throw Error("Duplicate AR1q record");
      years.add(year); parity(regions,region,regionFr); parity(activities,activity,activityFr);
      cells.set(k,Number(n));
    }
    if (!cells.size) throw Error("Empty AR1q source");
    return {years:[...years].sort(),regions,activities,cells};
  }
  const selected=(data, year, activity)=>[...data.regions].map(([region,regionFr])=>({
    region,regionFr,n:data.cells.get(key(year,region,activity))??null
  }));
  const csvQuote=x=>'"'+String(x).replace(/"/g,'""')+'"';
  function exportCsv(data,year,activity) {
    const headings=[...HEADERS,"publication_status","statut_de_publication","source_register_id"];
    return "\uFEFF"+[headings,...selected(data,year,activity).map(row=>[
      year,row.region,row.regionFr,activity,data.activities.get(activity),row.n??"",
      row.n===null?"Not published":"Published",row.n===null?"Non publié":"Publié","GC-0200"
    ])].map(line=>line.map(csvQuote).join(",")).join("\r\n")+"\r\n";
  }
  if (typeof module==="object" && module.exports) module.exports={parseCells,model,selected,exportCsv};
  if (typeof document==="undefined") return;
  const section=document.getElementById("staffing-activities-by-region"), script=document.currentScript;
  if (!section || !script) return;
  const src = new URL("../data/psc/ar1q.csv",script.src);
  const content=section.querySelector("[data-ar1q-reader]");
  const state={data:null,year:null,activity:null,failed:false};
  const copy = {
    en:{heading:"Staffing activities by region",intro:"See where the Public Service Commission records promotions, acting appointments, external appointments, and lateral or downward moves under the Public Service Employment Act.",method:"These counts describe staffing activities, not people, applications or chances of being hired. The National Capital Region is separate from the rest of Ontario and Quebec. The series covers term and indeterminate staffing. It excludes casual and student hires and acting appointments of less than four months.",missing:"Not published",year:"Fiscal year",activity:"Staffing activity",regions:"Region",count:"Published count",download:"Download selected results (CSV)",source:"Publisher documentation",raw:"Download the full published file (CSV)",loading:"Loading published staffing counts…",error:"This table could not load. The full published CSV is still available below."},
    fr:{heading:"Activités de dotation par région",intro:"Voyez où la Commission de la fonction publique recense les promotions, les nominations intérimaires, les nominations externes ainsi que les mutations latérales ou régressives en vertu de la Loi sur l’emploi dans la fonction publique.",method:"Ces nombres portent sur des activités de dotation, et non sur des personnes, des candidatures ou des chances d’être embauché. La région de la capitale nationale est présentée séparément du reste de l’Ontario et du Québec. La série couvre la dotation pour une durée déterminée ou indéterminée. Elle exclut les embauches de personnel occasionnel et d’étudiants ainsi que les nominations intérimaires de moins de quatre mois.",missing:"Non publié",year:"Exercice",activity:"Activité de dotation",regions:"Région",count:"Nombre publié",download:"Télécharger les résultats sélectionnés (CSV)",source:"Documentation de la source",raw:"Télécharger le fichier intégral publié (CSV)",loading:"Chargement des nombres publiés…",error:"Le tableau n’a pas pu être chargé. Le fichier CSV intégral publié reste accessible ci-dessous."}
  };
  const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??""});
  const lang=()=>document.documentElement.lang.toLowerCase().startsWith("fr")?"fr":"en";
  const setText=(selector,text)=>{section.querySelector(selector).textContent=text;};
  const languageLinks={
    en:"https://www.canada.ca/en/public-service-commission/services/publications/hiring-staffing-activities-public-service-employment-act.html",
    fr:"https://www.canada.ca/fr/commission-fonction-publique/services/publications/activites-embauche-dotation-loi-emploi-fonction-publique.html"
  };
  function render() {
    const locale=lang(), t=copy[locale], fr=locale==="fr";
    setText("#ar1q-title",t.heading); setText("[data-ar1q-intro]",t.intro); setText("[data-ar1q-method]",t.method);
    setText("[data-ar1q-raw]",t.raw); setText("[data-ar1q-source]",t.source);
    section.querySelector("[data-ar1q-source]").href=languageLinks[locale];
    if (!state.data) { const status=node("p",state.failed?t.error:t.loading); status.setAttribute("role","status"); content.replaceChildren(status); return; }
    const focused=document.activeElement?.id;
    const controls=node("div"); controls.className="ar1q-controls";
    function selector(id,caption,opts,picked,onChange) {
      const label=node("label",caption), select=node("select");
      select.id=id;
      for (const [value, text] of opts) { const op=node("option",text); op.value=value; select.append(op); }
      select.value=picked; select.addEventListener("change",()=>{onChange(select.value);render();});
      label.append(select); controls.append(label);
    }
    const data=state.data;
    selector("ar1q-year",t.year,[...data.years].reverse().map(y=>[y,y]),state.year,v=>state.year=v);
    selector("ar1q-activity",t.activity,[...data.activities].map(([en,frText])=>[en,fr?frText:en]),state.activity,v=>state.activity=v);
    const rows=selected(data,state.year,state.activity);
    const activityName=fr?data.activities.get(state.activity):state.activity;
    const table=node("table"), caption=node("caption",activityName+" ("+state.year+")");
    table.append(caption);
    const head=table.createTHead().insertRow();
    for (const text of [t.regions,t.count]) { const th=node("th",text); th.scope="col"; head.append(th); }
    const body=table.createTBody(), max=Math.max(1,...rows.map(r=>r.n??0)), format=new Intl.NumberFormat(fr?"fr-CA":"en-CA");
    for (const {region,regionFr,n} of rows) {
      const tr=body.insertRow(), th=node("th",fr?regionFr:region);
      th.scope="row";tr.append(th);
      const td=tr.insertCell();
      if (n===null) td.append(node("span",t.missing));
      else {
        const bar=node("meter"); bar.min=0; bar.max=max; bar.value=n; bar.setAttribute("aria-hidden","true");
        td.append(node("span",format.format(n)),bar);
      }
    }
    const dl=node("button",t.download); dl.type="button"; dl.id="ar1q-download";
    dl.addEventListener("click",()=>{
      const url=URL.createObjectURL(new Blob([exportCsv(data,state.year,state.activity)],{type:"text/csv;charset=utf-8"}));
      const a=node("a"); a.href=url; a.download="GC-0200-"+state.year+"-"+locale+".csv";
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    content.replaceChildren(controls,table,dl);
    if (["ar1q-year","ar1q-activity","ar1q-download"].includes(focused)) document.getElementById(focused)?.focus({preventScroll:true});
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  render();
  fetch(src,{credentials:"same-origin"}).then(r=>{if(!r.ok) throw Error("AR1q unavailable"); return r.text();}).then(text=>{
    state.data=model(text);
    state.year=state.data.years.at(-1);
    state.activity=state.data.activities.has("Hiring activity to the Public Service")?"Hiring activity to the Public Service":state.data.activities.keys().next().value;
  }).catch(()=>{state.failed=true;}).finally(render);
})();
