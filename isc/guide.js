/* ISC: source retrieval, published percentages and local display settings. */
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const L=(l,a,b)=>l==='fr'?b:a;
const valid=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&!['X','x','*','-1','9999'].includes(String(v))&&Number.isFinite(Number(v));
const pct=(v,l)=>valid(v)?Number(v).toLocaleString(l)+(l==='fr'?' %':'%'):['X','x','*','-1'].includes(String(v))?L(l,'Suppressed','Supprimé'):L(l,'Not available / not applicable','Non disponible / sans objet');
const topics={experience:['Q12','Q24','Q42','Q45','Q47','Q51','Q81'],harassment:['Q58','Q65','Q63','Q70','Q72'],accommodation:['Q84','Q85','Q86','Q87','Q88'],hiring:['STA_14A','STA_13','STA_01A']};
const staffingLabels={STA_14A:['Experienced a bias or barrier','Préjugé ou obstacle subi'],STA_13:['Staffing processes reduce bias and barriers','Les processus réduisent les préjugés et obstacles'],STA_01A:['Transparent staffing','Dotation transparente']};
const staffGroup={all:'all',Indigenous:'ind',Black:'black',Racialized:'rac','Person with a disability':'pwd',Woman:'woman',Man:'man'};
let prefs={size:100,contrast:false,spacing:false,motion:false,tables:false};
try{const saved=JSON.parse(localStorage.getItem('isc-display-v1')||'null');if(saved&&typeof saved==='object'){for(const k of ['contrast','spacing','motion','tables'])prefs[k]=saved[k]===true;if([100,112,125,150].includes(saved.size))prefs.size=saved.size;}}catch(e){}
function applyPrefs(){document.documentElement.style.setProperty('--text-scale',prefs.size/100);for(const[k,c]of [['contrast','high-contrast'],['spacing','more-spacing'],['motion','less-motion'],['tables','tables-only']])document.body.classList.toggle(c,prefs[k]);$('#text-size').value=String(prefs.size);for(const[id,k]of [['high-contrast','contrast'],['text-spacing','spacing'],['reduce-motion','motion'],['prefer-tables','tables']])$('#'+id).checked=prefs[k];try{localStorage.setItem('isc-display-v1',JSON.stringify(prefs));}catch(e){}}
const panel=$('#accessibility-panel'),toggle=$('#accessibility-toggle');
function closePanel(){panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus();}
toggle.addEventListener('click',()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)$('#accessibility-title').focus();});
$('#close-accessibility').addEventListener('click',closePanel);panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closePanel();}});
$('#text-size').addEventListener('change',e=>{prefs.size=Number(e.target.value);applyPrefs();});
for(const[id,k]of [['high-contrast','contrast'],['text-spacing','spacing'],['reduce-motion','motion'],['prefer-tables','tables']])$('#'+id).addEventListener('change',e=>{prefs[k]=e.target.checked;applyPrefs();});
$('#reset-display').addEventListener('click',()=>{prefs={size:100,contrast:false,spacing:false,motion:false,tables:false};applyPrefs();});applyPrefs();
/* Unified group-first reader. Original source tables remain available on demand. */
const readJSON=path=>fetch(path).then(r=>{if(!r.ok)throw Error(path);return r.json();});
const load=Promise.all([readJSON('data/reading-evidence.json'),readJSON('data/survey-summary.json'),readJSON('../assets/department-page-model.json'),readJSON('../data/isc-women-representation-2021-2025.json')]);
/* Pure adapter: caller fetches the two existing CSVs; no DOM or global state. */
function iscBreakdowns(staffCsv, workforceCsv, racialStaffCsv=null) {
  function csv(text) {
    let rows=[], row=[], cell='', quote=false;
    text=text.replace(/^\uFEFF/,'');
    const end=()=>{row.push(cell);cell='';if(row.some(Boolean))rows.push(row);row=[];};
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++;}else quote=!quote;}
      else if(!quote&&c===','){row.push(cell);cell='';}
      else if(!quote&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;end();}
      else cell+=c;
    }
    if(quote)throw Error('Unclosed CSV quote');
    end();
    const header=rows.shift();
    if(!header||new Set(header).size!==header.length||rows.some(r=>r.length!==header.length))throw Error('Unexpected CSV shape');
    return rows.map(r=>Object.fromEntries(header.map((k,i)=>[k,r[i]])));
  }
  const pick=(l,p)=>l==='fr'?p[1]:p[0];
  const num=x=>x===''||x===undefined?null:(Number.isFinite(Number(x))?Number(x):null);
  const sources={
    en:'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-sub-group-department-persons-disabilities.html',
    fr:'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-sous-groupe-designe-ministere-organisme-personnes-handicapees.html'
  };
  const eligible={
    STA_14A:['Respondents who took part in an advertised staffing process','Personnes ayant participé à un processus de dotation annoncé'],
    STA_09C:['Respondents who took part in a staffing activity','Personnes ayant participé à une activité de dotation'],
    STA_13:['All survey respondents','Ensemble des répondants au sondage'],
    STA_04:['All survey respondents','Ensemble des répondants au sondage'],
    STA_01A:['Respondents who answered this question','Personnes ayant répondu à cette question'],
    STA_01E:['Respondents who answered this question','Personnes ayant répondu à cette question'],
    STA_01F:['Respondents who answered this question','Personnes ayant répondu à cette question']
  };
  const S=staffCsv===null?[]:csv(staffCsv).filter(r=>r.organization_en==='Indigenous Services Canada'&&r.survey_year==='2025'&&['GC-0161','GC-0162'].includes(r.register_id));
  const W=workforceCsv===null?[]:csv(workforceCsv).filter(r=>r.organization_en==='Indigenous Services Canada'&&r.snapshot_date==='2025-03-31'&&r.employment_equity_population==='8389');
  if((staffCsv!==null&&S.length!==86)||(workforceCsv!==null&&W.length!==6)||S.some(r=>!eligible[r.question_code]))throw Error('Unexpected ISC publication slice');
  let M=[];
  if(racialStaffCsv!==null){
    try{
      const projected=csv(racialStaffCsv).filter(r=>r.register_id==='GC-0165'&&r.survey_year==='2025'&&r.organization_en==='Indigenous Services Canada');
      if(projected.length!==54||new Set(projected.map(r=>r.subgroup_en)).size!==8||new Set(projected.map(r=>r.subgroup_en+'|'+r.question_code)).size!==54||projected.some(r=>!eligible[r.question_code]))throw Error('Unexpected ISC GC-0165 slice');
      M=projected;
    }catch{M=[];}
  }
  const cache={};
  for(const id of ['GC-0161','GC-0162','GC-0165']){
    const a=(id==='GC-0165'?M:S).filter(r=>r.register_id===id), groups=new Map();
    for(const r of a){
      if(!groups.has(r.subgroup_en))groups.set(r.subgroup_en,{choice:{value:r.subgroup_en,en:r.subgroup_en,fr:r.subgroup_fr},rows:[]});
      const v=groups.get(r.subgroup_en);if(v.rows.some(q=>q.question_code===r.question_code))throw Error('Duplicate staffing key');v.rows.push(r);
    }
    cache[id]=groups;
  }
  cache['disability-type']=new Map(W.map(r=>[r.group_en,{choice:{value:r.group_en,en:r.group_en,fr:r.group_fr},rows:[r]}]));
  return {
    dimensions:[{value:'GC-0161',en:'Sexual orientation',fr:'Orientation sexuelle'},{value:'GC-0162',en:'Gender identity',fr:'Identité de genre'},{value:'GC-0165',en:'Racialized subgroups (staffing survey only)',fr:'Sous-groupes racisés (sondage sur la dotation seulement)'},{value:'disability-type',en:'Disability type (workforce)',fr:'Type d’incapacité (effectif)'}],
    choices:id=>[...(cache[id]?.values()||[])].map(x=>x.choice),
    rows(id,choice,l='en'){
      const group=cache[id]?.get(choice);
      if(!group)return [];
      if(id==='disability-type')return group.rows.map(r=>({id:'disability-type-2025',topic:'representation',label:pick(l,['Share of employment equity workforce','Part de l’effectif visé par l’équité en emploi']),source:pick(l,['Treasury Board employment equity workforce data','Données du Conseil du Trésor sur l’effectif visé par l’équité en emploi']),year:'2025',a:num(r.percent_of_employment_equity_population),b:null,n:num(r.employee_count),base:pick(l,['March 31, 2025; 8,389 employees in the employment equity population. Voluntary self-identification; disability types overlap.','Au 31 mars 2025; 8 389 employés dans la population visée par l’équité en emploi. Auto-identification volontaire; les types d’incapacité se chevauchent.']),url:sources[l],compare:null}));
      return group.rows.map(r=>({id:r.question_code,topic:'hiring',label:r['measure_'+l],source:pick(l,['Staffing and Non-Partisanship Survey','Sondage sur la dotation et l’impartialité politique'])+' · '+id,year:'2025',a:num(r.subgroup_pct),b:num(r.org_all_pct),n:null,weightedBase:num(r.subgroup_n),weightedComparisonBase:num(r.org_all_n),base:pick(l,eligible[r.question_code])+'; '+pick(l,['weighted bases are not employee headcounts','les bases pondérées ne sont pas des effectifs'])+(['STA_01A','STA_01E','STA_01F'].includes(r.question_code)?pick(l,['. The result combines responses of “moderate” or “great extent”','. Le résultat combine les réponses « dans une certaine mesure » et « dans une grande mesure »']):''),url:r['source_url_'+l],compare:pick(l,['All eligible ISC respondents','Ensemble des répondants admissibles de SAC'])}));
    }
  };
}


