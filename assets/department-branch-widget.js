/* Shared PSES branch results, for every department profile. No inferred or combined values.
   Results load when the section comes into view and open on a default comparison: question 65
   for racialized and non-racialized employees, falling back to the first group pair with
   published values. A percentage shows only when the row's answer count (ANSCOUNT) is published and
   is not 0. Rows with no published count show as Suppressed; rows with a count of 0 show as
   0 respondents • Not applicable. Neither is shown as a percentage, plotted or used in a gap. */
(()=>{
"use strict";
const script=document.currentScript, base=new URL("../",script.src);
const slug=location.pathname.replace(base.pathname,"").replace(/\/index\.html$|\/$/g,"");
const fr=()=>document.documentElement.lang.toLowerCase().startsWith("fr");
const t=(a,b)=>fr()?b:a;
const get=p=>fetch(new URL(p,base)).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()});
const el=(tag,txt)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e};
const root=el("div");root.id="branch-results";root.style.cssText="padding:1rem;border:1px solid currentColor;border-radius:.5rem;margin:1rem 0;scroll-margin-top:5rem;max-width:100%;box-sizing:border-box";
/* Questions listed first, in numeric order: the same key set the organization view uses. */
const KEY_QUESTIONS=["Q12","Q24","Q42","Q43","Q45","Q47","Q49","Q52","Q53","Q58","Q63","Q65","Q70","Q72"];
const DEFAULT_QUESTION="Q65",DEFAULT_PAIR="Racialized";
const SECTION_IDS=["branches","unites","secteurs","branch-results"];
/* Source categories, in the order the department pages list employee groups. */
const PAIRS=[
 ["Indigenous","Indigenous and non-Indigenous employees","Employés autochtones et non autochtones"],
 ["Black","Black employees and employees who are not Black","Employés noirs et employés qui ne sont pas noirs"],
 ["Racialized","Racialized and non-racialized employees","Employés racisés et non racisés"],
 ["Persons with disability","Employees with and without a disability","Personnes en situation de handicap et sans handicap"],
 ["2SLBGTQIA+","2SLGBTQIA+ employees and employees who are not 2SLGBTQIA+","Personnes 2ELGBTQIA+ et personnes qui ne le sont pas"],
 ["Woman","Women and employees who are not women","Femmes et personnes qui ne sont pas des femmes"],
 ["Executives","Executives and non-executives","Cadres supérieurs et autres employés"],
 ["Middle Managers","Middle managers and other employees","Gestionnaires intermédiaires et autres employés"],
 ["First official language","First official language: English and French","Première langue officielle : anglais et français"]
];
const MEASURES=[
 ["MOSTPOS","Most positive (%)","Les plus positives (%)",true],
 ["NEUTRAL","Neutral (%)","Neutres (%)",true],
 ["MOSTNEG","Most negative (%)","Les plus négatives (%)",true],
 ["AGREE","Affirmative (%)","Affirmatives (%)",true],
 ["SCORE100","Average score (out of 100)","Note moyenne (sur 100)",false],
 ["ANSCOUNT","Answer count","Nombre de réponses",false]
];
const SUMMARY=MEASURES.filter(m=>m[0]!=="ANSCOUNT");
let record,known=false,meta,rows,pairs=[],loading=false,err=false,pair="",question="",branch="",view="comparison",sort="branch",observer=null;
/* ISC opens on its own branch chart (table view). Other organizations open on the one-row-per-branch comparison. */
const defaultView=()=>slug==="isc"?"table":"comparison";
const valid=(v,percent)=>!(v===null||v===undefined||v===""||String(v)==="9999"||!Number.isFinite(Number(v))||Number(v)<0||(percent&&Number(v)>100));
const format=(v,percent)=>valid(v,percent)?Number(v).toLocaleString(fr()?"fr-CA":"en-CA",{maximumFractionDigits:1}):t("Unavailable","Indisponible");
const field=name=>3+meta.schema.indexOf(name);
/* H04 gate. The source publishes 0 in every measure for rows with no respondents (ANSCOUNT 0) and
   leaves ANSCOUNT blank for suppressed rows. A value is a result only when it is numeric, not 9999,
   not blank, and its row has a published ANSCOUNT other than 0. A missing ANSCOUNT counts as suppressed. */
// Keep the count visible, but exclude undefined results before any ranking, chart or export.
function branchResults(row){
 const n=field("ANSCOUNT"),count=row[n];
 if(valid(count,false)&&Number(count)>0)return row;
 const copy=row.slice();
 for(let i=3;i<3+meta.schema.length;i++)if(i!==n)copy[i]=null;
 return copy;
}
// Raw count from the source row: undefined means no row, 0 means no respondents, blank or 9999 means suppressed.
const missingResult=count=>count===undefined
 ?t("Unavailable","Indisponible")
 :valid(count,false)&&Number(count)===0
 ?t("0 respondents • Not applicable","0 répondant • Sans objet")
 :t("Suppressed","Supprimé");
