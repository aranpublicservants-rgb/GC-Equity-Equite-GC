(()=>{
'use strict';
const host=document.querySelector('#pses-2022-isc-career-by-service');
if(!host)return;
const $=x=>host.querySelector('[data-tenure-'+x+']');
const loadButton=$('load'), compareButton=$('compare'), target=$('results'), status=$('status'), picker=$('question');
const BASE='https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/4fb600a96c8985976cb3630b7fc86be3ed9ece2e/pses/pses-2022-2023/Subset-202-20--202022_2023-20PSES-20open-20dataset-20--20with-20labels_Sous-ensemble-202-20--20Ensemble-20de-20donn-C3-A9es-20ouvertes-20du-20SAFF-20de-202022_23/';
const PARTS={"isc":{"file":"17-01.csv.gz","size":302994,"digest":"b272563f204fdd1028fd6736d6c88200f16cbcbe8f8dd7c0002df2a6e10c5f83","id":"17","en":"Indigenous Services Canada","fr":"Services aux autochtones Canada"},"fps":{"file":"0-01.csv.gz","size":293435,"digest":"261945aab294208d5c0e0efe0b2184686715f8d13c7668dbae57c200cd773990","id":"0","en":"Public Service","fr":"Fonction publique"}};
const QUESTIONS={"Q27":{"en":"Question 27. I feel that my immediate supervisor supports my career goals.","fr":"Question 27. J'estime que mon (ma) superviseur(e) immédiat(e) soutient mes aspirations professionnelles."},"Q42":{"en":"Question 42. My department or agency does a good job of supporting employee career development.","fr":"Question 42. Mon ministère ou organisme met tout en œuvre pour appuyer ses employé(e)s dans leur perfectionnement professionnel."},"Q44":{"en":"Question 44. I believe I have opportunities for promotion within my department or agency, given my education, skills and experience.","fr":"Question 44. J'estime avoir des possibilités d'obtenir une promotion au sein de mon ministère ou organisme, compte tenu de ma scolarité, de mes compétences et de mon expérience."}};
const BANDS=[{"key":"D110 = 1","code":"1046","en":"Less than 3 years in the federal public service","fr":"Moins de trois ans à la fonction publique fédérale"},{"key":"D110 = 2","code":"1047","en":"3 to 10 years in the federal public service","fr":"3 à 10 ans à la fonction publique fédérale"},{"key":"D110 = 3","code":"1048","en":"11 to 20 years in the federal public service","fr":"11 à 20 ans à la fonction publique fédérale"},{"key":"D110 = 4","code":"1049","en":"More than 20 years in the federal public service","fr":"Plus de 20 ans à la fonction publique fédérale"}];
const cols=['LEVEL1ID','LEVEL2ID','LEVEL3ID','LEVEL4ID','LEVEL5ID','SURVEYR','BYCOND','descrip_E','descrip_F','DEMCODE','QUESTION','TITLE_E','TITLE_F','MOST_POSITIVE_OR_LEAST_NEGATIVE','ANSCOUNT','DEPT_E','DEPT_F'];
const fr=()=>/^fr/.test(document.documentElement.lang);
const lang=()=>fr()?'fr':'en';
const L=(en,f)=>fr()?f:en;
const el=(tag,p,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;p.append(n);return n;};
let isc, fps, busy=false, unavailable=false;
function parse(s){
 let all=[], row=[], val='', quoted=false;
 const end=()=>{row.push(val);if(row.some(Boolean))all.push(row);row=[];val='';};
 for(let i=0;i<s.length;i++){
  const c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){val+='"';i++;}else quoted=!quoted;}
  else if(!quoted&&c===','){row.push(val);val='';}
  else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&s[i+1]==='\n')i++;end();}
  else val+=c;
 }
 if(quoted)throw Error('CSV');
 end();return all;
}
async function getPartition(spec){
 if(!globalThis.DecompressionStream||!globalThis.crypto?.subtle||!AbortSignal.timeout)throw Error('unsupported');
 const response=await fetch(BASE+spec.file,{signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!response.ok||!response.body)throw Error('http');
 const reader=response.body.getReader(), bytes=new Uint8Array(spec.size);
 let n=0;
 try{for(;;){const q=await reader.read();if(q.done)break;if(n+q.value.length>bytes.length){await reader.cancel();throw Error('size');}bytes.set(q.value,n);n+=q.value.length;}}finally{reader.releaseLock();}
 const hex=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(n!==spec.size||hex!==spec.digest)throw Error('hash');
 const inflated=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const [head,...body]=parse(new TextDecoder('windows-1252').decode(inflated));
 if(body.length!==14478||cols.some(k=>head.filter(x=>x===k).length!==1))throw Error('coverage');
 const idx=Object.fromEntries(cols.map(k=>[k,head.indexOf(k)])), out=new Map();
 for(const row of body){
  const g=k=>row[idx[k]];
  const q=g('QUESTION'), question=Object.hasOwn(QUESTIONS,q)?QUESTIONS[q]:null, band=BANDS.find(x=>x.key===g('BYCOND'));
  if(g('SURVEYR')!=='2022'||!question||!band||g('LEVEL1ID')!==spec.id||['LEVEL2ID','LEVEL3ID','LEVEL4ID','LEVEL5ID'].some(k=>g(k)!=='0'))continue;
  const key=q+':'+band.code,pct=g('MOST_POSITIVE_OR_LEAST_NEGATIVE'), base=g('ANSCOUNT');
  if(out.has(key)||g('DEMCODE')!==band.code||g('descrip_E')!==band.en||g('descrip_F')!==band.fr||g('TITLE_E')!==question.en||g('TITLE_F')!==question.fr||g('DEPT_E')!==spec.en||g('DEPT_F')!==spec.fr||
   !((pct===''&&base==='')||(/^\d+(?:\.\d+)?$/.test(pct)&&+pct<=100&&/^[1-9]\d*$/.test(base))))throw Error('scope');
  out.set(key,{pct,base});
 }
 if(out.size!==12||[...out.values()].filter(x=>x.pct!=='').length!==12)throw Error('coverage');
 return out;
}
function makeCsv(question,compare,french){
 const h=french?['Année du sondage','Question','Population','Années à la fonction publique fédérale','Réponses positives (%)','Nombre de réponses publié','Disponibilité','Source']:['Survey year','Question','Population','Years in the federal public service','Positive answers (%)','Published response count','Availability','Source'];
 const source=french?'SAFF 2022-2023, sous-ensemble 2, GC-0054':'2022–23 PSES, Subset 2, GC-0054';
 const cell=v=>'"'+String(v).replace(/"/g,'""')+'"', lng=french?'fr':'en';
 const data=BANDS.flatMap(b=>(compare?[[PARTS.isc,isc],[PARTS.fps,fps]]:[[PARTS.isc,isc]]).map(([p,datum])=>{
  const d=datum.get(question+':'+b.code);
  return ['2022',QUESTIONS[question][lng],p[lng],b[lng],d.pct,d.base,d.pct===''?(french?'Non publié':'Not published'):(french?'Publié':'Published'),source];}));
 return '\uFEFF'+[h,...data].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
function render(){
 if(!isc)return;
 const q=picker.value;target.replaceChildren();
 const b=el('button',target,L('Download these results (CSV)','Télécharger ces résultats (CSV)'));b.type='button';
 b.onclick=()=>{
  const uri=URL.createObjectURL(new Blob([makeCsv(q,Boolean(fps),fr())],{type:'text/csv;charset=utf-8'}));
  const a=el('a',host);a.hidden=true;a.href=uri;a.download=L('isc-pses-2022-career-by-service.csv','sac-saff-2022-carriere-par-anciennete.csv');
  try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(uri),60000);}
 };
 const rail=el('div',target);rail.className='table-scroll';rail.tabIndex=0;rail.setAttribute('role','region');rail.setAttribute('aria-labelledby','isc-career-tenure-title');
 const table=el('table',rail);el('caption',table,QUESTIONS[q][lang()]);
 const head=el('tr',el('thead',table));[L('Years in the federal public service','Années à la fonction publique fédérale'),L('ISC positive answers','Réponses positives à SAC'),L('ISC published responses','Nombre de réponses publié à SAC'),...(fps?[L('Public service positive answers','Réponses positives à la fonction publique'),L('Public service published responses','Nombre de réponses publié à la fonction publique')]:[])].forEach(h=>el('th',head,h).scope='col');
 const body=el('tbody',table);
 const n=new Intl.NumberFormat(fr()?'fr-CA':'en-CA');
 BANDS.forEach(band=>{const tr=el('tr',body);el('th',tr,band[lang()]).scope='row';
  for(const set of fps?[isc,fps]:[isc]){const d=set.get(q+':'+band.code);el('td',tr,d.pct===''?L('Not published','Non publié'):n.format(Number(d.pct))+L('%',' %'));el('td',tr,d.base===''?L('Not published','Non publié'):n.format(Number(d.base)));}});
 status.textContent=unavailable?L('The public service comparison could not load. ISC results remain available.','La comparaison avec la fonction publique n’a pas pu être chargée. Les résultats de SAC restent disponibles.') : fps?L('Four tenure groups shown. The public service total includes ISC.','Quatre groupes d’ancienneté affichés. Les résultats de la fonction publique comprennent SAC.'):L('Four ISC tenure groups shown.','Quatre groupes d’ancienneté de SAC sont affichés.');
}
function updatePicker(){
 for(const op of picker.options)op.textContent=QUESTIONS[op.value][lang()];
}
loadButton.hidden=false;
updatePicker();
picker.addEventListener('change',render);
async function activate(compare){
 if(busy||(!compare&&isc)||(compare&&(!isc||fps)))return;
 const button=compare?compareButton:loadButton;
 busy=true;unavailable=false;button.setAttribute('aria-disabled','true');
 status.textContent=L('Loading the selected historical results…','Chargement des résultats historiques sélectionnés…');
 try{
  const data=await getPartition(compare?PARTS.fps:PARTS.isc);
  if(compare)fps=data;else{isc=data;$('controls').hidden=false;compareButton.hidden=false;}
  render();
 }catch{
  button.removeAttribute('aria-disabled');
  if(compare){unavailable=true;render();}
  else status.textContent=L('ISC results could not load. Retry or use the official source link below (about 522 MB).','Les résultats de SAC n’ont pas pu être chargés. Réessayez ou utilisez le lien vers la source officielle ci-dessous (environ 522 Mo).');
 }finally{busy=false;}
}
loadButton.addEventListener('click',()=>activate(false));
compareButton.addEventListener('click',()=>activate(true));
new MutationObserver(()=>{updatePicker();if(isc)render();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
