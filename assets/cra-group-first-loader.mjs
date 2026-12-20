import {loadCraReportEvidence,craRowsForGroup} from './cra-report-evidence.mjs';
import {loadCraPses,craPsesRows} from './cra-pses-optional.mjs';
import {loadCraOccupations} from './cra-occupation-source.mjs';
import {loadCraAge} from './cra-age-source.mjs';
import {loadCraRegions} from './cra-work-location-source.mjs';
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
 en:['Workforce detail: representation by occupation','Occupation (published categories)','See what share of CRA employees in each occupation identified with the selected group. For racialized employees, the report uses the term “visible minorities.” The total is everyone in that CRA occupation as of March 31, 2025, excluding EX and DM. Compare the CRA share with the CRA labour market benchmark for the same occupation, not with a core public administration benchmark. The difference shows where to look more closely, not why a gap exists or how likely someone was to be hired. When CRA withholds a figure, the count, total and share are blank or marked Not published. The published benchmark is still shown.','Not published'],
 fr:['Détail de l’effectif : représentation par profession','Profession (catégories publiées)','Voyez la proportion des employés de chaque profession à l’ARC qui se sont identifiés comme membres du groupe sélectionné. Pour le personnel racisé, le rapport emploie le terme « minorités visibles ». Le total comprend tous les employés de cette profession à l’ARC au 31 mars 2025, sauf les groupes EX et DM. Comparez la proportion à l’ARC au repère de disponibilité sur le marché du travail de l’ARC pour la même profession, et non au repère de l’administration publique centrale. Un écart indique où approfondir l’examen, mais n’en explique pas la cause et ne mesure pas les chances d’être embauché. Quand l’ARC ne publie pas un résultat, les effectifs et la proportion sont laissés en blanc ou indiqués comme non publiés. Le repère publié reste affiché.','Non publié']
};
const W={
 en:['Workforce detail: representation by work location','Published work location','CRA employees outside EX and DM, March 31, 2025. The National Capital Region is separate from the rest of Ontario and Québec. Locations with fewer than 10 employees are excluded. No regional benchmark is published. For disability, the counts and percentages published for Newfoundland and Labrador and Nova Scotia do not agree. We leave those figures blank here and link to the original table.','Published figures do not reconcile'],
 fr:['Détail de l’effectif : représentation selon le lieu de travail','Lieu de travail publié','Employés de l’ARC hors groupes EX et DM, au 31 mars 2025. La région de la capitale nationale est distincte du reste de l’Ontario et du Québec. Les lieux comptant moins de 10 employés sont exclus. Aucun repère régional n’est publié. Pour les personnes en situation de handicap, les effectifs et les pourcentages publiés pour Terre-Neuve-et-Labrador et la Nouvelle-Écosse ne concordent pas. Nous laissons ces chiffres en blanc ici et renvoyons au tableau d’origine.','Les chiffres publiés ne concordent pas']
};
const OCC_EXTRA={
 en:{disability:'The disability benchmark comes from the 2022 Canadian Survey on Disability.',census:'This benchmark comes from the 2021 Census.',totals:'The occupational and national tables publish different group totals. This view shows named occupations only.'},
 fr:{disability:'Le repère pour les personnes en situation de handicap provient de l’Enquête canadienne sur l’incapacité de 2022.',census:'Ce repère provient du Recensement de 2021.',totals:'Les tableaux par profession et le tableau national publient des totaux de groupe différents. Cette vue présente uniquement les professions nommées.'}
};
const AGE={
 en:{topic:'Workforce detail: representation by age',band:'Age group',mean:'Average age (years)',note:'These March 31, 2025 age tables use their own published CRA workforce base (54,159). Average age includes executives and deputy ministers. This snapshot does not show hiring or retention trends.',columns:['Topic','Employee group selected','Measure','Age group','Snapshot','Published group count','Published age-group total','Percent','Average age (years)','Source CSV']},
 fr:{topic:'Effectif : représentation selon l’âge',band:'Groupe d’âge',mean:'Âge moyen (années)',note:'Ces tableaux au 31 mars 2025 utilisent l’effectif de référence publié par l’ARC (54 159). L’âge moyen comprend les membres de la direction et les sous-ministres. Ce portrait ne montre pas les tendances d’embauche ni de maintien en poste.',columns:['Sujet','Groupe sélectionné','Mesure','Groupe d’âge','Date de référence','Effectif publié du groupe','Total publié du groupe d’âge','Pourcentage','Âge moyen (années)','CSV source']}
};
export function craAgeScopedCsv(data,{lang,group}){
 const a=AGE[lang],quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 const rows=data.bands.map(r=>[a.topic,group,a.band,r.band,r.snapshot,group==='all'?null:r.count,r.total,r.percentRaw,null,r.sourceCsv]);
 rows.push([a.topic,group,a.mean,null,data.mean.snapshot,null,null,null,data.mean.valueRaw,data.mean.sourceCsv]);
 return '\uFEFF'+[a.columns,...rows].map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';
}
const CSV_LABELS={
 en:['Source family','Topic','Employee group selected','Survey comparison','Question or measure','Published cohort or scope','Period','Percent','Published group count','Published total','Rounded responses','CRA labour market availability percent','Status','Source'],
 fr:['Famille de sources','Sujet','Groupe sélectionné','Comparaison du sondage','Question ou mesure','Groupe ou population publié','Période','Pourcentage','Effectif publié du groupe','Total publié','Nombre arrondi de réponses','Disponibilité sur le marché du travail de l’ARC (%)','Statut','Source']
};
export function craScopedCsv(rows,{lang,topic,group,comparison='none',survey=false}){
 const quote=value=>'"'+String(value??'').replaceAll('"','""')+'"';
 const lines=[CSV_LABELS[lang]];
 for(const r of rows)lines.push(survey
  ? ['PSES 2024',topic,group,comparison,r.question,r.cohort,r.period,r.percent,'','',r.responseBase,'',r.status,r.officialSource]
  : ['CRA EEDI 2024-2025',topic,group,'',r.occupation??r.location??r.metric,r.occupation?r.sourceGroup:r.scope,r.snapshot??r.period,r.percentRaw??r.percent,r.count,r.total,'',r.benchmarkRaw??r.benchmarkPercent,r.status??'published',r.sourceCsv]);
 return '\uFEFF'+lines.map(line=>line.map(quote).join(',')).join('\r\n')+'\r\n';
}
const el=(tag,text)=>{const node=document.createElement(tag); if(text!=null)node.textContent=text;return node;};
const link=(href,text)=>{const a=el('a',text);a.href=href;return a;};
let initialCraPses;
const setup=(mount,lang)=>{
 const t=T[lang], p=P[lang], o=O[lang], w=W[lang], fmt=new Intl.NumberFormat(lang==='fr'?'fr-CA':'en-CA'), pct=new Intl.NumberFormat(lang==='fr'?'fr-CA':'en-CA',{minimumFractionDigits:1,maximumFractionDigits:1});
 const panel=el('section'), title=el('h3',t.title), help=el('p',t.tip);
 const status=el('p'), result=el('div'), exportButton=el('button',lang==='fr'?'Télécharger les résultats affichés (CSV)':'Download displayed results (CSV)');
 let exportState;
 exportButton.type='button';exportButton.disabled=true;exportButton.hidden=true;
 exportButton.addEventListener('click',()=>{
  if(!exportState)return;
  const {rows,meta}=exportState;
  const url=URL.createObjectURL(new Blob([meta.topic==='age'?craAgeScopedCsv(rows,meta):craScopedCsv(rows,meta)],{type:'text/csv;charset=utf-8'}));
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
 const [tl,topic]=filter(t.topic,[['workforce',t.workforce],['occupation',o[0]],['location',w[0]],['age',AGE[lang].topic],['staffing',t.staffing],['survey',p[0]],['harassment',p[1]],['accommodation',p[2]]]);
 const [cl,compare]=filter(p[3],[['none',p[4]],['overall',p[5]],['counterpart',p[6]]]);
 const surveyNote=el('p',p[11]), occupationNote=el('p',o[2]), locationNote=el('p',w[2]);locationNote.hidden=true;surveyNote.hidden=true;occupationNote.hidden=true;cl.hidden=true;
 gl.style.display=tl.style.display='block';
 status.setAttribute('role','status');result.className='table-scroll';result.tabIndex=0;result.setAttribute('role','region');result.setAttribute('aria-label',t.title);
 title.id='cra-report-reader-title-'+lang;panel.setAttribute('aria-labelledby',title.id);panel.append(title,help,surveyNote,occupationNote,locationNote,gl,tl,cl,status,exportButton,result);mount.append(panel);
 const sources={workforce:['1-1','2-1','6'],staffing:['5-1','5-2','5-3']};
 const ageCache=new Map();
 const cache=new Map(), occupationCache=new Map(), locationCache=new Map();
 let revision=0;
 const psesTopics=['survey','harassment','accommodation'];
 async function render(){
  const request=++revision, chosenTopic=topic.value, chosenGroup=group.value;
  result.replaceChildren();
  exportState=undefined;exportButton.hidden=true;exportButton.disabled=true;
  const psesIndex=psesTopics.indexOf(chosenTopic), isSurvey=psesIndex!==-1;
  cl.hidden=!isSurvey||!chosenGroup||chosenGroup==='all';surveyNote.hidden=!isSurvey;occupationNote.hidden=chosenTopic!=='occupation';
  const occupationalGroup=['indigenous','racialized','disability','women'].includes(chosenGroup);
  if(chosenTopic==='occupation'){
   const extra=OCC_EXTRA[lang];
   occupationNote.textContent=[o[2],occupationalGroup?(chosenGroup==='disability'?extra.disability:extra.census):'', ['disability','women'].includes(chosenGroup)?extra.totals:''].filter(Boolean).join(' ');
  }locationNote.hidden=chosenTopic!=='location';help.hidden=isSurvey||chosenTopic==='occupation'||chosenTopic==='location'||chosenTopic==='age';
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
  if(chosenTopic==='age'){
   if(chosenGroup!=='all'&&!occupationalGroup){status.textContent=t.empty;return;}
   const a=AGE[lang],all=chosenGroup==='all';
   try{
    if(!ageCache.has(chosenGroup))ageCache.set(chosenGroup,loadCraAge({group:chosenGroup,lang,repoBase:BASE}).catch(error=>{ageCache.delete(chosenGroup);throw error;}));
    const data=await ageCache.get(chosenGroup);
    if(request!==revision)return;
    if(!data){status.textContent=t.empty;return;}
    const note=el('p',a.note), mean=el('p',a.mean+': '+pct.format(data.mean.value)+' · ');
    mean.append(link(data.mean.sourceView,t.source+' 4.2'));
    const table=el('table'),caption=el('caption',a.topic+' : '+(all?p[5]:t.groups[chosenGroup])),thead=el('thead'),header=el('tr'),body=el('tbody');
    table.dataset.gceLocal='1';
    for(const title of all?[a.band,t.base]:[a.band,t.count,t.base,t.share]){
     const th=el('th',title);th.scope='col';header.append(th);
    }
    thead.append(header);
    for(const r of data.bands){
     const row=el('tr'),band=el('th',r.band);band.scope='row';row.append(band);
     for(const value of all?[fmt.format(r.total)]:[fmt.format(r.count),fmt.format(r.total),pct.format(r.percent)])row.append(el('td',value));
     body.append(row);
    }
    table.append(caption,thead,body);
    const source=el('p');source.append(link(data.total.sourceView,t.source+' 4.1'));
    result.append(note,mean,table,source);
    status.textContent='';enableExport(data,{topic:'age',group:chosenGroup});
   }catch{if(request===revision)status.textContent=t.failed;}
   return;
  }
  if(chosenTopic==='occupation'||chosenTopic==='location'){
   const byLocation=chosenTopic==='location', labels=byLocation?w:o;
   const detailCache=byLocation?locationCache:occupationCache;
   const loadDetail=byLocation?loadCraRegions:loadCraOccupations;
   try{
    if(!detailCache.has(chosenGroup)) detailCache.set(chosenGroup,loadDetail({group:chosenGroup,lang,repoBase:BASE}));
    const rows=await detailCache.get(chosenGroup);
    if(request!==revision)return;
    status.textContent=rows.length?'':t.empty;
    if(!rows.length)return;
    const table=el('table'), head=el('thead'), header=el('tr'), body=el('tbody');
    table.dataset.gceLocal='1';
    table.append(el('caption',labels[0]+' : '+(byLocation?t.groups[chosenGroup]:rows[0].sourceGroup)));
    for(const label of [labels[1],t.period,t.share,t.count,t.base,...(byLocation?[]:[t.benchmark]),t.source]){
     const h=el('th',label);h.scope='col';header.append(h);
    }
    head.append(header);table.append(head,body);
    for(const r of rows){
     const tr=el('tr'), name=el('th',r.occupation??r.location);name.scope='row';tr.append(name);
     for(const x of [r.snapshot,r.percent===null?labels[3]:pct.format(r.percent),r.count===null?'':fmt.format(r.count),r.total===null?'':fmt.format(r.total),...(byLocation?[]:[pct.format(r.benchmarkPercent)])])tr.append(el('td',x));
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
