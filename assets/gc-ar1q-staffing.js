/* GC-0200: exact regional activity totals. GC-0216: optional publisher tenure split. */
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
  const TENURE_HEAD = [...HEADERS.slice(0,3),"tenure_e","tenure_f",...HEADERS.slice(3)];
  const TENURE_KIND = new Map([
    ["Indeterminate staffing activities", ["indeterminate","Activités de dotation visant des postes pour une période indéterminée"]],
    ["Term staffing activities", ["term","Activités de dotation visant des poste pour une durée déterminée"]]
  ]);
  const TENURE_SOURCE_SHA="f4a95cb2dd8930e954dda42b7503bc9679facff6af171b8bd3654dd9cc3e0f34";
  const TENURE_RESOURCE="2fe6b7f1-fbfe-4aaf-808f-b977d40d44db/resource/75d9db1f-86f5-4d72-bf1b-85f500c6d7ac";
  function modelTenure(text, totals) {
    const [head,...records]=parseCells(text), split=new Map();
    if (!head || head.length!==TENURE_HEAD.length || TENURE_HEAD.some((v,i)=>v!==head[i]) || records.length!==1238) throw Error("Unexpected GC-0216 source");
    for(const row of records){
      const [year,region,regionFr,tenure,tenureFr,activity,activityFr,n]=row;
      const t=TENURE_KIND.get(tenure),k=key(year,region,activity),count=Number(n);
      if(row.length!==TENURE_HEAD.length||!t||t[1]!==tenureFr||!totals.cells.has(k)||
        totals.regions.get(region)!==regionFr||totals.activities.get(activity)!==activityFr||
        !/^[1-9]\d*$/.test(n)||!Number.isSafeInteger(count)) throw Error("Unexpected GC-0216 record");
      if(!split.has(k))split.set(k,{indeterminate:null,term:null});
      const cells=split.get(k);
      if(cells[t[0]]!==null)throw Error("Duplicate GC-0216 record");
      cells[t[0]]=count;
    }
    if(split.size!==639 || split.size!==totals.cells.size)throw Error("Unexpected GC-0216 coverage");
    for(const [k,row] of split){
      const declared=totals.cells.get(k);
      if(row.indeterminate!==null && row.term!==null){
        if(row.indeterminate+row.term!==declared)throw Error("GC-0216 counts do not reconcile with published GC-0200 total");
      }else if((row.indeterminate??row.term)>declared){
        throw Error("GC-0216 published count exceeds GC-0200 total");
      }
    }
    return split;
  }
  function selectedTenure(data, split, year, activity) {
    return selected(data,year,activity).map(row=>({
      ...row,...(split.get(key(year,row.region,activity))??{indeterminate:null,term:null})
    }));
  }
  function exportTenureCsv(data,split,year,activity) {
    const headings=[
      ...HEADERS.slice(0,-1),"published_total_gc_0200","indeterminate_gc_0216","term_gc_0216",
      "total_publication_status_en","total_publication_status_fr",
      "indeterminate_publication_status_en","indeterminate_publication_status_fr",
      "term_publication_status_en","term_publication_status_fr","total_source_register_id","tenure_source_register_id"
    ];
    const status=n=>n===null?["Not published","Non publié"]:["Published","Publié"];
    return "\uFEFF"+[headings,...selectedTenure(data,split,year,activity).map(r=>[
      year,r.region,r.regionFr,activity,data.activities.get(activity),
      r.n??"",r.indeterminate??"",r.term??"",
      ...status(r.n),...status(r.indeterminate),...status(r.term),"GC-0200","GC-0216"
    ])].map(row=>row.map(csvQuote).join(",")).join("\r\n")+"\r\n";
  }
  if (typeof module==="object" && module.exports) module.exports={parseCells,model,selected,exportCsv,modelTenure,selectedTenure,exportTenureCsv,TENURE_SOURCE_SHA};
  if (typeof document==="undefined") return;
  const section=document.getElementById("staffing-activities-by-region"), script=document.currentScript;
  if (!section || !script) return;
  const src = new URL("../data/psc/ar1q.csv",script.src);
  const content=section.querySelector("[data-ar1q-reader]");
  const tenureSrc=new URL("../data/psc/ar1z.csv",script.src);
  const state={data:null,year:null,activity:null,failed:false,tenureOpen:false,tenureStatus:"idle",tenure:null,downloadStatus:"",tenureDownloadStatus:""};
  const tenureCopy={
    en:{
      show:"Show counts by employment duration",hide:"Hide counts by employment duration",total:"Published total",indeterminate:"Indeterminate",term:"Term",
      loading:"Loading published counts by employment duration…",error:"The breakdown could not load. The original file is still available below.",
      note:"Indeterminate means no fixed end date. Term means a fixed period. Totals are published separately in GC-0200. The breakdown is from GC-0216. Not published does not mean zero.",
      source:"Publisher source for the employment duration breakdown",raw:"Download the full employment duration breakdown (CSV)",
      download:"Download selected results with the breakdown (CSV)"
    },
    fr:{
      show:"Afficher les nombres selon la durée d’emploi",hide:"Masquer les nombres selon la durée d’emploi",total:"Total publié",indeterminate:"Indéterminée",term:"Déterminée",
      loading:"Chargement des nombres publiés selon la durée d’emploi…",error:"La ventilation n’a pas pu être chargée. Le fichier original reste accessible ci-dessous.",
      note:"Une durée indéterminée n’a pas de date de fin fixée. Une durée déterminée a une période fixe. Les totaux sont publiés séparément dans GC-0200. La ventilation provient de GC-0216. Non publié ne veut pas dire zéro.",
      source:"Source officielle de la ventilation selon la durée d’emploi",raw:"Télécharger la ventilation complète selon la durée d’emploi (CSV)",
      download:"Télécharger les résultats sélectionnés avec la ventilation (CSV)"
    }
  };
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
  async function loadTenure() {
    if(state.tenureStatus!=="idle")return;
    state.tenureStatus="loading";
    try{
      const response=await fetch(tenureSrc,{credentials:"same-origin"});
      if(!response.ok)throw Error("GC-0216 unavailable");
      const bytes=await response.arrayBuffer();
      if(bytes.byteLength!==312797)throw Error("Unexpected GC-0216 source size");
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
      if(digest!==TENURE_SOURCE_SHA)throw Error("Unexpected GC-0216 checksum");
      state.tenure=modelTenure(new TextDecoder("utf-8",{fatal:true}).decode(bytes),state.data);
      state.tenureStatus="ready";
    }catch(_){state.tenureStatus="failed";}
    finally{if(state.tenureOpen)render();}
  }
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
    const tx=tenureCopy[locale], showSplit=state.tenureOpen&&state.tenureStatus==="ready";
    const rows=showSplit?selectedTenure(data,state.tenure,state.year,state.activity):selected(data,state.year,state.activity);
    const toggle=node("button",state.tenureOpen?tx.hide:tx.show);
    toggle.id="ar1q-tenure-toggle";toggle.type="button";
    toggle.setAttribute("aria-expanded",String(state.tenureOpen));
    toggle.setAttribute("aria-controls","ar1q-regional-table ar1q-tenure-evidence");
    toggle.addEventListener("click",()=>{
      state.tenureOpen=!state.tenureOpen;
      if(state.tenureOpen)void loadTenure();
      render();
    });
    const activityName=fr?data.activities.get(state.activity):state.activity;
    const table=node("table"), caption=node("caption",activityName+" ("+state.year+")");
    table.id="ar1q-regional-table";
    table.append(caption);
    const head=table.createTHead().insertRow();
    for (const text of (showSplit?[t.regions,tx.total,tx.indeterminate,tx.term]:[t.regions,t.count])) { const th=node("th",text); th.scope="col"; head.append(th); }
    const body=table.createTBody(), max=Math.max(1,...rows.map(r=>r.n??0)), format=new Intl.NumberFormat(fr?"fr-CA":"en-CA");
    for (const {region,regionFr,n,indeterminate,term} of rows) {
      const tr=body.insertRow(), th=node("th",fr?regionFr:region);
      th.scope="row";tr.append(th);
      const td=tr.insertCell();
      if (n===null) td.append(node("span",t.missing));
      else if(showSplit) td.append(node("span",format.format(n)));
      else {
        const bar=node("meter"); bar.min=0; bar.max=max; bar.value=n; bar.setAttribute("aria-hidden","true");
        td.append(node("span",format.format(n)),bar);
      }
      if(showSplit){
        for(const value of [indeterminate,term])tr.insertCell().textContent=value===null?t.missing:format.format(value);
      }
    }
    const dl=node("button",t.download); dl.type="button"; dl.id="ar1q-download";
    dl.setAttribute("aria-label",t.download+": "+caption.textContent);
    const dlStatus=node("span",state.downloadStatus);dlStatus.setAttribute("role","status");dlStatus.className="gce-download-status";
    dl.addEventListener("click",()=>{
      const name="GC-0200-"+state.year+"-"+locale+".csv",text=exportCsv(data,state.year,state.activity);
      let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,"text/csv;charset=utf-8"):undefined;
      if(ok===undefined){const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));const a=node("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);ok=true;}
      state.downloadStatus=window.GCEDownloads?window.GCEDownloads.statusText(ok?"downloadStarted":"downloadFailed",locale):(fr?(ok?"Téléchargement commencé.":"Le téléchargement n’a pas pu commencer."):(ok?"Download started.":"The download could not start."));
      dlStatus.textContent=state.downloadStatus;
    });
    const extra=node("div");
    extra.id="ar1q-tenure-evidence";extra.hidden=!state.tenureOpen;
    if(state.tenureOpen){
      if(showSplit)extra.append(node("p",tx.note));
      else{
        const status=node("p",state.tenureStatus==="failed"?tx.error:tx.loading);
        status.setAttribute("role","status");extra.append(status);
      }
      const source=node("a",tx.source),full=node("a",tx.raw),links=node("p");
      source.href=(fr?"https://ouvert.canada.ca/data/fr/dataset/":"https://open.canada.ca/data/en/dataset/")+TENURE_RESOURCE;
      source.id="ar1q-tenure-source";
      full.href=tenureSrc.href;full.download="ar1z.csv";full.id="ar1q-tenure-full";
      links.append(source," · ",full);extra.append(links);
      if(showSplit){
        const splitDownload=node("button",tx.download);
        splitDownload.id="ar1q-tenure-download";splitDownload.type="button";
        splitDownload.setAttribute("aria-label",tx.download+": "+caption.textContent);
        const splitStatus=node("span",state.tenureDownloadStatus);splitStatus.setAttribute("role","status");splitStatus.className="gce-download-status";
        splitDownload.addEventListener("click",()=>{
          const name="GC-0216-tenure-by-region-"+state.year+"-"+locale+".csv",bytes=exportTenureCsv(data,state.tenure,state.year,state.activity);
          let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,bytes,"text/csv;charset=utf-8"):undefined;
          if(ok===undefined){const url=URL.createObjectURL(new Blob([bytes],{type:"text/csv;charset=utf-8"}));const a=node("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);ok=true;}
          state.tenureDownloadStatus=window.GCEDownloads?window.GCEDownloads.statusText(ok?"downloadStarted":"downloadFailed",locale):(fr?(ok?"Téléchargement commencé.":"Le téléchargement n’a pas pu commencer."):(ok?"Download started.":"The download could not start."));
          splitStatus.textContent=state.tenureDownloadStatus;
        });
        extra.append(splitDownload,splitStatus);
      }
    }
    const toggleLine=node("p");toggleLine.append(toggle);
    content.replaceChildren(controls,toggleLine,table,dl,dlStatus,extra);
    if (["ar1q-year","ar1q-activity","ar1q-download","ar1q-tenure-toggle","ar1q-tenure-download","ar1q-tenure-source","ar1q-tenure-full"].includes(focused)) document.getElementById(focused)?.focus({preventScroll:true});
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  render();
  fetch(src,{credentials:"same-origin"}).then(r=>{if(!r.ok) throw Error("AR1q unavailable"); return r.text();}).then(text=>{
    state.data=model(text);
    state.year=state.data.years.at(-1);
    state.activity=state.data.activities.has("Hiring activity to the Public Service")?"Hiring activity to the Public Service":state.data.activities.keys().next().value;
  }).catch(()=>{state.failed=true;}).finally(render);
})();
