
export const SOURCE="../data/register-gaps-2026-11/u-a6c880dd4b05d0eb/population-of-the-federal-public-service-by-sex-and-executive-level-march-2026.csv.gz";
const gzipHash="f65980011853eaef007c555d8edf131c8a5022af7013e5ab6e2426cc19a05e5e";
const rawHash="6dfb6555ae58e5f98521bfe0ec00948dbee87ba4352d8246c2e45e711d1da1ea";
const universes=["Federal public service","Core public administration","Separate agencies"];
const levels=["EX-01","EX-02","EX-03","EX-04","EX-05","Subtotal"];
const years=Array.from({length:17},(_,i)=>String(2010+i));
const fail=()=>{throw Error("Unexpected GC-0350 source or scope");};
async function digest(b){
 if(!globalThis.crypto?.subtle)fail();
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),n=>n.toString(16).padStart(2,"0")).join("");
}
function parse(s){
 let rows=[],r=[],v="",q=0;
 const col=()=>{r.push(v);v="";q=0;};
 const row=()=>{col();rows.push(r);r=[];};
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(q===1){
   if(c!=='"')v+=c;
   else if(s[i+1]==='"'){v+='"';i++;}
   else q=2;
  }else if(c===",")col();
  else if(c==="\n"||c==="\r"){if(c==="\r"&&s[i+1]==="\n")i++;row();}
  else if(q===2)fail();
  else if(c==='"'){if(v)fail();q=1;}
  else v+=c;
 }
 if(q===1)fail();
 if(r.length||v||q)row();
 return rows;
}
export async function womenExecutiveHistory(bytes){
 let b=bytes;
 if(b.byteLength===2748&&await digest(b)===gzipHash){
  if(typeof DecompressionStream!=="function")fail();
  b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
 }
 if(b.byteLength!==8094||await digest(b)!==rawHash)fail();
 const cells=parse(new TextDecoder("utf-8",{fatal:true}).decode(b));
 if(cells.length!==68||cells.shift().join(",")!==["Universe","Sex","Executive","Executive level",...years].join(","))fail();
 const seen=new Map();
 for(const r of cells){
  if(r.length!==21)fail();
  if(r[1]!=="Women"||r[2]!=="Executives")continue;
  const [universe,,,level,...counts]=r;
  const k=universe+"\0"+level;
  if(seen.has(k)||!universes.includes(universe)||!levels.includes(level)||counts.some(s=>!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s))))fail();
  seen.set(k,counts.map(Number));
 }
 if(seen.size!==18)fail();
 return Object.freeze({
  years:()=>years.slice(),universes:()=>universes.slice(),
  select:(year,scope)=>{
   const i=years.indexOf(year);
   if(i<0||!universes.includes(scope))return null;
   return levels.map(level=>({level,headcount:seen.get(scope+"\0"+level)[i]}));
  }
 });
}
let pending;
export function loadWomenExecutives(){
 pending??=(async()=>{
  const res=await fetch(new URL(SOURCE,import.meta.url),{redirect:"error",credentials:"same-origin"});
  if(!res.ok)fail();
  return womenExecutiveHistory(await res.arrayBuffer());
 })().catch(e=>{pending=undefined;throw e;});
 return pending;
}

