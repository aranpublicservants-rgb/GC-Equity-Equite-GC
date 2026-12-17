const SHA="d34cb8eb38ea00a1339c10b7db72cdbeb256cda0f0b00bb4b9e63c41bbed543a";
const HOLD=new Set(["Federal Public Service","National Defence","Royal Canadian Mounted Police"]);
const LANGS=[["All respondents","Tous les répondants"],["English","Anglais"],["French","Français"]];
const HEAD=["organization_en","organization_fr","first_official_language_en","first_official_language_fr","question_code","question_en","question_fr","ground_en","ground_fr","selected_percent","weighted_base","survey_cycle","figure_source","question_source"];
const COPY={
 en:{department:"Organization",language:"First official language",download:"Download this selection (CSV)",ground:"Ground selected",percent:"Selected (%)",base:"Weighted base",empty:"Not published",error:"The results could not be loaded. See the publisher’s data below.",loading:"Loading survey results.",caption:"Grounds reported in staffing, 2025",help:"Survey question wording"},
 fr:{department:"Organisation",language:"Première langue officielle",download:"Télécharger cette sélection (CSV)",ground:"Motif choisi",percent:"Sélection (%)",base:"Base pondérée",empty:"Non publié",error:"Impossible de charger les résultats. Consultez les données de la source ci-dessous.",loading:"Chargement des résultats du sondage.",caption:"Motifs indiqués dans le cadre de la dotation, 2025",help:"Libellé de la question du sondage"}
};
function inspect(data){
 if(data.schema!==1||data.recordCount!==1232||data.rows.length!==1232||data.question_order.length!==14)throw Error("Unexpected survey payload");
 const pairs=new Set(), cohort=new Map();
 for(const row of data.rows){
  const [e,f,l,lf,q,pct,base]=row;
  if(row.length!==7 || HOLD.has(e) || !e?.trim() || !f?.trim() || !LANGS.some(x=>x[0]===l&&x[1]===lf) ||
    !data.question_order.includes(q) || !data.dictionary[q]?.en?.every(x=>x.trim()) || !data.dictionary[q]?.fr?.every(x=>x.trim()) ||
    !/^\d+(\.\d+)?$/.test(pct) || Number(pct)>100 || !/^[1-9]\d*$/.test(base))throw Error("Unexpected row");
  const k=JSON.stringify([e,l,q]), c=JSON.stringify([e,l]);
  if(pairs.has(k))throw Error("Duplicate row");
  pairs.add(k);cohort.set(c,(cohort.get(c)||0)+1);
 }
 if([...cohort.values()].some(n=>n!==14)||data.rows.filter(r=>Number(r[5])===0).length!==215)throw Error("Published cohort or zeros changed");
 return data;
}
function selected(data,organization,language){
 return data.rows.filter(r=>r[0]===organization&&r[2]===language)
  .sort((a,b)=>data.question_order.indexOf(a[4])-data.question_order.indexOf(b[4]));
}
function encodeSelection(data,rows){
 if(!rows.length)return null;
 const esc=s=>'"'+String(s).replaceAll('"','""')+'"';
 return HEAD.join(",")+"\r\n"+rows.map(([e,f,l,lf,q,pct,base])=>{
  const info=data.dictionary[q];
  return [e,f,l,lf,q,info.en[0],info.fr[0],info.en[1],info.fr[1],pct,base,"2025","GC-0148","GC-0157"].map(esc).join(",");
 }).join("\r\n")+"\r\n";
}
async function mount(root){
 const by=s=>root.querySelector(s), controls=by("[data-grounds-controls]"), status=by("[data-grounds-status]");
 const dept=by("#grounds-dept"), language=by("#grounds-language"), download=by("[data-grounds-download]");
 const output=by("[data-grounds-results]");
 const locale=()=>document.documentElement.lang.startsWith("fr")?"fr":"en";
 const el=(tag,t)=>{const a=document.createElement(tag);if(t!==undefined)a.textContent=t;return a;};
 function options(control,values,value){control.replaceChildren();for(const [k,label] of values){const opt=el("option",label);opt.value=k;control.append(opt);} if(values.some(x=>x[0]===value))control.value=value;}
 let data=null,error=false;
 function localize(rebuild){
  const lang=locale(), c=COPY[lang], fr=lang==="fr", loc=fr?"fr-CA":"en-CA";
  for(const item of root.querySelectorAll("[data-grounds-text]"))item.textContent=c[item.dataset.groundsText];
  if(!data){status.textContent=error?c.error:c.loading;return;}
  if(rebuild){
   const names=new Map(data.rows.map(r=>[r[0],r[fr?1:0]]));
   options(dept,[...names].sort((a,b)=>a[1].localeCompare(b[1],loc)),dept.value);
   options(language,LANGS.map(x=>[x[0],x[fr?1:0]]),language.value);
  }
  const rows=selected(data,dept.value,language.value);
  output.replaceChildren();download.disabled=!rows.length;
  status.textContent=rows.length ? "" : c.empty;
  if(!rows.length)return;
  const question=el("details");question.append(el("summary",c.help),el("p",data.dictionary[rows[0][4]][lang][0]));output.append(question);
  const table=el("table"), header=el("tr"), head=el("thead"), body=el("tbody");
  const captionText=c.caption+" · "+dept.selectedOptions[0].textContent+" · "+language.selectedOptions[0].textContent;
  table.append(el("caption",captionText));
  download.setAttribute("aria-label",c.download+": "+captionText);
  for(const name of [c.ground,c.percent,c.base]){const th=el("th",name);th.scope="col";header.append(th);}
  head.append(header);table.append(head,body);
  for(const r of rows){
   const line=el("tr");line.dataset.question=r[4];
   const label=el("th",data.dictionary[r[4]][lang][1]);label.scope="row";
   const percent=el("td",new Intl.NumberFormat(loc,{maximumFractionDigits:8}).format(Number(r[5]))+(fr?" %":"%"));
   const base=el("td",new Intl.NumberFormat(loc).format(Number(r[6])));
   line.append(label,percent,base);body.append(line);
  }
  output.append(table);
 }
 const observer=new MutationObserver(()=>localize(true));observer.observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
 localize(false);
 try{
  const u=new URL("data/snps-2025-reported-staffing-grounds.json",document.baseURI);
  if(u.origin!==location.origin)throw Error("Cross-origin data");
  const r=await fetch(u,{credentials:"same-origin",redirect:"error"});
  if(!r.ok)throw Error("Unavailable scoped data");
  const b=await r.arrayBuffer();if(b.byteLength!==165867)throw Error("Incorrect payload length");
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
  if(hash!==SHA)throw Error("Checksum mismatch");
  data=inspect(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b)));
  localize(true);controls.hidden=false;
  dept.onchange=language.onchange=()=>localize(false);
  download.onclick=()=>{
   const csv=encodeSelection(data,selected(data,dept.value,language.value));
   if(csv===null)return;
   const lang=locale(),fr=lang==="fr",name="snps-2025-reported-staffing-grounds.csv",text="\ufeff"+csv;
   let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,"text/csv;charset=utf-8"):undefined;
   if(ok===undefined){const u=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));const a=el("a");a.href=u;a.download=name;a.hidden=true;root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);ok=true;}
   status.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?"downloadStarted":"downloadFailed",lang):(fr?(ok?"Téléchargement commencé.":"Le téléchargement n’a pas pu commencer."):(ok?"Download started.":"The download could not start."));
  };
 }catch(e){error=true;data=null;controls.hidden=true;localize(false);}
}
if(typeof document!=="undefined"){
 const root=document.getElementById("snps-2025-reported-staffing-grounds");
 if(root){const run=()=>{if(!root.open)return;root.removeEventListener("toggle",run);mount(root);};
 root.addEventListener("toggle",run);run();}
}
if(typeof module!=="undefined")module.exports={inspect,selected,encodeSelection};
