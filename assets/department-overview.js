/* Department evidence overview: separate source measures, never a composite score. */
(()=>{'use strict';
const script=document.currentScript,main=document.querySelector('main');
if(!script||!main||document.getElementById('gce-department-overview'))return;
const base=new URL('../',script.src);
const slug=location.pathname.slice(base.pathname.length).replace(/\/?index\.html$|\/$/g,'');
const L=(en,fr)=>document.documentElement.lang.startsWith('fr')?fr:en;
const valid=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&!['X','x','*','-1','9999'].includes(String(v))&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100;
const fmt=v=>valid(v)?Number(v).toLocaleString(L('en-CA','fr-CA'),{maximumFractionDigits:2})+L('%',' %'):(['X','x','*','-1'].includes(String(v))?L('Suppressed','Supprimé'):L('Not available','Non disponible'));
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const fetchJSON=async path=>{const res=await fetch(new URL(path,base));if(!res.ok)throw Error(path);return res.json();};
const groups=[
 ['rac','v','Racialized','Racialized employees','Employés racisés'],
 ['ind','i','Indigenous','Indigenous employees','Employés autochtones'],
 ['pwd','d','Person with a disability','Persons with disabilities','Personnes en situation de handicap'],
 ['black','b','Black','Black employees','Employés noirs'],
 ['woman','w','Woman','Women','Femmes']
];
const root=el('section','gce-department-overview');root.id='gce-department-overview';root.setAttribute('aria-labelledby','gce-overview-title');root.dataset.noVisual='true';
function position(){
 const lang=document.documentElement.lang.startsWith('fr')?'fr':'en',panel=main.querySelector('#lang-'+lang),scope=panel||main,article=scope.querySelector('.page-grid > article')||scope.querySelector('article');
 const workforce=scope.querySelector('section[aria-labelledby="'+(lang==='fr'?'qui-travaille':'who-works')+'"]')||(lang==='fr'&&scope.querySelector('section[aria-labelledby="effectif-civil"]'))||scope.querySelector('section#representation');
 const section=workforce||article?.querySelector('section:has(> h2)');
 if(section){if(root.parentElement!==section)section.append(root);}
 else if(!root.isConnected)main.append(root);
}
position();
let org,embedded,model,profile,staff,rep,selected='rac',failed=false,ready=false;
function sourceLink(url,label){const a=el('a','',label);a.href=url;return a;}
function groupLabel(g){return L(g[3],g[4]);}
function render(){
 root.replaceChildren();
 const h=el('h3','','');h.id='gce-overview-title';h.textContent=L('Where barriers may exist','Où des obstacles peuvent exister');root.append(h);
 if(!org||!ready){root.append(el('p','',failed?L('Department overview unavailable. Existing evidence remains below.','Aperçu ministériel indisponible. Les données existantes figurent ci-dessous.'):L('Loading departmental evidence…','Chargement des données ministérielles…')));return;}
 root.append(el('p','',L(org.en,org.fr)+' · '+L('Three sources, one view. Each row has its own measure and population.','Trois sources, une vue. Chaque ligne a son propre indicateur et sa propre population.')));
 if(org.id==='dnd')root.append(el('p','gce-overview-base',L('Civilian public service employees only; Canadian Armed Forces figures are separate.','Fonctionnaires civils seulement; les données des Forces armées canadiennes sont distinctes.')));
 if(org.id==='dfo')root.append(el('p','gce-overview-base',L('The 2024 PSES and March 2025 representation figures precede the Coast Guard transfer. Staffing survey results retain their own published population.','Les données du SAFF 2024 et de la représentation en mars 2025 précèdent le transfert de la Garde côtière. Le sondage sur la dotation conserve sa propre population publiée.')));
 const label=el('label','gce-overview-picker',L('Employee group','Groupe d’employés')),select=el('select');select.id='gce-overview-group';label.htmlFor=select.id;
 for(const g of groups){const o=el('option','',groupLabel(g));o.value=g[0];select.append(o);}
 select.value=selected;select.addEventListener('change',()=>{selected=select.value;render();root.querySelector('select')?.focus();});label.append(select);root.append(label);
 const g=groups.find(g=>g[0]===selected),key=g[1];
 const block=(title,period,url,rows)=>{
  const section=el('section','gce-overview-source');section.append(el('h4','',title+' · '+period));
  if(!rows.some(r=>valid(r.a)||valid(r.b))&&!rows.some(r=>r.womenElsewhere)){section.append(el('p','gce-overview-base',L('No result is available in this view for '+groupLabel(g)+' in this source for this organization. Check the original source; nothing has been estimated.','Aucun résultat n’est disponible dans cette vue pour ce groupe (« '+groupLabel(g)+' ») dans cette source pour cet organisme. Consultez la source originale; rien n’a été estimé.')));if(url)section.append(sourceLink(url,L('Original source','Source originale')));root.append(section);return;}
  const table=el('table','gce-overview-table');const head=table.createTHead().insertRow();
  for(const label of [L('Measure','Indicateur'),groupLabel(g),L('Comparison','Comparaison'),L('Gap (points)','Écart (points)')]){const th=el('th','',label);th.scope='col';head.append(th);}
  const body=table.createTBody();
  for(const row of rows){
   const tr=body.insertRow(),th=el('th','',row.label);if(row.question)th.title=row.question;if(row.base)th.append(el('small','gce-overview-base',row.base));th.scope='row';tr.append(th);
   function cell(v){const td=el('td','');td.append(el('span','gce-overview-number',row.womenElsewhere?L('Shown in the representation section of this page','Présenté dans la section sur la représentation de cette page'):fmt(v)));if(valid(v)&&!row.womenElsewhere){const track=el('span','gce-overview-track'),fill=el('span','gce-overview-fill');fill.style.width=Number(v)+'%';track.append(fill);track.setAttribute('aria-hidden','true');td.append(track);}return td;}
   tr.append(cell(row.a),cell(row.b));
   const has=valid(row.a)&&valid(row.b),gap=has?Math.round((Number(row.a)-Number(row.b))*100)/100:null,less=has&&(row.direction==='lower'?gap>0:gap<0);
   const td=el('td',less?'gce-overview-gap':'',has?(gap>0?'+':'')+gap.toLocaleString(L('en-CA','fr-CA')):L('Not comparable','Non comparable'));
   if(less)td.append(el('small','',L('Review','À examiner')));tr.append(td);
  }
  table.createCaption().textContent=title+' · '+period+' · '+groupLabel(g);section.append(table,el('p','gce-overview-base',rows[0].comparison));if(url)section.append(sourceLink(url,L('Original source','Source originale')));if(url===model?.sources?.pses&&model?.sources?.overall)section.append(' · ',sourceLink(model.sources.overall,L('Department-wide survey source','Source du sondage ministériel')));root.append(section);
 };
 const groupRep=embedded?.representation?.[key]?.['2025'],women=embedded?.women;
 const a=key==='w'?women?.['Women (%)']:(embedded?groupRep?.[2]:rep?.['rep_'+key+'_2025']);
 const b=key==='w'?women?.['Departmental workforce availability for women (%)']:(embedded?groupRep?.[3]:rep?.['wfa_'+key+'_2025']);
 const womenElsewhere=key==='w'&&!embedded;
 const repRow={label:L('Workforce representation','Représentation de l’effectif'),a,b,womenElsewhere,direction:'higher',comparison:L('Comparison: published departmental workforce availability, where available.','Comparaison : disponibilité ministérielle publiée de la main-d’œuvre, lorsqu’elle existe.')};
 const surveyRows=[['Q65',L('Experienced discrimination','Discrimination vécue'),'lower'],['Q58',L('Experienced harassment','Harcèlement vécu'),'lower'],['Q42',L('Can start formal recourse without fear of reprisal','Peuvent entamer un recours officiel sans crainte de représailles'),'higher']].map(([q,label,direction])=>({label,direction,question:L(model?.definitions?.[q]?.en||q,model?.definitions?.[q]?.fr||q),a:profile?.groups?.[g[2]]?.questions?.[q]?.[0],b:profile?.overall?.[q]?.[0]??embedded?.overall?.[q]?.[0],comparison:L('Comparison: all departmental respondents, including the selected group.','Comparaison : ensemble des répondants ministériels, y compris le groupe choisi.')}));
 const staffingRows=[['STA_14A',L('Experienced staffing biases or barriers','Préjugés ou obstacles de dotation vécus'),'lower'],['STA_01E',L('Fairness of selection','Équité de la sélection'),'higher'],['STA_13',L('Staffing processes reduce barriers','Les processus de dotation réduisent les obstacles'),'higher']].map(([q,label,direction])=>({label,direction,question:L(model?.staffingQuestions?.[q]?.en||q,model?.staffingQuestions?.[q]?.fr||q),base:L(model?.staffingQuestions?.[q]?.base,model?.staffingQuestions?.[q]?.base_fr),a:staff?.[selected]?.[q],b:staff?.all?.[q],comparison:L('Comparison: all respondents for the same question. Staffing survey results are weighted; bases vary.','Comparaison : ensemble des répondants à la même question. Les résultats sont pondérés; les bases varient.')}));
 block(L('Representation','Représentation'),'2025',key==='w'?model?.sources?.women:model?.sources?.tbs,[repRow]);
 block(L('Public Service Employee Survey','Sondage auprès des fonctionnaires fédéraux'),'2024',model?.sources?.pses,surveyRows);
 block(L('PSC Staffing and Non-Partisanship Survey','Sondage sur la dotation et l’impartialité politique de la CFP'),'2025',model?.sources?.staffing,staffingRows);
 root.append(el('p','gce-overview-base',L('Red review markers indicate a less favourable descriptive comparison, not a finding of discrimination. The measures have different denominators and years; they are not combined or ranked. Missing values are not zero.','Les repères rouges indiquent une comparaison descriptive moins favorable, et non un constat de discrimination. Les indicateurs ont des dénominateurs et des années différents; ils ne sont ni combinés ni classés. Les valeurs manquantes ne sont pas des zéros.')));
 const download=el('button','',L('Download overview data (CSV)','Télécharger les données (CSV)'));download.type='button';
 download.onclick=()=>{const text=v=>valid(v)?String(Number(v)):(['X','x','*','-1'].includes(String(v))?L('Suppressed','Supprimé'):L('Not available','Non disponible'));const src={TBS:key==='w'?model?.sources?.women:model?.sources?.tbs,PSES:model?.sources?.pses,SNPS:model?.sources?.staffing};const rows=[[L('Organization','Organisme'),L('Employee group','Groupe d’employés'),L('Source','Source'),L('Year','Année'),L('Measure','Indicateur'),L('Question wording or base','Libellé de la question ou base'),L('Selected group (%)','Groupe choisi (%)'),L('Comparison group','Groupe de comparaison'),L('Comparison (%)','Comparaison (%)'),L('Gap (percentage points)','Écart (points de pourcentage)'),L('Source link','Lien vers la source')],...[[repRow,L('Treasury Board Secretariat workforce representation','Représentation de l’effectif du Secrétariat du Conseil du Trésor'),'2025','TBS'],...surveyRows.map(r=>[r,L('Public Service Employee Survey','Sondage auprès des fonctionnaires fédéraux'),'2024','PSES']),...staffingRows.map(r=>[r,L('PSC Staffing and Non-Partisanship Survey','Sondage sur la dotation et l’impartialité politique de la CFP'),'2025','SNPS'])].map(([row,source,period,k])=>[L(org.en,org.fr),groupLabel(g),source,period,row.label,[row.question,row.base].filter(Boolean).join(' | '),text(row.a),row.comparison.replace(/^[^:]*:\s*/,'').replace(/\.$/,''),text(row.b),valid(row.a)&&valid(row.b)?Math.round((Number(row.a)-Number(row.b))*100)/100:L('Not comparable','Non comparable'),src[k]||''])];const csv=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');const u=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=u;a.download=slug+'-evidence-overview-'+L('en','fr')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);};root.append(download);
}
render();
new MutationObserver(()=>{position();render();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
(async()=>{
 try{
  const registry=await fetchJSON('assets/department-pages.json');
  org=registry.organizations.find(o=>o.path.replace(/\/$/,'')===slug);
  if(!org||registry.redirects?.[org.id]){root.remove();return;}
  try{embedded=JSON.parse(document.getElementById('dp-data')?.textContent||'null');}catch{}
  if(embedded&&embedded.id!==org.id)embedded=null;
  if(embedded?.combinedPopulation){failed=true;org=null;render();return;}
  const [m,index,sn,cta]=await Promise.allSettled([fetchJSON('assets/department-page-model.json'),fetchJSON('assets/department-profile-index.json'),fetchJSON('data/snps-2025-by-organization.json'),embedded?Promise.resolve(null):fetchJSON('data/call-to-action-comparisons.json')]);
  model=m.value;
  const matching=cta.value?.organizations?.filter(o=>!o.shared_row&&(o.name_en===org.en||org.aliases?.includes(o.name_en)));
  rep=matching?.length===1?matching[0]:null;
  staff=embedded?.staffing||sn.value?.orgs?.[org.en];
  const indexName=embedded?.psesOrganization||org.en,entry=index.value?.organizations?.[indexName];
  if(entry?.path&&(!embedded?.psesEntry?.path||embedded.psesEntry.path===entry.path)&&'DecompressionStream'in window){
   try{const response=await fetch(new URL(entry.path,base));if(response.ok){const bytes=Uint8Array.from(atob((await response.text()).trim()),c=>c.charCodeAt(0));const decoded=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();if(decoded.organization===indexName)profile=decoded;}}catch{}
  }
  ready=true;render();
 }catch{failed=true;render();}
})();
})();
