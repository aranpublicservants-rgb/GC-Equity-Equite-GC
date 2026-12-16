// GC-0081, current published first-official-language CSV. Reader data core only.
export const FOLDV_PATH="../data/wave8-pses-data-2026-12/pses-2024-official-languages-foldv-by-department.csv";
const SHA="a3cf6e6871d358da9bb61c889cde99c1d74f8213e18578d0d30f223faa716c86", SIZE=2783830;
const HEAD="survey_year,level1_id,organization_en,organization_fr,demcode,language_region_en,language_region_fr,question,question_en,question_fr,measure_en,measure_fr,result_pct,responses,register_id";
const GROUPS=new Set(["3001","3002","3003","3004","3006","3021"]);
const QUESTIONS=new Set(["Q77","Q81"]);
const fail=()=>{throw new Error("GC-0081 failed data checks");};

function csvRows(input){
  const rows=[];let row=[],cell="",state=0; // 0 regular, 1 quoted, 2 closed quote.
  function col(){row.push(cell);cell="";state=0;}
  function line(){col();if(row.length!==1||row[0]!=="")rows.push(row);row=[];}
  for(let i=0;i<input.length;i++){
    const c=input[i];
    if(state===1){
      if(c!=='"')cell+=c;
      else if(input[i+1]==='"'){cell+='"';i++;}
      else state=2;
    }else if(c===','){col();}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&input[i+1]==='\n')i++;line();}
    else if(state===2)fail();
    else if(c==='"'){if(cell)fail();state=1;}
    else cell+=c;
  }
  if(state===1)fail();
  if(row.length||cell||state)line();
  return rows;
}
const integer=s=>/^(0|[1-9][0-9]*)$/.test(s)&&Number.isSafeInteger(Number(s));
const fileFormat=(items)=>"\uFEFF"+items.map(row=>row.map(x=>{
  const s=String(x);const safe=/^[\t\r\n ]*[=+\-@]|^[\t\r\n]/.test(s)?"'"+s:s;
  return '"'+safe.replaceAll('"','""')+'"';
}).join(",")).join("\r\n")+"\r\n";

export async function validateFoldv(bytes){
  if(bytes.byteLength!==SIZE||!globalThis.crypto?.subtle)fail();
  const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  if(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("")!==SHA)fail();
  const raw=csvRows(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  if(raw.length!==5909||raw.shift().join(",")!==HEAD)fail();
  const orgs=new Map(),keySet=new Set(),questions=new Map();
  let considered=0,numbers=0,zero=0;
  for(const row of raw){
    const [year,id,en,fr,code,groupEN,groupFR,q,qEN,qFR,mEN,mFR,pct,count,source]=row;
    const key=[id,q,code].join("/");
    if(row.length!==15||year!=="2024"||source!=="GC-0081"||!/^\d{2}$/.test(id)||
       !GROUPS.has(code)||!/^Q\d+$/.test(q)||keySet.has(key)||![en,fr,groupEN,groupFR,qEN,qFR,mEN,mFR].every(Boolean))fail();
    keySet.add(key);
    if(!QUESTIONS.has(q)||id==="00")continue; // Existing federal reader is authoritative and untouched.
    if((pct==="")!==(count==="")||(pct!==""&&(!integer(pct)||Number(pct)>100||!integer(count)||Number(count)===0)))fail();
    considered++;
    if(pct!=="")numbers++;
    if(pct==="0"){
      if(id!=="32"||q!=="Q77"||code!=="3006"||count!=="10")fail();
      zero++;
    }
    const labels=[qEN,qFR,mEN,mFR];
    if(questions.has(q)&&JSON.stringify(questions.get(q))!==JSON.stringify(labels))fail();
    questions.set(q,labels);
    const org=orgs.get(id)||{id,en,fr,results:new Map()};
    if(org.en!==en||org.fr!==fr)fail();
    if(!org.results.has(q))org.results.set(q,[]);
    org.results.get(q).push(row);
    orgs.set(id,org);
  }
  if(orgs.size!==70||questions.size!==2||considered!==832||numbers!==748||zero!==1)fail();
  for(const {results} of orgs.values()){
    const keys=q=>results.get(q)?.map(r=>r[4]).sort().join(",");
    if(!keys("Q77")||keys("Q77")!==keys("Q81"))fail();
  }
  return {
    organizations:()=>[...orgs.values()].map(({id,en,fr})=>({id,en,fr})),
    results:(id,q)=>{
      if(!QUESTIONS.has(q)||!orgs.has(id))return null;
      return orgs.get(id).results.get(q).map(r=>r.slice());
    },
    export:(id,q,lang)=>{
      if(!QUESTIONS.has(q)||!orgs.has(id)||!["en","fr"].includes(lang))return null;
      const status=lang==="fr"?"statut":"status",unavailable=lang==="fr"?"Non publié":"Not published";
      return fileFormat([[...HEAD.split(","),status],...orgs.get(id).results.get(q).map(r=>[...r,r[12]===""?unavailable:""])]);
    }
  };
}
let pending;
export function loadFoldv(){
  pending??=(async()=>{
    const url=new URL(FOLDV_PATH,import.meta.url);
    const response=await fetch(url,{credentials:"same-origin",redirect:"error"});
    if(!response.ok)fail();
    return validateFoldv(await response.arrayBuffer());
  })().catch(error=>{pending=undefined;throw error;});
  return pending;
}