const rowState=r=>{if(!r)return "missing";const n=r[field("ANSCOUNT")];if(n===null||n===undefined||String(n).trim()===""||String(n)==="9999"||!Number.isFinite(Number(n))||Number(n)<0)return "suppressed";return Number(n)===0?"zero":"ok"};
const shown=(r,name,percent)=>rowState(r)==="ok"&&valid(r[field(name)],percent);
const stateLabel=r=>missingResult(r?r[field("ANSCOUNT")]:undefined);
/* Text for one table cell. The answer count column keeps a published 0; every result column follows the gate. */
const cellText=(r,name,percent)=>{const s=rowState(r);if(name==="ANSCOUNT"&&s==="zero")return format(0,false);if(s==="suppressed"||s==="zero")return stateLabel(r);return format(r?.[field(name)],percent)};
const rank=code=>{const m=String(code).match(/=\s*(\d+)/);return m?Number(m[1]):99};
const published=r=>!!r&&SUMMARY.some(([name,,,percent])=>shown(r,name,percent));
const autoLoad=()=>navigator.connection?.saveData!==true&&typeof IntersectionObserver==="function";
function buildPairs(){
 const byCategory=new Map();
 meta.demographics.forEach((d,i)=>{if(!byCategory.has(d.category))byCategory.set(d.category,[]);byCategory.get(d.category).push(i)});
 for(const list of byCategory.values())list.sort((a,b)=>rank(meta.demographics[a].code)-rank(meta.demographics[b].code));
 const out=[];
 for(const [key,en,frText] of PAIRS)if(byCategory.has(key)){out.push({key,en,fr:frText,members:byCategory.get(key)});byCategory.delete(key)}
 for(const [key,members] of byCategory)out.push({key,en:members.map(i=>meta.demographics[i].en.trim()).join(" and "),fr:members.map(i=>meta.demographics[i].fr.trim()).join(" et "),members});
 return out;
}
function hasComparison(p,q){
 const found=new Map();
 for(const r of rows)if(String(r[2])===q&&p.members.includes(r[1])&&published(r)){const k=String(r[0]),seen=(found.get(k)||new Set()).add(r[1]);found.set(k,seen);if(seen.size===p.members.length)return true}
 return false;
}
function chooseDefaults(){
 pairs=buildPairs();
 const qi=meta.questions.findIndex(q=>q.id===DEFAULT_QUESTION);
 question=String(qi>=0?qi:Math.max(0,meta.questions.findIndex(q=>KEY_QUESTIONS.includes(q.id))));
 const preferred=pairs.find(p=>p.key===DEFAULT_PAIR)||pairs[0];
 const usable=[preferred,...pairs.filter(p=>p!==preferred)].find(p=>p&&hasComparison(p,question));
 pair=(usable||preferred).key;branch="";view=defaultView();sort="branch";
 const params=new URL(location.href).searchParams;
 if(params.get("brorg")===slug){
  const q=meta.questions.findIndex(q=>q.id===params.get("brq"));if(q>=0)question=String(q);
  if(pairs.some(p=>p.key===params.get("brpair")))pair=params.get("brpair");
  if(record.branches.some(b=>String(b.id)===params.get("brunit")))branch=params.get("brunit");
  if(["table","heatmap","comparison"].includes(params.get("brview")))view=params.get("brview");
  if(["branch","gap","first"].includes(params.get("brsort")))sort=params.get("brsort");
 }
}
function mount(){
 const h=document.getElementById(fr()?"unites":"branches")|| (fr()?document.getElementById("secteurs"):null);
 if(h&&h.closest("section")){if(root.parentNode!==h.closest("section"))h.after(root)}
 else {const lib=document.getElementById(fr()?"bibliotheque":"data-library");if(lib?.closest("section")){const section=lib.closest("section");if(root.parentNode!==section.parentNode)section.before(root)}else if(!root.isConnected)document.querySelector("main")?.append(root)}
}
function render(){
 root.replaceChildren();root.append(el("h3",t("Compare survey results by branch and employee group","Comparer les résultats du sondage par direction et groupe d’employés")));
 if(!known){root.append(el("p",t("Checking published coverage…","Vérification des données publiées…")));return}
 if(!record){root.append(el("p",t("No separate branch-level extract is indexed for this organization. This does not mean zero responses or zero barriers. Department-wide results are available elsewhere on this page when published.","Aucun extrait par direction n’est indexé pour cet organisme. Cela ne signifie pas qu’il n’y a aucune réponse ni aucun obstacle. Les résultats de l’ensemble de l’organisme figurent ailleurs sur cette page lorsqu’ils sont publiés.")));return}
 root.append(el("p",t("2024 Public Service Employee Survey (PSES). Each branch shows an employee group next to its comparison group. Change the question, group or branch to narrow the results. The organization is fixed to the department you selected.","Sondage auprès des fonctionnaires fédéraux (SAFF) de 2024. Chaque direction présente un groupe d’employés à côté de son groupe de comparaison. Modifiez la question, le groupe ou la direction pour préciser les résultats. L’organisme est celui que vous avez sélectionné.")));
 const link=el("a",t("Official source and methodology","Source officielle et méthode"));link.href=fr()?"https://ouvert.canada.ca/data/fr/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f":"https://open.canada.ca/data/en/dataset/7f625e97-9d02-4c12-a756-1ddebb50e69f";root.append(link);
 const across=el("a",t("Compare Q65 discrimination gaps across departments","Comparer les écarts de discrimination Q65 entre ministères"));const target=new URL("branch-equity.html",base);target.searchParams.set("lang",fr()?"fr":"en");target.searchParams.set("org",slug);target.hash="q65-comparisons";across.href=target.href;const acrossLine=el("p");acrossLine.append(across);root.append(acrossLine);
 if(!rows){
  const status=el("p",loading?t("Loading branch results…","Chargement des résultats par direction…"):err?t("The source could not be loaded. No values have been estimated.","La source n’a pas pu être chargée. Aucune valeur n’a été estimée."):autoLoad()?t("Branch results load when this section opens.","Les résultats par direction se chargent à l’ouverture de cette section."):t("Select the button to load branch results.","Sélectionnez le bouton pour charger les résultats par direction."));status.setAttribute("role","status");root.append(status);
  const btn=el("button",loading?t("Loading…","Chargement…"):err?t("Try again","Réessayer"):t("Load branch results now","Charger les résultats maintenant"));btn.type="button";btn.disabled=loading;btn.style.cssText="display:block;margin:.8rem 0;padding:.6rem;font:inherit";btn.onclick=load;root.append(btn);
  watch();return;
 }
 const controls=el("div");controls.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem;margin-top:.8rem";
 function select(id,label,build,value,fn){const wrap=el("div"),l=el("label",label),s=el("select");l.htmlFor=id;s.id=id;s.style.cssText="display:block;width:100%;max-width:100%;padding:.45rem;font:inherit";build(s);s.value=value;s.onchange=()=>{fn(s.value);results()};wrap.append(l,s);controls.append(wrap)}
 const opt=(v,n)=>{const o=el("option",n);o.value=String(v);return o};
 select("gce-branch-question",t("Survey question","Question du sondage"),s=>{
  const key=el("optgroup"),rest=el("optgroup");key.label=t("Frequently used questions","Questions fréquemment utilisées");rest.label=t("All other questions","Toutes les autres questions");
  meta.questions.forEach((q,i)=>(KEY_QUESTIONS.includes(q.id)?key:rest).append(opt(i,t(q.en,q.fr).trim())));s.append(key,rest);
 },question,v=>question=v);
 select("gce-branch-group",t("Employee group","Groupe d’employés"),s=>{for(const p of pairs)s.append(opt(p.key,t(p.en,p.fr)))},pair,v=>pair=v);
 select("gce-branch-unit",t("Branch or unit","Direction ou unité"),s=>{s.append(opt("",t("All published branches","Toutes les directions publiées")));for(const b of record.branches)s.append(opt(b.id,t(b.en,b.fr)))},branch,v=>branch=v);
 select("gce-branch-view",t("Display","Affichage"),s=>{const choices=[opt("comparison",t("Side-by-side comparison","Comparaison côte à côte")),opt("table",slug==="isc"?t("Branch chart and source table","Graphique par direction et tableau source"):t("Detailed source table","Tableau source détaillé"))];if(slug==="isc")choices.reverse();s.append(...choices,opt("heatmap",t("Branch-by-group heatmap","Carte thermique par direction et groupe")))},view,v=>view=v);
 root.append(controls);
 const share=el("button",t("Copy link to this view","Copier le lien vers cette vue"));share.type="button";share.style.cssText="margin:.65rem 0;padding:.6rem;font:inherit";const shareStatus=el("p");shareStatus.setAttribute("role","status");share.onclick=()=>shareView(shareStatus);root.append(share,shareStatus);
 root.append(el("p",t("Suppressed results are labelled Suppressed. Rows with no respondents are labelled 0 respondents • Not applicable. Neither is shown as a percentage or as zero. Columns the survey does not publish for the selected question are hidden. Affirmative means agree, yes or option selected, as grouped by the survey. Do not combine branches or overlapping groups, or use answer counts to reconstruct suppressed cells.","Les résultats supprimés portent la mention Supprimé. Les lignes sans répondant portent la mention 0 répondant • Sans objet. Aucun des deux n’est présenté comme un pourcentage ni comme zéro. Les colonnes que le sondage ne publie pas pour la question choisie sont masquées. Une réponse affirmative signifie d’accord, oui ou option choisie, selon le regroupement du sondage. Ne combinez pas les directions ni les groupes qui se chevauchent et ne reconstituez pas les cellules supprimées à partir des nombres de réponses.")));
 const status=el("p");status.id="gce-branch-status";status.setAttribute("role","status");root.append(status);
 const output=el("div");output.id="gce-branch-output";root.append(output);results();
}
function shareURL(){const u=new URL(location.href);u.searchParams.set("lang",fr()?"fr":"en");u.searchParams.set("brorg",slug);u.searchParams.set("brq",meta.questions[Number(question)].id);u.searchParams.set("brpair",pair);u.searchParams.set("brview",view);u.searchParams.set("brsort",sort);if(branch)u.searchParams.set("brunit",branch);else u.searchParams.delete("brunit");u.hash="branch-results";return u.href}
async function shareView(status){const link=shareURL();try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(link);status.textContent=t("View link copied.","Lien vers la vue copié.")}catch{status.replaceChildren(el("span",t("Copy this link: ","Copiez ce lien : ")));const input=el("input");input.type="text";input.readOnly=true;input.value=link;input.setAttribute("aria-label",t("Shareable branch view link","Lien partageable vers les résultats par direction"));input.style.cssText="width:100%;max-width:100%;box-sizing:border-box";status.append(input);input.focus();input.select()}}
/* Compact comparison: one branch per row, original detailed table remains available. */
function selectedMeasure(columns,q){return q.id==="Q65"&&columns.some(c=>c[0]==="AGREE")?"AGREE":mainMeasure(columns)}
function comparison(p,chosen,lookup,columns,names,q){
 const box=el("section");box.className="gce-branch-comparison";box.style.cssText="border-top:3px solid #B23844;margin-top:1rem";
 const key=selectedMeasure(columns,q);
 box.append(el("h4",t("Compare branches at a glance","Comparer les directions en un coup d’œil")));
 if(!key){box.append(el("p",t("No summary measure is available. Open the detailed source table below.","Aucune mesure sommaire n’est disponible. Ouvrez le tableau source détaillé ci-dessous.")));return box}
 const col=columns.find(c=>c[0]===key),percent=col[3],i=field(key),n=field("ANSCOUNT"),two=p.members.length===2;
 const label=q.id==="Q65"&&key==="AGREE"?t("Reported discrimination in the past 12 months (%)","Discrimination déclarée au cours des 12 derniers mois (%)"):t(col[1],col[2]);
 const groupNames=p.members.map(m=>t(meta.demographics[m].en,meta.demographics[m].fr).trim());
 const groupCodes=p.members.map(m=>meta.demographics[m].code);
 const value=(id,m)=>{const r=lookup.get(id+"|"+m);return shown(r,key,percent)?Number(r[i]):null};
 const answer=(id,m)=>{const r=lookup.get(id+"|"+m),s=rowState(r);return s==="zero"?0:s==="ok"&&valid(r[n],false)?Number(r[n]):null};
 const missingText=(id,m)=>stateLabel(lookup.get(id+"|"+m));
 const gap=id=>{if(!two)return null;const a=value(id,p.members[0]),b=value(id,p.members[1]);return a===null||b===null?null:Math.round((a-b)*100)/100};
 const signed=v=>(v>0?"+":v<0?"−":"")+format(Math.abs(v),false);
 const unit=percent?t("pp","pp"):t("pts","pts");
 box.append(el("p",t(record.en,record.fr)+" · "+t("2024 Public Service Employee Survey","Sondage auprès des fonctionnaires fédéraux de 2024")+" · "+label));
 const help=el("p",two?t("Gap = "+groupNames[0]+" minus "+groupNames[1]+". A positive gap means the first group reported a higher result. "+(percent?"pp = percentage points. ":"")+"This is a descriptive difference, not a finding of statistical significance. Each cell shows the published result and answer count.","Écart = "+groupNames[0]+" moins "+groupNames[1]+". Un écart positif indique un résultat plus élevé pour le premier groupe. "+(percent?"pp = points de pourcentage. ":"")+"Il s’agit d’un écart descriptif, non d’un résultat statistiquement significatif. Chaque cellule présente le résultat publié et le nombre de réponses."):t("Each cell shows the published result and answer count. No two-group gap is calculated for this selection.","Chaque cellule présente le résultat publié et le nombre de réponses. Aucun écart entre deux groupes n’est calculé pour cette sélection."));
 help.style.fontSize=".9em";box.append(help);
 const bar=el("div");bar.style.cssText="display:flex;align-items:end;gap:.6rem;flex-wrap:wrap;margin:.6rem 0";
 const sortLabel=el("label",t("Sort branches","Trier les directions")),select=el("select");select.id="gce-branch-sort";sortLabel.htmlFor=select.id;select.style.cssText="display:block;max-width:100%;padding:.4rem;font:inherit";
 for(const [v,txt] of [["branch",t("Branch name (A–Z)","Nom de direction (A–Z)")],...(two?[["gap",t("Largest absolute gap","Écart absolu le plus important")]]:[]),["first",t("Highest result: "+groupNames[0],"Résultat le plus élevé : "+groupNames[0])]]){const opt=el("option",txt);opt.value=v;select.append(opt)}
 if(!two&&sort==="gap")sort="branch";select.value=sort;sortLabel.append(select);bar.append(sortLabel);
 const dl=el("button",t("Download comparison (CSV)","Télécharger la comparaison (CSV)"));dl.type="button";dl.style.cssText="padding:.55rem;font:inherit";bar.append(dl);box.append(bar);
 const wrap=el("div");wrap.className="table-scroll";wrap.tabIndex=0;wrap.setAttribute("role","region");wrap.setAttribute("aria-label",t("Branch comparison with fixed column headings","Comparaison des directions avec en-têtes fixes"));wrap.style.cssText="overflow:auto;max-width:100%;max-height:65vh;position:relative;border:1px solid #9aabb9;border-radius:.35rem";
 const table=el("table");table.className="gce-branch-comparison-table";table.style.cssText="width:100%;min-width:25rem;table-layout:fixed;border-collapse:separate;border-spacing:0;margin:0";
 const cap=el("caption",t(record.en,record.fr)+" · "+t("2024 Public Service Employee Survey","Sondage auprès des fonctionnaires fédéraux de 2024")+" · "+t(p.en,p.fr)+" · "+t(q.en,q.fr).trim()+" · "+label);cap.style.cssText="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";table.append(cap);
 const head=el("thead"),hr=el("tr"),labels=[t("Branch","Direction"),...groupNames,...(two?[t("Gap ("+unit+")","Écart ("+unit+")")]:[])];
 labels.forEach((l,j)=>{const th=el("th",l);th.scope="col";th.style.cssText="position:sticky;top:0;z-index:2;background:#EAF3FB;color:#142C46;padding:.6rem .4rem;white-space:normal;overflow-wrap:anywhere;border-bottom:2px solid #2D6099;text-align:"+(j===0?"left":"center")+";width:"+(j===0?"40%":two&&j===labels.length-1?"17%":(two?"21.5%":String(60/p.members.length)+"%"));hr.append(th)});head.append(hr);table.append(head);const body=el("tbody");table.append(body);wrap.append(table);box.append(wrap);
 let ordered=[];
 function draw(){
  ordered=[...chosen];const score=id=>sort==="gap"?(gap(id)===null?null:Math.abs(gap(id))):value(id,p.members[0]);
  if(sort!=="branch")ordered.sort((a,b)=>{const x=score(a),y=score(b);return x===null?y===null?0:1:y===null?-1:y-x});
  body.replaceChildren();
  for(const id of ordered){
   const tr=el("tr");tr.dataset.branchId=id;
   const th=el("th",names.get(id)||id);th.scope="row";th.style.cssText="font-weight:600;white-space:normal;overflow-wrap:anywhere;padding:.65rem .4rem;border-bottom:1px solid #9aabb9;text-align:left";tr.append(th);
   for(const m of p.members){const v=value(id,m),a=answer(id,m),td=el("td");td.style.cssText="text-align:center;padding:.55rem .3rem;border-bottom:1px solid #9aabb9;white-space:normal;overflow-wrap:anywhere";td.dataset.value=v===null?"":String(v);td.dataset.answers=a===null?"":String(a);td.dataset.state=rowState(lookup.get(id+"|"+m));
    const strong=el("strong",v===null?missingText(id,m):format(v,percent)+(percent?t("%"," %"):" / 100"));strong.style.cssText="display:block;font-size:1.05em";td.append(strong);
    if(v!==null){const small=el("small",a===null?t("Count unavailable","Nombre indisponible"):t(format(a,false)+" answers",format(a,false)+" réponses"));small.style.cssText="display:block;font-size:.8em";td.append(small)}tr.append(td)}
   if(two){const d=gap(id),td=el("td",d===null?t("Unavailable","Indisponible"):signed(d)+" "+unit);td.dataset.gap=d===null?"":String(d);td.style.cssText="font-weight:600;text-align:center;padding:.55rem .3rem;white-space:normal;overflow-wrap:anywhere;border-bottom:1px solid #9aabb9";tr.append(td)}
   body.append(tr);
  }
 }
 select.onchange=()=>{sort=select.value;draw()};
 dl.onclick=()=>{const header=[t("Department","Ministère"),t("Survey","Sondage"),t("Year","Année"),t("Branch","Direction"),t("Question number","Numéro de la question"),t("Question","Question"),t("Measure","Mesure"),...groupNames.flatMap(name=>[name+" · "+label,name+" · "+t("answer count","nombre de réponses")]),...(two?[t("Gap ("+unit+"): "+groupNames[0]+" minus "+groupNames[1],"Écart ("+unit+") : "+groupNames[0]+" moins "+groupNames[1])]:[]),t("Publisher branch ID","Identifiant de direction de l’éditeur"),t("Publisher measure field","Champ de mesure de l’éditeur"),...groupNames.map(name=>t("Publisher group filter: ","Filtre de groupe de l’éditeur : ")+name)];
  const rows=ordered.map(id=>[t(record.en,record.fr),t("Public Service Employee Survey","Sondage auprès des fonctionnaires fédéraux"),"2024",names.get(id)||id,q.id,t(q.en,q.fr).trim(),label,...p.members.flatMap(m=>{const v=value(id,m),a=answer(id,m);return [v===null?missingText(id,m):v,a===null?missingText(id,m):a]}),...(two?[gap(id)]:[]),id,key,...groupCodes]);
  const quote=x=>'"'+String(x===null?t("Unavailable","Indisponible"):x??"").replace(/"/g,'""')+'"';
  const csv="\ufeff"+[header,...rows].map(r=>r.map(quote).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=el("a");a.href=url;a.download="gc-equity-"+slug+"-"+q.id+"-branch-comparison-"+(fr()?"fr":"en")+".csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 draw();return box;
}
function heatmap(p,chosen,lookup,columns,names,q){
 const box=el("section");box.style.cssText="border-top:3px solid #B23844;margin-top:1rem";box.append(el("h4",t("Branch-by-group heatmap","Carte thermique par direction et groupe")));
 const has=n=>columns.some(c=>c[0]===n);
 const key=selectedMeasure(columns,q);
 if(!key){box.append(el("p",t("No comparable summary measure is published for this selection.","Aucune mesure sommaire comparable n’est publiée pour cette sélection.")));return box}
 const col=columns.find(c=>c[0]===key),i=field(key),n=field("ANSCOUNT"),percent=key!=="SCORE100",label=q.id==="Q65"&&key==="AGREE"?t("Yes, reported discrimination in the past 12 months (%)","Oui, discrimination déclarée au cours des 12 derniers mois (%)"):t(col[1],col[2]);
 box.append(el("p",label+". "+t("Darker blue means a larger value, not a better or worse workplace. The numbers and response counts are also shown. Suppressed cells, cells with no respondents and missing cells have no colour.","Un bleu plus foncé indique une valeur plus élevée, et non un meilleur ou un pire milieu de travail. Les valeurs et les nombres de réponses sont aussi affichés. Les cellules supprimées, sans répondant ou manquantes ne sont pas colorées.")));
 const wrap=el("div");wrap.className="table-scroll";wrap.tabIndex=0;wrap.setAttribute("role","region");wrap.setAttribute("aria-label",t("Scrollable heatmap table","Tableau de la carte thermique avec défilement"));wrap.style.cssText="overflow-x:auto;max-width:100%";
 const table=el("table");table.style.cssText="border-collapse:collapse;width:100%;min-width:27rem";table.append(el("caption",label));const head=el("thead"),hr=el("tr");for(const label of [t("Branch","Direction"),...p.members.map(m=>t(meta.demographics[m].en,meta.demographics[m].fr).trim())]){const th=el("th",label);th.scope="col";hr.append(th)}head.append(hr);table.append(head);const body=el("tbody");
 for(const id of chosen){const tr=el("tr"),th=el("th",names.get(id)||id);th.scope="row";th.style.cssText="position:sticky;left:0;z-index:1;background:Canvas;color:CanvasText;min-width:9rem";tr.append(th);
  for(const m of p.members){const row=lookup.get(id+"|"+m),v=row?.[i],ok=shown(row,key,true),td=el("td",ok?format(v,true)+(percent?t("%"," %"):" / 100"):stateLabel(row));td.dataset.state=rowState(row);td.style.cssText="text-align:center;padding:.6rem;min-width:7rem";if(ok){const colors=[["#EAF3FB","#142C46"],["#BCD2E8","#142C46"],["#88ACD0","#142C46"],["#2D6099","#fff"],["#143759","#fff"]],bin=Math.min(4,Math.floor(Number(v)/20));td.style.backgroundColor=colors[bin][0];td.style.color=colors[bin][1];const small=el("div",valid(row[n],false)?t("Responses: ","Réponses : ")+format(row[n],false):t("Count unavailable","Nombre indisponible"));small.style.fontSize=".82em";td.append(small)}tr.append(td)}body.append(tr)}
 table.append(body);wrap.append(table);box.append(wrap);return box
}
/* ISC uses the same open branch visual as its three employee-group pages.
   Other department pages keep their existing visualization and controls. */
function showISCBranchChart(out,p,chosen,lookup,columns,names,q){
 if(typeof window.iscBranchComparison!=="function")return;
 const key=q.id==="Q65"&&columns.some(c=>c[0]==="AGREE")?"AGREE":mainMeasure(columns);
 const col=columns.find(c=>c[0]===key);if(!col)return;
 const heading=q.id==="Q65"&&key==="AGREE"
  ?t("Reported discrimination in the past 12 months (Yes)","Discrimination déclarée au cours des 12 derniers mois (Oui)")
  :t(col[1],col[2]);
 const series=p.members.map(m=>t(meta.demographics[m].en,meta.demographics[m].fr).trim());
 const index=field(key);
 const data=chosen.map(id=>[names.get(id)||id,...p.members.map(m=>{
  const row=lookup.get(id+"|"+m),value=row?.[index];
  return shown(row,key,col[3])&&Number(value)<=100?Number(value):row&&rowState(row)!=="ok"?stateLabel(row):null;
 })]);
 window.iscBranchComparison(out,{fr:fr(),title:heading,series,rows:data,percent:col[3]});
}
function iscBranchDownload(out,headers,rows,q){
 if(typeof window.iscBranchComparison!=="function")return;
 const label=t("Download this comparison (CSV)","Télécharger cette comparaison (CSV)");
 const b=el("button",label);b.type="button";
 b.onclick=()=>{
  const cell=v=>'"'+String(v??"").replaceAll('"','""')+'"';
  const csv="\uFEFF"+[headers,...rows].map(row=>row.map(cell).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=el("a");a.href=url;a.download="isc-branches-"+q.id+"-"+(fr()?"fr":"en")+".csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
 };
 out.append(b);
}
function results(){
 const out=document.getElementById("gce-branch-output"),status=document.getElementById("gce-branch-status");if(!out||!status)return;out.replaceChildren();
 const p=pairs.find(x=>x.key===pair)||pairs[0],q=meta.questions[Number(question)];if(!p||!q)return;
 const forQuestion=rows.filter(r=>String(r[2])===question);
 /* Columns follow what the source publishes for this question anywhere in the department, so they stay stable when the group or branch changes. */
 let columns=MEASURES.filter(([name,,,percent])=>name==="ANSCOUNT"||forQuestion.some(r=>shown(r,name,percent)));
 if(columns.length===1){
  const answers=meta.schema.filter(f=>/^ANS\d$/.test(f));
  if(forQuestion.some(r=>answers.some(f=>shown(r,f,true)))){status.textContent=t("The survey publishes this question only as separate answer options, without summary percentages. Open the complete branch file in the data library on this page for those values.","Le sondage publie cette question uniquement par option de réponse, sans pourcentage sommaire. Consultez le fichier complet par direction dans la bibliothèque de données de cette page.");return}
  columns=MEASURES.filter(([name])=>["MOSTPOS","MOSTNEG","AGREE","ANSCOUNT"].includes(name));
 }
 const names=new Map(record.branches.map(b=>[String(b.id),t(b.en,b.fr)]));
 const chosen=record.branches.map(b=>String(b.id)).filter(id=>!branch||id===branch).sort((a,b)=>(names.get(a)||"").localeCompare(names.get(b)||"",fr()?"fr":"en"));
 const lookup=new Map();for(const r of forQuestion)if(p.members.includes(r[1]))lookup.set(String(r[0])+"|"+r[1],r);
 /* The question and group appear above the scrolling table so they wrap on phones; the caption repeats them for screen readers. */
 const questionText=el("p",t(q.en,q.fr).trim());questionText.style.cssText="margin:.8rem 0 .2rem;font-weight:600";
 const groupText=el("p",t(record.en,record.fr)+" · "+(branch?names.get(branch):t("All published branches","Toutes les directions publiées"))+" · "+t(p.en,p.fr)+" · "+t("2024 Public Service Employee Survey","Sondage auprès des fonctionnaires fédéraux de 2024"));groupText.className="gce-branch-context";groupText.style.cssText="margin:0 0 .5rem";
 const table=el("table");table.className="gce-branch-detail-table";table.style.cssText="border-collapse:collapse;width:100%;min-width:34rem";
 const caption=el("caption",questionText.textContent+" · "+groupText.textContent);caption.style.cssText="position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap";table.append(caption);
 const sticky="position:sticky;left:0;box-shadow:inset -1px 0 0 #c9d4d7;";
 const thead=el("thead"),header=el("tr");[t("Branch","Direction"),t("Employee group","Groupe d’employés"),...columns.map(c=>t(c[1],c[2]))].forEach((label,i)=>{const th=el("th",label);th.scope="col";if(i===0)th.style.cssText=sticky+"z-index:2;min-width:9rem";header.append(th)});thead.append(header);table.append(thead);
 let count=0;const visual=[];
 for(const id of chosen){
  const body=el("tbody");
  p.members.forEach((member,i)=>{
   const tr=el("tr"),r=lookup.get(id+"|"+member),groupName=t(meta.demographics[member].en,meta.demographics[member].fr).trim();
   if(i===0){const th=el("th",names.get(id)||id);th.scope="rowgroup";th.rowSpan=p.members.length;th.style.cssText=sticky+"z-index:1;background:Canvas;color:CanvasText;min-width:9rem;overflow-wrap:anywhere;word-break:normal";tr.append(th)}
   const g=el("th",groupName);g.scope="row";g.style.cssText="min-width:7rem;overflow-wrap:normal;word-break:normal";tr.append(g);
   const cells=columns.map(([name,,,percent])=>name==="ANSCOUNT"&&rowState(r)==="zero"?0:shown(r,name,percent)?Number(r[field(name)]):r?cellText(r,name,percent):format(null));
   for(const [name,,,percent] of columns){const td=el("td",r?cellText(r,name,percent):format(null));td.style.whiteSpace=r&&rowState(r)!=="ok"&&name!=="ANSCOUNT"?"normal":"nowrap";tr.append(td)}
   tr.dataset.state=rowState(r);
   visual.push([names.get(id)||id,groupName,...cells]);
   if(published(r))count++;
   body.append(tr);
  });
  table.append(body);
 }
 /* Charts read these complete rows, because the branch name spans both rows of each branch. Unavailable cells stay text and are never plotted. */
 table._gceVisualData={headers:[t("Branch","Direction"),t("Employee group","Groupe d’employés"),...columns.map(c=>t(c[1],c[2]))],rows:visual,title:table.caption.textContent,lang:fr()?"fr":"en",scope:"filtered",chart:{kind:"heatmap",x:0,column:1,measure:2+Math.max(0,columns.findIndex(c=>c[0]===selectedMeasure(columns,q))),limit:100}};
 const wrap=el("div");wrap.className="table-scroll";wrap.style.cssText="overflow-x:auto;max-width:100%";wrap.tabIndex=0;wrap.setAttribute("role","region");wrap.setAttribute("aria-label",t("Branch survey results table","Tableau des résultats par direction"));wrap.append(table);out.append(questionText,groupText);
 if(view==="comparison"){out.append(comparison(p,chosen,lookup,columns,names,q));const detail=el("details");detail.append(el("summary",t("View all published measures and source rows","Voir toutes les mesures publiées et les lignes sources")),wrap);out.append(detail,findings(p,chosen,lookup,columns,names,q))}
 else{
  /* ISC keeps the open branch chart from its three employee-group pages above the source table. */
  if(view==="table")showISCBranchChart(out,p,chosen,lookup,columns,names,q);
  out.append(findings(p,chosen,lookup,columns,names,q));
  if(view==="heatmap"){out.append(heatmap(p,chosen,lookup,columns,names,q));const detail=el("details");detail.append(el("summary",t("View detailed source table","Voir le tableau source détaillé")),wrap);out.append(detail)}else out.append(wrap);
 }
 iscBranchDownload(out,table._gceVisualData.headers,visual,q);window.GCEquityVisuals?.update(table);
 const n=chosen.length,total=n*p.members.length;
 status.textContent=count?t(n+(n===1?" branch shown. ":" branches shown. ")+count+" of "+total+" group results are published.",n+(n===1?" direction affichée. ":" directions affichées. ")+count+" résultats de groupe publiés sur "+total+"."):t("No published values for this selection. Suppressed results and rows with no respondents are labelled, not shown as zero.","Aucune valeur publiée pour cette sélection. Les résultats supprimés et les lignes sans répondant sont indiqués comme tels, et non comme zéro.");
}
/* Descriptive findings for the selected question and groups: the range across branches for each group,
   and the largest gap between the two groups within one branch. Published values only; missing and
   suppressed values are excluded, never treated as zero. Not significance or causation findings. */
/* The main measure for a question, shared by the findings and the starting chart. */
function mainMeasure(columns){const has=n=>columns.some(c=>c[0]===n);return has("NEUTRAL")&&has("MOSTPOS")?"MOSTPOS":["MOSTNEG","MOSTPOS","AGREE","SCORE100"].find(has)}
function findings(p,chosen,lookup,columns,names,q){
 const box=el("section");box.append(el("h4",t("What stands out in this selection","Ce qui ressort de cette sélection")));
 /* Agreement scales start from positive answers; yes/no and extent questions from the most negative answers, as the survey groups them. */
 const key=selectedMeasure(columns,q);
 const lines=[];
 if(key){
  const percent=key!=="SCORE100",i=field(key),n=field("ANSCOUNT");
  const noun={MOSTPOS:["most positive answers","réponses les plus positives"],MOSTNEG:["most negative answers","réponses les plus négatives"],AGREE:["affirmative answers","réponses affirmatives"],SCORE100:["average score out of 100","note moyenne sur 100"]}[key];
  const num=v=>format(v,percent)+(percent?t("%"," %"):"");
  const answers=r=>rowState(r)==="ok"&&valid(r[n],false)?t(format(r[n],false)+" answers",format(r[n],false)+" réponses"):t("answer count unavailable","nombre de réponses indisponible");
  const unit=d=>format(d,false)+(percent?t(d===1?" percentage point":" percentage points",d<2?" point de pourcentage":" points de pourcentage"):t(d===1?" point":" points",d<2?" point":" points"));
  const branchName=id=>names.get(String(id))||String(id),member=m=>t(meta.demographics[m].en,meta.demographics[m].fr).trim();
  const a=field("AGREE"),both=[...lookup.values()].filter(r=>shown(r,key,percent)&&shown(r,"AGREE",true));
  const affirmative=key!=="AGREE"&&both.length>0&&both.every(r=>Number(r[i])===Number(r[a]));
  lines.push(t("Measure: "+noun[0]+"."+(affirmative?" In this selection these are the answers the survey counts as affirmative (agree, yes or option selected).":""),"Mesure : "+noun[1]+"."+(affirmative?" Dans cette sélection, ce sont les réponses que le sondage compte comme affirmatives (d’accord, oui ou option choisie).":"")));
  for(const m of p.members){
   const list=chosen.map(id=>lookup.get(id+"|"+m)).filter(r=>shown(r,key,percent)).sort((a,b)=>Number(a[i])-Number(b[i]));
   if(list.length<2)continue;const low=list[0],high=list.at(-1),d=Math.round((Number(high[i])-Number(low[i]))*100)/100;if(!d)continue;
   lines.push(t(member(m)+": lowest in "+branchName(low[0])+" at "+num(low[i])+" ("+answers(low)+"), highest in "+branchName(high[0])+" at "+num(high[i])+" ("+answers(high)+"). Range of "+unit(d)+".",member(m)+" : valeur la plus basse dans "+branchName(low[0])+", soit "+num(low[i])+" ("+answers(low)+"), et la plus élevée dans "+branchName(high[0])+", soit "+num(high[i])+" ("+answers(high)+"). Étendue de "+unit(d)+"."));
  }
  if(p.members.length===2){
   let best=null;
   for(const id of chosen){const a=lookup.get(id+"|"+p.members[0]),b=lookup.get(id+"|"+p.members[1]);if(!shown(a,key,percent)||!shown(b,key,percent))continue;const d=Math.round(Math.abs(Number(a[i])-Number(b[i]))*100)/100;if(d&&(!best||d>best.d))best={id,a,b,d}}
   if(best)lines.push(t("Largest gap between the two groups in one branch: "+branchName(best.id)+", where the result is "+num(best.a[i])+" for "+member(p.members[0])+" and "+num(best.b[i])+" for "+member(p.members[1])+", a gap of "+unit(best.d)+".","Écart le plus important entre les deux groupes dans une direction : "+branchName(best.id)+", où le résultat est de "+num(best.a[i])+" pour "+member(p.members[0])+" et de "+num(best.b[i])+" pour "+member(p.members[1])+", soit un écart de "+unit(best.d)+"."));
  }
 }
 if(lines.length<2)box.append(el("p",t("No range or gap can be calculated from two distinct published values in this selection.","Aucune étendue ni aucun écart ne peut être calculé à partir de deux valeurs publiées distinctes dans cette sélection.")));
 else for(const line of lines)box.append(el("p",line));
 box.append(el("p",t("These are descriptive differences between published values, not significance or causation findings. Groups and branches may overlap. Suppressed results, rows with no respondents and missing values are left out of every range and gap, never treated as zero.","Il s’agit d’écarts descriptifs entre des valeurs publiées, et non de résultats de signification ou de causalité. Les groupes et les directions peuvent se chevaucher. Les résultats supprimés, les lignes sans répondant et les valeurs manquantes sont exclus de toutes les étendues et de tous les écarts, et ne sont jamais traités comme nuls.")));
 return box;
}
function watch(){
 if(observer||rows||loading||err||!record)return;
 if(SECTION_IDS.includes(location.hash.slice(1))&&navigator.connection?.saveData!==true){load();return}
 if(!autoLoad())return;
 observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer?.disconnect();observer=null;load()}},{rootMargin:"200px 0px"});
 observer.observe(root);
}
async function load(){if(loading||rows||!record)return;observer?.disconnect();observer=null;loading=true;err=false;render();try{const [m,res]=await Promise.all([get("assets/department-branch-definitions.json"),fetch(new URL("data/pses-2024-branches/"+record.id+".json.gz",base))]);if(!res.ok)throw Error("Source unavailable");const bytes=await res.arrayBuffer();const view=new Uint8Array(bytes),gz=view[0]===31&&view[1]===139;if(gz&&typeof DecompressionStream!=="function")throw Error("Browser does not support gzip");const raw=gz?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text():new TextDecoder().decode(bytes);const data=JSON.parse(raw);if(!Array.isArray(data)||!data.every(r=>Array.isArray(r)&&r.length>=3+m.schema.length))throw Error("Unexpected source format");if(!m.schema.includes("ANSCOUNT"))throw Error("Missing answer count");meta=m;rows=data.map(branchResults);chooseDefaults()}catch(e){err=true;rows=undefined}finally{loading=false;render();if(rows&&location.hash==="#branch-results")root.scrollIntoView({block:"start"})}}
window.addEventListener("hashchange",()=>{if(SECTION_IDS.includes(location.hash.slice(1)))load()});
mount();render();get("assets/department-branch-index.json").then(d=>{record=d[slug];known=true;render()}).catch(()=>{known=true;root.replaceChildren(el("p",t("Branch coverage could not be checked. Reload the page to retry.","La couverture des données par direction n’a pas pu être vérifiée. Rechargez la page.")))});
document.addEventListener("gce-department-coverage-updated",()=>{mount();render()});
new MutationObserver(()=>{mount();render()}).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
})();