/* ISC Indigenous subgroup supplement. Pure adapter, same evidence table. */
function iscIndigenousSupplement(staffCsv) {
  function csv(text) {
    let rows=[], row=[], cell='', quote=false;
    text=text.replace(/^\uFEFF/,'');
    const end=()=>{row.push(cell);cell='';if(row.some(Boolean))rows.push(row);row=[];};
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++;}else quote=!quote;}
      else if(!quote&&c===','){row.push(cell);cell='';}
      else if(!quote&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;end();}
      else cell+=c;
    }
    if(quote)throw Error('Unclosed CSV quote');
    end();
    const header=rows.shift();
    if(!header||new Set(header).size!==header.length||rows.some(r=>r.length!==header.length))throw Error('Unexpected CSV shape');
    return rows.map(r=>Object.fromEntries(header.map((k,i)=>[k,r[i]])));
  }
  const pick=(l,p)=>l==='fr'?p[1]:p[0];
  const num=x=>x===''||x===undefined?null:(Number.isFinite(Number(x))?Number(x):null);
  const eligible={
    STA_14A:['Respondents who took part in an advertised staffing process','Personnes ayant participé à un processus de dotation annoncé'],
    STA_09C:['Respondents who took part in a staffing activity','Personnes ayant participé à une activité de dotation'],
    STA_13:['All survey respondents','Ensemble des répondants au sondage'],
    STA_04:['All survey respondents','Ensemble des répondants au sondage'],
    STA_01A:['Respondents who answered this question','Personnes ayant répondu à cette question'],
    STA_01E:['Respondents who answered this question','Personnes ayant répondu à cette question'],
    STA_01F:['Respondents who answered this question','Personnes ayant répondu à cette question']
  };

  const aliases=Object.freeze({'First Nation':'First Nations','Métis':'Métis','Inuk (Inuit)':'Inuk (Inuit)'});
  const workforce=Object.freeze({'First Nation':[1545,18.4],'Métis':[609,7.3],'Inuk (Inuit)':[44,0.5]});
  const sources={
    en:'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-sub-group-department-indigenous-peoples.html',
    fr:'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-sous-groupe-designe-ministere-peuples-autochtones.html'
  };
  const rows=csv(staffCsv).filter(r=>r.register_id==='GC-0166'&&r.survey_year==='2025'&&r.organization_en==='Indigenous Services Canada'&&Object.values(aliases).includes(r.subgroup_en));
  const pairs=new Set(rows.map(r=>r.subgroup_en+'|'+r.question_code));
  if(rows.length!==19||pairs.size!==19||rows.some(r=>!eligible[r.question_code]||num(r.subgroup_pct)===null||num(r.subgroup_n)===null))throw Error('Unexpected ISC Indigenous staffing slice');
  return function supplementalRows(group,l='en'){
    if(!Object.hasOwn(aliases,group))return [];
    const [n,a]=workforce[group];
    const rep={id:'indigenous-subgroup-rep2025',topic:'representation',label:pick(l,['Share of employment equity workforce','Part de l’effectif visé par l’équité en emploi']),source:pick(l,['Treasury Board employment equity workforce data','Données du Conseil du Trésor sur l’effectif visé par l’équité en emploi']),year:'2025',a,b:null,n,base:pick(l,['March 31, 2025; share of the 8,389 employees in the ISC employment equity population. No subgroup workforce availability benchmark is published in this source.','Au 31 mars 2025; part des 8 389 employés de SAC visés par l’équité en emploi. Cette source ne publie pas de point de référence de disponibilité pour ce sous-groupe.']),url:sources[l],compare:null};
    const staff=rows.filter(r=>r.subgroup_en===aliases[group]).map(r=>({
      id:r.question_code,topic:'hiring',label:r['measure_'+l],source:pick(l,['Staffing and Non-Partisanship Survey','Sondage sur la dotation et l’impartialité politique'])+' · GC-0166',year:'2025',a:num(r.subgroup_pct),b:num(r.org_all_pct),n:num(r.subgroup_n),countKind:'weighted',weightedBase:num(r.subgroup_n),weightedComparisonBase:num(r.org_all_n),base:pick(l,eligible[r.question_code])+'; '+pick(l,['weighted survey bases are not employee headcounts','les bases pondérées ne sont pas des effectifs']),url:r['source_url_'+l],question:pick(l,[r.measure_en,r.measure_fr])+(['STA_01A','STA_01E','STA_01F'].includes(r.question_code)?pick(l,[' (moderate or great extent)',' (dans une certaine ou grande mesure)']):''),compare:pick(l,['All eligible ISC respondents','Ensemble des répondants admissibles de SAC'])
    }));
    return [rep,...staff];
  };
}

function csv(text) {
  let rows=[], row=[], cell='', quote=false;
  text=text.replace(/^\uFEFF/,'');
  const end=()=>{row.push(cell);cell='';if(row.some(Boolean))rows.push(row);row=[];};
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++;}else quote=!quote;}
    else if(!quote&&c===','){row.push(cell);cell='';}
    else if(!quote&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;end();}
    else cell+=c;
  }
  if(quote)throw Error('Unclosed CSV quote');
  end();
  const header=rows.shift();
  if(!header||new Set(header).size!==header.length||rows.some(r=>r.length!==header.length))throw Error('Unexpected CSV shape');
  return rows.map(r=>Object.fromEntries(header.map((k,i)=>[k,r[i]])));
}

const iscRacializedWorkforce = Object.freeze({
 path:'racialized-employees/isc-racialized-subgroups.csv',
 source:{
 en:'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-sub-group-department-members-visible-minorities.html',
 fr:'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-sous-groupe-designe-ministere-membres-minorites-visibles.html'
 },
 // Only exact cross-source navigation labels; no join, denominator sharing, or sums.
 sameDisplayLabel:Object.freeze({'Black':'Black','Southeast Asian':'Southeast Asian'})
});
function makeIscRacializedWorkforceRows(records,l,workforceLabel) {
 const seen=new Set();
 if(records.length!==55)throw Error('ISC subgroup workforce: unexpected row count');
 for(const r of records) {
  const k=r.year+'|'+r.en;
  if(seen.has(k)||!/^202[1-5]$/.test(r.year)||!r.en||!r.fr||!/^\d+$/.test(r.total)||r.source!=='tbs-subgroups')throw Error('ISC subgroup workforce: unexpected key');
  seen.add(k);
  if(r.status==='suppressed') { if(r.count!==''||r.share!=='')throw Error('ISC subgroup workforce: suppression'); }
  else if(r.status!=='published'||!/^\d+$/.test(r.count)||!/^\d+(?:\.\d+)?$/.test(r.share)||+r.share>100||+r.count>+r.total)throw Error('ISC subgroup workforce: evidence');
 }
 return records.filter(r=>r.en===workforceLabel).sort((a,b)=>Number(b.year)-Number(a.year)).map(r=>({
  id:'subgroup-representation-'+r.year,topic:'representation',year:r.year,
  label:(l==='fr'?r.fr:r.en)+' · '+r.year,source:l==='fr'?'SCT : équité en matière d’emploi':'TBS employment equity',
  a:r.status==='suppressed'?null:r.share,b:null,n:r.status==='suppressed'?null:r.count,
  suppressed:r.status==='suppressed',
  compare:l==='fr'?'Aucun repère publié':'No benchmark published',
  base:(l==='fr'?'Part de l’effectif visé par l’équité en emploi à SAC, selon l’auto-identification volontaire. Aucun repère de disponibilité n’est publié pour ce sous-groupe. Effectif du ministère : ':'Share of ISC’s employment-equity workforce, based on voluntary self-identification. No workforce availability benchmark is published for this subgroup. Department population: ')+r.total,
  url:iscRacializedWorkforce.source[l==='fr'?'fr':'en']
 }));
}
function makeRacialRows(text){
 const records=csv(text);makeIscRacializedWorkforceRows(records,'en','Black');
 const choices=[...new Map(records.map(r=>[r.en,r])).values()].filter(r=>!Object.hasOwn(iscRacializedWorkforce.sameDisplayLabel,r.en)).map(r=>({value:'workforce:'+r.en,en:r.en,fr:r.fr,label:r.en}));
 const aliases=new Map(choices.map(r=>[r.value,r.label]));aliases.set('Southeast Asian','Southeast Asian');
 return {choices,rows:(group,l)=>aliases.has(group)?makeIscRacializedWorkforceRows(records,l,aliases.get(group)).map(r=>({...r,a:r.suppressed?'X':r.a})):[]};
}


let indigenousRows=()=>[],racialRows=()=>[],racialChoices=[];
const firstNations=new Set(['First Nation','Métis','Inuk (Inuit)','Indigenous, Woman','Indigenous, Executives']);
const racialGroups=new Set(['Arab','Another racial group','East Asian','South Asian','Southeast Asian','West Asian','Latin American','White','Racialized, Executives','Racialized, Woman']);
const disabilityGroups=/^Person with a .*(?:disability|health condition)$/;
const sexGroups=new Set(['2SLGBTQIA+','Another gender','Transgender','Intersex','Two-Spirit','Asexual','Bisexual','Gay','Heterosexual','Lesbian','Pansexual','Queer','Questioning','Another sexual orientation']);
const familyLabels={
 records:['Staffing records for the whole department','Données administratives sur la dotation de l’ensemble du ministère','Counts by published category, not rates or unique people.','Nombres par catégorie publiée, et non des taux ou des personnes distinctes.'],
 representation:['Who works here','Qui fait partie de l’effectif','Treasury Board workforce figures describe representation at a point in time. Availability is shown only when published.','Les chiffres du Conseil du Trésor décrivent la représentation à une date donnée. La disponibilité est indiquée uniquement si elle est publiée.'],
 employee:['What employees reported about work','Ce que le personnel a déclaré sur le travail','The Public Service Employee Survey covers workplace experience, including career development, discrimination and accommodation. Its figures are responses, not case counts.','Le Sondage auprès des fonctionnaires fédéraux porte sur l’expérience au travail, notamment le perfectionnement, la discrimination et les mesures d’adaptation. Il présente des réponses, pas des nombres de cas.'],
 staffing:['What people reported about staffing','Ce que les répondants ont déclaré sur la dotation','The Staffing and Non-Partisanship Survey covers experiences and views of staffing. Results are weighted and are not counts of hires or appointments.','Le Sondage sur la dotation et l’impartialité politique porte sur les expériences et les perceptions de la dotation. Les résultats sont pondérés et ne comptent pas les embauches ni les nominations.']
};
function rowFamily(r){return r.family==='records'?'records':r.topic==='representation'?'representation':r.id.startsWith('STA_')?'staffing':'employee';}
function sourceBody(rows,locale,draw){const fr=locale==='fr';
 return ['representation','employee','staffing','records'].map(k=>{const matched=rows.filter(r=>rowFamily(r)===k);if(!matched.length&&(selectedTopic!=='all'||k==='records'))return '';const title=familyLabels[k][fr?1:0],intro=familyLabels[k][fr?3:2],id='isc-source-'+locale+'-'+k;
 return '<tbody aria-labelledby="'+id+'"><tr class="guide-source-family"><th id="'+id+'" scope="rowgroup" colspan="3">'+esc(title)+'<small>'+esc(intro)+'</small></th></tr>'+
 (matched.length?matched.map(draw).join(''):'<tr><td colspan="3">'+esc(k==='employee'&&exactSubgroups.has(selection)?exactEmployeeGap(locale):L(locale,'No result is available here for this group in this dataset.','Aucun résultat n’est affiché ici pour ce groupe dans cet ensemble de données.'))+'</td></tr>')+'</tbody>';}).join('');
}
function catalogGroup(root){const l=root.dataset.lang,select=$('.guide-group',root);
 const has=new Set([...select.options].map(o=>o.value));
 function addGroup(en,fr,entries){const list=entries.filter(([name])=>!has.has(name));if(!list.length)return;const cluster=document.createElement('optgroup');cluster.label=L(l,en,fr);for(const [k,names] of list){const o=document.createElement('option');o.value=k;o.textContent=names[l]||k;cluster.append(o);has.add(k);}select.append(cluster);}
 const all=Object.entries(data[1].groups).filter(([,rec])=>Object.values(rec.questions||{}).some(x=>{const v=Array.isArray(x)?x[0]:x?.value;return isPct(v)||['X','x','*','-1'].includes(String(v));})).sort((a,b)=>(a[1][l]||a[0]).localeCompare(b[1][l]||b[0],l));
 addGroup('First Nations, Inuit and Métis and published Indigenous groups','Premières Nations, Inuit et Métis et groupes autochtones publiés',all.filter(([k])=>firstNations.has(k)));
 addGroup('Published racialized survey groups and comparisons','Groupes racisés et comparaisons publiés dans le sondage',all.filter(([k])=>racialGroups.has(k)));
 addGroup('Disability-related survey categories','Catégories liées à l’incapacité dans le sondage',all.filter(([k])=>disabilityGroups.test(k)));
 addGroup('Gender identity and sexual orientation in the employee survey','Identité de genre et orientation sexuelle dans le sondage auprès du personnel',all.filter(([k])=>sexGroups.has(k)));
 addGroup('Other published employee survey groups','Autres groupes publiés du sondage auprès du personnel',all);
}
const exactSubgroups=new Map([
 ['subgroup:Chinese',{workforce:'workforce:Chinese',staffing:'breakdown:GC-0165:Chinese',en:'Chinese',fr:'Chinois'}],
 ['subgroup:Filipino',{workforce:'workforce:Filipino',staffing:'breakdown:GC-0165:Filipino',en:'Filipino',fr:'Philippin'}],
 ['subgroup:Mobility',{workforce:'breakdown:disability-type:Mobility',staffing:'breakdown:GC-0167:Mobility Disability',relatedDisability:true,en:'Mobility disability',fr:'Incapacité liée à la mobilité'}]
]);
const exactWorkforceKeys=new Set([...exactSubgroups.values()].map(x=>x.workforce));
const exactStaffingKeys=new Set([...exactSubgroups.values()].map(x=>x.staffing));
function syncExactSubgroups(root){
 const l=root.dataset.lang, select=$('.guide-group',root);
 let cluster=$('optgroup[data-isc-exact-subgroups]',select);
 for(const [key,c] of exactSubgroups){
  if((!racialChoices.some(w=>w.value===c.workforce)&&!connectedChoices.has(c.workforce)&&!connectedChoices.has(c.staffing))||[...select.options].some(o=>o.value===key))continue;
  if(!cluster){cluster=document.createElement('optgroup');cluster.dataset.iscExactSubgroups='';cluster.label=L(l,'Exact groups with workforce or staffing results','Groupes précis dans les données sur l’effectif ou la dotation');select.append(cluster);}
  const option=document.createElement('option');option.value=key;option.textContent=c[l];cluster.append(option);
 }
}
function exactEmployeeGap(l){
 if(exactSubgroups.get(selection)?.relatedDisability)return L(l,'This reader does not have a verified ISC employee-survey result for the same mobility category. No broader disability result is substituted.','Cet outil ne dispose pas de résultat vérifié du sondage auprès du personnel de SAC pour la même catégorie de mobilité. Aucun résultat d’une catégorie d’incapacité plus large ne le remplace.');
 return L(l,'The 2024 employee survey did not publish a separate result here for this exact group at ISC. The published 2022–23 ISC extract does not contain this group. No broader group is substituted.','Le sondage auprès du personnel de 2024 ne présente pas ici de résultat distinct pour ce groupe précis à SAC. Ce groupe ne figure pas dans l’extrait publié de SAC pour 2022–2023. Aucun groupe plus large ne le remplace.');
}
async function loadSubgroups(){
 const [ind,rc]=await Promise.allSettled([optionalText('../data/snps-wave1-2026-12/snps-2025-indigenous-subgroups.csv').then(iscIndigenousSupplement), optionalText('racialized-employees/isc-racialized-subgroups.csv').then(makeRacialRows)]);
 if(ind.status==='fulfilled')indigenousRows=ind.value;
 if(rc.status==='fulfilled'){racialRows=rc.value.rows;racialChoices=rc.value.choices;for(const root of roots){const g=document.createElement('optgroup');g.label=L(root.dataset.lang,'Racialized workforce reporting categories','Catégories racisées dans les données sur l’effectif');for(const c of racialChoices){if(exactWorkforceKeys.has(c.value))continue;const o=document.createElement('option');o.value=c.value;o.textContent=c[root.dataset.lang];g.append(o);}if(g.children.length)$('.guide-group',root) .append(g);}}
 for(const root of roots)syncExactSubgroups(root);
 if(ind.status==='rejected'||rc.status==='rejected')for(const n of $$('.isc-breakdown-status'))n.textContent=L(n.dataset.lang,'Some detailed group filters could not load. Their original tables are available below.','Certains filtres détaillés n’ont pas pu être chargés. Les tableaux d’origine sont disponibles ci-dessous.');
 refresh();
}

