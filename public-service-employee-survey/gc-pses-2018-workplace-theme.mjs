import {load2018,QUESTIONS_BY_THEME} from "./gc-pses-2018-workplace-data.mjs";
const words={
 en:{open:"Explore the 2018 results",close:"Back to the 2024 release",title:"Workplace experience in 2018",
 intro:"These 2018 responses were republished in the 2022-23 Public Service Employee Survey release. The question numbers are from that release.",
 themes:{respect:"Respect and inclusion",career:"Career development",harassmentDiscrimination:"Harassment and discrimination",mentalHealth:"Mental health and stress"},
 theme:"Theme",q:"Question",scope:"Show results for",total:"Federal public service (published total)",employers:"Compare departments and agencies",
 name:"Organization",no:"No (%)",yes:"Yes (%)",pos:"Most positive or least negative (%)",mid:"Neutral or middle (%)",neg:"Most negative or least positive (%)",
 n:"Responses (rounded)",na:"Not applicable",unpublished:"Not published",selected:"Download these results (CSV)",limits:"Sources and limits",
 source:"2022-23 Public Service Employee Survey questionnaire",full:"Download the original survey file (CSV.GZ)",
 notes:"Shares are rounded independently and may not add to 100%. Response counts are rounded. They are not counts of all employees. Compare these results within the same release; questions, reporting and populations can differ across releases.",
 binary:"The survey published Yes and No shares for this question, with no neutral category.",
 missing:"The publisher did not release a result for this organization and question.",
 loading:"Loading the published 2018 results.",failed:"The 2018 results could not load. The original file is still available.",rows:n=>n===1?"1 result shown.":n+" results shown."},
 fr:{open:"Explorer les résultats de 2018",close:"Retour à la diffusion de 2024",title:"Expérience au travail en 2018",
 intro:"Ces réponses de 2018 ont été republiées dans la diffusion 2022-2023 du Sondage auprès des fonctionnaires fédéraux. Les numéros des questions sont ceux de cette diffusion.",
 themes:{respect:"Respect et inclusion",career:"Perfectionnement professionnel",harassmentDiscrimination:"Harcèlement et discrimination",mentalHealth:"Santé mentale et stress"},
 theme:"Thème",q:"Question",scope:"Afficher les résultats pour",total:"Fonction publique fédérale (total publié)",employers:"Comparer les ministères et organismes",
 name:"Organisme",no:"Non (%)",yes:"Oui (%)",pos:"Plus positives ou moins négatives (%)",mid:"Neutres ou intermédiaires (%)",neg:"Plus négatives ou moins positives (%)",
 n:"Nombre de réponses (arrondi)",na:"Sans objet",unpublished:"Non publié",selected:"Télécharger ces résultats (CSV)",limits:"Sources et limites",
 source:"Questionnaire du Sondage auprès des fonctionnaires fédéraux de 2022-2023",full:"Télécharger le fichier d’origine du sondage (CSV.GZ)",
 notes:"Les parts sont arrondies séparément et leur somme peut différer de 100 %. Le nombre de réponses est arrondi. Il ne s’agit pas du nombre total de personnes employées. Comparez ces résultats dans la même diffusion; les questions, la présentation et les populations peuvent varier d’une diffusion à l’autre.",
 binary:"Le sondage a publié les parts de réponses Oui et Non à cette question. Il n’y a pas de catégorie neutre.",
 missing:"L’éditeur n’a pas publié de résultat pour cet organisme et cette question.",
 loading:"Chargement des résultats publiés de 2018.",failed:"Impossible de charger les résultats de 2018. Le fichier d’origine reste accessible.",rows:n=>n===1?"1 résultat affiché.":n+" résultats affichés."}
};
const PUBLISHER={
 en:"https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2022-23/2022-23-public-service-employee-survey.html",
 fr:"https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/sondage-fonctionnaires-federaux/2022-23/sondage-aupres-fonctionnaires-federaux-2022-23.html"
};
const TOTAL="Public Service",COMPARE="__named__";
function e(doc,tag,text){const el=doc.createElement(tag);if(text!==undefined)el.textContent=text;return el;}
function opt(doc,value,text){const el=e(doc,"option",text);el.value=value;return el;}
function csvCell(x){const raw=String(x??"");return '"'+(/^[\t\r\n ]*[=+\-@]|^[\t\r\n]/.test(raw)?"'"+raw:raw).replaceAll('"','""')+'"';}
export function scopedCsv(rows,lang,binary){
 const l=lang==="fr"?1:0,t=words[lang],heads=[t.name,lang==="fr"?"Année de référence":"Survey year",t.q,binary?t.no:t.pos,t.mid,binary?t.yes:t.neg,t.n,
  lang==="fr"?"Statut de la part neutre":"Neutral share status",lang==="fr"?"Identifiant de la source":"Source identifier"];
 return "\uFEFF"+[heads,...rows.map(r=>[r[0][l],r[1],r[2][l],r[3],r[4],r[5],r[6],binary?t.na:"","GC-0052"])].map(r=>r.map(csvCell).join(",")).join("\r\n")+"\r\n";
}
export function mount2018(root,original,{load=load2018,write=save}={}){
 if(!root||!original)return;
 const doc=root.ownerDocument, lang=()=>doc.documentElement.lang.toLowerCase().startsWith("fr")?"fr":"en";
 const toggle=root.querySelector("[data-workplace-2018-toggle]"),fallback=root.querySelector("[data-workplace-2018-fallback]"),
  status=root.querySelector("[data-workplace-2018-status]"),panel=root.querySelector("[data-workplace-2018-panel]");
 if(!toggle||!fallback||!status||!panel)return;
 original.insertAdjacentElement("beforebegin",root);
 const heading=e(doc,"h2"),intro=e(doc,"p");heading.id="pses2018-place-title";panel.setAttribute("aria-labelledby",heading.id);
 const fields=e(doc,"div");fields.className="pses2018-controls";
 const theme=e(doc,"select"),q=e(doc,"select"),scope=e(doc,"select");
 const labels=[theme,q,scope].map((el,i)=>{
  const label=e(doc,"label"),group=e(doc,"div");
  el.id=["pses2018-theme","pses2018-question","pses2018-organization"][i];label.htmlFor=el.id;
  group.append(label,el);fields.append(group);return label;
 });
 const wording=e(doc,"h3"),state=e(doc,"p"),binary=e(doc,"p");
 wording.id="pses2018-wording";state.setAttribute("role","status");
 const region=e(doc,"div"),table=e(doc,"table");
 region.className="table-scroll";region.tabIndex=0;region.setAttribute("role","region");region.setAttribute("aria-labelledby",wording.id);
 table.setAttribute("data-no-visual","");region.append(table);
 const download=e(doc,"button");download.type="button";download.className="gcw-btn";
 const limits=e(doc,"details"),summary=e(doc,"summary"),note=e(doc,"p"),links=e(doc,"p"),hosted=e(doc,"a"),publisher=e(doc,"a");
 hosted.setAttribute("download","");links.append(publisher,e(doc,"span"," · "),hosted);limits.append(summary,note,links);
 panel.append(heading,intro,fields,wording,binary,state,region,download,limits);
 let dataset,active=false,busy=false,failed=false,themeKey="respect",qKey="Q21",scopeKey=TOTAL,shown=[];
 function result(){
  if(!dataset)return;
  const l=lang(),t=words[l],i=l==="fr"?1:0,isBinary=dataset.neutralNotApplicable(qKey), all=scopeKey===COMPARE;
  const row=all?null:dataset.scoped(qKey,scopeKey);
  shown=all?dataset.compareNamed(qKey).sort((a,b)=>a[0][i].localeCompare(b[0][i],l+"-CA")):row?[row]:[];
  wording.textContent=dataset.questions()[qKey][i];binary.textContent=t.binary;binary.hidden=!isBinary;
  state.textContent=shown.length?t.rows(shown.length):t.missing;
  region.hidden=!shown.length;download.hidden=!shown.length;
  const head=e(doc,"thead"),hr=e(doc,"tr"),body=e(doc,"tbody");
  for(const key of [t.name,isBinary?t.no:t.pos,t.mid,isBinary?t.yes:t.neg,t.n]){
   const th=e(doc,"th",key);th.scope="col";hr.append(th);
  }
  head.append(hr);
  const fmt=new Intl.NumberFormat(l+"-CA",{style:"percent"}),nf=new Intl.NumberFormat(l+"-CA");
  for(const r of shown){
   const tr=e(doc,"tr"),th=e(doc,"th",r[0][0]===TOTAL?t.total:r[0][i]);th.scope="row";tr.append(th);
   for(let j=3;j<=6;j++){
    const status=j===4&&isBinary?t.na:t.unpublished;
    const td=e(doc,"td",r[j]===null?status:j===6?nf.format(r[j]):fmt.format(r[j]/100));
    td.className="num";tr.append(td);
   }
   body.append(tr);
  }
  table.replaceChildren(head,body);
 }
 function questions(){
  if(!dataset)return;
  const i=lang()==="fr"?1:0,w=dataset.questions();
  q.replaceChildren(...QUESTIONS_BY_THEME[themeKey].map(code=>opt(doc,code,w[code][i])));q.value=qKey;
 }
 function localize(){
  const l=lang(), t=words[l], i=l==="fr"?1:0;
  toggle.textContent=active?t.close:t.open;toggle.setAttribute("aria-expanded",String(active));toggle.setAttribute("aria-busy",String(busy));
  status.textContent=busy?t.loading:failed?t.failed:"";fallback.hidden=!failed;
  heading.textContent=t.title;intro.textContent=t.intro;summary.textContent=t.limits;note.textContent=t.notes;
  [t.theme,t.q,t.scope].forEach((s,i)=>{labels[i].textContent=s;});
  publisher.href=PUBLISHER[l];publisher.textContent=t.source;hosted.textContent=t.full;download.textContent=t.selected;
  if(!dataset)return;
  hosted.href=new URL("../"+dataset.originalPath,import.meta.url).href;
  theme.replaceChildren(...Object.entries(t.themes).map(([k,x])=>opt(doc,k,x)));theme.value=themeKey;
  const names=dataset.employers().sort((a,b)=>a[i].localeCompare(b[i],l+"-CA"));
  scope.replaceChildren(opt(doc,TOTAL,t.total),opt(doc,COMPARE,t.employers),...names.map(x=>opt(doc,x[0],x[i])));scope.value=scopeKey;
  questions();result();
 }
 function mode(next,focus=false){
  active=next;panel.hidden=!next;original.hidden=next;localize();
  if(focus)(next?theme:toggle).focus();
 }
 theme.addEventListener("change",()=>{themeKey=theme.value;qKey=QUESTIONS_BY_THEME[themeKey][0];questions();result();});
 q.addEventListener("change",()=>{qKey=q.value;result();});
 scope.addEventListener("change",()=>{scopeKey=scope.value;result();});
 download.addEventListener("click",()=>{
  if(shown.length){const l=lang();write(doc,scopedCsv(shown,l,dataset.neutralNotApplicable(qKey)),"GC-0052-2018-"+qKey+"-"+l+".csv");}
 });
 toggle.addEventListener("click",async()=>{
  if(busy)return;
  if(active){mode(false,true);return;}
  if(dataset){mode(true,true);return;}
  busy=true;failed=false;localize();
  try{dataset=await load();mode(true,doc.activeElement===toggle);}
  catch{failed=true;mode(false,doc.activeElement===toggle);}
  finally{busy=false;localize();}
 });
 const view=doc.defaultView;
 const o=new view.MutationObserver(localize);o.observe(doc.documentElement,{attributes:true,attributeFilter:["lang"]});
 const restore=()=>{if(active&&view.location.hash==="#"+original.id){mode(false);original.scrollIntoView?.();}};
 view.addEventListener("hashchange",restore);
 toggle.hidden=false;mode(false);
 return {dispose:()=>{o.disconnect();view.removeEventListener("hashchange",restore);}};
}
function save(doc,text,name){
 const href=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));
 const a=e(doc,"a");a.href=href;a.download=name;doc.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(href),5000);
}
if(typeof document!=="undefined")mount2018(document.getElementById("pses-workplace-2018"),document.getElementById("gce-placed-pses-departments-2019-2024"));
