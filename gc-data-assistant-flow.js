/* Bilingual source discovery. No statistical values are generated. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GCEAssistantFlow=api;})(typeof window!=='undefined'?window:this,()=>{
'use strict';
const o=(id,en,fr)=>({id,en,fr});
const topics=[o('representation','Who is represented and how that compares with the available workforce','Quels groupes sont représentés et comment ils se comparent à la main-d’œuvre disponible'),o('workforce','Number of employees and their characteristics','Nombre d’employés et leurs caractéristiques'),o('experience','Employee experiences and barriers','Expériences des employés et obstacles'),o('staffing','Hiring, promotion and departures','Embauche, promotions et départs'),o('commitments','Call to Action commitments and results','Engagements et résultats liés à l’appel à l’action'),o('plans','Departmental plans','Plans ministériels'),o('pay','Pay and salary data','Données sur la rémunération et les salaires'),o('all','All available topics / I’m not sure','Tous les sujets disponibles / Je ne sais pas')];
const groups=[o('all','All groups / I’m not sure','Tous les groupes / Je ne sais pas'),o('w','Women','Femmes'),o('i','Indigenous employees','Employés autochtones'),o('d','Employees with disabilities','Employés en situation de handicap'),o('v','Racialized employees','Employés racisés'),o('b','Black employees','Employés noirs'),o('lgbt','2SLGBTQIA+ employees','Employés 2ELGBTQIA+'),o('man','Men','Hommes')];
const detailOptions={representation:[o('availability','Compare representation with the available workforce','Comparer la représentation à la main-d’œuvre disponible'),o('executives','Executives and leadership levels','Cadres et niveaux de direction'),o('occupation','Types of jobs (occupational groups)','Types d’emplois (groupes professionnels)'),o('region','Regions','Régions'),o('trend','Changes over time','Évolution au fil du temps')],workforce:[o('executives','Executives and other employees','Cadres et autres employés'),o('age','Age','Âge'),o('region','Region of work','Région de travail'),o('language','Official languages','Langues officielles'),o('tenure','Length of employment','Durée d’emploi')],experience:[o('harassment','Harassment or workplace violence','Harcèlement ou violence au travail'),o('discrimination','Discrimination or racism','Discrimination ou racisme'),o('accommodation','Accommodation and accessibility','Adaptation et accessibilité'),o('barriers','Fairness, bias and career barriers','Équité, préjugés et obstacles à la carrière')],staffing:[o('hiring','Applications, hiring and appointments','Candidatures, embauches et nominations'),o('promotion','Promotions','Promotions'),o('departures','Employees leaving their jobs','Employés qui quittent leur emploi'),o('barriers','Experiences and barriers when applying for jobs','Expériences et obstacles lors des candidatures'),o('language','Language requirements','Exigences linguistiques')],pay:[o('salary','Published pay ranges','Tranches salariales publiées'),o('estimate','Independent salary estimates','Estimations salariales indépendantes')]};
const schema={scope:{id:'scope',en:'Are you looking for public service-wide data or a department’s data?',fr:'Cherchez-vous des données pour l’ensemble de la fonction publique ou pour un ministère?',label:['Where','Où'],options:[o('public','Across the public service','Dans l’ensemble de la fonction publique'),o('org','A department or agency','Un ministère ou organisme')]},organization:{id:'organization',en:'Which department or agency?',fr:'Quel ministère ou organisme?',label:['Organization','Organisme'],options:[]},topic:{id:'topic',en:'What would you like to understand?',fr:'Que souhaitez-vous comprendre?',label:['Topic','Sujet'],options:topics},group:{id:'group',en:'Which employee group interests you?',fr:'Quel groupe d’employés vous intéresse?',label:['Employee group','Groupe d’employés'],options:groups},detail:{id:'detail',en:'Which part would you like to explore?',fr:'Quel aspect souhaitez-vous examiner?',label:['More detail','Précisions'],options:[]}};
function questions(a){const out=[schema.scope];if(a.scope==='org')out.push(schema.organization);out.push(schema.topic);if(!['plans','commitments'].includes(a.topic))out.push(schema.group);if(detailOptions[a.topic])out.push({...schema.detail,options:[...detailOptions[a.topic],o('all','Show all details / I’m not sure','Afficher tous les détails / Je ne sais pas')]});return out;}
function next(a){return questions(a).find(q=>!a[q.id])||null;}
function set(a,id,value){const out={...a};if(id==='organization'){out.organization=String(value).slice(0,300);return out;}const q=questions(out).find(q=>q.id===id);if(!q?.options.some(o=>o.id===value))return out;out[id]=value;if(id==='scope'&&value!=='org')delete out.organization;if(id==='topic'){delete out.detail;if(['plans','commitments'].includes(value))delete out.group;}return out;}
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'').replace(/civilianstaffonly|publicserviceemployees/g,'');
const national=s=>/^(federalpublicservice|publicservice|publicservicetotal|total|allorganizations|touslesorganismes|fonctionpubliquefederale)$/.test(normalize(s));
function resolve(e,a,key=normalize){if(!a.scope)return {available:true,unscoped:true};if(!e.scopes.includes(a.scope))return null;if(a.scope==='public'){if(e.publicPath)return {available:true,path:e.publicPath,organization:e.publicOrganization,field:e.orgField};if(e.path.startsWith('partitioned:'))return null;return {available:true,path:e.path,comparison:!!e.publicContext};}if(!a.organization)return {available:true,needsOrganization:true};const k=s=>key(String(s).replace(/ Total$/,'')),target=k(a.organization);if(e.organizationScope&&k(e.organizationScope)!==target)return null;if(e.partitions){const n=Object.keys(e.partitions).find(n=>!national(n)&&k(n)===target);return n?{available:true,path:e.partitions[n],organization:n,field:e.orgField}:null;}if(e.organizations?.length){const n=e.organizations.find(n=>!national(n)&&k(n)===target);return n?{available:true,path:e.path,organization:n,field:e.orgField}:null;}if(e.organizationScope)return {available:true,path:e.path,organization:e.organizationScope};return e.orgField?{available:true,path:e.path,organization:a.organization,field:e.orgField,coverageUnconfirmed:true}:null;}
function match(e,a,key=normalize){const coverage=resolve(e,a,key);if(!coverage)return null;if(a.topic&&a.topic!=='all'&&!e.topics.includes(a.topic))return null;const group=a.group&&a.group!=='all'?a.group:'';if(group&&e.strictGroups&&!e.groups.includes(group))return null;if(a.detail&&a.detail!=='all'&&e.details.length&&!e.details.includes(a.detail)&&e.kind!=='summary')return null;return {entry:e,coverage,group:!group?'all':e.groups.includes(group)?'included':e.groups.length?'check':'context'};}
function results(c,a,key=normalize){const rank=m=>(m.entry.kind==='summary'?-20:0)+(m.group==='included'?-10:0)+(m.coverage.coverageUnconfirmed?5:0);return c.datasets.map(e=>match(e,a,key)).filter(Boolean).sort((a,b)=>rank(a)-rank(b));}
function parseCSV(s){const rows=[];let row=[],v='',q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'&&s[i+1]==='"'){v+='"';i++;}else if(c==='"')q=false;else v+=c;}else if(c==='"')q=true;else if(c===','){row.push(v);v='';}else if(c==='\r'||c==='\n'){if(c==='\r'&&s[i+1]==='\n')i++;row.push(v);if(row.some(x=>x!==''))rows.push(row);row=[];v='';}else v+=c;}if(row.length||v){row.push(v);rows.push(row);}let head=rows.shift()||[];if(head.filter(Boolean).length<2&&rows[0]?.length>1)head=rows.shift();return {head:head.map(x=>x.replace(/^\ufeff/,'').trim()),rows};}
function organizationRows(data,c,key=normalize){if(!c.organization||!c.field)return data.rows;const i=data.head.indexOf(c.field);if(i<0)throw Error('Published organization field missing');const k=s=>key(String(s).replace(/ Total$/,''));return data.rows.filter(r=>k(r[i])===k(c.organization));}
// The publisher's archived PSES extracts use Windows-1252, not UTF-8.
const legacyPsesFiles=new Set([
 'pses-2018/2018_PSES_SAFF_Subset-1_Sous-ensemble-1.csv.gz',
 'pses-2019/2019_PSES_SAFF_-20subset-1_Sous-ensemble-1.csv.gz',
 'pses-2020/subset-1-sous-ensemble-1.csv.gz',
 'pses-2022-2023/subset-1-2022_2023-pses-open-dataset-with-labels_sous-ensemble-1-ensemble-de-donnees-ouvertes-du.csv.gz',
 'pses-2024/subset-1-sous-ensemble-1.csv.gz',
 'pses-2024/HRINFO.csv.gz'
]);
const archiveEncoding=path=>legacyPsesFiles.has(path.replace(/^data\/open-canada-2026-11\//,''))?'windows-1252':'utf-8';
// Read a bounded view of a large published CSV without holding the whole archive in memory.
async function previewCSV(stream,c,{key=normalize,query='',limit=2000,encoding='utf-8'}={}){
 const reader=stream.getReader(),rows=[],decoder=new TextDecoder(encoding,{fatal:true}),orgKey=v=>key(String(v).replace(/ Total$/,'')),target=c.organization&&c.field?orgKey(c.organization):null,needle=normalize(query),code=/^[a-z][a-z0-9_]*[0-9][a-z]?$/i.test(query),cache=new Map();
 let head=null,field=-1,row=[],value='',quoted=false,afterQuote=false,skipLF=false,recordSize=0,kept=0,readBytes=0,done=false,truncated=false;
 function commit(){
  row.push(value);const cells=row;row=[];value='';recordSize=0;
  if(!cells.some(Boolean))return;
  if(!head){
   if(cells.length===1)return; // Publisher title or metadata preceding a tabular header.
   head=cells.map(x=>x.replace(/^\ufeff/,'').trim());
   if(target!==null){field=head.indexOf(c.field);if(field<0)throw Error('Published organization field missing');}
   return;
  }
  if(field>=0){
   const name=cells[field]||'';
   let k=cache.get(name);
   if(k===undefined){k=orgKey(name);if(cache.size<1024)cache.set(name,k);}
   if(k!==target)return;
  }
  if(needle&&!(code?cells.some(cell=>normalize(cell)===needle):normalize(cells.join(' ')).includes(needle)))return;
  const size=cells.reduce((n,cell)=>n+cell.length+8,0);
  if(rows.length>=limit||kept+size>4000000){truncated=true;return;}
  kept+=size;rows.push(cells);
 }
 function consume(text){
  for(let i=0;i<text.length&&!truncated;i++){
   const ch=text[i];
   if(skipLF){skipLF=false;if(ch==='\n')continue;}
   if(++recordSize>512000)throw Error('CSV record too large');
   if(quoted){
    if(!afterQuote){if(ch==='"')afterQuote=true;else value+=ch;continue;}
    afterQuote=false;
    if(ch==='"'){value+='"';continue;}
    quoted=false;
   }
   if(ch==='"'&&!value){quoted=true;}
   else if(ch===','){row.push(value);value='';}
   else if(ch==='\r'||ch==='\n'){skipLF=ch==='\r';commit();}
   else value+=ch;
  }
 }
 try{
  while(!truncated){
   const part=await reader.read();
   if(part.done){done=true;consume(decoder.decode());break;}
   readBytes+=part.value.byteLength;
   if(readBytes>175000000)throw Error('CSV source exceeds streaming limit');
   consume(decoder.decode(part.value,{stream:true}));
  }
  if(!truncated&&(row.length||value||quoted)){if(quoted&&!afterQuote)throw Error('Incomplete CSV record');commit();}
  if(!head)throw Error('Published table header missing');
  return {head,rows,truncated};
 }finally{
  if(!done)await reader.cancel().catch(()=>{});
  reader.releaseLock();
 }
}
const csvCell=s=>'"'+String(s??'').replace(/^\s*([=+@]|-(?!\d+(?:[.,]\d+)?$))/,m=>"'"+m).replace(/"/g,'""')+'"';
return {schema,topics,groups,detailOptions,questions,next,set,normalize,national,resolve,match,results,parseCSV,organizationRows,archiveEncoding,previewCSV,csvCell};
});
