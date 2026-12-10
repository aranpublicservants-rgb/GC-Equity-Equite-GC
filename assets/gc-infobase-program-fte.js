/* GC-0360: program employment only. Do not merge report years or plan horizons. */
(() => {
  "use strict";
  const SOURCE_ID="GC-0360";
  const SHA="7fbb5efec549069c75a759d10e4a7f8fb607d70b3dbafff93d6db0e7bbd04c8b";
  const RESOURCE="a35cf382-690c-4221-a971-cf0fd189a46f/resource/49569acc-b550-412e-b789-01d1ac96d879";
  const META="reporting_fiscal_year_label organization_id organization_en organization_fr program_id program_code program_en program_fr actual_fte planned_fte_next_year planned_fte_two_years_later planned_fte_three_years_later".split(" ");
  const COUNT=13966;
  const number=/^(?:[0-9]+(?:\.[0-9]+)?)?$/;
  const enc=s=>'"'+s.replaceAll('"','""')+'"';
  const validIdentity=s=>s.length>0 && !/^\s*[=+\-@]/.test(s);
  function parse(obj) {
    if(obj.sourceId!==SOURCE_ID||obj.dataSha256!==SHA||JSON.stringify(obj.fields)!==JSON.stringify(META)||!Array.isArray(obj.rows)||obj.rows.length!==COUNT)throw Error("Unexpected GC-0360 data");
    const labels=obj.labelDictionary;
    if(!Array.isArray(labels)||labels.length<100||labels.some(s=>typeof s!=="string")||new Set(labels).size!==labels.length)throw Error("Unexpected GC-0360 label dictionary");
    const years=new Map(),keys=new Set(),labelFields=[2,3,5,6,7];
    for(const raw of obj.rows){
      if(!Array.isArray(raw)||raw.length!==12)throw Error("Unexpected GC-0360 row");
      const r=[...raw];
      for(const i of labelFields){
        if(!Number.isSafeInteger(r[i])||r[i]<0||r[i]>=labels.length)throw Error("Unexpected GC-0360 label index");
        r[i]=labels[r[i]];
      }
      if(r.some(v=>typeof v!=="string")||!/^20(?:1[0-9]|2[0-6])$/.test(r[0])||!/^\d+$/.test(r[1])||!/^\d+$/.test(r[4])||[r[2],r[3],r[5],r[6],r[7]].some(s=>!validIdentity(s))||r.slice(8).some(s=>!number.test(s)))throw Error("Unexpected GC-0360 row");
      const key=JSON.stringify([r[0],r[1],r[4],r[5]]);
      if(keys.has(key))throw Error("Duplicate GC-0360 row");
      keys.add(key);
      if(!years.has(r[0]))years.set(r[0],new Map());
      const byOrg=years.get(r[0]);
      if(!byOrg.has(r[1]))byOrg.set(r[1],[]);
      const entries=byOrg.get(r[1]);
      if(entries.length&&(entries[0][2]!==r[2]||entries[0][3]!==r[3]))throw Error("Conflicting GC-0360 organization label");
      entries.push(r);
    }
    if(years.size!==17||[...years.values()].reduce((a,v)=>a+v.size,0)!==1443)throw Error("Unexpected GC-0360 scope");
    return years;
  }
  function display(s,lang,missing) {
    if(s==="")return missing;
    const [whole,fraction]=s.split(".");
    const sep=lang==="fr"?"\u202f":",";
    const grouped=whole.replace(/\B(?=(?:\d{3})+(?!\d))/g,sep);
    return fraction===undefined?grouped:grouped+(lang==="fr"?",":".")+fraction;
  }
  function csv(rows) {
    return "\uFEFF"+[[...META,"source_register_id","source_sha256"],...rows.map(r=>[...r,SOURCE_ID,SHA])].map(r=>r.map(enc).join(",")).join("\r\n")+"\r\n";
  }
  if(typeof module==="object"&&module.exports)module.exports={parse,display,csv};
  if(typeof document==="undefined")return;
  const mount=document.getElementById("program-full-time-equivalents"),script=document.currentScript;
  if(!mount||!script)return;
  const state={year:"",org:"",data:null,started:false,failed:false};
  const area=mount.querySelector("[data-fte-reader]");
  const url=new URL("../data/infobase-program-fte-2026-12/program-fte.json",script.src);
  const copy={
    en:{title:"Actual and planned full-time equivalents by program",
      intro:"Choose a reporting year and federal organization to see actual staffing capacity and what was planned for later years.",
      limit:"Full-time equivalents (FTEs) measure work time, not people. Plans are separate from actual results. Not published means no figure is available; it does not mean zero. These figures do not measure job losses.",
      source:"Publisher dataset and data dictionary",original:"Download original employment-only file (CSV)",
      fy:"Reporting fiscal year",org:"Federal organization",program:"Program",actual:"Actual FTEs",
      planned:"Planned FTEs in later years",next:"Next year",two:"In 2 years",three:"In 3 years",
      missing:"Not published",download:"Download selected programs (CSV)",wait:"Loading published program figures…",
      failure:"The table could not load. You can still download the original employment data.",summary:n=>n===1?"1 published program":n+" published programs"},
    fr:{title:"Équivalents temps plein réels et prévus par programme",
      intro:"Choisissez un exercice de référence et une organisation fédérale pour voir les équivalents temps plein réels et ceux prévus pour les années suivantes.",
      limit:"Les équivalents temps plein (ETP) mesurent le temps de travail, et non le nombre de personnes. Les prévisions sont distinctes des résultats réels. « Non publié » signifie qu’aucun chiffre n’est disponible, non que la valeur est zéro. Ces chiffres ne mesurent pas les pertes d’emploi.",
      source:"Jeu de données et dictionnaire de données de la source",original:"Télécharger le fichier original sur l’emploi seulement (CSV)",
      fy:"Exercice financier de référence",org:"Organisation fédérale",program:"Programme",actual:"ETP réels",
      planned:"ETP prévus pour les années suivantes",next:"L’an prochain",two:"Dans 2 ans",three:"Dans 3 ans",
      missing:"Non publié",download:"Télécharger les programmes sélectionnés (CSV)",wait:"Chargement des chiffres publiés par programme…",
      failure:"Le tableau n’a pas pu être chargé. Vous pouvez télécharger les données originales sur l’emploi.",summary:n=>n===1?"1 programme publié":n+" programmes publiés"}
  };
  const E=(tag,s)=>Object.assign(document.createElement(tag),{textContent:s??""});
  function render(){
    const lang=document.documentElement.lang.toLowerCase().startsWith("fr")?"fr":"en",t=copy[lang],fr=lang==="fr";
    mount.querySelector("h2").textContent=t.title;
    mount.querySelector("[data-fte-intro]").textContent=t.intro;
    mount.querySelector("[data-fte-limit]").textContent=t.limit;
    mount.querySelector("[data-fte-original]").textContent=t.original;
    const link=mount.querySelector("[data-fte-publisher]");
    link.textContent=t.source;
    link.href=(fr?"https://ouvert.canada.ca/data/fr/dataset/":"https://open.canada.ca/data/en/dataset/")+RESOURCE;
    if(!state.data){
      const p=E("p",state.failed?t.failure:t.wait);p.setAttribute("role","status");area.replaceChildren(p);return;
    }
    const collator=new Intl.Collator(fr?"fr-CA":"en-CA",{numeric:true});
    const ids=[...state.data.keys()].sort().reverse();
    if(!state.year)state.year=ids.find(y=>[...state.data.get(y).values()].some(rows=>rows.some(r=>r[8]!=="")))||ids[0];
    const byOrg=state.data.get(state.year);
    const names=[...byOrg].map(([id,r])=>[id,r[0][fr?3:2]]).sort((a,b)=>collator.compare(a[1],b[1])||a[0].localeCompare(b[0]));
    const repetitions=new Map();
    for(const [,label] of names)repetitions.set(label,(repetitions.get(label)||0)+1);
    if(!byOrg.has(state.org))state.org=names[0][0];
    const rows=[...byOrg.get(state.org)].sort((a,b)=>collator.compare(a[fr?7:6],b[fr?7:6])||a[4].localeCompare(b[4]));
    const focus=document.activeElement?.id;
    const controls=E("div");controls.className="fte-controls";
    function select(id,label,opts,value,onChange){
      const l=E("label",label),s=E("select");s.id=id;
      for(const [v,caption] of opts){const o=E("option",caption);o.value=v;s.append(o);}
      s.value=value;s.addEventListener("change",()=>{onChange(s.value);render();});l.append(s);controls.append(l);
    }
    select("gce-program-fte-year",t.fy,ids.map(y=>[y,y]),state.year,v=>{state.year=v;});
    select("gce-program-fte-org",t.org,names.map(([id,label])=>[id,repetitions.get(label)>1?label+" ("+id+")":label]),state.org,v=>{state.org=v;});
    const table=E("table");table.setAttribute("data-no-visual","");
    table.append(E("caption",rows[0][fr?3:2]+" · "+state.year+" · "+t.summary(rows.length)));
    for(const widths of [["40%"],["15%"],["15%","15%","15%"]]){
      const cg=E("colgroup");
      for(const width of widths){const col=E("col");col.style.width=width;cg.append(col);}
      table.append(cg);
    }
    const head=table.createTHead(),h1=head.insertRow(),h2=head.insertRow();
    for(const title of [t.program,t.actual]){
      const h=E("th",title);h.scope="col";h.rowSpan=2;h1.append(h);
    }
    const plans=E("th",t.planned);plans.scope="colgroup";plans.colSpan=3;h1.append(plans);
    for(const title of [t.next,t.two,t.three]){const h=E("th",title);h.scope="col";h2.append(h);}
    const body=table.createTBody();
    for(const row of rows){
      const r=body.insertRow(),p=E("th",row[fr?7:6]);p.scope="row";
      const code=E("span"," ("+row[5]+")");code.className="fte-code";p.append(code);r.append(p);
      for(const v of row.slice(8)){const td=E("td",display(v,lang,t.missing));td.className="fte-numeric";r.append(td);}
    }
    const d=E("button",t.download);d.id="gce-program-fte-download";d.type="button";
    d.addEventListener("click",()=>{
      const a=E("a"),href=URL.createObjectURL(new Blob([csv(rows)],{type:"text/csv;charset=utf-8"}));
      a.href=href;a.download="GC-0360-program-FTES-"+state.year+"-"+state.org+"-"+lang+".csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),2000);
    });
    area.replaceChildren(controls,table,d);
    if(["gce-program-fte-year","gce-program-fte-org","gce-program-fte-download"].includes(focus))document.getElementById(focus)?.focus({preventScroll:true});
  }
  async function start(){
    if(state.started)return;
    state.started=true;render();
    try{const r=await fetch(url,{credentials:"same-origin"});if(!r.ok)throw Error();state.data=parse(await r.json());}
    catch{state.failed=true;}
    render();
  }
  render();
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  if("IntersectionObserver" in window){
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();void start();}},{rootMargin:"360px"});
    observer.observe(mount);
  }else void start();
})();
