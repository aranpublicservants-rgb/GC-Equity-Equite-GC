const codes=["Q21","Q45","Q49"];
const pick={en:0,fr:1};
const base="4fb600a96c8985976cb3630b7fc86be3ed9ece2e";
const np=["Not published","Non publié"];
const scopeName=(s,i)=>s[0]==="00"?(i?"Fonction publique fédérale":"Federal public service"):s[1][i];
function tuple(x,n){return Array.isArray(x)&&x.length===n;}
function strings(x,n){return tuple(x,n)&&x.every(s=>typeof s==="string"&&s.length>0);}
export function validate(d){
 if(d?.source!=="GC-0044"||d?.cycle!=="2020"||d?.partCommit!==base||
    Object.keys(d.questions??{}).join()!==codes.join()||!d.occupations||!Array.isArray(d.scopes))return false;
 if(!codes.every(k=>strings(d.questions[k]?.wording,2)&&strings(d.questions[k]?.label,2)))return false;
 const scopes=new Set();
 for(const s of d.scopes){
  if(!tuple(s,3)||!/^\d{2}$/.test(s[0])||scopes.has(s[0])||!strings(s[1],2)||!Array.isArray(s[2])||!s[2].length)return false;
  scopes.add(s[0]);
  const ids=new Set();
  for(const r of s[2]){
   if(!tuple(r,4)||!codes.includes(r[0])||!strings(d.occupations[r[1]],3)||ids.has(r[0]+":"+r[1]))return false;
   const p=r[2],n=r[3];
   if(!((p===null&&n===null)||(Number.isInteger(p)&&p>=0&&p<=100&&Number.isInteger(n)&&n>=0)))return false;
   ids.add(r[0]+":"+r[1]);
  }
 }
 return scopes.has("00")&&scopes.size>1;
}
export function scopeRows(d,id,q,lang){
 const i=pick[lang];
 if(i===undefined||!codes.includes(q))return null;
 const s=d.scopes.find(r=>r[0]===id);
 if(!s)return null;
 return s[2].filter(r=>r[0]===q).map(r=>[d.occupations[r[1]][1+i],r[2],r[3]]).sort((a,b)=>a[0].localeCompare(b[0],lang+"-CA",{numeric:true}));
}
export function selectedCsv(d,id,q,lang){
 const cells=scopeRows(d,id,q,lang);
 if(!cells)return null;
 const fr=lang==="fr",i=pick[lang],s=d.scopes.find(r=>r[0]===id);
 const qcsv=x=>'"'+String(x??"").replaceAll('"','""')+'"';
 const headers=fr?["Source","Année","Organisme","Question","Groupe professionnel","En accord (%)","Répondants","État de publication"]:
  ["Source","Year","Organization","Question","Occupational group","Agreed (%)","Respondents","Publication status"];
 return "\ufeff"+[headers,...cells.map(([job,p,n])=>[d.source,d.cycle,s[1][i],d.questions[q].wording[i],job,p,n,p===null?np[i]:(fr?"Publié":"Published")])]
  .map(row=>row.map(qcsv).join(",")).join("\r\n")+"\r\n";
}
async function mount(doc){
 const root=doc.getElementById("pses-2020-respect-by-occupation");
 if(!root)return;
 const panel=root.querySelector("[data-gc44-controls]"),error=root.querySelector("[data-gc44-error]");
 const scope=panel.querySelector("#gc44-scope"),q=panel.querySelector("#gc44-question"),status=panel.querySelector("[data-gc44-status]");
 const tbl=root.querySelector("table"),tbody=tbl.tBodies[0];
 let d;
 try{
  const res=await fetch(new URL("../data/pses-history/respect-by-occupation-gc0044.json",import.meta.url),{redirect:"error",credentials:"same-origin"});
  if(!res.ok)throw new Error("GC-0044");
  const bytes=await res.arrayBuffer();
  const hex=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
  if(hex!=="d89acb38868dc16c1700c82ef260cb8e6ca17a60e1a00b5ca00c7fa528e57941")throw new Error("GC-0044");
  d=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  if(!validate(d))throw new Error("GC-0044");
 }catch{error.hidden=false;return;}
 const apply=(el,v)=>{const o=doc.createElement("option");o.value=v;el.append(o);};
 for(const [id] of d.scopes)apply(scope,id);
 for(const code of codes)apply(q,code);
 scope.value="00";q.value=codes[0];
 function render(announce,force){
  const l=doc.documentElement.lang.toLowerCase().startsWith("fr")?"fr":"en",i=pick[l];
  const selected=scope.value,s=d.scopes.find(r=>r[0]===selected);
  if(force){
   const sorted=d.scopes.slice().sort((a,b)=>a[0]==="00"?-1:b[0]==="00"?1:a[1][i].localeCompare(b[1][i],l+"-CA"));
   for(const item of sorted){const opt=Array.from(scope.options).find(o=>o.value===item[0]);opt.textContent=scopeName(item,i);scope.append(opt);}
   scope.value=selected;
   for(const o of q.options)o.textContent=d.questions[o.value].label[i];
  }
  const question=d.questions[q.value],rows=scopeRows(d,selected,q.value,l);
  tbl.caption.textContent=scopeName(s,i)+(i?" : ":": ")+question.wording[i];
  const fmt=new Intl.NumberFormat(l+"-CA"),frag=doc.createDocumentFragment();
  for(const [name,p,n] of rows){
   const tr=doc.createElement("tr");
   for(const [idx,value] of [name,p===null?np[i]:fmt.format(p)+(i?"\u00a0%":"%"),n===null?np[i]:fmt.format(n)].entries()){
    const cell=doc.createElement(idx?"td":"th");if(!idx)cell.scope="row";
    cell.textContent=value;tr.append(cell);
   }
   frag.append(tr);
  }
  tbody.replaceChildren(frag);
  for(const lang of ["en","fr"]){
   const a=root.querySelector('[data-gc44-download="'+lang+'"]');
   a.href="data:text/csv;charset=utf-8,"+encodeURIComponent(selectedCsv(d,selected,q.value,lang));
   a.download=(lang==="fr"?"saff-2020-respect-":"pses-2020-respect-")+selected+"-"+q.value.toLowerCase()+".csv";
  }
  if(announce||status.textContent){status.lang=l;status.textContent=scopeName(s,i)+(i?" : ":": ")+question.label[i];}
 }
 render(false,true);root.querySelector("[data-gc44-default]").hidden=true;panel.hidden=false;
 scope.addEventListener("change",()=>render(true,false));q.addEventListener("change",()=>render(true,false));
 new MutationObserver(()=>render(false,true)).observe(doc.documentElement,{attributes:true,attributeFilter:["lang"]});
}
if(typeof document!=="undefined")mount(document);
