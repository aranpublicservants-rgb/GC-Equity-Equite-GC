export const PART='https://raw.githubusercontent.com/aranpublicservants-rgb/GC-Equity-Equite-GC/4fb600a96c8985976cb3630b7fc86be3ed9ece2e/pses/pses-2022-2023/Subset-205-20--202022_2023-20PSES-20open-20dataset-20--20with-20labels_Sous-ensemble-205-20--20Ensemble-20de-20donn-C3-A9es-20ouvertes-20du-20SAFF-20de-202022_23/17-01.csv.gz';
const bytes=698788,digest='564667a507c6e973097e1efdd98fa0e675e12f517060058e4e30f47533b63dc3';
const q=["Question 98. I am concerned that I will miss out on career opportunities if I am not at the Government of Canada worksite as often as others.","Question 98. Je crains de rater des possibilités d’emploi si je ne travaille pas sur place à un site du gouvernement du Canada aussi souvent que d’autres."];
const groups=[["Q93 = 1","1000","Working on-site","Travaille sur place"],["Q93 = 2","1001","Working remotely","Travaille à distance"],["Q93 = 3","1002","Combination of working remotely and on-site","Travaille à la fois à distance et sur place"]];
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
export async function decodeWorkArrangement(body){
 const reader=body.getReader(),dst=new Uint8Array(bytes);let n=0;
 try{for(;;){const x=await reader.read();if(x.done)break;if(n+x.value.length>bytes){await reader.cancel();throw Error('size');}dst.set(x.value,n);n+=x.value.length;}}finally{reader.releaseLock();}
 const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',dst))].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(n!==bytes||h!==digest)throw Error('hash');
 const raw=await new Response(new Blob([dst]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const [head,...rows]=parse(new TextDecoder('windows-1252').decode(raw));
 const required=['LEVEL1ID','LEVEL2ID','LEVEL3ID','LEVEL4ID','LEVEL5ID','DEPT_E','DEPT_F','SURVEYR','QUESTION','TITLE_E','TITLE_F','BYCOND','DEMCODE','descrip_E','descrip_F','MOST_POSITIVE_OR_LEAST_NEGATIVE','ANSCOUNT'];
 if(rows.length!==31750||required.some(k=>head.filter(x=>x===k).length!==1))throw Error('coverage');
 const cols=Object.fromEntries(required.map(k=>[k,head.indexOf(k)])),found=new Map();
 for(const r of rows){
  const g=k=>r[cols[k]],b=groups.find(a=>a[0]===g('BYCOND'));
  if(!b||g('SURVEYR')!=='2022'||g('QUESTION')!=='Q98'||g('LEVEL1ID')!=='17'||['LEVEL2ID','LEVEL3ID','LEVEL4ID','LEVEL5ID'].some(k=>g(k)!=='0'))continue;
  const pct=g('MOST_POSITIVE_OR_LEAST_NEGATIVE'),base=g('ANSCOUNT');
  if(found.has(b[0])||g('DEMCODE')!==b[1]||g('descrip_E')!==b[2]||g('descrip_F')!==b[3]||g('TITLE_E')!==q[0]||g('TITLE_F')!==q[1]||g('DEPT_E')!=='Indigenous Services Canada'||g('DEPT_F')!=='Services aux autochtones Canada'||
  !((pct==='X'&&base==='')||(/^\d+(?:\.\d+)?$/.test(pct)&&+pct<=100&&/^[1-9]\d*$/.test(base))))throw Error('scope');
  found.set(b[0],{en:b[2],fr:b[3],pct:pct==='X'?null:pct,base:pct==='X'?null:base});
 }
 if(found.size!==3||[...found.values()].filter(x=>x.pct===null).length!==1)throw Error('coverage');
 return groups.map(b=>found.get(b[0]));
}
export function scopedCsv(rows,fr){
 const headers=fr?['Année','Question','Modalité de travail','Part en accord (%)','Nombre de réponses publié et arrondi','Disponibilité','Source']:['Year','Question','Work arrangement','Agreed (%)','Published rounded response count','Availability','Source'];
 const esc=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
 return '\uFEFF'+[headers,...rows.map(x=>['2022',q[fr?1:0],x[fr?'fr':'en'],x.pct,x.base,x.pct===null?(fr?'Non publié':'Not published'):(fr?'Publié':'Published'),'GC-0058'])].map(r=>r.map(esc).join(',')).join('\r\n')+'\r\n';
}
const host=typeof document==='undefined'?null:document.querySelector('#pses-2022-isc-work-arrangement');
if(host){
 const button=host.querySelector('[data-wa-load]'),status=host.querySelector('[data-wa-status]'),out=host.querySelector('[data-wa-results]');
 let rows,busy=false,failed=false;
 const fr=()=>/^fr/.test(document.documentElement.lang),L=(e,f)=>fr()?f:e;
 const el=(t,p,x)=>{const n=document.createElement(t);if(x!==undefined)n.textContent=x;p.append(n);return n;};
 function render(){
  out.replaceChildren();
  if(!rows){if(failed)status.textContent=L('Could not load these results. Retry or use the official archive link below.','Impossible de charger ces résultats. Réessayez ou utilisez le lien vers l’archive officielle ci-dessous.');return;}
  const div=el('div',out);div.className='table-scroll';div.tabIndex=0;div.setAttribute('role','region');div.setAttribute('aria-labelledby','isc-work-arrangement-title');
  const t=el('table',div);t.dataset.gceLocal='1';t.setAttribute('data-no-visual','');el('caption',t,q[fr()?1:0]);
  const head=el('tr',el('thead',t));[L('Work arrangement','Modalité de travail'),L('Agreed','En accord'),L('Published rounded response count','Nombre de réponses publié et arrondi')].forEach(x=>el('th',head,x).scope='col');
  const body=el('tbody',t),fmt=new Intl.NumberFormat(fr()?'fr-CA':'en-CA');
  for(const r of rows){
   const tr=el('tr',body),none=L('Not published','Non publié');el('th',tr,r[fr()?'fr':'en']).scope='row';
   el('td',tr,r.pct===null?none:fmt.format(+r.pct)+L('%',' %'));el('td',tr,r.base===null?none:fmt.format(+r.base));
  }
  const btn=el('button',out,L('Download these results (CSV)','Télécharger ces résultats (CSV)'));btn.type='button';
  btn.onclick=()=>{const u=URL.createObjectURL(new Blob([scopedCsv(rows,fr())],{type:'text/csv;charset=utf-8'})),a=el('a',out);a.href=u;a.download=L('isc-pses-2022-work-arrangement-q98.csv','sac-saff-2022-modalites-travail-q98.csv');a.hidden=true;try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);}};
  status.textContent=L('Three groups shown. One result was not published.','Trois groupes sont affichés. Un résultat n’a pas été publié.');
 }
 button.hidden=false;
 button.onclick=async()=>{
  if(rows||busy)return;
  busy=true;failed=false;button.setAttribute('aria-disabled','true');status.textContent=L('Loading results…','Chargement des résultats…');
  try{const r=await fetch(PART,{signal:AbortSignal.timeout(12000),redirect:'error'});if(!r.ok||!r.body)throw Error('fetch');rows=await decodeWorkArrangement(r.body);}
  catch{failed=true;button.removeAttribute('aria-disabled');}finally{busy=false;render();}
 };
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
