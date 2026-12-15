(() => {
"use strict";

// Ranges follow the English and Canadian French 2024 PSES questionnaires.
// The branch extract omits question numbers it does not publish and includes
// split follow-up items. Match on the parent number, not the display order.
const THEMES = [
  ["job", 1, 19, "Work and workload", "Travail et charge de travail"],
  ["team", 20, 25, "Work unit and inclusion", "Unité de travail et inclusion"],
  ["supervision", 26, 32, "Immediate supervisor", "Superviseur immédiat"],
  ["leadership", 33, 37, "Senior management", "Haute direction"],
  ["organization", 38, 56, "Organization and career barriers", "Organisation et obstacles à la carrière"],
  ["retention", 57, 57, "Mobility and retention", "Mobilité et maintien en poste"],
  ["harassment", 58, 64, "Harassment", "Harcèlement"],
  ["discrimination", 65, 72, "Discrimination", "Discrimination"],
  ["wellbeing", 73, 83, "Stress and well-being", "Stress et bien-être"],
  ["accommodation", 84, 88, "Duty to accommodate", "Obligation de prendre des mesures d’adaptation"],
  ["compensation", 89, 93, "Pay problems and support", "Problèmes de paye et soutien"],
  ["general", 94, 118, "General information", "Renseignements généraux"],
];
const themeFor = code => {
  const n = Number(/^Q(\d+)/.exec(code)?.[1]);
  return THEMES.find(([,lo,hi]) => n>=lo && n<=hi)?.[0];
};
const LABELS = {
  AGREE:["Affirmative answers (%)","Réponses affirmatives (%)"],
  MOSTPOS:["Most positive answers (%)","Réponses les plus positives (%)"],
  NEUTRAL:["Neutral answers (%)","Réponses neutres (%)"],
  MOSTNEG:["Most negative answers (%)","Réponses les plus négatives (%)"],
  SCORE100:["Average score out of 100","Note moyenne sur 100"],
};
for (let i=1;i<=7;i++) LABELS["ANS"+i]=["Response option "+i+" (%)","Option de réponse "+i+" (%)"];
const isNumber = (v,max) => (typeof v==="number" || typeof v==="string" && v.trim()!=="") && Number.isFinite(Number(v)) && Number(v)>=0 && Number(v)<=max && String(v)!=="9999";
const delta = (a,b) => Math.round((a-b)*100)/100;
function indexRows(raw, meta, org) {
  const fields = Object.fromEntries(meta.schema.map((s,i)=>[s,3+i]));
  if (fields.ANSCOUNT === undefined || !meta.questions.every(q=>themeFor(q.id))) throw Error("Unrecognized branch schema");
  const questionMaps = meta.questions.map(()=>new Map());
  const branches = new Set(org.branches.map(b=>String(b.id)));
  for (const row of raw) {
    if (!Array.isArray(row) || row.length < 3+meta.schema.length || !questionMaps[row[2]] || !meta.demographics[row[1]] || !branches.has(String(row[0]))) throw Error("Unrecognized branch record");
    const key = String(row[0])+"|"+row[1];
    if (questionMaps[row[2]].has(key)) throw Error("Duplicate branch record");
    questionMaps[row[2]].set(key,row);
  }
  return { fields, questionMaps };
}
// H04 gate: the answer count decides the state before any measure is read.
// No row: unavailable. Blank, 9999 or invalid count: suppressed.
// Count of 0: no respondents. Count above 0 with a blank measure: not published.
function result(row,fields,measure) {
  if (!Array.isArray(row)) return { value:null, count:null, status:"unavailable" };
  const n=row[fields.ANSCOUNT], p=row[fields[measure]];
  const count=isNumber(n,Number.MAX_SAFE_INTEGER)?Number(n):null;
  if (count===null) return { value:null, count, status:"suppressed" };
  if (count===0) return { value:null, count, status:"no-responses" };
  if (!isNumber(p,100)) return { value:null, count, status:"not-published" };
  return { value:Number(p), count, status:"published" };
}
function buildPairs(meta) {
  const by = new Map(), rank=x=>Number(/=\s*(\d+)/.exec(x)?.[1]||99);
  meta.demographics.forEach((d,i)=>{
    if (!by.has(d.category)) by.set(d.category,[]);
    by.get(d.category).push(i);
  });
  return Array.from(by.entries()).filter(([,v])=>v.length===2).map(([name,members])=>({name,members:members.sort((a,b)=>rank(meta.demographics[a].code)-rank(meta.demographics[b].code))}));
}
function questionRows(model, org, q, pair, measure, branch="") {
  return org.branches.filter(b=>!branch||String(b.id)===branch).map(b=>{
    const values = pair.members.map(i=>result(model.questionMaps[q].get(String(b.id)+"|"+i),model.fields,measure));
    return {branch:b, values, gap:values.every(v=>v.value!==null)?delta(values[0].value,values[1].value):null};
  });
}
function measuresFor(model, org, q, pair, id, broad=false) {
  const order = /^(Q58|Q65|Q84|Q85|Q86|Q89|Q90)$/.test(id)
    ? ["AGREE","MOSTPOS","MOSTNEG","NEUTRAL","SCORE100"]
    : ["MOSTPOS","AGREE","MOSTNEG","NEUTRAL","SCORE100"];
  const rows = model.questionMaps[q];
  const selected = broad?Array.from(rows.values()):org.branches.flatMap(b=>pair.members.map(i=>rows.get(String(b.id)+"|"+i)));
  return order.concat(Object.keys(LABELS).filter(k=>/^ANS\d/.test(k))).filter(m=>{
    return selected.some(r=>result(r,model.fields,m).value!==null);
  });
}
function themeRows(model,meta,org,pair,theme) {
  return meta.questions.flatMap((q,i)=>{
    if (themeFor(q.id)!==theme) return [];
    const key=measuresFor(model,org,i,pair,q.id)[0];
    const qualified=key?questionRows(model,org,i,pair,key).filter(r=>r.gap!==null && r.values.every(v=>v.count>=20)):[];
    qualified.sort((a,b)=>Math.abs(b.gap)-Math.abs(a.gap)||String(a.branch.id).localeCompare(String(b.branch.id),"en",{numeric:true}));
    return [{q,i,key,eligible:qualified.length,largest:qualified.length>=4?qualified[0]:null}];
  });
}
if (typeof module!=="undefined" && module.exports) {
  module.exports={THEMES,themeFor,indexRows,result,buildPairs,questionRows,measuresFor,themeRows};
  return;
}
const mount = document.getElementById("branch-survey-tool");
if (!mount) return;
const base = new URL("../",document.currentScript.src);
const req = (path, signal) => fetch(new URL(path,base),{signal}).then(r=>{if(!r.ok) throw Error("Source unavailable");return r;});
const fr = () => document.documentElement.lang.toLowerCase().startsWith("fr");
const t = (a,b) => fr()?b:a;
const localized = x => t(x.en,x.fr);
const num = x => new Intl.NumberFormat(t("en-CA","fr-CA"),{maximumFractionDigits:2}).format(x);
const GROUP_LABELS = {
  "DIID = 1":["Indigenous employees","Employés autochtones"],
  "DIID = 2":["Non-Indigenous employees","Employés non autochtones"],
  "DGDR_B = 1":["Women","Femmes"],
  "DGDR_B = 2":["Employees who are not women","Employés qui ne sont pas des femmes"],
  "Q114A = 1":["Black employees","Employés noirs"],
  "Q114A = 2":["Employees who are not Black","Employés qui ne sont pas noirs"],
  "DRACE = 1":["Racialized employees","Employés racisés"],
  "DRACE = 2":["Non-racialized employees","Employés non racisés"],
  "DDSB = 1":["Employees with disabilities","Employés en situation de handicap"],
  "DDSB = 2":["Employees without disabilities","Employés sans handicap"],
};
const PAIR_LABELS = {
  Indigenous:["Indigenous / non-Indigenous","Autochtones / non autochtones"],
  Black:["Black / not Black","Noirs / non noirs"],
  Racialized:["Racialized / non-racialized","Racisés / non racisés"],
  "Persons with disability":["With / without a disability","Avec / sans handicap"],
  "2SLBGTQIA+":["2SLGBTQIA+ / not 2SLGBTQIA+","2ELGBTQIA+ / non 2ELGBTQIA+"],
  Woman:["Women / employees who are not women","Femmes / autres employés"],
  Executives:["Executives / non-executives","Cadres / non-cadres"],
  "Middle Managers":["Middle managers / other employees","Gestionnaires intermédiaires / autres"],
  "First official language":["English / French first official language","Première langue officielle : anglais / français"],
};
const make = (tag, txt) => {const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
const orderQuestions = (a,b) => meta.questions[a].id.localeCompare(meta.questions[b].id,"en",{numeric:true});
const choice = (value,label) => {const o=make("option",label);o.value=String(value);return o;};
let index,meta,pairs,model,abort,cachedSlug="",state={org:"",mode:"question",theme:"all",q:0,pair:"Racialized",measure:"",branch:""};
const regions={controls:make("div"), status:make("p"), output:make("div")};
regions.controls.className="branch-survey-controls";regions.status.setAttribute("role","status");
mount.append(regions.controls,regions.status,regions.output);
const params = new URL(location.href).searchParams;
const surveyLink=document.getElementById("branch-survey-questionnaire");
const surveyHref=surveyLink?.getAttribute("href");
function setStatus(s){regions.status.textContent=s;}
function selector(key,label,options,current,onChange){
  const wrap=make("div"), l=make("label",label), s=make("select");
  l.htmlFor=s.id="branch-survey-"+key;
  s.append(...options);s.value=String(current);
  s.onchange=()=>onChange(s.value);
  wrap.append(l,s);regions.controls.append(wrap);
}
function draw(restore){
  if(surveyLink)surveyLink.href=t(surveyHref,surveyLink.dataset.hrefFr);
  if(!meta||!index)return;
  const org=index[state.org], pair=pairs.find(p=>p.name===state.pair)||pairs[0];
  regions.controls.replaceChildren();regions.output.replaceChildren();
  selector("org",t("Department or agency","Ministère ou organisme"),Object.entries(index)
    .sort((a,b)=>localized(a[1]).localeCompare(localized(b[1]),t("en-CA","fr-CA")))
    .map(([k,v])=>choice(k,localized(v))),state.org,v=>{state.org=v;state.branch="";state.measure="";loadOrg("org");});
  const groupName = i => {
    const d=meta.demographics[i];
    return GROUP_LABELS[d.code]?t(...GROUP_LABELS[d.code]):localized(d).trim();
  };
  selector("pair",t("Employee groups to compare","Groupes d’employés à comparer"),pairs.map(p=>choice(p.name,PAIR_LABELS[p.name]?t(...PAIR_LABELS[p.name]):p.members.map(groupName).join(" / "))),state.pair,v=>{state.pair=v;state.measure="";draw("pair");});
  selector("mode",t("View","Vue"),[choice("question",t("By question","Par question")),choice("theme",t("By theme","Par thème"))],state.mode,v=>{state.mode=v;if(v==="theme"&&state.theme==="all")state.theme=themeFor(meta.questions[state.q].id);draw("mode");});
  const optTheme=THEMES.filter(([key])=>meta.questions.some(q=>themeFor(q.id)===key)).map(([key,,,en,ff])=>choice(key,t(en,ff)));
  if(state.mode==="question")optTheme.unshift(choice("all",t("All themes","Tous les thèmes")));
  selector("theme",t("Theme","Thème"),optTheme,state.theme,v=>{state.theme=v;state.measure="";draw("theme");});
  const qs=meta.questions.map((_,i)=>i).sort(orderQuestions).filter(i=>state.theme==="all"||themeFor(meta.questions[i].id)===state.theme);
  if (state.mode==="question") {
    if(!qs.includes(state.q)){state.q=qs[0];state.measure="";}
    selector("question",t("Survey question","Question du sondage"),qs.map(i=>choice(i,localized(meta.questions[i]))),state.q,v=>{state.q=Number(v);state.measure="";draw("question");});
    selector("branch",t("Branch or unit","Direction ou unité"),[choice("",t("All listed branches","Toutes les directions répertoriées")),...org.branches.map(x=>choice(x.id,localized(x)))],state.branch,v=>{state.branch=v;draw("branch");});
  }
  if(!model||cachedSlug!==state.org){if(restore)document.getElementById("branch-survey-"+restore)?.focus();return;}
  setStatus(t("Branch results loaded for "+localized(org)+".","Résultats par direction chargés pour "+localized(org)+"."));
  const note=make("p");
  const stateText=v=>({
    "no-responses":t("0 respondents • Not applicable","0 répondant • Sans objet"),
    suppressed:t("Suppressed","Supprimé"),
    unavailable:t("Unavailable","Indisponible"),
  })[v.status]||t("Not published","Non publié");
  const showValue=v=>({text:v.status==="published"?num(v.value):stateText(v),state:v.status});
  const showCount=v=>({text:v.count===null?stateText(v):num(v.count),state:v.status});
  const statusLabel=v=>v.status==="published"?t("Published","Publié"):stateText(v);
  const names=pair.members.map(groupName);
  if(state.mode==="question"){
    const q=meta.questions[state.q];
    const avail=measuresFor(model,org,state.q,pair,q.id);
    const measures=avail.length?avail:measuresFor(model,org,state.q,pair,q.id,true);
    if(!measures.includes(state.measure))state.measure=measures[0]||"";
    if(measures.length)selector("measure",t("Published measure","Mesure publiée"),measures.map(k=>choice(k,t(...LABELS[k]))),state.measure,v=>{state.measure=v;draw("measure");});
    const rows=questionRows(model,org,state.q,pair,state.measure,state.branch);
    note.textContent=t(
      "Each row is one branch. The gap is the first group’s result minus the second group’s. Positive or negative does not always mean better or worse. Suppressed means the publisher withheld the result to protect privacy. 0 respondents means no one in the group answered, so no result applies. Neither is a zero result.",
      "Chaque ligne correspond à une direction. L’écart correspond au résultat du premier groupe moins celui du second. Un écart positif ou négatif n’indique pas toujours un meilleur ou un moins bon résultat. Supprimé signifie que la source a retenu le résultat pour protéger la confidentialité. 0 répondant signifie que personne du groupe n’a répondu; aucun résultat ne s’applique. Aucun des deux n’est un résultat de zéro.");
    regions.output.append(note);
    if(/^ANS\d/.test(state.measure)) regions.output.append(make("p",t("The branch file identifies these answers by option number only. No response wording has been inferred.","Le fichier par direction identifie ces réponses par leur numéro d’option seulement. Aucun libellé de réponse n’a été déduit.")));
    if(!rows.some(r=>r.values.some(v=>v.value!==null)))regions.output.append(make("p",t("No published comparable results for this selection. Try another question or employee group.","Aucun résultat comparable publié pour cette sélection. Essayez une autre question ou un autre groupe d’employés.")));
    const headers=[t("Branch","Direction"),names[0],t("Responses","Réponses"),names[1],t("Responses","Réponses"),state.measure==="SCORE100"?t("Gap (score points)","Écart (points de note)"):t("Gap (percentage points)","Écart (points de pourcentage)")];
    const printed=rows.map(r=>[localized(r.branch),showValue(r.values[0]),showCount(r.values[0]),showValue(r.values[1]),showCount(r.values[1]),r.gap===null?{text:t("Unavailable","Indisponible"),state:"unavailable"}:num(r.gap)]);
    setStatus(t(rows.length+" branch rows shown.","Nombre de directions affichées : "+rows.length+"."));
    const raw=rows.map(r=>[localized(org),2024,q.id,localized(q),state.measure?t(...LABELS[state.measure]):"",localized(r.branch),...r.values.flatMap((v,i)=>[names[i],v.value??"",v.count??"",statusLabel(v)]),r.gap??""]);
    download("branch-"+state.org+"-"+q.id, [t("Organization","Organisme"),t("Survey year","Année du sondage"),t("Question code","Code de question"),t("Question","Question"),t("Measure","Mesure"),t("Branch","Direction"),t("First group","Premier groupe"),t("First group value","Valeur du premier groupe"),t("First group responses","Réponses du premier groupe"),t("First group status","État du premier groupe"),t("Second group","Second groupe"),t("Second group value","Valeur du second groupe"),t("Second group responses","Réponses du second groupe"),t("Second group status","État du second groupe"),t("Gap, first minus second","Écart, premier moins second")],raw);
    outputTable(localized(q)+(state.measure?" ("+t(...LABELS[state.measure])+")":""),headers,printed);
  } else {
    const rows=themeRows(model,meta,org,pair,state.theme).sort((a,b)=>orderQuestions(a.i,b.i));
    note.textContent=t(
      "This assessment shows the largest observed gap for each question, not one score for the whole theme. It uses one published measure per question and shows a gap only when at least four branches have results and at least 20 responses in each group. It covers all branches in the selected organization. Differences are descriptive, not tests of significance or causes.",
      "Cette évaluation présente le plus grand écart observé pour chaque question, sans calculer de note globale pour le thème. Elle utilise une mesure publiée par question et affiche un écart seulement si au moins quatre directions ont des résultats et au moins 20 réponses dans chaque groupe. Elle couvre toutes les directions de l’organisme choisi. Les écarts sont descriptifs et ne constituent ni des tests de signification ni des preuves de causalité.");
    regions.output.append(note);
    const heads=[t("Question","Question"),t("Measure","Mesure"),t("Branches meeting the rule","Directions qui répondent au critère"),t("Branch with largest gap","Direction ayant le plus grand écart"),names[0],names[1],t("Gap, first minus second","Écart, premier moins second")];
    const line=(r,fmt)=>[localized(r.q),r.key?t(...LABELS[r.key]):t("Not published","Non publié"),r.eligible,r.largest?localized(r.largest.branch):"",r.largest?fmt(r.largest.values[0].value):"",r.largest?fmt(r.largest.values[1].value):"",r.largest?fmt(r.largest.gap)+(r.key==="SCORE100"?t(" score points"," points de note"):t(" pp"," points de pourcentage")):t("Not enough comparable branches","Nombre insuffisant de directions comparables")];
    const comparable=rows.filter(r=>r.largest).length;
    setStatus(t(comparable+" of "+rows.length+" questions have enough comparable branches.",comparable+" questions sur "+rows.length+" comptent assez de directions comparables."));
    download("branch-"+state.org+"-"+state.theme,[t("Organization","Organisme"),t("Survey year","Année du sondage"),t("Question code","Code de question"),...heads,t("Gap unit","Unité de l’écart"),t("First group responses","Réponses du premier groupe"),t("Second group responses","Réponses du second groupe")],rows.map(r=>[localized(org),2024,r.q.id,...line(r,v=>v).slice(0,6),r.largest?.gap??"",r.largest?(r.key==="SCORE100"?t("Score points","Points de note"):t("Percentage points","Points de pourcentage")):"",...(r.largest?r.largest.values.map(v=>v.count):["",""])]));
    outputTable(t("Question-by-question assessment","Évaluation par question"),heads,rows.map(r=>line(r,num)));
  }
  const source=make("p"), a=make("a",t("Download the original branch extract (JSON.GZ)","Télécharger l’extrait original par direction (JSON.GZ)"));
  a.href=new URL("data/pses-2024-branches/"+org.id+".json.gz",base);a.download="";
  source.append(a);regions.output.append(source);
  if(restore)document.getElementById("branch-survey-"+restore)?.focus();
}
function outputTable(caption, headers, rows){
  const wrap=make("div"), table=make("table"), cap=make("caption",caption), head=make("thead"), tr=make("tr"), body=make("tbody");
  cap.className="branch-survey-caption";wrap.className="table-scroll";wrap.tabIndex=0;wrap.setAttribute("role","region");wrap.setAttribute("aria-label",caption);
  table.className="branch-survey-table";
  for(const h of headers){const th=make("th",h);th.scope="col";tr.append(th);}
  head.append(tr);table.append(cap,head,body);
  for(const row of rows){
    const r=make("tr");
    for(let i=0;i<row.length;i++){
      const x=row[i], cell=make(i?"td":"th",x&&typeof x==="object"?x.text:x);
      if(x&&typeof x==="object"&&x.state)cell.dataset.state=x.state;
      if(i)cell.dataset.label=headers[i];else cell.scope="row";r.append(cell);
    }
    body.append(r);
  }
  wrap.append(table);regions.output.append(wrap);
}
function download(name,headers,rows){
  const b=make("button",t("Download this view (CSV)","Télécharger cette vue (CSV)"));
  b.type="button";b.className="gcw-btn";
  b.onclick=()=>{
    const quote=v=>{const x=String(v??"");return '"'+((typeof v==="string"&&/^[=+@\-\t\r]/.test(x))?"'"+x:x).replaceAll('"','""')+'"';};
    const csv="\ufeff"+[headers,...rows].map(r=>r.map(quote).join(",")).join("\r\n")+"\r\n";
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=make("a");
    a.href=url;a.download=name+"-"+t("en","fr")+".csv";document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  };
  regions.output.append(b);
}
async function loadOrg(restore){
  if(model&&cachedSlug===state.org){draw(restore);return;}
  abort?.abort();const controller=new AbortController();abort=controller;
  const org=index[state.org];model=null;draw(restore);
  setStatus(t("Loading branch results…","Chargement des résultats par direction…"));
  try{
    const res=await req("data/pses-2024-branches/"+org.id+".json.gz",controller.signal);
    const bytes=new Uint8Array(await res.arrayBuffer());
    const gz=bytes[0]===31&&bytes[1]===139;
    const raw=gz?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).json():JSON.parse(new TextDecoder().decode(bytes));
    if(controller.signal.aborted)return;
    model=indexRows(raw,meta,org);cachedSlug=state.org;draw(document.activeElement?.id?.replace("branch-survey-",""));
  }catch(e){
    if(controller.signal.aborted)return;
    setStatus(t("Published branch data could not be loaded. No results were estimated.","Impossible de charger les données publiées par direction. Aucun résultat n’a été estimé."));
    fallback(()=>loadOrg("org"));
  }
}
function fallback(retry) {
  const b=make("button",t("Try again","Réessayer"));b.type="button";b.className="gcw-btn";b.onclick=()=>{b.remove();retry();};regions.output.append(b);
}
async function init(){
  setStatus(t("Loading the published survey questions…","Chargement des questions publiées du sondage…"));
  try{
    [index,meta]=await Promise.all([req("assets/department-branch-index.json").then(r=>r.json()),req("assets/department-branch-definitions.json").then(r=>r.json())]);
    pairs=buildPairs(meta);
    state.org=Object.hasOwn(index,params.get("org"))?params.get("org"):Object.hasOwn(index,"isc")?"isc":Object.keys(index)[0];
    state.q=Math.max(0,meta.questions.findIndex(q=>q.id==="Q58"));loadOrg();
  }catch(e){setStatus(t("The survey index could not be loaded.","Impossible de charger l’index du sondage."));fallback(init);}
}
new MutationObserver(()=>draw(document.activeElement?.id?.replace("branch-survey-",""))).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
init();
})();
