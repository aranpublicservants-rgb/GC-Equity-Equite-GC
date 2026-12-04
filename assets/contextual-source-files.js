/* Context-specific source access. Exact organization names and source dimensions only.
   No figures are inferred, merged or substituted. Original titles and values are retained. */
(()=>{'use strict';
const script=document.currentScript;if(!script)return;
const base=new URL('../',script.src),relative=decodeURIComponent(location.pathname.slice(base.pathname.length)).replace(/index\.html$/,'');
const groups={
 'women-femmes/':{key:'women',en:'Women',fr:'Femmes',fields:['gdr_10_e','sex_e','Sex'],names:['women','women-men','share-women','indigenous-women','racialized-women']},
 'communities/indigenous/':{key:'indigenous',en:'Indigenous employees',fr:'Employés autochtones',fields:['iidflag_e','abm_01_e'],names:['indigenous-women']},
 'accessibility-inclusion/disability-data.html':{key:'disability',en:'Employees with disabilities',fr:'Employés en situation de handicap',fields:['ddis_fl_e','dis_01_e'],names:['women-with-disabilit']},
 'racialized-racises/':{key:'racialized',en:'Racialized employees',fr:'Employés racisés',fields:['vismin_fl_e','pg_05_e'],names:['racialized-women']},
 'communities/black/':{key:'black',en:'Black employees',fr:'Employés noirs',fields:['pg_05_e'],names:[]},
 'pride-fierte/':{key:'lgbt',en:'2SLGBTQIA+ employees',fr:'Employés 2ELGBTQIA+',fields:['gdrplus_fl_e','gdr_11A_e','gdr_11B_e'],names:[]}
};
const group=groups[relative]||groups[relative.replace(/(?:index-fr\.html|fr\.html)$/,'')];
const main=document.querySelector('main,[role=main]');if(!main)return;
const dept=!!main.querySelector('#lang-en .page-grid>nav.contents')&&!!main.querySelector('#lang-fr .page-grid>nav.contents');
if(!dept&&!group)return;
const norm=x=>String(x??'').normalize('NFKC').trim().replace(/[’‘]/g,"'").toLocaleLowerCase('en');
const get=path=>fetch(new URL(path,base)).then(r=>{if(!r.ok)throw Error(path);return r.json()});
const safePath=x=>typeof x==='string'&&/^(data|women-femmes\/data)\/[A-Za-z0-9._/-]+$/.test(x)&&!x.split('/').includes('..');
const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n};
const L=(fr,en,f)=>fr?f:en;
let bundle;
const load=()=>bundle||(bundle=Promise.all([get('assets/department-pages.json'),get('assets/restored-datasets.json'),get('assets/hosted-datasets.json'),get('assets/psc-organization-index.json'),get('assets/organization-source-scopes.json')]));
function matchRegistry(reg){
 const m=new Map();
 for(const o of reg.organizations){for(const name of [o.en,o.fr,...(o.aliases||[])]){const k=norm(name);if(!k)continue;const owners=m.get(k)||new Set();owners.add(o.id);m.set(k,owners)}}
 for(const a of reg.identityAliases||[]){const k=norm(a.alias),ids=m.get(norm(a.canonical));if(ids?.size===1){const owners=m.get(k)||new Set();for(const id of ids)owners.add(id);m.set(k,owners)}}
 return name=>{const ids=m.get(norm(name));return ids?.size===1?[...ids][0]:null};
}
const designation=new Set(['emp_equity_designated_group_e','ee_e','Employment Equity Group',"Groupe d'équité en matière d'emplois"]);
const totals=new Set(['federal public service']);
function makeRows(reg,rest,hosted,psc,scopes,org,groupOrg=null){
 const rows=[],matches=matchRegistry(reg);
 const sourceInfo=new Map((hosted.hostedAdditional?.psc||[]).map(f=>[f.name,f]));
 const fixed=(scopes.scopeOverrides||[]);
 const nameFor=f=>fixed.find(x=>f.originalName?.startsWith(x.namePrefix))?.organizationScope||f.organizationScope||'';
 for(const f of rest.files){
  const headers=f.headers||[],scope=nameFor(f);
  if(org){
   if(scope&&matches(scope)===org.id&&safePath(f.path)){rows.push({title:f.title,dataset:f.dataset,path:f.path,rows:f.rows,scope,source:f.publisherUrl,type:'employer'});continue}
   for(const [name,part] of Object.entries(f.partitions||{})){
    if(matches(name)!==org.id||!safePath(part.path))continue;
    rows.push({title:f.title,dataset:f.dataset,path:part.path,rows:part.rows,scope:name,source:f.publisherUrl,type:'partition'});
   }
  }else if(!scope){
   const explicit=group.fields.some(h=>headers.includes(h)),designated=['women','indigenous','disability','racialized'].includes(group.key)&&headers.some(h=>designation.has(h));
   if(!explicit&&!designated)continue;
   for(const [name,part] of Object.entries(f.partitions||{})){
    if(!(groupOrg?matches(name)===groupOrg.id:totals.has(norm(name)))||!safePath(part.path))continue;
    rows.push({title:f.title,dataset:f.dataset,path:part.path,rows:part.rows,scope:name,source:f.publisherUrl,type:'group-breakdown'});
   }
   // Unpartitioned group tables are included only where their field actually identifies a group.
   if(!groupOrg&&!f.partitions&&safePath(f.path)&&!headers.some(h=>/^(dept_[ef]|department_[ef]|organization_[ef]|Department or agency|Ministère ou organisme)$/.test(h)))rows.push({title:f.title,dataset:f.dataset,path:f.path,rows:f.rows,scope:'',source:f.publisherUrl,type:'group-breakdown'});
  }
 }
 if(org){
  for(const f of psc.files){const entry=sourceInfo.get(f.file);if(!entry||!safePath(entry.path))continue;
   for(const [name,n] of Object.entries(f.organizations||{}))if(matches(name)===org.id)rows.push({title:entry.titleEn||f.file,titleFr:entry.titleFr||f.file,dataset:'Public Service Commission staffing data',path:entry.path,rows:n,scope:name,field:f.field,type:'filtered'});
  }
  for(const f of scopes.files||[])if(matches(f.organizationScope)===org.id&&safePath(f.path))rows.push({title:f.title,dataset:f.dataset,path:f.path,rows:f.rows,scope:f.organizationScope,source:f.publisherUrl,type:'employer'});
 }else if(!groupOrg){
  for(const f of hosted.hostedAdditional?.women||[]){
   const name=f.name.toLowerCase();
   const match=group.key==='women'?true:group.names.some(n=>name.includes(n));
   if(match&&safePath(f.path))rows.push({title:f.titleEn||f.name,titleFr:f.titleFr||f.name,dataset:'Existing group and intersectional tables',path:f.path,type:'group-table'});
  }
 }
 const seen=new Set();return rows.filter(r=>{const key=r.path+'|'+(r.field?r.scope:'');if(seen.has(key))return false;seen.add(key);return true}).sort((a,b)=>a.dataset.localeCompare(b.dataset)||a.title.localeCompare(b.title));
}
// RFC-style CSV reading: quoted delimiters, escaped quotes, BOM and embedded newlines.
function csv(text){const result=[];let row=[],value='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){value+='"';i++}else if(c==='"')quoted=false;else value+=c}else if(c==='"')quoted=true;else if(c===','){row.push(value);value=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(value);if(row.some(x=>x!==''))result.push(row);row=[];value=''}else value+=c}if(row.length||value){row.push(value);result.push(row)}if(result[0]?.length)result[0][0]=result[0][0].replace(/^\uFEFF/,'');return result}
function makeCsv(headers,rows){
 // Protect spreadsheet users from formula execution without changing ordinary numbers.
 const quote=value=>{let v=String(value??'');if(/^[\t\r\n]/.test(v)||(/^\s*[=+@-]/.test(v)&&!/^[-+]?\d+(?:\.\d+)?$/.test(v)))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
 return '\uFEFF'+[headers,...rows].map(row=>row.map(quote).join(',')).join('\r\n');
}
async function read(path){const response=await fetch(new URL(path,base));if(!response.ok)throw Error('Source unavailable');if(!path.endsWith('.gz'))return response.text();const bytes=await response.arrayBuffer();const a=new Uint8Array(bytes);if(a[0]!==31||a[1]!==139)return new TextDecoder().decode(a);if(typeof DecompressionStream==='undefined')throw Error('Compressed file reader unavailable');return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()}
// Only compare source-published shares from a single question, answer and exact
// organization/partition. Never combine categories, counts or suppressed cells.
function comparableShares(headers,rows,category,question,answer){
 const c=headers.indexOf(category),q=headers.indexOf('question'),a=headers.indexOf('question_value_e'),v=headers.indexOf('shr_w_resp'),n=headers.indexOf('total_w_resp');
 if([c,q,a,v,n].some(i=>i<0))return [];
 const selected=rows.filter(row=>row[q]===question&&row[a]===answer&&row[c]);
 const counts=new Map();for(const row of selected)counts.set(row[c],(counts.get(row[c])||0)+1);
 return selected.filter(row=>counts.get(row[c])===1).map(row=>{
  const raw=String(row[v]??'').trim(),total=String(row[n]??'').trim();
  const valid=/^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(raw)&&/^\d+(?:\.\d+)?$/.test(total)&&Number(total)>=0;
  return {category:row[c],share:valid?Number(raw):null,total:valid?total:null};
 });
}
function shareComparison(headers,data,fr,source){
 const category=group?.fields.find(h=>headers.includes(h))||['gdr_10_e','iidflag_e','abm_01_e','ddis_fl_e','dis_01_e','vismin_fl_e','pg_05_e','gdrplus_fl_e','gdr_11A_e','gdr_11B_e','agg_35_e','occlevel_e','region1_e','fol_05_e'].find(h=>headers.includes(h));
 if(!category||!['question','question_value_e','shr_w_resp','total_w_resp'].every(h=>headers.includes(h)))return null;
 const q=headers.indexOf('question'),a=headers.indexOf('question_value_e');
 const af=headers.indexOf('question_value_f'),c=headers.indexOf(category),cf=headers.indexOf(category.replace(/_e$/,'_f'));
 const box=el('details');box.className='gce-source-compare';box.append(el('summary',L(fr,'Compare published survey answers by category','Comparer les réponses publiées au sondage par catégorie')));
 const info=el('p',L(fr,'Choose one question and one answer. The chart uses the published weighted share for each category, without calculating new totals. Duplicate or unpublished cells are not charted. Weighted totals are not employee headcounts.','Choisissez une question et une réponse. Le graphique utilise la part pondérée publiée pour chaque catégorie, sans calculer de nouveaux totaux. Les cellules en double ou non publiées ne figurent pas au graphique. Les totaux pondérés ne sont pas des effectifs.'));box.append(info);
 const label=el('label',L(fr,'Question code (see publisher questionnaire)','Code de question (voir le questionnaire de l’éditeur)')),question=el('select');label.append(question);
 const answerLabel=el('label',L(fr,'Published answer','Réponse publiée')),answer=el('select');answerLabel.append(answer);const chart=el('div');chart.className='gce-source-share-chart';
 const qValues=[...new Set(data.map(row=>row[q]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));for(const v of qValues){const opt=el('option',v);opt.value=v;question.append(opt)}
 box.append(label,answerLabel,chart);if(!qValues.length)return null;
 function fillAnswers(){const pairs=new Map();for(const row of data){if(row[q]===question.value&&row[a])pairs.set(row[a],fr&&af>=0?row[af]||row[a]:row[a])}answer.replaceChildren(...[...pairs].map(([v,t])=>{const opt=el('option',t);opt.value=v;return opt}));draw()}
 function draw(){
  chart.replaceChildren();const selected=comparableShares(headers,data,category,question.value,answer.value);
  const translations=new Map();if(fr&&cf>=0)for(const row of data)if(row[q]===question.value&&row[a]===answer.value)translations.set(row[c],row[cf]||row[c]);
  if(!selected.length){chart.append(el('p',L(fr,'No unique comparable published rows for this choice.','Aucune ligne publiée comparable et unique pour ce choix.')));return}
  const table=el('table'),caption=el('caption',question.value+' · '+answer.selectedOptions[0]?.textContent),head=el('thead'),hrow=el('tr'),body=el('tbody');
  for(const name of [L(fr,'Published category','Catégorie publiée'),L(fr,'Weighted share','Part pondérée'),L(fr,'Published weighted total','Total pondéré publié')]){const th=el('th',name);th.scope='col';hrow.append(th)}head.append(hrow);
  for(const row of selected){const tr=el('tr'),th=el('th',translations.get(row.category)||row.category);th.scope='row';const td=el('td',row.share===null?L(fr,'Not charted','Non représenté'):(row.share*100).toLocaleString(fr?'fr-CA':'en-CA',{maximumFractionDigits:2})+' %');if(row.share!==null){const meter=el('progress');meter.max=1;meter.value=row.share;meter.setAttribute('aria-label',th.textContent+' '+td.textContent);td.append(meter)}tr.append(th,td,el('td',row.total??L(fr,'Not charted','Non représenté')));body.append(tr)}
  table.append(caption,head,body);const wrap=el('div');wrap.className='table-scroll';wrap.append(table);chart.append(wrap);
 }
 question.addEventListener('change',fillAnswers);answer.addEventListener('change',draw);fillAnswers();
 const dictionary=/2025 Staffing and Non-Partisanship Survey/.test(source.dataset)?'data/restored/5878befe-05bd-42f0-b8cc-1b081a5d5ea7.csv':/2023 Staffing and Non-Partisanship Survey/.test(source.dataset)?'data/restored/d583d90e-4aca-43b3-95cb-5137c239d05d.csv':null;
 if(dictionary){let loaded=false;box.addEventListener('toggle',async()=>{if(!box.open||loaded)return;loaded=true;try{const rows=csv(await read(dictionary)),header=rows.shift()||[],code=header.indexOf('question'),label=header.indexOf(fr?'question_f':'question_e');if(code<0||label<0)return;const texts=new Map(rows.filter(row=>row[code]&&row[label]).map(row=>[row[code],row[label]]));for(const opt of question.options)if(texts.has(opt.value))opt.textContent=opt.value+' · '+texts.get(opt.value);}catch{loaded=false}})}
 return box;
}
function install(target,fr,orgId){
 if(!target||target.querySelector(':scope > [data-gce-original-source]'))return;
 const details=el('details');details.className='gce-context-files';details.dataset.gceOriginalSource='1';const summary=el('summary',L(fr,'Original data files relevant to this page','Fichiers de données originales pertinents pour cette page'));details.append(summary);
 const body=el('div');body.className='gce-context-files-body';details.append(body);target.append(details);
 let started=false,request=0;
 async function mount(){
  if(started)return;started=true;body.textContent=L(fr,'Finding matching source records…','Recherche de fiches sources correspondantes…');
  try{
   const [reg,rest,hosted,psc,scopes]=await load(),org=orgId?reg.organizations.find(o=>o.id===orgId):null;
   if(orgId&&!org)throw Error('Unknown organization');
   let rows=makeRows(reg,rest,hosted,psc,scopes,org);body.replaceChildren();
   body.append(el('p',org?L(fr,'Only exact organization matches are shown here. A source may cover an earlier reporting population or period. Row counts are not employee counts.','Seuls les appariements exacts d’organisme sont affichés. Une source peut couvrir une population ou une période antérieure. Les nombres de lignes ne sont pas des effectifs.'):L(fr,'These original tables contain relevant group or intersectional breakdowns. Some include other groups too; check the published category and denominator.','Ces tableaux originaux contiennent des ventilations pertinentes par groupe ou intersection. Certains comprennent d’autres groupes; vérifiez la catégorie publiée et le dénominateur.')));
   const catalogue=el('a',L(fr,'Browse the complete source catalogue','Parcourir le catalogue complet des sources'));const catalogueURL=new URL('data-catalogue.html?lang='+(fr?'fr':'en'),base);if(group){catalogueURL.searchParams.set('group',group.key);catalogue.textContent=L(fr,'Find other sources related to this equity group','Trouver d’autres sources liées à ce groupe visé par l’équité')}catalogue.href=catalogueURL.href;body.append(catalogue);
   const related=el('p');related.className='gce-context-catalogue-links';
   const families=org?[['departmental-EE','Employer equity reports','Rapports sur l’équité des employeurs'],['PSES','Employee survey source files','Fichiers sources des sondages auprès des fonctionnaires'],['PSC-staffing','Staffing source files','Fichiers sources sur la dotation']]:[['TBS-EE-reports','Employment equity reports','Rapports sur l’équité en matière d’emploi'],['PSES','Employee survey source files','Fichiers sources des sondages auprès des fonctionnaires'],['PSC-surveys','Staffing survey source files','Fichiers sources des sondages sur la dotation']];
   for(const [family,en,f] of families){const a=el('a',L(fr,en,f));a.href=new URL('data-catalogue.html?lang='+(fr?'fr':'en')+'&family='+encodeURIComponent(family),base).href;if(related.childNodes.length)related.append(document.createTextNode(' · '));related.append(a)}body.append(related);
   const compare=el('p');compare.className='gce-context-catalogue-links';
   const appendRoute=(path,en,f)=>{const a=el('a',L(fr,en,f));const url=new URL(path,base);url.searchParams.set('lang',fr?'fr':'en');a.href=url.href;if(compare.childNodes.length)compare.append(document.createTextNode(' · '));compare.append(a)};
   if(org){
    const url=new URL('where-data-agree.html',base);url.searchParams.set('ca',org.en);url.hash='compare-title';appendRoute(url.href,'Compare this organization with another','Comparer cet organisme avec un autre');
   }else if(group){
    const code={women:'woman',indigenous:'ind',disability:'pwd',racialized:'rac',black:'black'}[group.key];
    const groupCode={women:'w',indigenous:'i',disability:'d',racialized:'v',black:'b',lgbt:'lgbt'}[group.key];
    if(code){const url=new URL('where-data-agree.html',base);url.searchParams.set('group',code);url.searchParams.set('both',code);appendRoute(url.href,'Compare patterns across data sources','Comparer les tendances entre les sources')}
    const url=new URL('index.html',base);url.searchParams.set('topic','experience');url.searchParams.set('group',groupCode);url.hash='equity-data';appendRoute(url.href,'Compare published employee experience results','Comparer les résultats publiés sur l’expérience des employés');
   }
   if(compare.childNodes.length)body.append(compare);
   const resultBody=el('div');let selectedOrg=null;
   if(group&&!org){
    const match=matchRegistry(reg),eligible=new Set();
    for(const f of rest.files){if(!group.fields.some(h=>(f.headers||[]).includes(h)))continue;for(const name of Object.keys(f.partitions||{})){const id=match(name);if(id)eligible.add(id)}}
    const orgLabel=el('label',L(fr,'Organization for this group breakdown','Organisme pour cette ventilation par groupe')),orgSelect=el('select');orgLabel.append(orgSelect);
    const all=el('option',L(fr,'Federal public service / source-wide tables','Fonction publique fédérale / tableaux globaux'));all.value='';orgSelect.append(all);
    for(const o of reg.organizations.filter(x=>eligible.has(x.id)).sort((a,b)=>a[fr?'fr':'en'].localeCompare(b[fr?'fr':'en'],fr?'fr':'en'))){const option=el('option',o[fr?'fr':'en']);option.value=o.id;orgSelect.append(option)}
    body.append(orgLabel);
    orgSelect.addEventListener('change',()=>{request++;selectedOrg=reg.organizations.find(o=>o.id===orgSelect.value)||null;rows=makeRows(reg,rest,hosted,psc,scopes,null,selectedOrg);showRows()});
   }
   body.append(resultBody);
   function showRows(){
   resultBody.replaceChildren();
   if(!rows.length){resultBody.append(el('p',L(fr,'No additional exact file matches were found in these indexes. Use the existing tables and source links on this page.','Aucun fichier additionnel apparié exactement n’a été trouvé dans ces index. Consultez les tableaux et sources de cette page.')));return}
   const label=el('label',L(fr,'Choose an original table','Choisir un tableau original')),select=el('select');label.append(select);
   const options=new Map();
   for(const row of rows){const category=row.dataset;if(!options.has(category)){const optgroup=el('optgroup');optgroup.label=category;select.append(optgroup);options.set(category,optgroup)}const option=el('option',(fr&&row.titleFr?row.titleFr:row.title)+(row.scope?' — '+row.scope:''));option.value=String(rows.indexOf(row));options.get(category).append(option)}
   resultBody.append(el('p',rows.length+L(fr,' matching source-file choices',' choix de fichiers sources correspondants')),label);
   const context=el('p'),actions=el('div');actions.className='gce-context-file-actions';const open=el('button',L(fr,'Read original rows','Lire les lignes originales'));open.type='button';const download=el('a',L(fr,'Download source file','Télécharger le fichier source'));download.download='';const publisher=el('a',L(fr,'Original publisher','Éditeur d’origine'));actions.append(open,download,publisher);resultBody.append(context,actions);
   const view=el('div');view.className='gce-context-preview';resultBody.append(view);
   function selected(){return rows[Number(select.value)]}
   function reset(){request++;const r=selected();view.replaceChildren();open.disabled=false;download.href=new URL(r.path,base).href;download.textContent=r.field?L(fr,'Download complete multi-organization file','Télécharger le fichier complet multi-organismes'):L(fr,'Download source file','Télécharger le fichier source');publisher.hidden=!/^https:\/\//.test(r.source||'');if(!publisher.hidden)publisher.href=r.source;context.textContent=[r.scope,r.rows!=null?r.rows.toLocaleString(fr?'fr-CA':'en-CA')+L(fr,' published rows',' lignes publiées'):'',r.field?L(fr,'Preview restricted to the exact published organization label.','Aperçu limité au libellé exact publié de l’organisme.'):L(fr,'Original source values; no aggregation.','Valeurs originales; aucune agrégation.')].filter(Boolean).join(' · ')}
   select.addEventListener('change',reset);reset();
   open.addEventListener('click',async()=>{
    const r=selected(),token=++request;open.disabled=true;view.textContent=L(fr,'Loading selected source…','Chargement de la source choisie…');
    try{
     const parsed=csv(await read(r.path));if(token!==request)return;const headers=parsed.shift()||[];if(!headers.length)throw Error('Missing header');
     let data=parsed;if(r.field){const idx=headers.indexOf(r.field);if(idx<0)throw Error('Organization field unavailable');data=data.filter(row=>norm(row[idx])===norm(r.scope));if(data.length!==r.rows)throw Error('Published row count does not match organization index')}
     view.replaceChildren();const searchLabel=el('label',L(fr,'Search these original rows','Rechercher dans ces lignes originales')),search=el('input');search.type='search';searchLabel.append(search);const status=el('p');status.setAttribute('role','status');const wrap=el('div');wrap.className='table-scroll';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',L(fr,'Original data rows','Lignes de données originales'));
     const table=el('table'),caption=el('caption',fr&&r.titleFr?r.titleFr:r.title),thead=el('thead'),tr=el('tr');for(const header of headers){const th=el('th',header);th.scope='col';tr.append(th)}thead.append(tr);const tbody=el('tbody');table.append(caption,thead,tbody);wrap.append(table);
     const paging=el('div'),prev=el('button',L(fr,'Previous','Précédent')),next=el('button',L(fr,'Next','Suivant')),exportButton=el('button',L(fr,'Download selected rows (CSV)','Télécharger les lignes sélectionnées (CSV)'));prev.type=next.type=exportButton.type='button';paging.className='gce-context-file-actions';paging.append(prev,next,exportButton);
     const exactFilter=el('select'),filterLabel=el('label',L(fr,'Filter by published category','Filtrer par catégorie publiée'));filterLabel.append(exactFilter);
     const fieldIndex=group?headers.findIndex(h=>group.fields.includes(h)||designation.has(h)):-1;
     if(fieldIndex>=0){const a=el('option',L(fr,'All published categories','Toutes les catégories publiées'));a.value='';exactFilter.append(a);for(const v of [...new Set(data.map(row=>row[fieldIndex]).filter(x=>x!=null&&x!==''))].sort((a,b)=>a.localeCompare(b))){const option=el('option',v);option.value=v;exactFilter.append(option)}view.append(filterLabel)}
     view.append(searchLabel,status,wrap,paging);
     let page=0,filtered=data;const size=20;function draw(){const q=norm(search.value);filtered=data.filter(row=>(!q||norm(row.join(' ')).includes(q))&&(fieldIndex<0||!exactFilter.value||row[fieldIndex]===exactFilter.value));page=Math.max(0,Math.min(page,Math.ceil(filtered.length/size)-1));tbody.replaceChildren(...filtered.slice(page*size,(page+1)*size).map(row=>{const tr=el('tr');for(let i=0;i<headers.length;i++)tr.append(el('td',row[i]??''));return tr}));status.textContent=filtered.length.toLocaleString(fr?'fr-CA':'en-CA')+L(fr,' matching rows',' lignes correspondantes')+' · '+L(fr,'Page ','Page ')+(page+1)+' / '+Math.max(1,Math.ceil(filtered.length/size));prev.disabled=page===0;next.disabled=(page+1)*size>=filtered.length}
     search.addEventListener('input',()=>{page=0;draw()});exactFilter.addEventListener('change',()=>{page=0;draw()});prev.addEventListener('click',()=>{page--;draw()});next.addEventListener('click',()=>{page++;draw()});
     exportButton.addEventListener('click',()=>{const csvText=makeCsv(headers,filtered);const url=URL.createObjectURL(new Blob([csvText],{type:'text/csv;charset=utf-8'}));const a=el('a');a.href=url;a.download='gc-equity-selected-source-rows.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});draw();
     // An optional chart must never prevent reading or downloading the original rows.
     try{const comparePanel=shareComparison(headers,data,fr,r);if(comparePanel)view.prepend(comparePanel)}catch(error){console.warn('GC Equity optional source comparison unavailable',error)}
    }catch(e){console.warn('GC Equity source preview unavailable',r.path,e);if(token===request)view.textContent=L(fr,'This source could not be previewed safely. Use the original download or publisher link.','Impossible de prévisualiser cette source en toute sécurité. Utilisez le téléchargement original ou le lien vers l’éditeur.')}
    finally{if(token===request)open.disabled=false}
   });
   }
   showRows();
  }catch(e){body.textContent=L(fr,'Source index unavailable. Existing data and links remain accessible.','Index de sources indisponible. Les données et liens existants restent accessibles.');started=false}
 }
 details.addEventListener('toggle',()=>{if(details.open)mount()});
}
if(dept){
 const orgId=relative.split('/')[0];
 for(const [l,id] of [['en','data-library'],['fr','bibliotheque']]){const profile=main.querySelector('#lang-'+l),h=profile?.querySelector('#'+id);install(h?.closest('section'),l==='fr',orgId)}
}else if(group){
 // Keep a single panel beside the source section, not another global menu.
 const add=()=>{const fr=document.documentElement.lang.startsWith('fr'),id=fr?'fr':'en';let target=[...main.querySelectorAll('section')].find(s=>s.getClientRects().length&&(s.matches('#sources,#sources-fr')||s.querySelector(':scope > h2#sources,:scope > h2#sources-fr')||/^(sources and method|sources, method|sources et méthode|sources, méthode)/i.test(s.querySelector(':scope > h2')?.textContent.trim()||'')))||main;const old=main.querySelector('[data-gce-original-source]');if(old?.dataset.lang===id)return;if(old)old.remove();install(target,fr,null);const panel=target.querySelector(':scope > [data-gce-original-source]');if(panel)panel.dataset.lang=id};
 add();new MutationObserver(add).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
})();