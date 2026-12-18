import {loadCraReportEvidence,craRowsForGroup} from './cra-report-evidence.mjs';
import {loadCraPses,craPsesRows} from './cra-pses-optional.mjs';
import {loadCraOccupations} from './cra-occupation-source.mjs';
const BASE = new URL('../',import.meta.url);
const T={
 en:{title:'Explore CRA results by group',group:'Employee group',topic:'Topic',choose:'Choose an employee group',workforce:'Workforce representation',staffing:'Hiring, promotions and departures',empty:'This report does not publish a result for this selection.',loading:'Loading published results…',failed:'Some results could not load. The original tables and downloads are still available below.',metric:'Measure',period:'Period',share:'Share (%)',count:'Published group count',base:'Published total',benchmark:'CRA labour market availability (%)',source:'Original table',download:'Source CSV',tip:'These are separate published populations. CRA labour market availability is not core public administration workforce availability. The hiring figures cover new external hires and bridged students and cannot be directly compared with separations.',metrics:{executive:'Executive representation','workforce-excluding-ex-dm':'Workforce representation (excluding EX and DM)',hiring:'Hiring (new external hires and bridged students)',separation:'Reported departures',promotion:'Reported promotions'},groups:{indigenous:'Indigenous peoples',disability:'Persons with disabilities',racialized:'Racialized employees (published as “visible minorities”)',women:'Women','2slgbtqi-plus':'2SLGBTQI+'}},
 fr:{title:'Explorer les résultats de l’ARC par groupe',group:'Groupe d’employés',topic:'Sujet',choose:'Choisir un groupe d’employés',workforce:'Représentation dans l’effectif',staffing:'Embauche, promotions et départs',empty:'Ce rapport ne publie aucun résultat pour cette sélection.',loading:'Chargement des résultats publiés…',failed:'Certains résultats n’ont pas pu être chargés. Les tableaux et téléchargements d’origine restent disponibles ci-dessous.',metric:'Mesure',period:'Période',share:'Proportion (%)',count:'Effectif publié du groupe',base:'Total publié',benchmark:'Disponibilité sur le marché du travail à l’ARC (%)',source:'Tableau d’origine',download:'CSV source',tip:'Ces résultats portent sur des populations distinctes. La disponibilité sur le marché du travail de l’ARC diffère de celle de l’administration publique centrale. Les données sur l’embauche couvrent les nouvelles recrues externes et les étudiants intégrés. Elles ne peuvent pas être comparées directement aux départs.',metrics:{executive:'Représentation au sein de la direction','workforce-excluding-ex-dm':'Représentation dans l’effectif (hors groupes EX et DM)',hiring:'Embauche (nouvelles recrues externes et étudiants intégrés)',separation:'Départs déclarés',promotion:'Promotions déclarées'},groups:{indigenous:'Autochtones',disability:'Personnes en situation de handicap',racialized:'Personnes racisées (catégorie publiée : « minorités visibles »)',women:'Femmes','2slgbtqi-plus':'2ELGBTQI+'}}
};
const P={
 en:['Employee experience','Harassment and discrimination','Workplace accommodation','Compare with','No comparison','All CRA respondents','Relevant published comparison group','Survey group','Rounded responses to this question','Not published','Official source','The 2024 Public Service Employee Survey reports what respondents said, not formal complaint counts. Response counts are rounded and vary by question. The survey and workforce report cover different populations.','Black employees'],
 fr:['Expérience des employés','Harcèlement et discrimination','Mesures d’adaptation au travail','Comparer avec','Aucune comparaison','Ensemble des répondants de l’ARC','Groupe de comparaison publié','Groupe du sondage','Nombre arrondi de réponses à cette question','Non publié','Source officielle','Le Sondage auprès des fonctionnaires fédéraux de 2024 présente les réponses des participants, et non le nombre de plaintes officielles. Le nombre de réponses est arrondi et varie selon la question. Le sondage et le rapport sur l’effectif portent sur des populations distinctes.','Employés noirs']
};
const O={
 en:['Workforce detail: representation by occupation','Occupation (published categories)','See what share of CRA employees in each occupation identified as Indigenous or as members of the group the report calls “visible minorities.” The total is everyone in that CRA occupation as of March 31, 2025, excluding EX and DM. Compare the CRA share with the 2021 Census-based labour market benchmark for the same occupation, not with a core public administration benchmark. The difference shows where to look more closely, not why a gap exists or how likely someone was to be hired. When CRA withholds a figure, the count, total and share are blank or marked Not published. The published benchmark is still shown.','Not published'],
 fr:['Détail de l’effectif : représentation par profession','Profession (catégories publiées)','Voyez la proportion des employés de chaque profession à l’ARC qui se sont identifiés comme Autochtones ou comme membres du groupe que le rapport appelle « minorités visibles ». Le total comprend tous les employés de cette profession à l’ARC au 31 mars 2025, sauf les groupes EX et DM. Comparez la proportion à l’ARC au repère de disponibilité sur le marché du travail fondé sur le Recensement de 2021 pour la même profession, et non au repère de l’administration publique centrale. Un écart indique où approfondir l’examen, mais n’en explique pas la cause et ne mesure pas les chances d’être embauché. Quand l’ARC ne publie pas un résultat, les effectifs et la proportion sont laissés en blanc ou indiqués comme non publiés. Le repère publié reste affiché.','Non publié']
};
const CSV_LABELS={
 en:['Source family','Topic','Employee group selected','Survey comparison','Question or measure','Published cohort or scope','Period','Percent','Published group count','Published total','Rounded responses','CRA labour market availability percent','Status','Source'],
 fr:['Famille de sources','Sujet','Groupe sélectionné','Comparaison du sondage','Question ou mesure','Groupe ou population publié','Période','Pourcentage','Effectif publié du groupe','Total publié','Nombre arrondi de réponses','Disponibilité sur le marché du travail de l’ARC (%)','Statut','Source']
};
export function craScopedCsv(rows,{lang,topic,group,comparison='none',survey=false}){
 const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"';
 const lines=[CSV_LABELS[lang]];
 for(const r of rows)lines.push(survey
  ? ['PSES 2024',topic,group,comparison,r.question,r.cohort,r.period,r.percent,'','',r.responseBase,'',r.status,r.officialSource]
  : ['CRA EEDI 2024-2025',topic,group,'',r.occupation??r.metric,r.occupation?r.sourceGroup:r.scope,r.snapshot??r.period,r.percentRaw??r.percent,r.count,r.total,'',r.benchmarkRaw??r.benchmarkPercent,r.status??'published',r.sourceCsv]);
 return '\uFEFF'+lines.map(line=>line.map(quote).join(',')).join('\r\n')+'\r\n';
}
const el=(tag,text)=>{const node=document.createElement(tag); if(text!=null)node.textContent=text;return node;};
const link=(href,text)=>{const a=el('a',text);a.href=href;return a;};
let initialCraPses;
const setup=(mount,lang)=>{
 const t=T[lang], p=P[lang], o=O[lang], fmt=new Intl.NumberFormat(lang==='fr'?'fr-CA':'en-CA'), pct=new Intl.NumberFormat(lang==='fr'?'fr-CA':'en-CA',{minimumFractionDigits:1,maximumFractionDigits:1});
 const panel=el('section'), title=el('h3',t.title), help=el('p',t.tip);
 const status=el('p'), result=el('div'), exportButton=el('button',lang==='fr'?'Télécharger les résultats affichés (CSV)':'Download displayed results (CSV)');
 let exportState;
 exportButton.type='button';exportButton.disabled=true;exportButton.hidden=true;
 exportButton.addEventListener('click',()=>{
  if(!exportState)return;
  const {rows,meta}=exportState;
  const url=URL.createObjectURL(new Blob([craScopedCsv(rows,meta)],{type:'text/csv;charset=utf-8'}));
  const a=el('a');a.href=url;a.download='cra-'+meta.topic+'-'+meta.group+'-'+lang+'.csv';
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 function enableExport(rows,meta){
  exportState={rows,meta:{lang,...meta}};exportButton.hidden=false;exportButton.disabled=false;
 }
 const filter=(name,opts)=>{
   const l=el('label',name+' '), s=el('select');
   for(const [v,txt] of opts){const o=el('option',txt);o.value=v;s.append(o);}
   l.append(s);return [l,s];
 };
 const [gl,group]=filter(t.group,[['',t.choose],['all',p[5]],...Object.entries(t.groups),['black',p[12]]]);
 const [tl,topic]=filter(t.topic,[['workforce',t.workforce],['occupation',o[0]],['staffing',t.staffing],['survey',p[0]],['harassment',p[1]],['accommodation',p[2]]]);
 const [cl,compare]=filter(p[3],[['none',p[4]],['overall',p[5]],['counterpart',p[6]]]);
 const surveyNote=el('p',p[11]), occupationNote=el('p',o[2]);surveyNote.hidden=true;occupationNote.hidden=true;cl.hidden=true;
 gl.style.display=tl.style.display='block';
 status.setAttribute('role','status');result.className='table-scroll';result.tabIndex=0;result.setAttribute('role','region');result.setAttribute('aria-label',t.title);
 title.id='cra-report-reader-title-'+lang;panel.setAttribute('aria-labelledby',title.id);panel.append(title,help,surveyNote,occupationNote,gl,tl,cl,status,exportButton,result);mount.append(panel);
 const sources={workforce:['1-1','2-1','6'],staffing:['5-1','5-2','5-3']};
 const cache=new Map(), occupationCache=new Map();
 let revision=0;
 const psesTopics=['survey','harassment','accommodation'];
 async function render(){
  const request=++revision, chosenTopic=topic.value, chosenGroup=group.value;
  result.replaceChildren();
  exportState=undefined;exportButton.hidden=true;exportButton.disabled=true;
  const psesIndex=psesTopics.indexOf(chosenTopic), isSurvey=psesIndex!==-1;
  cl.hidden=!isSurvey||!chosenGroup||chosenGroup==='all';surveyNote.hidden=!isSurvey;occupationNote.hidden=chosenTopic!=='occupation';help.hidden=isSurvey||chosenTopic==='occupation';
  compare.options[2].disabled=!['indigenous','disability','racialized','black','2slgbtqi-plus'].includes(chosenGroup);
  if(compare.options[2].disabled&&compare.value==='counterpart')compare.value='none';
  if(!chosenGroup){status.textContent=t.choose;return;}
  status.textContent=t.loading;
  if(isSurvey){
   try{
    initialCraPses??=loadCraPses({repoBase:BASE});
    const d=await initialCraPses;
    if(request!==revision)return;
    const rows=craPsesRows(d.partition,d.model,{group:chosenGroup,topic:chosenTopic,compare:chosenGroup==='all'?'none':compare.value,lang,repoBase:BASE});
    status.textContent=rows.length?'':t.empty;
    if(!rows.length)return;
    const table=el('table'), head=el('thead'), header=el('tr'), body=el('tbody');
    table.dataset.gceLocal='1';
    table.append(el('caption',p[psesIndex]));
    for(const label of [t.metric,p[7],t.period,t.share,p[8],p[10]]){
     const h=el('th',label);h.scope='col';header.append(h);
    }
    head.append(header);table.append(head,body);
    for(const r of rows){
     const tr=el('tr'), name=el('th',r.label);name.scope='row';tr.append(name);
     for(const x of [r.cohort,r.period,r.percent===null?p[9]:pct.format(r.percent),r.responseBase===null?'':fmt.format(r.responseBase)])tr.append(el('td',x));
     const td=el('td');td.append(link(r.officialSource,p[10]+' '+r.question));tr.append(td);body.append(tr);
    }
    result.append(table);
    enableExport(rows,{topic:chosenTopic,group:chosenGroup,comparison:chosenGroup==='all'?'none':compare.value,survey:true});
   }catch(error){if(request===revision)status.textContent=t.failed;}
   return;
  }
  if(chosenTopic==='occupation'){
   try{
    if(!occupationCache.has(chosenGroup)) occupationCache.set(chosenGroup,loadCraOccupations({group:chosenGroup,lang,repoBase:BASE}));
    const rows=await occupationCache.get(chosenGroup);
    if(request!==revision)return;
    status.textContent=rows.length?'':t.empty;
    if(!rows.length)return;
    const table=el('table'), head=el('thead'), header=el('tr'), body=el('tbody');
    table.dataset.gceLocal='1';
    table.append(el('caption',o[0]+' : '+rows[0].sourceGroup));
    for(const label of [o[1],t.period,t.share,t.count,t.base,t.benchmark,t.source]){
     const h=el('th',label);h.scope='col';header.append(h);
    }
    head.append(header);table.append(head,body);
    for(const r of rows){
     const tr=el('tr'), name=el('th',r.occupation);name.scope='row';tr.append(name);
     for(const x of [r.snapshot,r.percent===null?o[3]:pct.format(r.percent),r.count===null?'':fmt.format(r.count),r.total===null?'':fmt.format(r.total),pct.format(r.benchmarkPercent)])tr.append(el('td',x));
     const td=el('td');td.append(link(r.sourceView,t.source+' '+r.table),document.createTextNode(' · '),link(r.sourceCsv,t.download+' '+r.table));tr.append(td);body.append(tr);
    }
    result.append(table);
    enableExport(rows,{topic:chosenTopic,group:chosenGroup});
   }catch(error){if(request===revision)status.textContent=t.failed;}
   return;
  }
  if(!cache.has(chosenTopic)) cache.set(chosenTopic,loadCraReportEvidence({lang,repoBase:BASE,tables:sources[chosenTopic]}));
  const data=await cache.get(chosenTopic).catch(()=>({rows:[],unavailable:sources[chosenTopic]}));
  if(request!==revision)return;
  const rows=craRowsForGroup(data.rows,chosenGroup);
  status.textContent=data.unavailable.length?t.failed:rows.length?'':t.empty;
  if(!rows.length)return;
  const table=el('table'), cap=el('caption',t[chosenTopic]+' : '+t.groups[chosenGroup]), head=el('thead'), header=el('tr'), body=el('tbody');
  table.dataset.gceLocal='1';
  const hasBenchmark=chosenTopic==='workforce'&&chosenGroup!=='2slgbtqi-plus';
  for(const label of [t.metric,t.period,t.share,t.count,t.base,...(hasBenchmark?[t.benchmark]:[]),t.source]){
    const h=el('th',label);h.scope='col';header.append(h);
  }
  head.append(header);table.append(cap,head,body);
  for(const r of rows){
   const row=el('tr'), name=el('th',t.metrics[r.metric==='representation'?r.scope:r.metric]);name.scope='row';row.append(name);
   for(const cell of [r.snapshot??r.period,pct.format(r.percent),fmt.format(r.count),fmt.format(r.total),...(hasBenchmark?[pct.format(r.benchmarkPercent)]:[])])row.append(el('td',cell));
   const td=el('td');td.append(link(r.sourceView,t.source+' '+r.table),document.createTextNode(' · '),link(r.sourceCsv,t.download+' '+r.table));row.append(td);body.append(row);
  }
  result.append(table);
  enableExport(rows,{topic:chosenTopic,group:chosenGroup});
 }
 group.addEventListener('change',render);topic.addEventListener('change',render);compare.addEventListener('change',render);
 for(const a of document.querySelectorAll('a[data-cra-topic][href="#'+mount.id+'"]')){
  if(!Object.hasOwn(sources,a.dataset.craTopic)&&!psesTopics.includes(a.dataset.craTopic))continue;
  a.parentElement.hidden=false;
  a.addEventListener('click',()=>{topic.value=a.dataset.craTopic;render();requestAnimationFrame(()=>group.focus({preventScroll:true}));});
 }
 group.value='all';topic.value='survey';render();
};
for(const lang of ['en','fr']){
 const mount=document.querySelector('[data-cra-evidence-mount="'+lang+'"]');
 if(mount)setup(mount,lang);
}
