/* GC-0210: source-exact lateral and downward transfers by occupation and region. */
(function () {
  "use strict";
  const COLS=["fiscal_year","geo_region_e","geo_region_f","occ_group_e","occ_group_f","description_e","description_f","n"];
  const ORIGINAL_SHA="e22507972ebbe328d3f2c1db45304d6e4e3f7e1fd58cee80c1e1b220b865f7d1";
  const TRANSFERS="Lateral transfers (same classification), Lateral transfers (different classification) or Downward transfers";
  const TRANSFERS_FR="Mutations latérales (même classification), mutations latérales (différente classification) ou mutations régressives";
  const PREFERRED_REGION="National Capital Region (NCR)";
  const SOURCE="data/psc/ar1bb.csv";
  const RESOURCE="2fe6b7f1-fbfe-4aaf-808f-b977d40d44db/resource/ded1b8b4-df88-4149-87f0-b28c9006e29f";
  const lex=(a,b)=>a<b?-1:a>b?1:0;
  function parse(text) {
    const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/);
    if(lines.at(-1)==="") lines.pop();
    const split=line=>{
      const pattern=/(?:"((?:[^"]|"")*)"|([^",]*))(?=,|$)(?:,|$)/gy, cells=[];
      let m;
      while ((m=pattern.exec(line)) && m[0].length) {
        cells.push(m[1]===undefined?m[2]:m[1].replace(/""/g,'"'));
        if(pattern.lastIndex===line.length)break;
      }
      if (pattern.lastIndex!==line.length || cells.length!==COLS.length || line.endsWith(",")) throw Error("Unexpected GC-0210 CSV row");
      return cells;
    };
    if(lines.length!==18965 || JSON.stringify(split(lines.shift()))!==JSON.stringify(COLS))throw Error("Unexpected GC-0210 slice");
    const byYear=new Map(), regions=new Map(), keys=new Set();
    for(const line of lines){
      const cells=split(line),[fy,region,rf,occupation,of,activity,af,count]=cells;
      if(activity!==TRANSFERS)continue;
      if(!/^20\d\d-20\d\d$/.test(fy)||Number(fy.slice(5))!==Number(fy.slice(0,4))+1||!region||!rf||!occupation||!of||af!==TRANSFERS_FR||!/^\d+$/.test(count)||!Number.isSafeInteger(Number(count)))throw Error("Unexpected GC-0210 value");
      const key=JSON.stringify([fy,region,occupation]);
      if(keys.has(key)||(regions.has(region)&&regions.get(region)!==rf))throw Error("Non-unique GC-0210 key");
      keys.add(key);regions.set(region,rf);
      if(!byYear.has(fy))byYear.set(fy,new Map());
      const year=byYear.get(fy);
      if(!year.has(region))year.set(region,[]);
      year.get(region).push(cells);
    }
    const years=[...byYear.keys()].sort(lex);
    if(keys.size!==4807 || [...byYear.values()].some(year=>year.size!==16) || years.length!==10 || years[0]!=="2015-2016" || years.at(-1)!=="2024-2025" || regions.size!==16 || !regions.has(PREFERRED_REGION))throw Error("Unexpected GC-0210 scope");
    return {byYear,years,regions};
  }
  function selected(data,year,region){return [...(data.byYear.get(year)?.get(region)||[])].sort((a,b)=>lex(a[3],b[3]));}
  function output(rows){
    const col=[...COLS,"source_register_id","source_file","source_sha256"];
    const quote=x=>'"'+x.replace(/"/g,'""')+'"';
    return "\uFEFF"+[col,...rows.map(r=>[...r,"GC-0210",SOURCE,ORIGINAL_SHA])].map(r=>r.map(quote).join(",")).join("\r\n")+"\r\n";
  }
  if(typeof module==="object"&&module.exports)module.exports={parse,selected,output,ORIGINAL_SHA};
  if(typeof document==="undefined")return;
  const section=document.getElementById("lateral-downward-transfers-by-occupation"),script=document.currentScript;
  if(!section||!script)return;
  const area=section.querySelector("[data-ar1bb-moves-reader]"), src=new URL("../data/psc/ar1bb.csv",script.src);
  const state={data:null,year:"",region:PREFERRED_REGION,started:false,failed:false};
  const text={
   en:{heading:"Lateral and downward moves by occupational group",intro:"Choose a fiscal year and region to see how many moves the Public Service Commission recorded for each occupational group.",scope:"These counts cover lateral and downward moves together, including deployments. The Commission cannot separate them in these data. They count staffing activities, not people or appointment rates. The series includes term and indeterminate staffing and excludes casual and student hires. The Executive (EX) category includes EX and GX appointments. Unknown means the region was not recorded. No published result does not mean zero.",year:"Fiscal year",region:"Region",group:"Occupational group",count:"Published count",wait:"Loading published counts…",fail:"The table could not load. You can still download the full published file.",absent:"No results were published for this region and fiscal year.",dl:"Download selected results (CSV)",raw:"Download the full published file, all activity types (CSV)",source:"Publisher dataset",method:"Publisher methodology"},
   fr:{heading:"Mutations latérales et régressives par groupe professionnel",intro:"Choisissez un exercice et une région pour voir combien de mutations la Commission de la fonction publique a recensées pour chaque groupe professionnel.",scope:"Ces nombres regroupent les mutations latérales et régressives, y compris les déploiements. La Commission ne peut pas les distinguer dans ces données. Ils comptent des activités de dotation, et non des personnes ou des taux de nomination. La série couvre la dotation pour une durée déterminée ou indéterminée et exclut les embauches de personnel occasionnel ou étudiant. La catégorie Direction (EX) comprend les nominations aux groupes EX et GX. « Inconnu » signifie que la région n’a pas été indiquée. L’absence d’un résultat publié ne signifie pas zéro.",year:"Exercice",region:"Région",group:"Groupe professionnel",count:"Nombre publié",wait:"Chargement des nombres publiés…",fail:"Le tableau n’a pas pu être chargé. Vous pouvez télécharger le fichier intégral publié.",absent:"Aucun résultat n’a été publié pour cette région et cet exercice.",dl:"Télécharger les résultats sélectionnés (CSV)",raw:"Télécharger le fichier intégral publié pour tous les types d’activité (CSV)",source:"Jeu de données de la source",method:"Méthode de la source"}
  };
  const E=(tag,s)=>Object.assign(document.createElement(tag),{textContent:s??""});
  function render(){
    const lang=document.documentElement.lang.toLowerCase().startsWith("fr")?"fr":"en",fr=lang==="fr",t=text[lang];
    section.querySelector("h2").textContent=t.heading;
    section.querySelector("[data-ar1bb-moves-intro]").textContent=t.intro;
    section.querySelector("[data-ar1bb-moves-scope]").textContent=t.scope;
    section.querySelector("[data-ar1bb-moves-original]").textContent=t.raw;
    section.querySelector("[data-ar1bb-moves-source]").textContent=t.source;
    section.querySelector("[data-ar1bb-moves-source]").href=(fr?"https://ouvert.canada.ca/data/fr/dataset/":"https://open.canada.ca/data/en/dataset/")+RESOURCE;
    const method=section.querySelector("[data-ar1bb-moves-method]");method.textContent=t.method;
    method.href=fr?"https://www.canada.ca/fr/commission-fonction-publique/services/publications/activites-embauche-dotation-loi-emploi-fonction-publique.html":"https://www.canada.ca/en/public-service-commission/services/publications/hiring-staffing-activities-public-service-employment-act.html";
    if(!state.data){
      const p=E("p",state.failed?t.fail:(state.started?t.wait:""));
      p.setAttribute("role","status");area.replaceChildren(p);return;
    }
    const {data,year}=state,focused=document.activeElement?.id;
    const controls=E("div");controls.className="ar1bb-moves-controls";
    const makeSelect=(id,name,opts,value,change)=>{
      const label=E("label",name),select=E("select");select.id=id;
      for(const [k,v] of opts){const o=E("option",v);o.value=k;select.append(o);}
      select.value=value;select.addEventListener("change",()=>{change(select.value);render();});
      label.append(select);controls.append(label);
    };
    makeSelect("ar1bb-moves-year",t.year,[...data.years].reverse().map(y=>[y,y]),year,v=>{state.year=v;});
    makeSelect("ar1bb-moves-region",t.region,[...data.regions.keys()].map(k=>[k,fr?data.regions.get(k):k]),state.region,v=>{state.region=v;});
    const rows=selected(data,year,state.region);
    const restore=()=>{if(["ar1bb-moves-year","ar1bb-moves-region","ar1bb-moves-download"].includes(focused))document.getElementById(focused)?.focus({preventScroll:true});};
    if(!rows.length){const empty=E("p",t.absent);empty.setAttribute("role","status");area.replaceChildren(controls,empty);restore();return;}
    const table=E("table");table.setAttribute("data-no-visual","");table.append(E("caption",t.heading+" ("+year+", "+(fr?data.regions.get(state.region):state.region)+")"));
    const tr=table.createTHead().insertRow();
    for(const v of [t.group,t.count]){const h=E("th",v);h.scope="col";tr.append(h);}
    const body=table.createTBody(),n=new Intl.NumberFormat(fr?"fr-CA":"en-CA");
    for(const row of rows){const tr=body.insertRow(),h=E("th",row[fr?4:3]),c=E("td",n.format(Number(row[7])));h.scope="row";tr.append(h,c);}
    const btn=E("button",t.dl);btn.id="ar1bb-moves-download";btn.type="button";
    btn.setAttribute("aria-label",t.dl+": "+(t.heading+" ("+year+", "+(fr?data.regions.get(state.region):state.region)+")"));
    const dlStatus=E("span");dlStatus.setAttribute("role","status");dlStatus.className="gce-download-status";
    btn.addEventListener("click",()=>{
      const name="GC-0210-lateral-downward-"+year+"-"+state.region.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-$/,"")+"-"+lang+".csv",text=output(rows);
      let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,"text/csv;charset=utf-8"):undefined;
      if(ok===undefined){const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"})),a=E("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);ok=true;}
      dlStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?"downloadStarted":"downloadFailed",lang):(fr?(ok?"Téléchargement commencé.":"Le téléchargement n’a pas pu commencer."):(ok?"Download started.":"The download could not start."));
    });
    area.replaceChildren(controls,table,btn,dlStatus);
    restore();
  }
  async function start(){
    if(state.started)return;
    state.started=true;render();
    try{
      const response=await fetch(src,{credentials:"same-origin"});
      if(!response.ok)throw Error("GC-0210 response");
      const bytes=await response.arrayBuffer();
      if(bytes.byteLength!==3979356)throw Error("Unexpected GC-0210 file size");
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
      if(digest!==ORIGINAL_SHA)throw Error("GC-0210 checksum mismatch");
      state.data=parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
      state.year=state.data.years.at(-1);
    }catch(_err){state.failed=true;}
    render();
  }
  render();
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  if(typeof IntersectionObserver==="function"){
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(e=>e.isIntersecting)){observer.disconnect();start();}
    },{rootMargin:"200px"});
    observer.observe(section);
  }else start();
})();
