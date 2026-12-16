const ids=["1090","1113","1091","1093","1095","1097","1099","1101","1103","1105","1107","1109","1111"];
const codes=["Q78","Q79","Q80"];
const langId=l=>l==="fr"?1:0;
export function authority(data){
 if(data?.source!=="GC-0055"||data.period!=="2022-23"||data.scope!=="Federal public service"||
  data.partGit!=="c222e3d5fd5aa88316ae93e1ba2cc97fe3084eca"||Object.keys(data.questions??{}).join()!==codes.join())return false;
 const pair=a=>Array.isArray(a)&&a.length===2&&a.every(s=>typeof s==="string"&&s.length>0);
 return codes.every(k=>{
  const q=data.questions[k];
  return pair(q.label)&&pair(q.wording)&&q.rows?.length===ids.length&&q.rows.every((r,i)=>
   r.length===5&&r[0]===ids[i]&&pair(r.slice(1,3))&&
   Number.isInteger(r[3])&&r[3]>=0&&r[3]<=100&&Number.isInteger(r[4])&&r[4]>0);
 });
}
export function selectedCsv(data,code,locale){
 if(!authority(data)||!codes.includes(code)||!["en","fr"].includes(locale))return null;
 const l=langId(locale),q=data.questions[code];
 const header=l===0?["Source","Survey cycle","Population","Survey question","Employee group","Agreed (%)","Respondents (rounded)"]:
 ["Source","Cycle du sondage","Population","Question du sondage","Groupe de personnel","En accord (%)","Nombre arrondi de répondants"];
 const quote=s=>'"'+String(s).replaceAll('"','""')+'"';
 const vals=q.rows.map(r=>[data.source,data.period,l===0?data.scope:"Fonction publique fédérale",q.wording[l],r[1+l],r[3],r[4]]);
 return "\ufeff"+[header,...vals].map(row=>row.map(quote).join(",")).join("\r\n")+"\r\n";
}
async function run(doc){
 const root=doc.getElementById("gc0055-workplace-health");
 if(!root)return;
 const control=root.querySelector("#gc0055-workplace-controls"),select=control.querySelector("select"),status=control.querySelector("[role=status]");
 const tbl=root.querySelector("#gc0055-workplace-table");
 const trs=new Map(Array.from(tbl.tBodies[0].rows).map(tr=>[tr.dataset.demcode,tr]));
 const download=root.querySelector("#gc0055-workplace-download");
 const anchor=download.querySelector("a");
 let d;
 try{
  const source=new URL("../data/pses-2022-23/disability-workplace-gc0055.json",import.meta.url);
  const res=await fetch(source,{redirect:"error",credentials:"same-origin"});
  if(!res.ok)return;
  const b=await res.arrayBuffer();
  const hex=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
  if(hex!=="447f9f72e28cfdd0cf339262c05c8057986b7a14cff3d2fc44be81e852d49aa5")return;
  d=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b));
  if(!authority(d)||trs.size!==ids.length||ids.some(id=>!trs.has(id)))return;
 }catch{return;}
 const locale=()=>doc.documentElement.lang.toLowerCase().startsWith("fr")?"fr":"en";
 for(const key of codes){
  const option=doc.createElement("option"); option.value=key; select.append(option);
 }
 const write=(parent,l,s)=>{parent.querySelector("."+l).textContent=s;};
 function show(announce){
  const k=select.value,q=d.questions[k];if(!q)return;
  for(const [id,,,p,n] of q.rows){
   const [,percent,base]=trs.get(id).cells;
   percent.dataset.sort=p; base.dataset.sort=n;
   for(const l of ["en","fr"]){
    write(percent,l,p+(l==="fr"?"\u00a0%":"%"));
    write(base,l,new Intl.NumberFormat(l+"-CA").format(n));
   }
  }
  for(const l of ["en","fr"])write(tbl.caption,l,q.wording[langId(l)]);
  const l=locale();
  anchor.href="data:text/csv;charset=utf-8,"+encodeURIComponent(selectedCsv(d,k,l));
  anchor.download=(l==="fr"?"saff-2022-23-handicap-":"pses-2022-23-disability-")+k.toLowerCase()+".csv";
  for(const o of select.options)o.textContent=d.questions[o.value].label[langId(l)];
  if(announce||status.textContent){status.lang=l+"-CA";status.textContent=q.label[langId(l)];}
 }
 select.value=codes[0];
 show(false);
 control.hidden=false;
 download.hidden=false;
 select.addEventListener("change",()=>show(true));
 new MutationObserver(()=>show(false)).observe(doc.documentElement,{attributes:true,attributeFilter:["lang"]});
}
if(typeof document!=="undefined")run(document);
