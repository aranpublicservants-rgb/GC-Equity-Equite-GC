
const SUMMARY="../data/wave16-pses-history-2026-12/wave16p22-summary.json";
const SHA="bc5dfbae8797f49946abf567b98b0dc1ebb614d88014bdada2b99fcacf74fc8f";
const SIZE=2829013, ID="pses_departments_2018_2022";
export const QUESTIONS_BY_THEME=Object.freeze({
 respect:Object.freeze(["Q21","Q40","Q46","Q47","Q52"]),
 career:Object.freeze(["Q42","Q44"]),
 harassmentDiscrimination:Object.freeze(["Q57","Q62","Q63","Q64","Q69","Q70"]),
 mentalHealth:Object.freeze(["Q72p","Q75","Q80"])
});
const allowed=new Set(Object.values(QUESTIONS_BY_THEME).flat());
const noNeutral=new Set(["Q57","Q64"]);
const fail=()=>{throw new Error("GC-0052 2018 protected overview unavailable");};
const number=x=>Number.isSafeInteger(x)&&x>=0;
const label=x=>Array.isArray(x)&&x.length===2&&x.every(s=>typeof s==="string"&&s.trim());
const question=r=>r[2][0].split(".")[0];
const identity=r=>r[0][0]; // an exact publisher label in this edition, never a website alias.

export async function verified2018(bytes){
 if(bytes.byteLength!==SIZE||!globalThis.crypto?.subtle)fail();
 const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);
 if(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("")!==SHA)fail();
 const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
 const view=data.views?.[ID];
 if(data.wave!=="wave16p22"||view?.sourceIds?.length!==1||view.sourceIds[0]!=="GC-0052"||
  !view.csvPath?.endsWith("subset-1-2022_2023-pses-open-dataset-with-labels_sous-ensemble-1-ensemble-de-donnees-ouvertes-du.csv.gz")||
  view.rows?.length!==7598)fail();
 const questions=new Map(), organizations=new Map(), rows=new Map(), byQuestion=new Map();
 let neutralNA=0;
 for(const r of view.rows){
  if(r[1]!=="2018")continue;
  if(!label(r[0])||!label(r[2])||r.length!==7)fail();
  const q=question(r);
  if(!allowed.has(q))continue;
  const org=identity(r),key=JSON.stringify([org,q]);
  if((r[2][1].split(".")[0]!==q)||rows.has(key)||!number(r[6])||r[6]===0||
     !number(r[3])||!number(r[5])||r[3]>100||r[5]>100||
     (noNeutral.has(q)?r[4]!==null:!number(r[4])||r[4]>100))fail();
  if(organizations.has(org)&&organizations.get(org)[1]!==r[0][1])fail();
  if(questions.has(q)&&!questions.get(q).every((w,i)=>w===r[2][i]))fail();
  if(r[4]===null)neutralNA++;
  organizations.set(org,r[0]); questions.set(q,r[2]); rows.set(key,r);
  if(!byQuestion.has(q))byQuestion.set(q,[]);
  byQuestion.get(q).push(r);
 }
 if(organizations.size!==66||questions.size!==16||rows.size!==1055||neutralNA!==131)fail();
 if(!organizations.has("Public Service")||!byQuestion.get("Q64")||byQuestion.get("Q64").length!==65)fail();
 // FCAC exists as its original publisher scope; the fully suppressed row is not reconstructed.
 if(rows.has(JSON.stringify(["Financial Consumer Agency of Canada","Q64"])))fail();
 return Object.freeze({
  questions:()=>Object.fromEntries([...questions].map(([k,v])=>[k,v.slice()])),
  employers:()=>[...organizations].filter(([k])=>k!=="Public Service").map(([,v])=>v.slice()),
  scoped:(q,o)=>{
   if(!allowed.has(q)||!organizations.has(o))return null;
   const a=rows.get(JSON.stringify([o,q]));
   return a?structuredClone(a):null;
  },
  compareNamed:(q)=>allowed.has(q)?byQuestion.get(q).filter(r=>identity(r)!=="Public Service").map(r=>structuredClone(r)):null,
  neutralNotApplicable:q=>noNeutral.has(q),
  originalPath:view.csvPath,
  officialPublisher:view.sourceUrl
 });
}
let pending;
export function load2018(){
 pending??=(async()=>{
  const res=await fetch(new URL(SUMMARY,import.meta.url),{credentials:"same-origin",redirect:"error"});
  if(!res.ok)fail();
  return verified2018(await res.arrayBuffer());
 })().catch(e=>{pending=undefined;throw e;});
 return pending;
}