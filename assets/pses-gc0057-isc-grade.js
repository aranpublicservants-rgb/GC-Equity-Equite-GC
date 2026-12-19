(()=>{
'use strict';
const host=document.querySelector('#pses-2020-isc-equipment-by-grade');
if(!host)return;
const button=host.querySelector('[data-isc-grade-load]'), status=host.querySelector('[data-isc-grade-status]'), node=host.querySelector('[data-isc-grade-results]');
const PART='https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/4fb600a96c8985976cb3630b7fc86be3ed9ece2e/pses/pses-2022-2023/Subset-204-20--202022_2023-20PSES-20open-20dataset-20historical-20--20with-20labels_Sous-ensemble-204-20--20Ensemble-20de-20donn-C3-A9es-20ouvertes-20historique-20du-20SAFF-20de-202022_23/17-01.csv.gz';
const SIZE=953849, HASH='26782b1e4f751303956bd4fed30da08b8ed7e39171da80195a13ab8a06d85167';
const Q=['Question 1. I have the tools, technology and equipment I need to do my job.',"Question 1. Je dispose des outils, de la technologie et de l'équipement dont j'ai besoin pour effectuer mon travail."];
let rows=null, grade='', busy=false;
const isFr=()=>/^fr/.test(document.documentElement.lang);
const L=(en,fr)=>isFr()?fr:en;
const el=(tag,parent,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;parent.append(n);return n;};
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
async function load(){
 if(!globalThis.DecompressionStream||!globalThis.crypto?.subtle||!AbortSignal.timeout)throw Error('unsupported');
 const r=await fetch(PART,{signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!r.ok||!r.body)throw Error('fetch');
 let off=0;const dst=new Uint8Array(SIZE),reader=r.body.getReader();
 try{for(;;){const q=await reader.read();if(q.done)break;if(off+q.value.length>SIZE){await reader.cancel();throw Error('size');}dst.set(q.value,off);off+=q.value.length;}}finally{reader.releaseLock();}
 const hex=[...new Uint8Array(await crypto.subtle.digest('SHA-256',dst))].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(off!==SIZE||hex!==HASH)throw Error('hash');
 const decoded=await new Response(new Blob([dst]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const [head,...body]=parse(new TextDecoder('windows-1252').decode(decoded));
 const keys=['LEVEL1ID','LEVEL2ID','LEVEL3ID','LEVEL4ID','LEVEL5ID','SURVEYR','BYCOND','descrip_E','descrip_F','DEMCODE','QUESTION','TITLE_E','TITLE_F','MOST_POSITIVE_OR_LEAST_NEGATIVE','ANSCOUNT','DEPT_E','DEPT_F'];
 if(body.length!==75424||keys.some(k=>head.filter(x=>x===k).length!==1))throw Error('coverage');
 const idx=Object.fromEntries(keys.map(k=>[k,head.indexOf(k)])), access=(r,k)=>r[idx[k]];
 const selected=[],seen=new Set(),labels=new Set();
 for(const r of body){
  const g=k=>access(r,k);
  if(g('LEVEL1ID')!=='17'||['LEVEL2ID','LEVEL3ID','LEVEL4ID','LEVEL5ID'].some(k=>g(k)!=='0')||g('SURVEYR')!=='2020'||g('QUESTION')!=='Q01'||!/^OCCLEVEL = [0-9]{3}$/.test(g('BYCOND')))continue;
  const key=g('BYCOND'), name=g('descrip_E'), pct=g('MOST_POSITIVE_OR_LEAST_NEGATIVE'), n=g('ANSCOUNT');
  if(seen.has(key)||labels.has(name)||!/^\d+$/.test(g('DEMCODE'))||name!==g('descrip_F')||!/^[A-Z]+-\d{2}$/.test(name)||g('TITLE_E')!==Q[0]||g('TITLE_F')!==Q[1]||
   g('DEPT_E')!=='Indigenous Services Canada'||g('DEPT_F')!=='Services aux Autochtones Canada')throw Error('scope');
  if(!((pct===''&&n==='')||(/^\d+(?:\.\d+)?$/.test(pct)&&+pct<=100&&/^[1-9]\d*$/.test(n))))throw Error('cell');
  seen.add(key);labels.add(name);selected.push({name,pct,n});
 }
 if(selected.length!==106||selected.filter(r=>r.pct!=='').length!==48)throw Error('coverage');
 return selected.sort((a,b)=>a.name.localeCompare(b.name));
}
function filteredRows(rows,grade){
 return rows.filter(x=>grade?x.name===grade:x.pct!=='');
}
function scopedCsv(view,fr){
 const headers=fr?['Groupe et niveau professionnels','Réponses positives (%)','Nombre de réponses publié','Disponibilité','Source','Année du sondage']:['Occupational grade','Positive answers (%)','Published response count','Availability','Source','Survey year'];
 const source=fr?'SAFF, archive historique 2022-2023, GC-0057':'PSES, 2022–23 historical archive, GC-0057';
 const cell=x=>'"'+String(x).replace(/"/g,'""')+'"';
 return '\uFEFF'+[headers,...view.map(r=>[r.name,r.pct,r.n,r.pct===''?(fr?'Non publié':'Not published'):(fr?'Publié':'Published'),source,'2020'])].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
function render(){
 if(!rows)return;
 node.replaceChildren();
 const lab=el('label',node,L('Occupational grade','Groupe et niveau professionnels')+' '), select=el('select',lab);
 let op=el('option',select,L('All grades with published results','Tous les niveaux avec résultats publiés'));op.value='';
 for(const r of rows){op=el('option',select,r.name);op.value=r.name;}
 select.value=grade;select.setAttribute('aria-controls','isc-grade-q01-results');
 const download=el('button',node,L('Download these results (CSV)','Télécharger ces résultats (CSV)'));
 download.type='button';
 download.addEventListener('click',()=>{
  const fr=isFr(),url=URL.createObjectURL(new Blob([scopedCsv(filteredRows(rows,select.value),fr)],{type:'text/csv;charset=utf-8'}));
  const a=el('a',host);a.hidden=true;a.href=url;
  a.download=fr?'sac-saff-2020-outils-par-niveau.csv':'isc-pses-2020-equipment-by-grade.csv';
  try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
 });
 const scroll=el('div',node);scroll.className='table-scroll';scroll.tabIndex=0;scroll.dataset.noVisual='';scroll.dataset.exportReady='true';scroll.setAttribute('role','region');scroll.setAttribute('aria-labelledby','isc-grade-q01-title');
 const table=el('table',scroll);table.id='isc-grade-q01-results';
 el('caption',table,Q[isFr()?1:0]);
 const tr=el('tr',el('thead',table));
 [L('Grade','Niveau'),L('Positive answers','Réponses positives'),L('Published responses','Réponses publiées')].forEach(x=>el('th',tr,x).scope='col');
 const tb=el('tbody',table);
 const display=()=>{grade=select.value;tb.replaceChildren();
  for(const r of filteredRows(rows,grade)){
   const row=el('tr',tb);el('th',row,r.name).scope='row';
   el('td',row,r.pct===''?L('Not published','Non publié'):Number(r.pct).toLocaleString(isFr()?'fr-CA':'en-CA')+(isFr()?' %':'%'));
   el('td',row,r.n===''?L('Not published','Non publié'):Number(r.n).toLocaleString(isFr()?'fr-CA':'en-CA'));
  }
  status.textContent=L('106 grades in the source; 48 have published results.','106 niveaux dans la source; 48 ont des résultats publiés.');
 };
 select.addEventListener('change',display);display();
}
button.hidden=false;button.addEventListener('click',async()=>{
 if(rows||busy)return;
 busy=true;button.setAttribute('aria-disabled','true');status.textContent=L('Loading the historical results…','Chargement des résultats historiques…');
 try{rows=await load();render();button.setAttribute('aria-disabled','true');}
 catch{status.textContent=L('The historical results could not load. You can retry or download the full official archive below (about 1.6 GB).','Les résultats historiques n’ont pas pu être chargés. Vous pouvez réessayer ou télécharger l’archive officielle complète ci-dessous (environ 1,6 Go).');button.removeAttribute('aria-disabled');}
 finally{busy=false;}
});
new MutationObserver(()=>{if(rows)render();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