/* GC-0081: existing ISC projection including 24 rows absent from summary. Pure. */
function iscFoldv(text) {
  function csv(text) {
    let rows=[], row=[], cell='', quote=false;
    text=text.replace(/^\uFEFF/,'');
    const end=()=>{row.push(cell);cell='';if(row.some(Boolean))rows.push(row);row=[];};
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++;}else quote=!quote;}
      else if(!quote&&c===','){row.push(cell);cell='';}
      else if(!quote&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;end();}
      else cell+=c;
    }
    if(quote)throw Error('Unclosed CSV quote');
    end();
    const header=rows.shift();
    if(!header||new Set(header).size!==header.length||rows.some(r=>r.length!==header.length))throw Error('Unexpected CSV shape');
    return rows.map(r=>Object.fromEntries(header.map((k,i)=>[k,r[i]])));
  }
  const pick=(l,p)=>l==='fr'?p[1]:p[0];
  const num=x=>x===''||x===undefined?null:(Number.isFinite(Number(x))?Number(x):null);

  const codes=['3001','3002','3003','3004','3006','3021'];
  const questions=['Q12','Q36','Q37','Q45','Q47','Q51','Q52','Q53','Q58','Q65','Q77','Q81','Q86','Q87'];
  const topics={Q45:'hiring',Q51:'harassment',Q58:'harassment',Q65:'harassment',Q86:'accommodation',Q87:'accommodation'};
  const r=csv(text).filter(x=>x.register_id==='GC-0081'&&x.survey_year==='2024'&&x.level1_id==='17'&&x.organization_en==='Indigenous Services Canada');
  if(r.length!==84||new Set(r.map(x=>x.demcode+'|'+x.question)).size!==84||r.some(x=>!codes.includes(x.demcode)||!questions.includes(x.question)||!x.measure_en||!x.measure_fr||num(x.result_pct)===null||num(x.result_pct)<0||num(x.result_pct)>100||num(x.responses)===null))throw Error('Unexpected ISC GC-0081 projection');
  const resource='7f625e97-9d02-4c12-a756-1ddebb50e69f/resource/3ebde236-e57e-4105-b398-20baeeeda489';
  return {
    dimension:{value:'GC-0081',en:'First official language and region (employee survey)',fr:'Première langue officielle et région (sondage auprès du personnel)'},
    choices:codes.map(key=>{const a=r.find(x=>x.demcode===key);return {value:key,en:a.language_region_en,fr:a.language_region_fr};}),
    rows(key,l='en'){
      return r.filter(x=>x.demcode===key).map(x=>({
        id:x.question,topic:topics[x.question]||'experience',label:x['question_'+l]+' — '+x['measure_'+l],question:x['question_'+l],source:pick(l,['Public Service Employee Survey by first official language and region','Sondage auprès des fonctionnaires fédéraux par première langue officielle et région'])+' · GC-0081',
        year:'2024',a:num(x.result_pct),b:null,n:num(x.responses),countKind:'survey',
        base:pick(l,['ISC survey respondents in this language and region group. The base is the published rounded number of responses to this question, not the number of employees.','Répondants de SAC dans ce groupe de langue et de région. La base est le nombre arrondi de réponses publié pour cette question, et non le nombre d’employés.']),
        url:(l==='fr'?'https://ouvert.canada.ca/data/fr/dataset/':'https://open.canada.ca/data/en/dataset/')+resource,compare:null
      }));
    }
  };
}
/* GC-0167; optional staffing breakdown, same results table; not a PSES linkage. */
function iscDisabilityStaffing(text) {
  function csv(text) {
    let rows=[], row=[], cell='', quote=false;
    text=text.replace(/^\uFEFF/,'');
    const end=()=>{row.push(cell);cell='';if(row.some(Boolean))rows.push(row);row=[];};
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++;}else quote=!quote;}
      else if(!quote&&c===','){row.push(cell);cell='';}
      else if(!quote&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;end();}
      else cell+=c;
    }
    if(quote)throw Error('Unclosed CSV quote');
    end();
    const header=rows.shift();
    if(!header||new Set(header).size!==header.length||rows.some(r=>r.length!==header.length))throw Error('Unexpected CSV shape');
    return rows.map(r=>Object.fromEntries(header.map((k,i)=>[k,r[i]])));
  }
  const pick=(l,p)=>l==='fr'?p[1]:p[0];
  const num=x=>x===''||x===undefined?null:(Number.isFinite(Number(x))?Number(x):null);
  const eligible={
    STA_14A:['Respondents who took part in an advertised staffing process','Personnes ayant participé à un processus de dotation annoncé'],
    STA_09C:['Respondents who took part in a staffing activity','Personnes ayant participé à une activité de dotation'],
    STA_13:['All survey respondents','Ensemble des répondants au sondage'],
    STA_04:['All survey respondents','Ensemble des répondants au sondage'],
    STA_01A:['Respondents who answered (moderate or great extent)','Personnes ayant répondu (dans une certaine ou une grande mesure)'],
    STA_01E:['Respondents who answered (moderate or great extent)','Personnes ayant répondu (dans une certaine ou une grande mesure)'],
    STA_01F:['Respondents who answered (moderate or great extent)','Personnes ayant répondu (dans une certaine ou une grande mesure)']
  };

  const data=csv(text).filter(r=>r.register_id==='GC-0167'&&r.survey_year==='2025'&&r.organization_en==='Indigenous Services Canada');
  const groups=new Map();
  for(const r of data){
    if(!eligible[r.question_code]||num(r.subgroup_pct)===null||num(r.subgroup_n)===null)throw Error('Unexpected ISC GC-0167 result');
    if(!groups.has(r.subgroup_en))groups.set(r.subgroup_en,{choice:{value:r.subgroup_en,en:r.subgroup_en,fr:r.subgroup_fr},rows:[]});
    const g=groups.get(r.subgroup_en);
    if(g.rows.some(x=>x.question_code===r.question_code))throw Error('Duplicate disability staffing key');
    g.rows.push(r);
  }
  if(data.length!==110||groups.size!==17)throw Error('Unexpected ISC GC-0167 scope');
  return {
   dimension:{value:'GC-0167',en:'Disability types in the staffing survey',fr:'Types d’incapacité dans le sondage sur la dotation'},
   choices:[...groups.values()].map(x=>x.choice),
   rows(group,l='en'){
    return (groups.get(group)?.rows||[]).map(r=>({
     id:r.question_code,topic:'hiring',label:r['measure_'+l],source:pick(l,['Staffing and Non-Partisanship Survey','Sondage sur la dotation et l’impartialité politique'])+' · GC-0167',year:'2025',
     a:num(r.subgroup_pct),b:num(r.org_all_pct),n:num(r.subgroup_n),countKind:'weighted',weightedBase:num(r.subgroup_n),weightedComparisonBase:num(r.org_all_n),
     base:pick(l,eligible[r.question_code])+'; '+pick(l,['Disability types can overlap. These weighted figures are not employee headcounts.','Les types d’incapacité peuvent se chevaucher. Ces résultats pondérés ne sont pas des effectifs.']),
     url:r['source_url_'+l],compare:pick(l,['All eligible ISC respondents','Ensemble des répondants admissibles de SAC'])
    }));
   }
  };
}
/* All ISC workforce only. One level per selection, six source snapshot rows. */
function iscExecutivePopulation(text){
  function csv(text) {
    let rows=[], row=[], cell='', quote=false;
    text=text.replace(/^\uFEFF/,'');
    const end=()=>{row.push(cell);cell='';if(row.some(Boolean))rows.push(row);row=[];};
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++;}else quote=!quote;}
      else if(!quote&&c===','){row.push(cell);cell='';}
      else if(!quote&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;end();}
      else cell+=c;
    }
    if(quote)throw Error('Unclosed CSV quote');
    end();
    const header=rows.shift();
    if(!header||new Set(header).size!==header.length||rows.some(r=>r.length!==header.length))throw Error('Unexpected CSV shape');
    return rows.map(r=>Object.fromEntries(header.map((k,i)=>[k,r[i]])));
  }
  const pick=(l,p)=>l==='fr'?p[1]:p[0];
  const num=x=>x===''||x===undefined?null:(Number.isFinite(Number(x))?Number(x):null);

 const levelKey='Executive level / Niveau de direction',yearKey='Year / Année',countKey='Number of employees / Nombre d’employés';
 const levels=['Non-EX','EX-01','EX-02','EX-03','EX-04','EX-05'],years=['2026','2025','2024','2023','2022','2021'];
 const rows=csv(text);
 if(rows.length!==36||new Set(rows.map(r=>r[levelKey]+'|'+r[yearKey])).size!==36||rows.some(r=>!levels.includes(r[levelKey])||!years.includes(r[yearKey])||r['Source EN']!=='GC-0295'||r['Source FR']!=='GC-0296'||!/^\d+$/.test(r[countKey])))throw Error('Unexpected ISC executive workforce source');
 return {
  dimension:{value:'GC-0295-0296',en:'Executive level (all employees)',fr:'Niveau de direction (ensemble du personnel)'},
  choices:levels.map(value=>({value,en:value==='Non-EX'?'Non-executive employees':value,fr:value==='Non-EX'?'Personnel hors groupe de la direction':value})),
  rows(level,l='en'){
   return rows.filter(r=>r[levelKey]===level).sort((a,b)=>b[yearKey].localeCompare(a[yearKey])).map(r=>({
    id:'executive-population-'+r[yearKey]+'-'+level,topic:'representation',label:pick(l,['Employees at this level on March 31','Membres du personnel à ce niveau au 31 mars']),
    source:pick(l,['Treasury Board employee population · GC-0295','Effectif du Conseil du Trésor · GC-0296']),year:r[yearKey],a:null,b:null,n:num(r[countKey]),countKind:'headcount',compare:null,
    base:pick(l,['All ISC employees covered by this population series at the selected level. These counts are not employment equity group counts, workforce availability, or promotions.','Ensemble du personnel de SAC visé par cette série d’effectif au niveau choisi. Ces nombres ne représentent ni des groupes visés par l’équité en emploi, ni la disponibilité, ni des promotions.']),
    url:'../data/public-source-archive-2026-11-24/population-of-the-federal-public-service-by-department-and-executive-level-march-2026-'+l+'.csv'
   }));
  }
 };
}
/* GC-0067 employment tenure bands: optional, not an identity-group join. */
function iscCareerByService(text){
  const pick=(l,p)=>l==='fr'?p[1]:p[0];
  const num=x=>x===''||x===undefined?null:(Number.isFinite(Number(x))?Number(x):null);

 const codes=['1896','1897','1898','1899'],qs=['Q43','Q45'];
 const all=csv(text).filter(r=>r.source_id==='GC-0067'&&['17','00'].includes(r.organization_code)&&codes.includes(r.service_group_code)&&qs.includes(r.question_code));
 const get=(org,band,q)=>all.find(r=>r.organization_code===org&&r.service_group_code===band&&r.question_code===q);
 if(all.length!==16||new Set(all.map(r=>[r.organization_code,r.service_group_code,r.question_code].join('|'))).size!==16||all.some(r=>r.publisher_status!=='published'||num(r.agree_pct)===null||num(r.published_rounded_response_count)===null)||all.filter(r=>r.organization_code==='17').some(r=>r.organization_en!=='Indigenous Services Canada'))throw Error('Unexpected ISC career coverage');
 const source='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/data/pses-2024-gc-0067-career-by-service.csv';
 return {
   dimension:{value:'GC-0067',en:'Years in the federal public service (employee survey)',fr:'Années dans la fonction publique fédérale (sondage auprès du personnel)'},
   choices:codes.map(value=>{const r=get('17',value,'Q43');return {value,en:r.service_group_en,fr:r.service_group_fr};}),
   rows(band,l='en'){
    if(!codes.includes(band))return [];
    return qs.map(q=>{const r=get('17',band,q),c=get('00',band,q);return {
     id:q,topic:'experience',label:pick(l,q==='Q43'?['Agree their organization supports career development','Estiment que leur organisme appuie le perfectionnement professionnel']:['Agree they have opportunities for promotion','Estiment avoir des possibilités de promotion']),question:r['question_'+l],source:pick(l,['Public Service Employee Survey by years of service','Sondage auprès des fonctionnaires fédéraux selon les années de service'])+' · GC-0067',year:'2024',
     a:num(r.agree_pct),b:num(c.agree_pct),n:num(r.published_rounded_response_count),comparisonRoundedBase:num(c.published_rounded_response_count),countKind:'survey',url:source,
     compare:pick(l,['Federal public service respondents in the same years-of-service band','Répondants de la fonction publique fédérale dans la même tranche d’années de service']),
     base:pick(l,['Years in the federal public service, not years at ISC. Counts are rounded answers to this question. The federal total includes ISC. These are perceptions, not promotion decisions.','Années dans la fonction publique fédérale, et non à SAC. Il s’agit du nombre arrondi de réponses à cette question. Le total fédéral comprend SAC. Il s’agit de perceptions, et non de décisions de promotion.'])
    };});
   }
 };
}
/* GC-0080 ISC role results, exactly the seven canonical shared-view questions. */
function iscPsesRoles(text){
  const pick=(l,p)=>l==='fr'?p[1]:p[0];
  const num=x=>x===''||x===undefined?null:(Number.isFinite(Number(x))?Number(x):null);

 const roles=['2155','2156','2157'],qs=['Q12','Q45','Q51','Q58','Q65','Q86','Q87'];
 const rows=csv(text).filter(r=>r.register_id==='GC-0080'&&r.survey_year==='2024'&&r.level1_id==='17'&&r.organization_en==='Indigenous Services Canada'&&roles.includes(r.demcode)&&qs.includes(r.question));
 if(rows.length!==21||new Set(rows.map(r=>r.demcode+'|'+r.question)).size!==21||rows.some(r=>num(r.result_pct)===null||num(r.response_count)===null))throw Error('Unexpected ISC role projection');
 const name={Q58:['Reported workplace harassment (Yes)','Ont déclaré avoir subi du harcèlement au travail (Oui)'],Q65:['Reported workplace discrimination (Yes)','Ont déclaré avoir subi de la discrimination au travail (Oui)'],Q86:['Reported that accommodation measures were implemented (Yes)','Ont déclaré que des mesures d’adaptation ont été mises en place (Oui)']};
 return {
  dimension:{value:'GC-0080',en:'Workplace role (employee survey only)',fr:'Catégorie de poste (sondage auprès du personnel seulement)'},
  choices:roles.map(value=>{const r=rows.find(x=>x.demcode===value);return {value,en:r.category_en,fr:r.category_fr};}),
  rows(role,l='en'){
   return rows.filter(r=>r.demcode===role).map(r=>({
    id:r.question,topic:'experience',label:name[r.question]?pick(l,name[r.question]):r['question_'+l],question:r['question_'+l],
    source:pick(l,['Public Service Employee Survey by workplace role','Sondage auprès des fonctionnaires fédéraux selon la catégorie de poste'])+' · GC-0080',year:'2024',
    a:num(r.result_pct),b:null,n:num(r.response_count),countKind:'survey',compare:null,
    base:pick(l,['Published rounded responses for this role and question, not a workforce count. The executive result includes EX and equivalents; it is not an EX-01 result.','Réponses arrondies publiées pour cette catégorie de poste et cette question, et non un effectif. Le résultat des cadres comprend les EX et équivalents; ce n’est pas un résultat au niveau EX-01.']),
    url:l==='fr'?'https://ouvert.canada.ca/data/fr/dataset/a534300a-61e0-44f2-a309-d7441c137345':'https://open.canada.ca/data/en/dataset/a534300a-61e0-44f2-a309-d7441c137345'
   }));
  }
 };
}
/* Add only to exact named First Nation selection; not Métis, Inuit or Indigenous aggregate. */
function iscFirstNationsHistoricalStaffing(group,l='en'){
 if(group!=='First Nation')return [];
 const f=l==='fr';
 return [{
  id:'STA_14A_2023',topic:'hiring',label:f?'Préjugés ou obstacles qui les ont désavantagés dans un processus de dotation annoncé (2023)':'Reported bias or barriers that disadvantaged them in an advertised staffing process (2023)',
  question:f?'Question source sta_57, sous-groupe Premières Nations':'Source question sta_57, First Nations (North American Indian) subgroup',
  source:f?'Sondage sur la dotation et l’impartialité politique · GC-0141':'Staffing and Non-Partisanship Survey · GC-0141',
  year:'2023',a:20.8,b:null,n:505,weightedBase:505,countKind:'weighted',compare:null,
  base:f?'Personnes ayant participé à un processus annoncé du 16 septembre 2022 au 15 septembre 2023. La base pondérée n’est pas un effectif. Le sondage de 2025 couvre une autre période et le résultat affiché est arrondi. Ces deux résultats ne démontrent pas une tendance.':'Respondents who took part in an advertised process from September 16, 2022, to September 15, 2023. Weighted base is not an employee headcount. The 2025 survey covers a different period and its displayed result is rounded. These two results do not establish a trend.',
  url:'https://open.canada.ca/data/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039/resource/ed359432-8f40-4096-a0fd-1f6bc44c7490/download/cfppsc_snps22.csv'
 }];
}
function iscStaffingRecords(text){
 const years=['2024-2025','2023-2024','2022-2023','2021-2022','2020-2021'];
 const L=(l,e,f)=>l==='fr'?f:e;
 const r=csv(text).filter(x=>x.register_id==='GC-0215'&&x.table_code==='AR1GG'&&years.includes(x.fiscal_year)&&x.dimension_en.startsWith('Indigenous Services Canada | '));
 const names=x=>[x.dimension_en.split(' | ')[1],x.dimension_fr.split(' | ')[1]];
 if(r.length!==20||years.some(y=>r.filter(x=>x.fiscal_year===y).length!==4)||new Set(r.map(x=>x.fiscal_year+'|'+names(x)[0])).size!==20||r.some(x=>names(x).some(y=>!y)||!/^\d+$/.test(x.value)))throw Error('Unexpected ISC AR1 coverage');
 return {dimension:{value:'isc-staffing-records',en:'Staffing activity counts (all ISC)',fr:'Nombres d’activités de dotation (ensemble de SAC)'},
 choices:years.map(value=>({value,en:value,fr:value})),
 rows(year,l){
  return r.filter(x=>x.fiscal_year===year).map((x,i)=>({
   id:'staffing-record-GC-0215-'+i,topic:'hiring',family:'records',label:L(l,...names(x)),source:L(l,'PSC AR1 staffing activities (calculated)','Activités de dotation RA1 de la CFP (calculées)')+' · GC-0215',year:x.fiscal_year,
   a:null,b:null,n:Number(x.value),countKind:'headcount',compare:null,
   base:L(l,'Counts of staffing activities for organizations covered by the Public Service Employment Act. ISC totals sum published regional counts. These are activities, not unique employees, rates or equity-group results.','Nombres d’activités de dotation des organismes assujettis à la Loi sur l’emploi dans la fonction publique. Les totaux pour SAC additionnent les nombres régionaux publiés. Il s’agit d’activités, non de personnes distinctes, de taux ou de résultats par groupe d’équité.'),
   url:(l==='fr'?'https://ouvert.canada.ca/data/fr/dataset/':'https://open.canada.ca/data/en/dataset/')+'2fe6b7f1-fbfe-4aaf-808f-b977d40d44db'
  }));
 }};
}

