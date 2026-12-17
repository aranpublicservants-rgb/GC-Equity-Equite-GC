/* 2025 SNPS: published reasons for not taking part in advertised promotion processes. */
(function () {
  "use strict";
  const IDS=["GC-0143","GC-0144","GC-0145","GC-0146","GC-0147","GC-0148","GC-0149","GC-0151","GC-0152","GC-0153","GC-0165","GC-0166","GC-0167"];
  const COUNTS=[1,4,3,2,2,2,7,9,6,2,11,5,17];
  const CODES=Array.from({length:20},(_,i)=>"STA_06_"+(i+1));
  const PACKAGE="8766bf91-d14c-423b-a5d1-ac47f5b4dd22";
  const DATA_SHA="7987102e25cd14f6e962c5a2d5c575e5ca7b8d48bb0d5ea0b6119164550df44b";
  const HEAD=["surveyYear","registerId","resourceId","breakdownEn","breakdownFr","groupEn","groupFr","code","reasonEn","reasonFr","publishedSelectedShare","weightedQuestionBase"];
  const strings=[
    {cut:"Breakdown",reason:"Reason",all:"All published reasons",group:"Published group",selected:"Share who selected this reason",base:"Weighted question base",choose:"Download the displayed results (CSV)",source:"Publisher source for this breakdown",loading:"Loading published results…",fail:"The interactive results could not load. The full results file is still available below.",caption:"2025 Staffing and Non-Partisanship Survey",definition:"A weighted question base is the total survey weight of respondents included in the question results, not the number of individuals."},
    {cut:"Ventilation",reason:"Raison",all:"Toutes les raisons publiées",group:"Groupe publié",selected:"Part ayant choisi cette raison",base:"Base pondérée de la question",choose:"Télécharger les résultats affichés (CSV)",source:"Données de la source pour cette ventilation",loading:"Chargement des résultats publiés…",fail:"Les résultats interactifs n’ont pas pu être chargés. Le fichier complet reste disponible ci-dessous.",caption:"Sondage sur la dotation et l’impartialité politique de 2025",definition:"La base pondérée de la question est le poids d’enquête total des répondants compris dans les résultats à la question, et non le nombre de personnes."}
  ];
  const goodText=s=>typeof s==="string"&&s.trim().length>0;
  const pair=a=>Array.isArray(a)&&a.length===2&&a.every(goodText);
  const assert=(ok,why)=>{if(!ok)throw Error("SNPS promotion reasons: "+why);};
  function validate(data){
    assert(data?.year===2025&&data.package===PACKAGE&&JSON.stringify(data.codes)===JSON.stringify(CODES),"unexpected source");
    assert(Object.keys(data.reasons??{}).length===20&&CODES.every(c=>pair(data.reasons[c])),"unexpected reasons");
    assert(Array.isArray(data.cuts)&&data.cuts.length===IDS.length,"unexpected cuts");
    let n=0,zeros=0;
    data.cuts.forEach((cut,i)=>{
      assert(cut?.id===IDS[i]&&/^[a-f0-9-]{36}$/.test(cut.resource)&&pair(cut.label)&&cut.groups?.length===COUNTS[i],"invalid breakdown");
      const seen=new Set();
      for(const [en,fr,values] of cut.groups){
        assert(pair([en,fr])&&!seen.has(en)&&values?.length===20,"invalid group");
        seen.add(en);
        for(const [share,base] of values){
          assert(typeof share==="string"&&/^[0-9]+(?:\.[0-9]+)?$/.test(share)&&Number(share)<=1&&Number.isSafeInteger(base)&&base>0,"unpublished or invalid result");
          n++; if(Number(share)===0)zeros++;
        }
      }
    });
    assert(n===1420&&zeros===4,"unexpected row counts");
    assert(data.cuts[0].groups[0][2][0].join("/")=== "0.53/193862","unexpected national value");
    return data;
  }
  function selection(data,index,reason){
    assert(Number.isInteger(index)&&index>=0&&index<IDS.length,"unknown breakdown");
    assert((index===0&&reason==="all")||CODES.includes(reason),"unknown reason");
    const cut=data.cuts[index], out=[];
    for(const [en,fr,values] of cut.groups){
      for(const c of reason==="all"?CODES:[reason]){
        const [share,base]=values[CODES.indexOf(c)];
        out.push([2025,cut.id,cut.resource,...cut.label,en,fr,c,...data.reasons[c],share,base]);
      }
    }
    return out;
  }
  // Protect CSV spreadsheet imports if a future publisher label begins with a formula token.
  const escapeCell=value=>{let s=String(value);if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  function csv(rows){return "\ufeff"+[HEAD,...rows].map(r=>r.map(escapeCell).join(",")).join("\r\n")+"\r\n";}
  if(typeof module==="object"&&module.exports)module.exports={validate,selection,csv};
  if(typeof document==="undefined")return;
  const section=document.getElementById("snps-2025-promotion-reasons"),script=document.currentScript;
  if(!section||!script)return;
  const app=section.querySelector("[data-spr-app]"),endpoint=new URL("snps-2025-promotion-reasons.json",script.src);
  const state={data:null,cut:0,reason:"all",status:"loading"};
  function el(tag,copy){const e=document.createElement(tag);if(copy!==undefined)e.textContent=copy;return e;}
  const locale=()=>document.documentElement.lang.toLowerCase().startsWith("fr")?1:0;
  function render(){
    const fr=locale(),t=strings[fr];
    if(!state.data){
      const msg=el("p",t[state.status]);msg.setAttribute("role","status");app.replaceChildren(msg);return;
    }
    const last=document.activeElement?.id,data=state.data,cut=data.cuts[state.cut];
    const controls=el("div");controls.dataset.sprControls="";
    function select(id,label,opts,value,onChange){
      const l=el("label",label), field=el("select"), wrap=el("div");
      l.htmlFor=id;field.id=id;
      for(const [k,v] of opts){const o=el("option",v);o.value=k;field.append(o);}
      field.value=value;field.addEventListener("change",()=>{onChange(field.value);render();});wrap.append(l,field);controls.append(wrap);
    }
    select("spr-cut",t.cut,data.cuts.map((c,i)=>[String(i),c.label[fr]]),String(state.cut),v=>{
      state.cut=Number(v);
      if(state.cut!==0&&state.reason==="all")state.reason=CODES[0];
    });
    const reasonOptions=CODES.map(c=>[c,data.reasons[c][fr]]);
    if(state.cut===0)reasonOptions.unshift(["all",t.all]);
    select("spr-reason",t.reason,reasonOptions,state.reason,v=>{state.reason=v;});
    const table=el("table");table.dataset.noVisual="";
    const showReasons=state.reason==="all", chosen=selection(data,state.cut,state.reason);
    const captionText=t.caption+": "+cut.label[fr]+(showReasons?"":". "+data.reasons[state.reason][fr]);
    table.createCaption().textContent=captionText;
    const headers=table.createTHead().insertRow();
    for(const copy of [showReasons?t.reason:t.group,t.selected,t.base]){
      const h=el("th",copy);h.scope="col";headers.append(h);
    }
    const localeID=fr?"fr-CA":"en-CA";
    const pc=new Intl.NumberFormat(localeID,{style:"percent",maximumFractionDigits:4}), integers=new Intl.NumberFormat(localeID);
    const body=table.createTBody();
    for(const row of chosen){
      const tr=body.insertRow(), h=el("th",row[(showReasons?8:5)+fr]);h.scope="row";
      tr.append(h,el("td",pc.format(Number(row[10]))),el("td",integers.format(row[11])));
    }
    const dl=el("button",t.choose);dl.id="spr-download";dl.type="button";
    dl.setAttribute("aria-label",t.choose+": "+captionText);
    const dlStatus=el("span");dlStatus.setAttribute("role","status");dlStatus.className="gce-download-status";
    dl.addEventListener("click",()=>{
      const name="2025-SNPS-"+cut.id+"-"+state.reason+"-"+(fr?"fr":"en")+".csv",text=csv(chosen);
      let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,"text/csv;charset=utf-8"):undefined;
      if(ok===undefined){const a=el("a"),url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);ok=true;}
      dlStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?"downloadStarted":"downloadFailed",fr?"fr":"en"):(fr?(ok?"Téléchargement commencé.":"Le téléchargement n’a pas pu commencer."):(ok?"Download started.":"The download could not start."));
    });
    const source=el("a",t.source);
    source.href=(fr?"https://ouvert.canada.ca/data/fr/dataset/":"https://open.canada.ca/data/en/dataset/")+PACKAGE+"/resource/"+cut.resource;
    const refs=el("p");refs.append(source);
    app.replaceChildren(controls,table,el("p",t.definition),dl,dlStatus,refs);
    if(["spr-cut","spr-reason","spr-download"].includes(last))document.getElementById(last)?.focus({preventScroll:true});
  }
  render();
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  fetch(endpoint,{credentials:"same-origin"}).then(async r=>{
      if(!r.ok)throw Error("Unavailable");
      const bytes=await r.arrayBuffer();
      const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
      assert(digest===DATA_SHA,"checksum mismatch");
      return JSON.parse(new TextDecoder().decode(bytes));
    })
    .then(data=>{state.data=validate(data);render();})
    .catch(()=>{state.data=null;state.status="fail";render();});
})();