const frUniverse=["Fonction publique fédérale","Administration publique centrale","Organismes distincts"];
const heading={
 en:["Year","Part of the public service","Executive level","Women","All executive levels"],
 fr:["Année","Partie de la fonction publique","Niveau de cadres supérieurs","Femmes","Tous les niveaux de cadres supérieurs"]
};
const unavailable={
 en:"Historical filters are unavailable. The March 2026 federal figures are still shown below.",
 fr:"Les filtres historiques ne sont pas disponibles. Les chiffres fédéraux de mars 2026 sont toujours affichés ci-dessous."
};
function localizedUniverse(scope,lang){return lang==="fr"?frUniverse[universes.indexOf(scope)]:scope;}
export function selectedCsv(year,scope,rows,lang){
 const titles=heading[lang];
 const values=[titles.slice(0,4),...rows.map(({level,headcount})=>[
  year,localizedUniverse(scope,lang),level==="Subtotal"?titles[4]:level,headcount
 ])];
 const downloads=globalThis.GCEDownloads;
 if(downloads)return downloads.csvText(values);
 const q=v=>'"'+String(v).replaceAll('"','""')+'"';
 return "\ufeff"+values.map(r=>r.map(q).join(",")).join("\r\n")+"\r\n";
}
async function mount(doc){
 const root=doc.getElementById("women-gc0350-2026");
 const controls=root?.querySelector("#women-gc0350-controls");
 const tbl=root?.querySelector("#women-gc0350-table");
 const year=controls?.querySelector("#women-gc0350-year"),scope=controls?.querySelector("#women-gc0350-universe");
 const status=controls?.querySelector("#women-gc0350-status");
 if(!root||!tbl||!year||!scope||!status)return;
 const trs=Array.from(tbl.tBodies[0]?.rows??[]);
 const cells=new Map(trs.map(tr=>{
  const label=tr.querySelector("th .en")?.textContent;
  return [label===heading.en[4]?"Subtotal":label,tr.cells[1]];
 }));
 const refs=Object.fromEntries(["en","fr"].map(lang=>[
  lang,{caption:tbl.caption?.querySelector("."+lang),
  note:root.querySelector("#women-gc0350-note ."+lang), download:root.querySelector(".dl a."+lang)}
 ]));
 if(cells.size!==levels.length||levels.some(l=>!cells.get(l)?.querySelector(".en")||!cells.get(l)?.querySelector(".fr"))||
  Object.values(refs).some(x=>!x.caption||!x.note||!x.download))return;
 const originals=Object.fromEntries(Object.entries(refs).map(([lang,x])=>[lang,{
  caption:x.caption.textContent,note:x.note.textContent,href:x.download.getAttribute("href"),
  filename:x.download.getAttribute("download")
 }]));
 const locale=()=>doc.documentElement.lang.toLowerCase().startsWith("fr")?"fr":"en";
 const downloadStatus=doc.createElement("p");
 downloadStatus.className="status";
 downloadStatus.setAttribute("role","status");
 downloadStatus.setAttribute("aria-live","polite");
 refs.en.download.parentNode.after(downloadStatus);
 let current=null;
 const option=(select,value,label)=>{
  const node=doc.createElement("option");node.value=value;node.textContent=label;select.append(node);
 };
 let reader;
 try{
  reader=await loadWomenExecutives();
 }catch{
  const p=doc.createElement("p");p.className="tnote";
  for(const lang of ["en","fr"]){
   const s=doc.createElement("span");s.className=lang;s.lang=lang+"-CA";s.textContent=unavailable[lang];p.append(s);
  }
  controls.after(p);
  return;
 }
 for(const y of reader.years().reverse())option(year,y,y);
 for(const u of reader.universes())option(scope,u,localizedUniverse(u,locale()));
 function render(announce){
  const y=year.value,u=scope.value,rows=reader.select(y,u);
  if(!rows)return;
  for(const {level,headcount} of rows){
   const td=cells.get(level);td.dataset.sort=String(headcount);
   for(const l of ["en","fr"])td.querySelector("."+l).textContent=new Intl.NumberFormat(l+"-CA").format(headcount);
  }
  const isDefault=y==="2026"&&u===universes[0];
  for(const l of ["en","fr"]){
   const pretty=localizedUniverse(u,l),r=refs[l],o=originals[l];
   r.caption.textContent=isDefault?o.caption:(l==="en"
    ? "Women executives: "+pretty+", March "+y
    : "Femmes cadres : "+pretty+", mars "+y);
   r.note.textContent=isDefault?o.note:(l==="en"
    ? "Treasury Board pay-system counts as of March 31, "+y+". Some separate agencies are not included. The federal public service figures already include the core public administration and the separate agencies covered by the source. Do not add them together. The 2025 employment equity table above covers a different population."
    : "Chiffres du système de paye du Conseil du Trésor au 31 mars "+y+". Certains organismes distincts ne sont pas inclus. Les chiffres de la fonction publique fédérale comprennent déjà l’administration publique centrale et les organismes distincts couverts par la source. Il ne faut pas les additionner. Le tableau sur l’équité en matière d’emploi de 2025 ci-dessus couvre une autre population.");
   const downloads=globalThis.GCEDownloads;
   r.download.setAttribute("href",isDefault?o.href:"data:text/csv;charset=utf-8,"+encodeURIComponent(selectedCsv(y,u,rows,l)));
   r.download.setAttribute("download",isDefault?o.filename:downloads?downloads.filename({
    title:r.caption.textContent,
    scope:l==="en"?"selected table":"tableau sélectionné",
    lang:l
   }):(l==="en"?"women-executives-":"femmes-cadres-")+["fps","cpa","sa"][universes.indexOf(u)]+"-"+y+".csv");
   r.download.setAttribute("aria-label",(l==="en"?"Download this table (CSV): ":"Télécharger ce tableau (CSV) : ")+r.caption.textContent);
  }
  current={year:y,scope:u,rows,isDefault};
  if(announce){const l=locale();status.lang=l+"-CA";status.textContent=refs[l].caption.textContent;}
 }
 year.value="2026";scope.value=universes[0];
 controls.classList.add("filters");
 controls.hidden=false;
 for(const input of [year,scope])input.addEventListener("change",()=>render(true));
 for(const l of ["en","fr"])refs[l].download.addEventListener("click",event=>{
  const downloads=globalThis.GCEDownloads;
  downloadStatus.lang=l+"-CA";
  if(!current||current.isDefault||!downloads){
   if(downloads)downloadStatus.textContent=downloads.statusText("downloadStarted",l);
   return;
  }
  event.preventDefault();
  const name=downloads.filename({
   title:refs[l].caption.textContent,
   scope:l==="en"?"selected table":"tableau sélectionné",
   lang:l
  });
  const started=downloads.downloadText(
   name,selectedCsv(current.year,current.scope,current.rows,l),"text/csv;charset=utf-8");
  downloadStatus.textContent=started
   ?downloads.statusText("downloadStarted",l)+" "+(l==="en"
    ?"Selected year and part of the public service exported."
    :"Année et partie de la fonction publique sélectionnées exportées.")
   :downloads.statusText("downloadFailed",l);
 });
 new MutationObserver(()=>{
  const l=locale();
  for(const o of scope.options)o.textContent=localizedUniverse(o.value,l);
  if(status.textContent){status.lang=l+"-CA";status.textContent=refs[l].caption.textContent;}
  downloadStatus.textContent="";
 }).observe(doc.documentElement,{attributes:true,attributeFilter:["lang"]});
}
if(typeof document!=="undefined")mount(document);
