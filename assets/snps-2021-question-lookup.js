(() => {
'use strict';
const sourcePath='data/open-canada-2026-11/snps-2021/snps-2021-list-of-questions.csv';
const labels=['question_q','question','Category_F','Category_E','Theme_F','Theme_E','Label_F','Label_E','Question_F','Question_E'];
function records(text){
 let rows=[], row=[], f='', q=false, after=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++;}else{q=false;after=true;}}else f+=c;continue;}
  if(c===','||c==='\n'||c==='\r'){row.push(f);f='';after=false;if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;rows.push(row);row=[];}continue;}
  if(after)throw Error('Invalid CSV field');
  if(c==='"'){if(f)throw Error('Invalid CSV quote');q=true;}else f+=c;
 }
 if(q)throw Error('Unclosed CSV quote');
 if(row.length||f||after){row.push(f);rows.push(row);}
 const [header,...data]=rows;
 if(!header||header.join(',')!==labels.join(',')||data.length!==268)throw Error('Unexpected dictionary schema');
 const seen=new Set();
 for(const r of data){
  if(r.length!==10||!r[0]||!r[1]||!r[8]?.trim()||!r[9]?.trim()||seen.has(r[0]))throw Error('Unexpected dictionary record');
  seen.add(r[0]);
 }
 const priority=r=>/^(STA|HMN|MAN|ADV|POL)_/.test(r[0])?0:1;
 return data.sort((a,b)=>priority(a)-priority(b));
}
const norm=s=>String(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const search=(rows,q)=>{const words=norm(q).trim().split(/\s+/).filter(Boolean);return rows.filter(r=>{const text=norm(r.join(' '));return words.every(w=>text.includes(w));});};

const host=document.getElementById('snps-2021-wording-lookup');
if(!host||host.childNodes.length)return;
const fr=()=>document.documentElement.lang.toLowerCase().startsWith('fr');
const loc=(en,frValue)=>fr()?frValue:en;
const el=(name,value)=>{const e=document.createElement(name);if(value!==undefined)e.textContent=value;return e;};
const status=el('p');status.setAttribute('role','status');host.append(status);
const unavailable=()=>{status.textContent=loc('The on-page lookup is unavailable. The original download and source reader are still linked above.','La recherche sur cette page n’est pas disponible. Le fichier original et le lecteur de données restent accessibles ci-dessus.');};
let data=null, page=0, failed=false;
const count=12, form=el('div'), label=el('label'), input=el('input'), list=el('ol'), pager=el('div'), prev=el('button'), next=el('button');
form.className='snps21-control';input.type='search';input.id='snps21-query';label.htmlFor=input.id;list.className='snps21-list';pager.className='snps21-pages';prev.type=next.type='button';
form.append(label,input);pager.append(prev,next);
function render(){
 if(!data){if(failed)unavailable();else status.textContent=loc('Loading the 2021 question definitions…','Chargement des définitions des questions de 2021…');return;}
 label.textContent=loc('Search by question, topic or code','Rechercher par question, thème ou code');
 prev.textContent=loc('Previous','Précédent');next.textContent=loc('Next','Suivant');
 const matches=search(data,input.value), pages=Math.max(1,Math.ceil(matches.length/count));page=Math.min(page,pages-1);
 const current=matches.slice(page*count,(page+1)*count);
 const n=matches.length, first=page*count+1,last=first+current.length-1;
 status.textContent=n?loc('Definitions '+first+' to '+last+' of '+n+'.','Définitions '+first+' à '+last+' sur '+n+'.'):loc('No definitions match this search.','Aucune définition ne correspond à cette recherche.');
 list.replaceChildren();list.start=first;
 for(const r of current){
  const li=el('li'), ident=el('strong',r[0]), theme=el('span',' · '+r[fr()?4:5]), wording=el('div',r[fr()?8:9]);
  li.lang=fr()?'fr':'en';li.append(ident,theme,wording);list.append(li);
 }
 prev.disabled=page===0;next.disabled=page+1>=pages;pager.hidden=pages<2;
}
input.addEventListener('input',()=>{page=0;render();});
prev.addEventListener('click',()=>{if(page>0){page--;render();if(prev.disabled)next.focus();}});
next.addEventListener('click',()=>{page++;render();if(next.disabled)prev.focus();});
new MutationObserver(render).observe(document.documentElement,{attributeFilter:['lang']});
render();
const url=new URL(sourcePath,document.baseURI);
if(url.origin!==location.origin){failed=true;render();return;}
fetch(url,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Question source unavailable');return r.arrayBuffer();}).then(buf=>{
 data=records(new TextDecoder('utf-8',{fatal:true}).decode(buf));
 host.insertBefore(form,status);host.append(list,pager);render();
}).catch(()=>{failed=true;render();});
})();
