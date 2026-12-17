/* GC-0210: official hiring and promotions by occupational group. No ambiguous counts are shown. */
(function(){
  "use strict";
  const fields=["fiscal_year","geo_region_e","geo_region_f","occ_group_e","occ_group_f","description_e","description_f","n"];
  const types=["Hiring activity to the Public Service","Promotions"];
  const ncr="National Capital Region (NCR)", ex="EX - Executive";
  const sha="e22507972ebbe328d3f2c1db45304d6e4e3f7e1fd58cee80c1e1b220b865f7d1";
  const resource="2fe6b7f1-fbfe-4aaf-808f-b977d40d44db/resource/ded1b8b4-df88-4149-87f0-b28c9006e29f";
  const key=(...fields)=>JSON.stringify(fields);
  const held=new Map([
    [key(types[0],"2018-2019",ncr,ex),[85,1]],
    [key(types[1],"2015-2016",ncr,ex),[534,1]],
    [key(types[1],"2019-2020",ncr,ex),[799,1]]
  ]);
  const less=(a,b)=>a<b?-1:a>b?1:0;
  function bins(text) {
    const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/);
    if(lines.at(-1)==="")lines.pop();
    const decode=line=>{
      const p=/(?:"((?:[^"]|"")*)"|([^",]*))(?=,|$)(?:,|$)/gy,v=[];
      let m;
      while((m=p.exec(line))&&m[0].length){v.push(m[1]===undefined?m[2]:m[1].replaceAll('""','"'));if(p.lastIndex===line.length)break;}
      if(p.lastIndex!==line.length||v.length!==fields.length||line.endsWith(","))throw Error("Unexpected GC-0210 row");
      return v;
    };
    if(lines.length!==18965||key(...decode(lines.shift()))!==key(...fields))throw Error("Unexpected GC-0210 file structure");
    const regions=new Map(),years=new Set(),unique=new Map();
    const keep=(en,fr)=>{
      if(regions.has(en)&&regions.get(en)!==fr)throw Error("Unexpected GC-0210 region label");
      regions.set(en,fr);
    };
    for(const line of lines){
      const r=decode(line),[y,g,gf,o,of,a,af,n]=r;
      if(!types.includes(a))continue;
      const count=Number(n),k=key(a,y,g,o),defaultFr=a===types[0]?"Nominations externes":"Promotions";
      if(!/^\d{4}-\d{4}$/.test(y)||Number(y.slice(5))!==Number(y.slice(0,4))+1||!g||!gf||!o||!of||af!==defaultFr||!/^[1-9]\d*$/.test(n)||!Number.isSafeInteger(count))throw Error("Unexpected GC-0210 count");
      if(!unique.has(k))unique.set(k,{row:r.slice(0,-1),counts:[]});
      const b=unique.get(k);
      if(key(...r.slice(0,-1))!==key(...b.row))throw Error("Inconsistent duplicate labels");
      b.counts.push(count);years.add(y);keep(g,gf);
    }
    const byView=new Map(),card=[0,0],seenHeld=new Set();
    for(const [k,b] of unique){
      const [y,g,gf,o,of,a]=b.row,expected=held.get(k),v=key(a,y,g);
      if(expected){
        if(b.counts.length!==2||!expected.every(n=>b.counts.includes(n)))throw Error("Known ambiguity changed");
        seenHeld.add(k);
      }else{
        if(b.counts.length!==1)throw Error("Unreviewed duplicate");
        card[types.indexOf(a)]++;
      }
      if(!byView.has(v))byView.set(v,[]);
      byView.get(v).push({cells:b.row,n:expected?null:b.counts[0]});
    }
    if(card[0]!==5236||card[1]!==4787||seenHeld.size!==3||regions.size!==16||years.size!==10||byView.size!==320||!regions.has(ncr))throw Error("Unexpected GC-0210 reviewed scope");
    return {byView,years:[...years].sort(less),regions};
  }
  const select=(data,activity,year,region)=>[...(data.byView.get(key(activity,year,region))??[])].sort((a,b)=>less(a.cells[3],b.cells[3]));
  function output(rows){
    const head=[...fields,"publication_status_en","publication_status_fr","source_register_id","source_file_sha256"];
    const q=x=>'"'+String(x).replaceAll('"','""')+'"';
    return "\uFEFF"+[head,...rows.map(r=>[...r.cells,r.n??"",r.n===null?"Source label repeated":"Published",r.n===null?"Libellé répété dans la source":"Publié","GC-0210",sha])].map(r=>r.map(q).join(",")).join("\r\n")+"\r\n";
  }
  if(typeof module==="object"&&module.exports)module.exports={bins,select,output,sha,types};
  if(typeof document==="undefined")return;
  const s=document.getElementById("hiring-promotions-by-occupation"),loader=document.currentScript;
  if(!s||!loader)return;
  const src=new URL("../data/psc/ar1bb.csv",loader.src),area=s.querySelector("[data-ar1bb-hp]");
  const state={data:null,year:null,region:ncr,activity:types[0],status:"idle"};
  const copy={
    en:{title:"Hiring and promotions by occupational group",lead:"Choose an activity, fiscal year and region to see the counts the Public Service Commission published for each occupational group.",scope:"These counts are staffing activities, not people or appointment rates. The source covers term and indeterminate staffing and excludes casual and student hires. The Executive (EX) category includes EX and GX appointments. Unknown means the region was not recorded. Unlisted results are not zero.",
      held:"For three results in the National Capital Region, the publisher lists two counts under the same Executive label. The table does not choose or combine them. Both entries are in the original file.",heldCell:"Two counts use this source label",
      activities:["External hiring","Promotions"],activity:"Staffing activity",year:"Fiscal year",region:"Region",occupation:"Occupational group",count:"Published count",loading:"Loading published counts…",failure:"The table could not load. You can still download the original file below.",publisher:"Publisher dataset",method:"Publisher methodology",full:"Download the full published file, all activity types (CSV)",selected:"Download selected results (CSV)"},
    fr:{title:"Embauche et promotions par groupe professionnel",lead:"Choisissez une activité, un exercice et une région pour voir les nombres publiés par la Commission de la fonction publique pour chaque groupe professionnel.",scope:"Ces nombres portent sur des activités de dotation, et non sur des personnes ou des taux de nomination. La source couvre la dotation pour une durée déterminée ou indéterminée et exclut les embauches de personnel occasionnel ou étudiant. La catégorie Direction (EX) comprend les nominations aux groupes EX et GX. « Inconnu » signifie que la région n’a pas été indiquée. L’absence d’un résultat publié ne signifie pas zéro.",
      held:"Pour trois résultats dans la région de la capitale nationale, la source présente deux nombres sous le même libellé « Direction (EX) ». Ce tableau ne choisit pas l’un des nombres et ne les combine pas. Les deux entrées figurent dans le fichier original.",heldCell:"Deux nombres sous le même libellé",
      activities:["Embauche externe","Promotions"],activity:"Activité de dotation",year:"Exercice",region:"Région",occupation:"Groupe professionnel",count:"Nombre publié",loading:"Chargement des nombres publiés…",failure:"Le tableau n’a pas pu être chargé. Vous pouvez télécharger le fichier original ci-dessous.",publisher:"Jeu de données de la source",method:"Méthode de la source",full:"Télécharger le fichier intégral publié pour tous les types d’activité (CSV)",selected:"Télécharger les résultats sélectionnés (CSV)"}
  };
  const E=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value??""});
  const locale=()=>document.documentElement.lang.toLowerCase().startsWith("fr")?"fr":"en";
  function render(){
    const lang=locale(),fr=lang==="fr",t=copy[lang];
    for(const [attr,k] of [["title","title"],["lead","lead"],["scope","scope"],["held","held"],["source","publisher"],["method","method"],["full","full"]]){
      s.querySelector("[data-ar1bb-hp-"+attr+"]").textContent=t[k];
    }
    s.querySelector("[data-ar1bb-hp-source]").href=(fr?"https://ouvert.canada.ca/data/fr/dataset/":"https://open.canada.ca/data/en/dataset/")+resource;
    s.querySelector("[data-ar1bb-hp-method]").href=fr?"https://www.canada.ca/fr/commission-fonction-publique/services/publications/activites-embauche-dotation-loi-emploi-fonction-publique.html":"https://www.canada.ca/en/public-service-commission/services/publications/hiring-staffing-activities-public-service-employment-act.html";
    const {data,activity,year,region,status}=state;
    if(!data){
      const p=E("p",status==="failed"?t.failure:status==="loading"?t.loading:"");
      p.setAttribute("role","status");area.replaceChildren(p);return;
    }
    const focused=document.activeElement?.id;
    const filters=E("div");filters.className="ar1bb-hp-filters";
    const pick=(id,label,opts,active,change)=>{
      const wrap=E("label",label),el=E("select");el.id="ar1bb-hp-"+id;
      for(const [k,value] of opts){const o=E("option",value);o.value=k;el.append(o);}
      el.value=active;el.addEventListener("change",()=>{change(el.value);render();});
      wrap.append(el);filters.append(wrap);
    };
    pick("activity",t.activity,types.map((x,i)=>[x,t.activities[i]]),activity,x=>state.activity=x);
    pick("year",t.year,[...data.years].reverse().map(x=>[x,x]),year,x=>state.year=x);
    pick("region",t.region,[...data.regions].map(([en,f])=>[en,fr?f:en]),region,x=>state.region=x);
    const table=E("table"),rows=select(data,activity,year,region),n=new Intl.NumberFormat(fr?"fr-CA":"en-CA");
    table.setAttribute("data-no-visual","");
    table.append(E("caption",t.activities[types.indexOf(activity)]+" ("+year+", "+(fr?data.regions.get(region):region)+")"));
    const th=table.createTHead().insertRow();
    for(const h of [t.occupation,t.count]){const el=E("th",h);el.scope="col";th.append(el);}
    const body=table.createTBody();
    for(const p of rows){
      const row=body.insertRow(),label=E("th",p.cells[fr?4:3]),value=E("td",p.n===null?t.heldCell:n.format(p.n));
      label.scope="row";if(p.n===null)value.dataset.ar1bbHpHeld="";row.append(label,value);
    }
    const download=E("button",t.selected);download.type="button";download.id="ar1bb-hp-download";
    download.setAttribute("aria-label",t.selected+": "+(t.activities[types.indexOf(activity)]+" ("+year+", "+(fr?data.regions.get(region):region)+")"));
    const dlStatus=E("span");dlStatus.setAttribute("role","status");dlStatus.className="gce-download-status";
    download.addEventListener("click",()=>{
      const name="GC-0210-"+(activity===types[0]?"hiring":"promotions")+"-"+year+"-"+region.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-$/,"")+"-"+lang+".csv",text=output(rows);
      let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,"text/csv;charset=utf-8"):undefined;
      if(ok===undefined){const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"})),a=E("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);ok=true;}
      dlStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?"downloadStarted":"downloadFailed",lang):(fr?(ok?"Téléchargement commencé.":"Le téléchargement n’a pas pu commencer."):(ok?"Download started.":"The download could not start."));
    });
    area.replaceChildren(filters,table,download,dlStatus);
    if(/^ar1bb-hp-(activity|year|region|download)$/.test(focused??""))document.getElementById(focused)?.focus({preventScroll:true});
  }
  async function start(){
    if(state.status!=="idle")return;
    state.status="loading";render();
    try{
      const r=await fetch(src,{credentials:"same-origin"});if(!r.ok)throw Error("GC-0210 unavailable");
      const bytes=await r.arrayBuffer();if(bytes.byteLength!==3979356)throw Error("Unexpected GC-0210 length");
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
      if(digest!==sha)throw Error("Unexpected GC-0210 checksum");
      state.data=bins(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
      state.year=state.data.years.at(-1);state.status="ready";
    }catch(_){state.status="failed";}
    render();
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  render();
  if(typeof IntersectionObserver==="function"){
    const io=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){io.disconnect();void start();}},{rootMargin:"240px"});
    io.observe(s);
  }else void start();
})();
