(() => {
'use strict';
const YEAR=Array.from({length:28},(_,i)=>String(1998+i));
const COL={all:[0,1,10,11,12],officer:[0,1,2,3,4,5],ncm:[0,1,6,7,8,9]};
const COPY={
 en:{title:'Explore Regular Force promotions',explain:'Counts and shares of recorded promotions only. The shares divide women’s promotions by the total promotions in the selected category. They do not measure the chance of being promoted. Primary Reserve and civilian staffing data are not included.',group:'Rank group',year:'Fiscal year',all:'All recorded promotions',officer:'Officers',ncm:'Non-commissioned members',every:'All years',restore:'Show the original table',filter:'Use filters',full:'Download all promotion results (CSV)',status:n=>n===1?'1 fiscal year shown.':n+' fiscal years shown.'},
 fr:{title:'Explorer les promotions dans la Force régulière',explain:'Il s’agit du nombre et de la part des promotions enregistrées. La part correspond aux promotions des femmes divisées par le total des promotions dans la catégorie choisie. Elle ne mesure pas la probabilité d’obtenir une promotion. La Première réserve et la dotation civile sont exclues.',group:'Groupe de grades',year:'Année financière',all:'Toutes les promotions enregistrées',officer:'Officiers',ncm:'Militaires du rang',every:'Toutes les années',restore:'Afficher le tableau d’origine',filter:'Utiliser les filtres',full:'Télécharger tous les résultats sur les promotions (CSV)',status:n=>n===1?'1 année financière affichée.':n+' années financières affichées.'}
};
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
function mount(lang) {
 const id='dnd-caf-promotions-filter-'+lang,t=COPY[lang],locale=document.getElementById('lang-'+lang);
 const root=locale?.querySelector('section[aria-labelledby="'+(lang==='en'?'caf':'fac')+'"]');
 if(!root||document.getElementById(id))return;
 const links=root.querySelectorAll('a[href="data/caf/promotions-by-gender-'+lang+'.csv"][download]');
 if(links.length!==1)return;
 const source=links[0],section=source.closest('details'),wraps=section?.querySelectorAll('.table-scroll[data-export-ready="true"][data-no-visual]');
 if(wraps?.length!==1)return;
 const wrap=wraps[0],tables=wrap.querySelectorAll('table');
 if(tables.length!==1)return;
 const table=tables[0],header=table.tHead?.rows[0];
 if(table.tHead?.rows.length!==1||header.cells.length!==13||table.tBodies.length!==1)return;
 const rows=Array.from(table.tBodies[0].rows),unit=lang==='en'?'Regular Force':'Force régulière';
 if(rows.length!==YEAR.length||rows.some((r,i)=>r.cells.length!==13||r.cells[0].tagName!=='TH'||r.cells[0].textContent.trim()!==YEAR[i]||r.cells[1].textContent.trim()!==unit))return;
 const all=[header,...rows].map(r=>({r,hidden:r.hidden,cells:Array.from(r.cells,c=>({c,hidden:c.hidden}))}));
 const beforeLabel=source.textContent;
 const host=node('div');host.id=id;
 const h=node('h4',t.title);h.id=id+'-label';
 host.setAttribute('role','region');host.setAttribute('aria-labelledby',h.id);
 const fields=node('div'),status=node('p');status.setAttribute('role','status');
 function select(label,opts,initial){
  const wrap=node('label',label+' '),control=node('select');
  for(const [value,text] of opts){const o=node('option',text);o.value=value;control.append(o);}
  control.value=initial;wrap.append(control);fields.append(wrap,document.createTextNode(' '));return control;
 }
 const g=select(t.group,Object.keys(COL).map(k=>[k,t[k]]),'all');
 const y=select(t.year,[['every',t.every],...YEAR.slice().reverse().map(k=>[k,k])],'2025');
 const toggle=node('button',t.restore);toggle.type='button';
 let active=true;
 function paint(){
  let shown=0;const columns=COL[g.value];
  for(let i=0;i<all.length;i++){
   const {r,hidden,cells}=all[i];
   r.hidden=hidden||(active&&i>0&&y.value!=='every'&&YEAR[i-1]!==y.value);
   for(let j=0;j<cells.length;j++)cells[j].c.hidden=cells[j].hidden||(active&&!columns.includes(j));
   if(i>0&&!r.hidden)shown++;
  }
  fields.hidden=!active;toggle.textContent=active?t.restore:t.filter;source.textContent=active?t.full:beforeLabel;
  status.textContent=t.status(shown);
 }
 fields.addEventListener('change',paint);toggle.addEventListener('click',()=>{active=!active;paint();});
 host.append(h,node('p',t.explain),fields,toggle,status);wrap.before(host);paint();
}
const init=()=>Object.keys(COPY).forEach(mount);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