let ar1Records=null,ar1Year='2024-2025';
function appendAr1(root){
 if(!ar1Records)return;
 const l=root.dataset.lang,t=$('.guide-topic',root);
 const o=document.createElement('option');o.value='records';o.textContent=L(l,'Staffing activity counts','Nombres d’activités de dotation');t.append(o);
 const lab=document.createElement('label');lab.className='isc-ar1-period';lab.hidden=true;
 lab.textContent=L(l,'Fiscal year ','Exercice ');
 const select=document.createElement('select');select.className='guide-ar1-year';
 for(const c of ar1Records.choices){const a=document.createElement('option');a.value=c.value;a.textContent=c[l];select.append(a);}
 select.value=ar1Year;select.addEventListener('change',e=>{ar1Year=e.target.value;refresh();});lab.append(select);t.closest('label').after(lab);
}
const connectedChoices=new Map();
let breakdowns=null;
const optionalText=path=>fetch(path,{signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error(path);return r.text();});
async function loadConnected(){
 try{
  const csvs=await Promise.all([optionalText('staffing-gender-sexual-orientation-2025.csv'),optionalText('data/tbs-disability-subgroups-isc-2025-03-31.csv'),optionalText('../data/snps-wave1-2026-12/snps-2025-visible-minority-subgroups.csv')].map(p=>p.catch(()=>null)));
  breakdowns=iscBreakdowns(...csvs);
  let missingFoldv=false;
  try{
   const f=iscFoldv(await optionalText('../data/wave8-pses-data-2026-12/pses-2024-official-languages-foldv-by-department.csv'));
   const b=breakdowns;
   breakdowns={dimensions:[...b.dimensions,f.dimension],choices:id=>id==='GC-0081'?f.choices:b.choices(id),rows:(id,choice,l)=>id==='GC-0081'?f.rows(choice,l):b.rows(id,choice,l)};
  }catch{missingFoldv=true;}
  let missingDisabilityStaffing=false;
  try{
   const f=iscDisabilityStaffing(await optionalText('employees-with-disabilities/staffing-disability-types-2025.csv'));
   const b=breakdowns;
   breakdowns={dimensions:[...b.dimensions,f.dimension],choices:id=>id==='GC-0167'?f.choices:b.choices(id),rows:(id,choice,l)=>id==='GC-0167'?f.rows(choice,l):b.rows(id,choice,l)};
  }catch{missingDisabilityStaffing=true;}
  let missingExecutive=false;
  try{
   const f=iscExecutivePopulation(await optionalText('data/isc-executive-population-2021-2026.csv'));
   const b=breakdowns;
   breakdowns={dimensions:[...b.dimensions,f.dimension],choices:id=>id===f.dimension.value?f.choices:b.choices(id),rows:(id,choice,l)=>id===f.dimension.value?f.rows(choice,l):b.rows(id,choice,l)};
  }catch{missingExecutive=true;}
  {
   const b=breakdowns,k='indigenous-other-workforce';
   const d={value:k,en:'Indigenous subgroup (workforce only)',fr:'Sous-groupe autochtone (effectif seulement)'};
   const choice={value:'Other',en:'Other',fr:'Autre'};
   breakdowns={
    dimensions:[...b.dimensions,d],
    choices:id=>id===k?[choice]:b.choices(id),
    rows:(id,value,l)=>id!==k?b.rows(id,value,l):value!=='Other'?[]:[{
     id:'indigenous-other-rep2025',topic:'representation',label:L(l,'Share of employment equity workforce','Part de l’effectif visé par l’équité en emploi'),source:L(l,'Treasury Board Indigenous workforce subgroup table','Tableau du Conseil du Trésor sur les sous-groupes autochtones de l’effectif'),year:'2025',a:0.7,b:null,n:55,countKind:'representation',
     base:L(l,'March 31, 2025. The published Other subgroup represents 55 of 8,389 ISC employees in the employment equity population. No subgroup workforce availability benchmark is published. This category is not a staffing survey response.','Au 31 mars 2025, la catégorie publiée Autre représente 55 des 8 389 membres du personnel de SAC visés par l’équité en emploi. Aucun point de référence de disponibilité n’est publié pour ce sous-groupe. Cette catégorie ne correspond pas à une réponse au sondage sur la dotation.'),
     url:L(l,'https://www.canada.ca/en/treasury-board-secretariat/services/innovation/human-resources-statistics/diversity-inclusion-statistics/distribution-public-service-canada-employees-designated-sub-group-department-indigenous-peoples.html','https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-sous-groupe-designe-ministere-peuples-autochtones.html'),compare:null
    }]
   };
  }
  const additions=await Promise.allSettled([
   optionalText('../data/pses-2024-gc-0067-career-by-service.csv').then(iscCareerByService),
   optionalText('../data/wave2-pses-2026-12/pses-2024-hrinfo-org-size-mandate-exec.csv').then(iscPsesRoles)
  ]);
  for(const a of additions)if(a.status==='fulfilled'){
   const b=breakdowns,f=a.value;
   breakdowns={dimensions:[...b.dimensions,f.dimension],choices:id=>id===f.dimension.value?f.choices:b.choices(id),rows:(id,choice,l)=>id===f.dimension.value?f.rows(choice,l):b.rows(id,choice,l)};
  }
  for(const dim of breakdowns.dimensions)for(const c of breakdowns.choices(dim.value))connectedChoices.set('breakdown:'+dim.value+':'+c.value,{...c,dim,topic:['disability-type','GC-0295-0296','indigenous-other-workforce'].includes(dim.value)?'representation':['GC-0081','GC-0067','GC-0080'].includes(dim.value)?'experience':'hiring'});
  let missingAr1=false;
  try{ar1Records=iscStaffingRecords(await optionalText('../data/isc-staffing-records-gc0215.csv'));}catch{missingAr1=true;}
  if(csvs.includes(null)||missingFoldv||missingDisabilityStaffing||missingExecutive||additions.some(a=>a.status==='rejected')||missingAr1)throw Error('A detailed breakdown is unavailable');
 }catch(e){for(const node of $$('.isc-breakdown-status'))node.textContent=L(node.dataset.lang,'Some detailed group filters could not load. Their original tables are available below.','Certains filtres détaillés n’ont pas pu être chargés. Les tableaux d’origine sont disponibles ci-dessous.');}
}
const integratedStaffing0165=new Set(['Black','Arab','Latin American','South Asian','Southeast Asian']);
function appendConnected(root){if(!breakdowns)return;const l=root.dataset.lang,s=$('.guide-group',root);for(const dim of breakdowns.dimensions){const group=document.createElement('optgroup');group.label=dim[l];for(const [key,c] of connectedChoices)if(c.dim===dim&&!exactWorkforceKeys.has(key)&&!exactStaffingKeys.has(key)&&!(dim.value==='GC-0161'&&Object.hasOwn(data[1].groups,c.value))&&!(dim.value==='GC-0165'&&integratedStaffing0165.has(c.value)&&Object.hasOwn(data[1].groups,c.value))){const option=document.createElement('option');option.value=key;option.textContent=c[l];group.append(option);}if(group.children.length)s.append(group);}}
function connectedRows(l,group,topic){const c=connectedChoices.get(group);if(!c||!['key','all',c.topic].includes(topic))return [];if(['GC-0081','GC-0067','GC-0080','GC-0167','GC-0295-0296'].includes(c.dim.value))return breakdowns.rows(c.dim.value,c.value,l);return breakdowns.rows(c.dim.value,c.value,l).map(r=>({...r,n:r.weightedBase??r.n,countKind:r.weightedBase!=null?'weighted':'representation'}));}
function connectedScope(l,key){const c=connectedChoices.get(key);if(!c)return '';if(c.dim.value==='GC-0067')return L(l,'Two 2024 survey questions show what ISC respondents said about career support and promotion opportunities by years in the federal public service. These are not years at ISC or records of promotions.','Deux questions du sondage de 2024 présentent les réponses de SAC sur le soutien à la carrière et les possibilités de promotion selon les années dans la fonction publique fédérale. Il ne s’agit ni des années à SAC ni de promotions enregistrées.');if(c.dim.value==='GC-0080')return L(l,'These seven 2024 employee survey results describe respondents in the selected workplace role. Executives include EX and equivalent positions, not just EX-01. Response bases are not workforce counts.','Ces sept résultats du sondage de 2024 décrivent les réponses du personnel dans la catégorie choisie. Les cadres comprennent les EX et équivalents, et non seulement les EX-01. Les bases de réponses ne sont pas des effectifs.');if(c.dim.value==='indigenous-other-workforce')return L(l,'This is the publisher’s Other Indigenous workforce category, not the Other category in the staffing survey.','Il s’agit de la catégorie Autre de la source sur l’effectif autochtone et non de la catégorie Autre du sondage sur la dotation.');if(c.dim.value==='GC-0295-0296')return L(l,'See published headcounts for all ISC employees at the selected executive or non-executive level. These are counts as of March 31, not equity-group counts, promotions or availability benchmarks.','Consultez les effectifs publiés de SAC pour le niveau de direction choisi ou pour le personnel hors groupe de la direction. Il s’agit d’effectifs au 31 mars, et non de nombres par groupe visé par l’équité, de promotions ou de points de référence de disponibilité.');if(c.dim.value==='GC-0167')return L(l,'These 2025 staffing survey results compare people reporting the selected disability type with all ISC respondents eligible for the same question. People can report more than one type. These are not hiring outcomes.','Ces résultats du sondage de 2025 sur la dotation comparent les personnes ayant déclaré le type d’incapacité choisi à l’ensemble des répondants de SAC admissibles à la même question. Une personne peut déclarer plusieurs types. Il ne s’agit pas de décisions d’embauche.');if(c.dim.value==='GC-0081')return L(l,'These 14 questions show how ISC respondents in this first-official-language and region group answered the 2024 employee survey. Check the response measure beside each question. The results do not show that language or region caused any difference.','Ces 14 questions montrent les réponses au sondage de 2024 des répondants de SAC selon leur première langue officielle et leur région. Lisez l’indicateur de réponse associé à chaque question. Ces résultats ne démontrent pas que la langue ou la région a causé un écart.');return c.topic==='representation'?L(l,'This breakdown shows the share of the ISC employment equity workforce reporting this disability type. Types can overlap; there is no matched survey comparison.','Cette ventilation montre la part de l’effectif de SAC visé par l’équité en emploi qui déclare ce type d’incapacité. Les types peuvent se chevaucher; il n’y a pas de comparaison de sondage correspondante.'):L(l,'These staffing survey results compare the selected group with ISC respondents eligible for the same question. A result not published for this group is not a zero.','Ces résultats du sondage sur la dotation comparent le groupe choisi aux répondants de SAC admissibles à la même question. Un résultat non publié pour ce groupe ne vaut pas zéro.');}

