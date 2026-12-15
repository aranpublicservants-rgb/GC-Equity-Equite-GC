import {FOLDV_PATH,loadFoldv} from "./gc-foldv-workplace-data.mjs";

const TXT={
 en:{show:"Explore mental health by department or agency",back:"Back to all official-language results",
 title:"Mental health and psychologically healthy workplaces (2024)",org:"Department or agency",choose:"Choose a department or agency",
 q:"Survey question",q77:"Self-rated mental health",q81:"Psychologically healthy workplace",
 loading:"Loading the published department results.",failed:"The detailed results could not load. The original results and full CSV are still available.",
 subgroup:"Language and region group",result:"Published percentage",base:"Rounded responses",unavailable:"Not published",
 source:"Public Service Employee Survey open data",full:"Download the full published extract (CSV)",csv:"Download results shown (CSV)",
 limits:"These figures describe survey responses, not counts of employees. The response count is rounded and can differ by question. Do not combine the language and region groups or treat the two questions as a trend.",
 absent:"Not published means the source did not provide a value for the listed group. Groups not listed for a question have no row in this extract.",
 rows:n=>n===1?"1 result shown.":n+" results shown.",label:"Sources and limits"},
 fr:{show:"Explorer la santé mentale par ministère ou organisme",back:"Retour à tous les résultats sur les langues officielles",
 title:"Santé mentale et milieux de travail sains sur le plan psychologique (2024)",org:"Ministère ou organisme",choose:"Choisir un ministère ou un organisme",
 q:"Question du sondage",q77:"Autoévaluation de la santé mentale",q81:"Milieu de travail sain sur le plan psychologique",
 loading:"Chargement des résultats ministériels publiés.",failed:"Les résultats détaillés n’ont pas pu être chargés. Les résultats d’origine et le fichier CSV complet restent accessibles.",
 subgroup:"Groupe linguistique et région",result:"Pourcentage publié",base:"Nombre de réponses (arrondi)",unavailable:"Non publié",
 source:"Données ouvertes du Sondage auprès des fonctionnaires fédéraux",full:"Télécharger l’extrait publié complet (CSV)",csv:"Télécharger les résultats affichés (CSV)",
 limits:"Ces chiffres décrivent les réponses au sondage, et non le nombre de personnes employées. Le nombre de réponses est arrondi et peut varier selon la question. Ne combinez pas les groupes linguistiques et régionaux et n’interprétez pas les deux questions comme une tendance.",
 absent:"Non publié signifie que la source ne fournit pas de valeur pour le groupe indiqué. Un groupe absent pour une question n’a pas de ligne dans cet extrait.",
 rows:n=>n===1?"1 résultat affiché.":n+" résultats affichés.",label:"Sources et limites"}
};
function node(doc,tag,text){const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function option(doc,value,text){const e=node(doc,"option",text);e.value=value;return e;}
const PUBLISHER={en:"https://open.canada.ca/data/en/dataset/a534300a-61e0-44f2-a309-d7441c137345",
 fr:"https://ouvert.canada.ca/data/fr/dataset/a534300a-61e0-44f2-a309-d7441c137345"};

export function connectFoldvTheme(root,{load=loadFoldv,save=download}={}){
 const doc=root.ownerDocument;
 const original=root.querySelector("[data-foldv-original]"),enhanced=root.querySelector("[data-foldv-enhanced]"),
   control=root.querySelector("[data-foldv-switch]"),status=root.querySelector("[data-foldv-status]");
 if(!original||!enhanced||!control||!status)return;
 let data,active=false,busy=false,failed=false,organization="",question="Q77";
 const lang=()=>doc.documentElement.lang.toLowerCase().startsWith("fr")?"fr":"en";
 const heading=node(doc,"h2");heading.id="foldv-workplace-title";
 const orgControl=node(doc,"label");orgControl.htmlFor="foldv-workplace-org";
 const org=node(doc,"select");org.id=orgControl.htmlFor;
 const questionControl=node(doc,"label");questionControl.htmlFor="foldv-workplace-question";
 const q=node(doc,"select");q.id=questionControl.htmlFor;
 const filters=node(doc,"div");filters.className="gce-foldv-controls";
 for(const item of [[orgControl,org],[questionControl,q]]){const group=node(doc,"div");group.append(...item);filters.append(group);}
 const result=node(doc,"div"), qTitle=node(doc,"h3"), measure=node(doc,"p"), tally=node(doc,"p");
 qTitle.id="foldv-workplace-wording";tally.setAttribute("role","status");
 const region=node(doc,"div");region.className="table-scroll";region.tabIndex=0;region.setAttribute("role","region");
 region.setAttribute("aria-labelledby",qTitle.id);
 const table=node(doc,"table");table.setAttribute("data-no-visual","");region.append(table);
 const csv=node(doc,"button");csv.type="button";csv.className="gcw-btn";
 result.append(qTitle,measure,tally,region,csv);
 const limits=node(doc,"details"), limitsTitle=node(doc,"summary"), notes=node(doc,"p"), blanks=node(doc,"p");
 const refs=node(doc,"p"), publisher=node(doc,"a"), complete=node(doc,"a");
 complete.href=new URL(FOLDV_PATH,import.meta.url).href;complete.setAttribute("download","");
 refs.append(publisher,node(doc,"span"," · "),complete);
 limits.append(limitsTitle,notes,blanks,refs);
 enhanced.setAttribute("aria-labelledby",heading.id);
 enhanced.append(heading,filters,result,limits);

 function labels(){
   const l=lang(),t=TXT[l];
   control.textContent=active?t.back:t.show;
   control.setAttribute("aria-expanded",String(active));
   control.setAttribute("aria-busy",String(busy));
   status.textContent=busy?t.loading:failed?t.failed:"";
   heading.textContent=t.title;orgControl.textContent=t.org;questionControl.textContent=t.q;
   limitsTitle.textContent=t.label;notes.textContent=t.limits;blanks.textContent=t.absent;
   publisher.href=PUBLISHER[l];publisher.textContent=t.source;complete.textContent=t.full;csv.textContent=t.csv;
   if(!data)return;
   const choices=data.organizations().sort((a,b)=>a[l].localeCompare(b[l],l+"-CA"));
   org.replaceChildren(option(doc,"",t.choose),...choices.map(x=>option(doc,x.id,x[l])));
   org.value=organization;
   q.replaceChildren(option(doc,"Q77",t.q77),option(doc,"Q81",t.q81));q.value=question;
   render();
 }
 function render(){
   const l=lang(),t=TXT[l],rows=data?.results(organization,question);
   result.hidden=!rows?.length;
   if(result.hidden){table.replaceChildren();tally.textContent="";return;}
   const loc=l==="fr"?1:0, pFmt=new Intl.NumberFormat(l+"-CA",{style:"percent"}),nFmt=new Intl.NumberFormat(l+"-CA");
   qTitle.textContent=rows[0][8+loc];measure.textContent=rows[0][10+loc];tally.textContent=t.rows(rows.length);
   const head=node(doc,"thead"),hRow=node(doc,"tr"),body=node(doc,"tbody");
   for(const label of [t.subgroup,t.result,t.base]){const th=node(doc,"th",label);th.scope="col";hRow.append(th);}
   head.append(hRow);
   for(const r of rows){
     const tr=node(doc,"tr"),th=node(doc,"th",r[5+loc]);th.scope="row";
     const a=node(doc,"td",r[12]===""?t.unavailable:pFmt.format(Number(r[12])/100));
     const b=node(doc,"td",r[13]===""?t.unavailable:nFmt.format(Number(r[13])));
     a.className=b.className="num";tr.append(th,a,b);body.append(tr);
   }
   table.replaceChildren(head,body);
 }
 function show(value,moveFocus=false){
   active=value;enhanced.hidden=!value;original.hidden=value;labels();
   if(moveFocus)(value?org:control).focus();
 }
 org.addEventListener("change",()=>{organization=org.value;render();});
 q.addEventListener("change",()=>{question=q.value;render();});
 csv.addEventListener("click",()=>{
   const l=lang(),text=data?.export(organization,question,l);
   if(text&&!result.hidden)save(doc,text,"GC-0081-"+organization+"-"+question+"-"+l+".csv");
 });
 control.addEventListener("click",async()=>{
   if(busy)return;
   if(active){show(false,true);return;}
   if(data){show(true,true);return;}
   busy=true;failed=false;labels();
   try{
     data=await load();
     const stillFocused=doc.activeElement===control;
     show(true,stillFocused);
   }catch{
     failed=true;show(false,doc.activeElement===control);
   }finally{busy=false;labels();}
 });
 const Observer=doc.defaultView.MutationObserver;
 const observer=new Observer(labels);
 observer.observe(doc.documentElement,{attributes:true,attributeFilter:["lang"]});
 control.hidden=false;
 show(false);
 return {dispose:()=>observer.disconnect()};
}
function download(doc,text,name){
 const href=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));
 const a=node(doc,"a");a.href=href;a.download=name;doc.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(href),5000);
}
if(typeof document!=="undefined"){
 const root=document.getElementById("wave8-pses-data");
 if(root)connectFoldvTheme(root);
}
