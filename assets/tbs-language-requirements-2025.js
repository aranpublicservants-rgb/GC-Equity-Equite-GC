const FILE="data/tbs-language-requirements-2025.json";
const SHA="90beb226de3dfba103e963d8c883a9b9e4a95cbf32c5b6d279e1d44389bba174";
const COPY={
 en:{group:"Breakdown",requirement:"Language requirement or record status",download:"Download this selection (CSV)",count:"Positions",share:"Share of positions",total:"All positions in this group",load:"Loading the published figures.",error:"The verified figures are unavailable. See Sources and limits.",caption:"Core public administration, March 31, 2025"},
 fr:{group:"Ventilation",requirement:"Exigence linguistique ou état du dossier",download:"Télécharger cette sélection (CSV)",count:"Postes",share:"Part des postes",total:"Ensemble des postes de ce groupe",load:"Chargement des chiffres publiés.",error:"Les chiffres vérifiés ne sont pas disponibles. Consultez Sources et limites.",caption:"Administration publique centrale, 31 mars 2025"}
};
function validated(p){
 if(p.publication!=="TBS-OLA-2024-25-APPD"||p.date!=="2025-03-31"||p.edition!=="2026-11-20"||p.views.length!==2)throw Error("Unexpected origin or scope");
 for(let i=0;i<2;i++){
  const v=p.views[i], t=i?15:3;
  if(v.sourceTable!==t||v.rows.length!==(i?5:16)||v.categories.length!==5||
      v.sources.some(x=>!x.endsWith("#appD-1-"+t)||!x.startsWith("https://www.canada.ca/")))throw Error("Unexpected source table");
  if(v.rows.some(r=>r.length!==13||!r[0].trim()||!r[1].trim()||r.slice(2).some((s,j)=>!(j%2?/^\d+(\.\d+)?%$/:/^\d+$/).test(s))))throw Error("Invalid published cell");
  if(v.rows.at(-1)[12]!=="268038"||v.rows.at(-1)[2]!=="114140"||v.rows.at(-1)[3]!=="42.6%")throw Error("Publisher total changed");
 }
 return p;
}
function selected(p,view,cat){
 const v=p.views[view];
 if(!v||!Number.isInteger(cat)||cat<0||cat>=v.categories.length)throw Error("Unknown table or requirement");
 return v.rows.map(r=>[r[0],r[1],...v.categories[cat],r[2+2*cat],r[3+2*cat],r[12],p.date,v.sourceTable,...v.sources]);
}
function csv(rows){
 const h=["group_en","group_fr","requirement_en","requirement_fr","position_count","published_share","all_positions_in_group","snapshot_date","appendix_d_table","source_en","source_fr"];
 const q=x=>'"'+String(x).replaceAll('"','""')+'"';
 return [h.join(","),...rows.map(r=>r.map(q).join(","))].join("\r\n")+"\r\n";
}
async function mount(root){
 const at=s=>root.querySelector(s), status=at("[data-tbs-ola-status]"), panel=at("[data-tbs-ola-controls]");
 const group=at("#tbs-ola-group"), type=at("#tbs-ola-type"), result=at("[data-tbs-ola-results]");
 const download=at("[data-tbs-ola-download]");
 let data=null,failed=false,g=0,c=0;
 const lang=()=>document.documentElement.lang.startsWith("fr")?"fr":"en";
 const make=(name,text)=>{const e=document.createElement(name);if(text!==undefined)e.textContent=text;return e;};
 function options(select,names,choice){
  select.replaceChildren();
  names.forEach((n,i)=>{const o=make("option",n);o.value=i;select.append(o);});
  select.value=choice;
 }
 function draw(refreshOptions){
  const l=lang(), biz=COPY[l], fr=l==="fr", loc=fr?"fr-CA":"en-CA", j=fr?1:0;
  for(const el of root.querySelectorAll("[data-tbs-copy]"))el.textContent=biz[el.dataset.tbsCopy];
  status.textContent=data?"":failed?biz.error:biz.load;
  if(!data)return;
  const v=data.views[g];
  if(refreshOptions){options(group,data.views.map(x=>x.by[j]),g);options(type,v.categories.map(x=>x[j]),c);}
  const table=make("table"), caption=make("caption",biz.caption+" · "+v.categories[c][j]), head=make("thead"), body=make("tbody"), tr=make("tr");
  for(const h of [v.by[j],biz.count,biz.share,biz.total]){const th=make("th",h);th.scope="col";tr.append(th);}
  head.append(tr);table.append(caption,head,body);
  const fmt=x=>new Intl.NumberFormat(loc).format(Number(x));
  for(const r of selected(data,g,c)){
   const row=make("tr"), th=make("th",r[j]);th.scope="row";
   const pct=fr?r[5].replace(".",",").replace("%"," %"):r[5];
   row.append(th,make("td",fmt(r[4])),make("td",pct),make("td",fmt(r[6])));body.append(row);
  }
  result.replaceChildren(table);
 }
 draw(false);
 new MutationObserver(()=>draw(true)).observe(document.documentElement,{attributeFilter:["lang"],attributes:true});
 try{
  const url=new URL(FILE,document.baseURI);
  if(url.origin!==location.origin)throw Error("Unexpected origin");
  const response=await fetch(url,{credentials:"same-origin",redirect:"error"});
  if(!response.ok)throw Error("Data unavailable");
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==3904)throw Error("Unexpected payload length");
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(hash!==SHA)throw Error("Integrity mismatch");
  data=validated(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)));
  draw(true);panel.hidden=false;
  group.onchange=()=>{g=Number(group.value);draw(true);};
  type.onchange=()=>{c=Number(type.value);draw(false);};
  download.onclick=()=>{
   const u=URL.createObjectURL(new Blob(["\ufeff",csv(selected(data,g,c))],{type:"text/csv;charset=utf-8"}));
   const a=make("a");a.href=u;a.download="tbs-position-language-requirements-2025-table-"+data.views[g].sourceTable+".csv";
   a.hidden=true;root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
  };
 }catch(error){data=null;failed=true;panel.hidden=true;draw(false);}
}
if(typeof document!=="undefined"){
 const target=document.getElementById("tbs-language-requirements-2025");
 if(target)mount(target);
}
if(typeof module!=="undefined")module.exports={validated,selected,csv};