const supportedRep={Indigenous:'i',Black:'b',Racialized:'v','Person with a disability':'d'};
const frenchSources={rep:'https://www.canada.ca/fr/gouvernement/fonctionpublique/mieux-etre-inclusion-diversite-fonction-publique/diversite-equite-matiere-emploi/equite-emploi-rapports-annuel/equite-emploi-fonction-publique-canada-2024-2025.html',women:'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/representation-femmes-fonction-publique-canada-ministere-organisme-estimations-disponibilite-sein-population-active.html',staff:'https://ouvert.canada.ca/data/fr/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22'};
const staffKeys={all:'all',Indigenous:'ind',Black:'black',Racialized:'rac','Person with a disability':'pwd',Woman:'woman',Man:'man','Non-Indigenous':'nonind','Non-racialized':'nonrac','Person without a disability':'nopwd'};
const short={
Q12:['Feel valued at work','Se sentent valorisés au travail'],Q24:['Can speak about racism without fear of reprisal','Peuvent parler du racisme sans crainte de représailles'],Q25:['Can speak about racism without harming mental health','Peuvent parler du racisme sans nuire à leur santé mentale'],Q42:['Can start a formal recourse process without fear of reprisal','Peuvent entamer un recours officiel sans crainte de représailles'],Q43:['Department supports career development','Le ministère soutient le perfectionnement professionnel'],Q44e:['Accommodation issues harmed career progress','Des problèmes d’adaptation ont nui à la carrière'],Q45:['Believe they have promotion opportunities','Croient avoir des possibilités de promotion'],Q47:['Department respects individual differences','Le ministère respecte les différences individuelles'],Q49:['Department promotes anti-racism','Le ministère fait la promotion de l’antiracisme'],Q51:['Racism negatively affected mental health','Le racisme a nui à la santé mentale'],Q52:['Call to Action had a positive impact','L’Appel à l’action a eu un effet positif'],Q53:['Treated with respect','Sont traités avec respect'],Q58:['Experienced harassment','Ont subi du harcèlement'],Q63:['Satisfied with how harassment matters are resolved','Sont satisfaits du règlement des situations de harcèlement'],Q65:['Experienced discrimination','Ont subi de la discrimination'],Q70:['Satisfied with how discrimination matters are resolved','Sont satisfaits du règlement des situations de discrimination'],Q72:['Satisfied with how concerns or complaints about racism are resolved','Sont satisfaits du règlement des préoccupations ou des plaintes liées au racisme'],Q73p:['Accommodation issues caused work stress','Les problèmes d’adaptation ont causé du stress au travail'],Q73q:['Harassment or discrimination caused work stress','Le harcèlement ou la discrimination a causé du stress au travail'],Q77:['Rate their mental health positively','Évaluent positivement leur santé mentale'],Q78:['Supervisor supports mental health','Le superviseur soutient la santé mentale'],Q81:['Describe workplace as psychologically healthy','Décrivent le milieu de travail comme sain sur le plan psychologique'],Q84:['Requested accommodation','Ont demandé des mesures d’adaptation'],Q85:['Request related to a disability','Demande liée à un handicap'],Q86:['Accommodation measures were put in place','Des mesures d’adaptation ont été mises en place'],Q87:['Satisfied with accommodation received','Sont satisfaits des mesures d’adaptation reçues'],Q88:['Comfortable asking supervisor for accommodation','À l’aise de demander une mesure d’adaptation au superviseur']};
const topicFor=q=>['Q43','Q44e','Q45'].includes(q)?'hiring':['Q58','Q63','Q65','Q70','Q72','Q24','Q25','Q51','Q73q'].includes(q)?'harassment':['Q84','Q85','Q86','Q87','Q88','Q73p'].includes(q)?'accommodation':'experience';
const keySet=new Set(['rep2025','Q65','Q58','Q42','Q45','Q86','Q87','STA_14A','STA_01E']);
const isPct=v=>valid(v)&&Number(v)>=0&&Number(v)<=100;
const fmt=(v,l)=>isPct(v)?Number(v).toLocaleString(l==='fr'?'fr-CA':'en-CA',{maximumFractionDigits:2})+(l==='fr'?' %':'%'):['X','x','*','-1'].includes(String(v))?L(l,'Suppressed','Supprimé'):L(l,'Not available','Non disponible');
let selection='all',selectedTopic='key',selectedView='bars',data=null;
const roots=$$('.isc-guide');
const choose=(l,group)=>group==='all'?L(l,'All ISC','Ensemble de SAC'):(exactSubgroups.get(group)?.[l]||connectedChoices.get(group)?.[l]||racialChoices.find(c=>c.value===group)?.[l]||data?.[1].groups[group]?.[l]||group);
const pses22Topic='pses-2022-23';
const pses22Canonical='../data/pses-2022-23-equity-2026-12/pses-2022-23-ee-subgroups-by-department.csv';
const pses22Cohorts=new Map([['Woman',['9002','Woman',16]],['First Nation',['9006','First Nation Employees',16]],['Inuk (Inuit)',['9008','Inuk (Inuit) employees',9]],['Métis',['9010','Métis employees',16]],['Black',['9012','Black employees',15]],['Racialized',['9033','Racialized',16]]]);
const pses22Questions=new Set('Q23 Q44 Q46 Q48 Q50 Q51 Q57 Q64 Q71 Q76 Q82 Q83 Q84 Q85 Q86 Q87'.split(' '));
const pses22Inline=topic=>topic==='all'||topic==='experience';
const pses22Allowed=group=>group==='all'||pses22Cohorts.has(group);
const pses22Intro=(l,group)=>group==='all'?L(l,'See 16 published 2022–23 results for all ISC respondents eligible for each question. These are survey results, not a count or description of the whole workforce.','Consultez 16 résultats publiés de 2022–2023 pour l’ensemble des répondants de SAC admissibles à chaque question. Ce sont des résultats de sondage, et non un dénombrement ou un portrait de l’effectif complet.'):L(l,'See published 2022–23 answers for this group. Results are compared with ISC respondents to the same question, including this group. Questions and eligible respondents can differ across surveys; this is not a trend.','Consultez les réponses publiées de ce groupe en 2022–2023. Elles sont comparées à celles des répondants de SAC à la même question, y compris ce groupe. Les questions et les répondants admissibles peuvent varier d’un sondage à l’autre. Il ne s’agit pas d’une tendance.');
function iscPses22(text){
 const parsed=csv(text),groups=new Map([['NA',['Indigenous Services Canada',16]],...[...pses22Cohorts.values()].map(([id,label,count])=>[id,[label,count]])]), byGroup=new Map([...groups.keys()].map(k=>[k,new Map()]));
 if(parsed.length!==104)throw Error('Unexpected ISC historical row count');
 for(const r of parsed){
  const expected=groups.get(r.demcode);
  if(!expected||r.survey_cycle!=='2022-23'||r.level1_id!=='17'||r.organization_en!=='Indigenous Services Canada'||r.organization_fr!=='Services aux autochtones Canada'||r.group_en!==expected[0]||r.register_id!=='GC-0061'||!pses22Questions.has(r.question)||!r.question_en||!r.question_fr||!r.measure_en||!r.measure_fr)throw Error('Unexpected ISC historical row identity');
  const set=byGroup.get(r.demcode);
  if(set.has(r.question))throw Error('Duplicate ISC historical question');
  set.set(r.question,r);
 }
 for(const [key,[,count]] of groups)if(byGroup.get(key).size!==count)throw Error('Unexpected ISC historical group count');
 const aggregate=byGroup.get('NA');
 const value=s=>/^\d+(?:\.\d+)?$/.test(s)&&Number(s)<=100?Number(s):/^(X|x|\*|-1)$/.test(s)?'X':null;
 return (l,group)=>{
  const all=group==='all',item=pses22Cohorts.get(group);
  if(!all&&!item)return [];
  return [...(all?aggregate:byGroup.get(item[0])).values()].map(r=>{
   const c=all?null:aggregate.get(r.question);
   const like=c&&c.measure_en===r.measure_en&&c.measure_fr===r.measure_fr&&c.question_en===r.question_en&&c.question_fr===r.question_fr;
   const a=value(r.result_pct),b=like?value(c.result_pct):null;
   const question=L(l,r.question_en,r.question_fr),measure=L(l,r.measure_en,r.measure_fr);
   return {id:r.question,topic:'experience',label:question+' · '+measure,question,source:L(l,'Public Service Employee Survey (GC-0061)','Sondage auprès des fonctionnaires fédéraux (GC-0061)'),year:'2022–23',a,b,n:typeof a==='number'&&/^\d+$/.test(r.responses)?Number(r.responses):null,base:L(l,'Published 2022–23 result; rounded responses to this question, not headcounts. Missing results are not zeros.','Résultat publié de 2022–2023; réponses arrondies à cette question, et non effectifs. Un résultat manquant ne vaut pas zéro.'),url:pses22Canonical,compare:like?L(l,'All ISC respondents to this question','Ensemble des répondants de SAC à cette question'):''};
  });
 };
}
let pses22Rows=()=>[],pses22State='initial';
function requestPses22(){
 if(pses22State!=='initial')return;
 pses22State='loading';
 optionalText('../data/pses-2022-23-equity-2026-12/isc-pses-2022-23-gc0061.csv').then(iscPses22).then(read=>{pses22Rows=read;pses22State='ready';},()=>{pses22State='missing';}).then(refresh);
}
function refreshPses22Option(root,group,topic){
 const select=$('.guide-topic',root);
 let option=Array.from(select.options).find(o=>o.value===pses22Topic);
 if(!option){option=document.createElement('option');option.value=pses22Topic;option.textContent=L(root.dataset.lang,'Employee survey: 2022–23','Sondage auprès du personnel : 2022–2023');select.append(option);}
 option.hidden=option.disabled=!pses22Allowed(group);
 if(!option.disabled&&(topic===pses22Topic||pses22Inline(topic)))requestPses22();
}
/* Drop into ISC guide scope. Use existing L, refresh and readJSON. */
const iscSta57Path='../data/isc-sta57-2023-gc0140.json';
const iscSta57Groups=new Map([
 ['Black',['racialized','Black']],['Arab',['racialized','Arab']],
 ['Latin American',['racialized','Latin American']],['South Asian',['racialized','South Asian']],
 ['breakdown:GC-0165:Chinese',['racialized','Chinese']],
 ['breakdown:GC-0165:Filipino',['racialized','Filipino']]
]);
function makeIscSta57(d){
 if(d.source_id!=='GC-0140'||d.question!=='sta_57'||d.period_start!=='2022-09-16'||d.period_end!=='2023-09-15'||d.organization_en!=='Indigenous Services Canada'||d.organization_fr!=='Services aux Autochtones Canada'||d.derived_from_sha256!=='e5f888911412dcb370265ceaa38ed5d34bfa642a19e41d9b9694c8f84ab81346'||d.rows?.length!==6)throw Error('Unexpected ISC historical staffing source');
 const byName=new Map(d.rows.map(r=>[r.group_en,r]));
 if(byName.size!==6)throw Error('Duplicate ISC staffing group');
 for(const [family,name] of iscSta57Groups.values()){
  const r=byName.get(name);
  if(family!=='racialized'||!r||!r.group_fr||!Number.isFinite(r.yes_pct)||r.yes_pct<0||r.yes_pct>100||!Number.isInteger(r.weighted_base)||r.weighted_base<=0)throw Error('Unexpected ISC historical staffing group');
 }
 const canonical='data/en/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039';
 if(d.source_release_en!=='https://open.canada.ca/'+canonical||d.source_release_fr!=='https://ouvert.canada.ca/'+canonical.replace('/en/','/fr/'))throw Error('Unexpected publisher link');
 return (l,key)=>{
  const name=iscSta57Groups.get(key)?.[1],r=byName.get(name);
  if(!r)return [];
  return [{id:'STA_57',topic:'hiring',year:'2023',
    label:L(l,'Felt disadvantaged in an advertised staffing process','Ont estimé avoir été désavantagés dans un processus de dotation annoncé'),
    source:L(l,'Staffing and Non-Partisanship Survey (GC-0140)','Sondage sur la dotation et l’impartialité politique (GC-0140)'),
    a:r.yes_pct,b:null,n:r.weighted_base,compare:'',countKind:'weighted',url:L(l,d.source_release_en,d.source_release_fr),
    base:L(l,'The 2023 staffing survey asked eligible ISC respondents whether they felt disadvantaged in an advertised staffing process from September 16, 2022, to September 15, 2023. This is the percentage who said yes, not a count of hiring decisions or complaints. The 2025 survey uses different questions and cannot be used here to show a trend.',
      'Le sondage sur la dotation de 2023 demandait aux répondants admissibles de SAC s’ils estimaient avoir été désavantagés dans un processus de dotation annoncé du 16 septembre 2022 au 15 septembre 2023. Il s’agit du pourcentage de réponses « Oui », et non d’un nombre de décisions d’embauche ou de plaintes. Les questions du sondage de 2025 sont différentes et ne permettent pas d’établir une tendance ici.')}];
 };
}
let iscSta57Rows=()=>[],iscSta57Requested=false;
function requestIscSta57(key,topic){
 if(iscSta57Requested||!iscSta57Groups.has(key)||!['all','hiring'].includes(topic))return;
 iscSta57Requested=true;
 optionalText(iscSta57Path).then(JSON.parse).then(makeIscSta57).then(r=>{iscSta57Rows=r;refresh();},()=>{});
}
function iscSta57For(l,key,topic){
 return ['all','hiring'].includes(topic)?iscSta57Rows(l,key):[];
}
const iscDisability23Path='../data/isc-sta57-2023-gc0142.json';
const iscDisability23Keys=new Map([
 ['breakdown:GC-0167:Hearing disability',[3,'Hearing']],
 ['breakdown:GC-0167:Mental health-related disability',[5,'Mental health']],
 ['breakdown:GC-0167:Mobility Disability',[6,'Mobility']],
 ['breakdown:GC-0167:Seeing disability',[9,'Seeing']],
 ['breakdown:GC-0167:Sensory or environmental disability',[10,'Sensory or environment']]
]);
function makeIscDisability23(d){
 if(d.source_id!=='GC-0142'||d.source_blob!=='34d770675b17a44a14ca02fca4d8641ca3c7700a'||d.question!=='sta_57'||d.organization_en!=='Indigenous Services Canada'||d.organization_fr!=='Services aux Autochtones Canada'||d.period_start!=='2022-09-16'||d.period_end!=='2023-09-15'||d.rows?.length!==5)throw Error('Unexpected historical ISC staffing source');
 const canonical='data/en/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039/resource/1a6f545e-d7cf-4a46-abd2-ad29cf11b5ab';
 if(d.source_release_en!=='https://open.canada.ca/'+canonical||d.source_release_fr!=='https://ouvert.canada.ca/'+canonical.replace('/en/','/fr/'))throw Error('Unexpected historical disability publisher link');
 const rows=new Map();
 for(const r of d.rows){
  const selectorKey='breakdown:GC-0167:'+r.related_selector;
  const match=iscDisability23Keys.get(selectorKey);
  if(!match||rows.has(selectorKey)||r.group_index!==match[0]||r.label_en!==match[1]||!r.label_fr||!Number.isFinite(r.yes_pct)||r.yes_pct<0||r.yes_pct>100||!Number.isInteger(r.weighted_base)||r.weighted_base<=0)throw Error('Wrong historical disability group');
  rows.set(selectorKey,r);
 }
 return (l,key)=>{
  const r=rows.get(key);if(!r)return [];
  return [{id:'STA_57',topic:'hiring',year:'2023',
   label:L(l,'Felt disadvantaged in advertised staffing','Ont estimé avoir été désavantagés dans un processus de dotation annoncé')+' ('+L(l,r.label_en,r.label_fr)+')',
   source:L(l,'Staffing and Non-Partisanship Survey (GC-0142)','Sondage sur la dotation et l’impartialité politique (GC-0142)'),
   a:r.yes_pct,b:null,n:r.weighted_base,compare:'',countKind:'weighted',
   base:L(l,'Yes results for eligible ISC respondents in the 2023 survey category, September 16, 2022, to September 15, 2023. This is a related category, not proof that its definition stayed the same. Do not read it as a trend or as hiring outcomes.','Réponses « Oui » des répondants admissibles de SAC dans la catégorie du sondage de 2023, du 16 septembre 2022 au 15 septembre 2023. Il s’agit d’une catégorie apparentée; sa définition peut avoir changé. Il ne s’agit ni d’une tendance ni de résultats d’embauche.'),
   url:L(l,d.source_release_en,d.source_release_fr)}];
 };
}
let iscDisability23Rows=()=>[],iscDisability23Requested=false;
const iscDisability23Topic=t=>t==='hiring'||t==='all';
function requestIscDisability23(key,topic){
 if(iscDisability23Requested||!iscDisability23Keys.has(key)||!iscDisability23Topic(topic))return;
 iscDisability23Requested=true;
 optionalText(iscDisability23Path).then(JSON.parse).then(makeIscDisability23).then(rows=>{iscDisability23Rows=rows;refresh();},()=>{});
}
const iscDisability23For=(l,key,topic)=>iscDisability23Topic(topic)?iscDisability23Rows(l,key):[];
function rowsFor(l,group){
 if(selectedTopic===pses22Topic)return pses22Rows(l,group);
 if(selectedTopic==='records')return group==='all'&&ar1Records?ar1Records.rows(ar1Year,l):[];
 const [facts,survey,model,women]=data,fr=l==='fr',rows=[];
 const exact=exactSubgroups.get(group);
 if(exact)return [
  ...(['key','all','representation'].includes(selectedTopic)?(exact.relatedDisability?connectedRows(l,exact.workforce,selectedTopic):racialRows(exact.workforce,l)):[]),
  ...connectedRows(l,exact.staffing,selectedTopic),
  ...iscSta57For(l,exact.staffing,selectedTopic),
  ...(exact.relatedDisability?iscDisability23For(l,exact.staffing,selectedTopic):[])
 ];
 if(connectedChoices.has(group))return [...connectedRows(l,group,selectedTopic),...iscSta57For(l,group,selectedTopic),...iscDisability23For(l,group,selectedTopic)];
 const sourceNames={rep:L(l,'Employment equity workforce data','Données sur l’équité en matière d’emploi'),pses:L(l,'Public Service Employee Survey','Sondage auprès des fonctionnaires fédéraux'),staff:L(l,'Staffing and Non-Partisanship Survey','Sondage sur la dotation et l’impartialité politique')};
 const years=['representation','all'].includes(selectedTopic)?['2025','2024','2023','2022','2021']:['2025'];
 for(const year of years){
  const w=group==='Woman'?women.years[year]:null,entry=supportedRep[group]?facts.representation[supportedRep[group]]?.[year]:null;
  rows.push({id:'rep'+year,topic:'representation',label:(group==='all'?L(l,'Employees in the employment equity workforce','Employés dans l’effectif visé par l’équité en emploi'):L(l,'Share of the workforce','Part de l’effectif'))+' · '+year,source:sourceNames.rep,year,a:w?.representation??entry?.[2],b:w?.wfa??entry?.[3],n:group==='all'?women.years[year]?.population:(w?.count??entry?.[1]),countKind:group==='all'?'headcount':'representation',base:L(l,'Published employee count; comparison is workforce availability, not the survey average.','Effectif publié; la comparaison porte sur la disponibilité de la main-d’œuvre, et non sur la moyenne du sondage.'),url:fr?(w?frenchSources.women:frenchSources.rep):(w?women.source:facts.sources.tbs),compare:group==='all'?null:L(l,'Workforce availability','Disponibilité de la main-d’œuvre')});
 }
 for(const [q,def] of Object.entries(survey.definitions)){
  const cell=group==='all'?facts.overall[q]:survey.groups[group]?.questions?.[q],overall=facts.overall[q];
  const a=Array.isArray(cell)?cell[0]:cell?.value,n=Array.isArray(cell)?cell[1]:cell?.n;
  rows.push({id:q,topic:topicFor(q),label:short[q]?.[fr?1:0]||def[l],question:def[l],source:sourceNames.pses,year:'2024',a,b:overall?.[0],n,base:L(l,'Rounded responses to this question; eligible populations vary.','Réponses arrondies à cette question; les populations admissibles varient.'),url:group==='all'?facts.sources.overall:facts.sources.pses,comparisonUrl:facts.sources.overall,compare:L(l,'All ISC respondents','Ensemble des répondants de SAC')});
 }
 for(const [q,def] of Object.entries(model.staffingQuestions)){
  rows.push({id:q,topic:'hiring',label:def[l],question:def[l],source:sourceNames.staff,year:'2025',a:facts.staffing[staffKeys[group]]?.[q],b:facts.staffing.all?.[q],base:(fr?def.base_fr:def.base)+'; '+L(l,'weighted survey results, not employee counts.','résultats pondérés, et non effectifs.'),url:fr?frenchSources.staff:facts.sources.staffing,compare:L(l,'All eligible ISC respondents','Ensemble des répondants admissibles de SAC')});
 }
 const gc0165=integratedStaffing0165.has(group)?connectedRows(l,'breakdown:GC-0165:'+group,selectedTopic).filter(r=>{
  const existing=rows.find(x=>x.topic==='hiring'&&x.id===r.id);
  return !existing||(existing.year===r.year&&isPct(existing.b)&&Number(existing.b)===r.b&&(existing.a==null||existing.a===''||(isPct(existing.a)&&Number(existing.a)===r.a)));
 }):[];
 const replacements=new Set(gc0165.map(r=>r.id));
 if(replacements.size)for(let i=rows.length-1;i>=0;i--)if(rows[i].topic==='hiring'&&replacements.has(rows[i].id))rows.splice(i,1);
 const sourceSpecific=[...indigenousRows(group,l),...iscFirstNationsHistoricalStaffing(group,l),...racialRows(group,l),...connectedRows(l,'breakdown:GC-0161:'+group,selectedTopic),...gc0165];
 return [...rows,...sourceSpecific,...iscSta57For(l,group,selectedTopic),...(pses22Inline(selectedTopic)?pses22Rows(l,group):[])].filter(r=>(selectedTopic==='all'||(selectedTopic==='key'?keySet.has(r.id)||sourceSpecific.includes(r):r.topic===selectedTopic))&&(r.countKind==='headcount'&&r.n!=null||isPct(r.a)||['X','x','*','-1'].includes(String(r.a))));
}
function render(root){
 if(!data)return;
 const l=root.dataset.lang,box=$('.isc-guide-answer',root),rows=rowsFor(l,selection),fr=l==='fr';
 const cell=(v,comparison=false,n=null,kind='representation',comparatorLabel='')=>'<td'+(comparison?' class="guide-comparison"':'')+'><strong>'+esc(kind==='headcount'&&n!=null?Number(n).toLocaleString(fr?'fr-CA':'en-CA'):fmt(v,l))+'</strong>'+(selectedView==='bars'&&isPct(v)?'<span class="guide-track" aria-hidden="true"><span class="guide-fill" style="width:'+Number(v)+'%"></span></span>':'')+(kind!=='headcount'&&n!==null&&n!==undefined&&/^\d+$/.test(String(n))?'<small>'+esc(Number(n).toLocaleString(fr?'fr-CA':'en-CA'))+' '+(kind==='representation'?L(l,'employees','membres du personnel'):kind==='weighted'?L(l,'weighted survey base','base pondérée du sondage'):L(l,'rounded responses','réponses arrondies'))+'</small>':'')+(comparatorLabel?'<small>'+esc(comparatorLabel)+'</small>':'')+'</td>';
 const description=(exactSubgroups.get(selection)?.relatedDisability?L(l,'These sources report related mobility categories. The workforce figure counts employees as of March 31, 2025. Staffing surveys report weighted answers from eligible respondents in 2023 and 2025. The definitions and questions can differ. These are not comparable trends or hiring outcomes.','Ces sources présentent des catégories apparentées liées à la mobilité. Les données sur l’effectif comptent les employés au 31 mars 2025. Les sondages sur la dotation présentent des réponses pondérées des personnes admissibles en 2023 et en 2025. Les définitions et les questions peuvent différer. Il ne s’agit ni de tendances comparables ni de résultats d’embauche.'):'')||(selectedTopic===pses22Topic?pses22Intro(l,selection):selectedTopic==='records'?L(l,'These are staffing activity counts for all ISC, not unique people, survey responses or equity-group results.','Il s’agit de nombres d’activités de dotation pour l’ensemble de SAC, et non de personnes distinctes, de réponses à un sondage ou de résultats par groupe d’équité.'):connectedScope(l,selection))||L(l,'Employment equity data shows who works here. The Public Service Employee Survey describes employees’ experiences. The Staffing and Non-Partisanship Survey describes perceived fairness and experiences in staffing. Compare results within each measure; different questions have different populations.','Les données d’équité décrivent l’effectif. Le Sondage auprès des fonctionnaires fédéraux décrit le vécu du personnel. Le Sondage sur la dotation et l’impartialité politique décrit l’équité perçue et les expériences de dotation. Comparez les résultats pour chaque indicateur; les populations varient selon la question.');
 const draw=r=>'<tr data-isc-result><th scope="row"><span class="guide-row-label">'+esc(r.label)+'</span><a class="guide-source" href="'+esc(r.url)+'">'+esc(r.source)+' · '+r.year+'</a><details><summary>'+L(l,'Question and population','Question et population')+'</summary><p>'+esc(r.question||r.label)+' ('+esc(r.id)+'). '+esc(r.base)+'</p>'+(r.comparisonUrl?'<a href="'+esc(r.comparisonUrl)+'">'+L(l,'Department-wide source','Source ministérielle')+'</a>':'')+'</details></th>'+cell(r.a,false,r.n,r.countKind||(r.topic==='representation'?'representation':'survey'))+cell(r.b,true,r.weightedComparisonBase??null,r.weightedComparisonBase!=null?'weighted':'survey',r.compare)+'</tr>';
 const table='<div class="table-scroll" data-no-visual role="region" tabindex="0" aria-label="'+esc(L(l,'Selected group results','Résultats du groupe choisi'))+'"><table class="guide-table" data-gce-local="1"><caption>'+esc(choose(l,selection))+' · '+L(l,'published results','résultats publiés')+'</caption><thead><tr><th scope="col">'+L(l,'What the measure tells you','Ce que l’indicateur vous dit')+'</th><th scope="col">'+L(l,'Selected group','Groupe choisi')+'</th><th scope="col">'+L(l,'Comparison','Comparaison')+'</th></tr></thead>'+sourceBody(rows,l,draw)+(rows.length||selectedTopic==='all'?'':'<tbody><tr><td colspan="3">'+esc(selectedTopic==='experience'&&exactSubgroups.has(selection)?exactEmployeeGap(l):L(l,'No results are available here for this group and topic. Try a different topic.','Aucun résultat n’est affiché ici pour ce groupe et ce sujet. Essayez un autre sujet.'))+'</td></tr></tbody>')+'</table></div>';
 box.innerHTML='<p class="guide-key-intro">'+esc(description)+'</p>'+table+'<p class="small">'+L(l,'For workforce representation, the comparison is published workforce availability where a benchmark exists. For survey rows, it is the department-wide result for that question, including the selected group. Missing or suppressed values are not zero. Differences are descriptive, not proof of a cause.','Pour la représentation, la comparaison est la disponibilité publiée de la main-d’œuvre lorsqu’un point de référence existe. Pour les sondages, il s’agit du résultat ministériel à la question, y compris le groupe choisi. Les valeurs manquantes ou supprimées ne sont pas des zéros. Les écarts sont descriptifs et ne prouvent pas une cause.')+'</p><details class="guide-sources"><summary>'+L(l,'What these sources can and cannot tell you','Ce que ces sources permettent ou non de comprendre')+'</summary><ul><li>'+L(l,'Representation: compare the published workforce share with availability where a benchmark exists. It does not show fairness at every level.','Représentation : comparez la part de l’effectif à la disponibilité lorsqu’un repère existe. Elle ne mesure pas l’équité à chaque niveau.')+'</li><li>'+L(l,'Employee survey: identify reported experiences and possible barriers. These are survey respondents, not all employees. Some questions have very small response bases.','Sondage auprès du personnel : repérez les expériences et obstacles possibles. Il s’agit de répondants, non de tout le personnel. Certaines questions ont de très petites bases.')+'</li><li>'+L(l,'Staffing survey: explore perceptions, bias, acting opportunities and offers. Results are weighted; they are not administrative hiring or promotion rates.','Sondage sur la dotation : examinez les perceptions, les préjugés, les intérims et les offres. Les résultats sont pondérés; ce ne sont pas des taux administratifs d’embauche ou de promotion.')+'</li></ul><p>'+L(l,'Coverage here: 27 retained 2024 employee-survey questions, seven 2025 staffing questions and 2021–2025 representation for published groups. Additional historical, branch, staffing and source files remain available in the detailed sections and data library.','Couverture ici : 27 questions conservées du sondage de 2024, sept questions de dotation de 2025 et la représentation de 2021 à 2025 pour les groupes publiés. Les autres fichiers historiques, de direction, de dotation et sources restent accessibles dans les sections détaillées et le catalogue.')+'</p></details>';
 $('.guide-status',root).textContent=selectedTopic===pses22Topic&&pses22State!=='ready'?(pses22State==='missing'?L(l,'The 2022–23 results could not load. Choose another topic.','Impossible de charger les résultats de 2022–2023. Choisissez un autre sujet.'):L(l,'Loading 2022–23 results…','Chargement des résultats de 2022–2023…')):rows.length+' '+L(l,'measures displayed. Change the topic to see more.','indicateurs affichés. Changez de sujet pour en voir davantage.');
 $('.guide-download',root).disabled=!rows.length;
}
function refresh(){requestIscSta57(exactSubgroups.get(selection)?.staffing||selection,selectedTopic);requestIscDisability23(exactSubgroups.get(selection)?.relatedDisability?exactSubgroups.get(selection).staffing:selection,selectedTopic);const scope=connectedChoices.get(selection)?.topic;for(const root of roots){$('.guide-group',root).value=selection;const filter=$('.guide-topic',root);for(const opt of filter.options){opt.hidden=opt.value==='records'&&selection!=='all';opt.disabled=opt.hidden||!!scope&&!['key','all',scope].includes(opt.value);}refreshPses22Option(root,selection,selectedTopic);const ar1=$('.isc-ar1-period',root);if(ar1){ar1.hidden=selection!=='all'||selectedTopic!=='records';$('.guide-ar1-year',root).value=ar1Year;}filter.value=selectedTopic;$('.guide-view',root).value=selectedView;render(root);}}
for(const root of roots){const l=root.dataset.lang;
 $('.guide-group',root).addEventListener('change',e=>{selection=e.target.value;if(selectedTopic===pses22Topic&&!pses22Allowed(selection))selectedTopic='key';if(selection!=='all'&&selectedTopic==='records')selectedTopic='key';const scope=connectedChoices.get(selection)?.topic;if(scope&&!['key','all',scope].includes(selectedTopic))selectedTopic='key';refresh();});
 $('.guide-topic',root).addEventListener('change',e=>{selectedTopic=e.target.value;refresh();});
 $('.guide-view',root).addEventListener('change',e=>{selectedView=e.target.value;refresh();});
 $('.guide-download',root).addEventListener('click',()=>{if(!data)return;const header=[L(l,'Group','Groupe'),L(l,'Measure','Indicateur'),L(l,'Question code','Code de question'),L(l,'Source','Source'),L(l,'Year','Année'),L(l,'Published group result','Résultat publié du groupe'),L(l,'Comparison population','Population de comparaison'),L(l,'Comparison result','Résultat de comparaison'),L(l,'Weighted comparison base, if available','Base pondérée de comparaison, si disponible'),L(l,'Published count or survey base','Effectif publié ou base du sondage'),L(l,'Population note','Note sur la population'),L(l,'Source URL','URL de la source')];const csv=[header,...rowsFor(l,selection).map(r=>[choose(l,selection),r.label,r.id,r.source,r.year,r.a??'',r.compare,r.b??'',r.weightedComparisonBase??'',r.n??'',r.base,r.url])].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='isc-group-evidence-'+l+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);});
}
function openDetail(button,open){const body=document.getElementById(button.getAttribute('aria-controls'));if(!body)return;button.setAttribute('aria-expanded',String(open));body.hidden=!open;}

function masterSections(control){const section=control.closest('article > section');const out=[];for(let next=section?.nextElementSibling;next?.matches('section');next=next.nextElementSibling)out.push(next);return out;}
function setMaster(control,open){for(const section of masterSections(control))section.hidden=!open;control.setAttribute('aria-expanded',String(open));control.textContent=open?control.dataset.hideLabel:control.dataset.showLabel;}
function setupMasters(){for(const control of $$('.isc-master-reveal')){control.hidden=false;setMaster(control,false);control.addEventListener('click',()=>setMaster(control,control.getAttribute('aria-expanded')!=='true'));}}
function revealAnchor(){let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}const target=document.getElementById(id),section=target?.closest('article > section');const control=section?.parentElement?.querySelector('.isc-master-reveal');if(section?.hidden&&control&&!control.hidden)setMaster(control,true);const button=section?.querySelector(':scope > .isc-detail-toggle');if(button)openDetail(button,true);if(target&&section&&control&&!control.hidden&&id===decodeURIComponent(location.hash.slice(1)))requestAnimationFrame(()=>requestAnimationFrame(()=>{if(location.hash.slice(1)!==id||!target.getClientRects().length)return; const y=target.getBoundingClientRect().top,header=document.getElementById('gce-global-shell'),offset=Math.max(0,header?.getBoundingClientRect().bottom||0)+12;if(y<offset-4||y>innerHeight-80)window.scrollTo({top:Math.max(0,scrollY+y-offset),behavior:'instant'});}));}
window.addEventListener('hashchange',revealAnchor);
document.addEventListener('click',event=>{
 if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const link=event.target.closest?.('a[href]');if(!link||link.hasAttribute('download')||(link.target&&link.target!=='_self'))return;
 const destination=new URL(link.href,location.href);
 if(destination.origin===location.origin&&destination.pathname===location.pathname&&destination.search===location.search&&destination.hash&&destination.hash===location.hash)revealAnchor();
},true);
for(const button of $$('.isc-detail-toggle')){button.addEventListener('click',()=>openDetail(button,button.getAttribute('aria-expanded')!=='true'));}
load.then(result=>{
 data=result;if(result[0].organization!=='Indigenous Services Canada'||result[3].organization!=='Indigenous Services Canada')throw Error('Organization mismatch');
 for(const root of roots)catalogGroup(root);
 refresh();for(const button of $$('.isc-detail-toggle')){button.hidden=false;openDetail(button,false);}setupMasters();revealAnchor();loadConnected().then(()=>{for(const root of roots){appendConnected(root);appendAr1(root);syncExactSubgroups(root);}refresh();});loadSubgroups();
}).catch(()=>{for(const root of roots){$('.guide-status',root).textContent=L(root.dataset.lang,'The explorer could not load. The original evidence below remains available.','Impossible de charger l’explorateur. Les données originales ci-dessous restent accessibles.');}});
$$('.isc-request-build').forEach(button=>button.addEventListener('click',()=>{const section=button.closest('section'),l=button.dataset.lang,topic=$('.isc-request-topic',section).value;$('.isc-request-draft',section).value=L(l,'Please provide aggregate Indigenous Services Canada data on: ','Veuillez fournir des données agrégées de Services aux Autochtones Canada sur : ')+topic+'.\n\n'+L(l,'Please include the reporting period, population, employee groups, levels and occupations where available, source definitions, published counts and percentages, suppressed-value rules, responsible office, and dated action status. Keep suppressed cells suppressed. Identify evidence that is unavailable and explain any population changes. Please distinguish commitments, activities and measured outcomes.','Veuillez préciser la période, la population, les groupes, les niveaux et professions disponibles, les définitions, les effectifs et pourcentages publiés, les règles de suppression, le bureau responsable et le suivi daté des mesures. Conservez les cellules supprimées. Précisez les données non disponibles et les changements de population. Distinguez les engagements, les activités et les résultats mesurés.');}));
$$('.isc-request-download').forEach(button=>button.addEventListener('click',()=>{let text=$('.isc-request-draft',button.closest('section')).value;if(!text){$('.isc-request-build',button.closest('section')).click();text=$('.isc-request-draft',button.closest('section')).value;}const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='isc-data-request-'+button.dataset.lang+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}));
})();

/* Group links use the exact native guide selector; other evidence tools keep their own scope. */
(()=>{const current=document.currentScript;if(!current?.src||document.querySelector('script[data-gce-department-group-sync]'))return;const s=document.createElement('script');s.src=new URL('../assets/department-group-sync.js?v=20261224-isc',current.src).href;s.dataset.gceDepartmentGroupSync='true';document.head.append(s);})();
