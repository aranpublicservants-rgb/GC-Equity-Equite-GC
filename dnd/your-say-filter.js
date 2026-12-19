(() => {
'use strict';
const YEARS=['2021','2023','2024'], UNITS=['regular','reserve'], KEYS=['summary','gender','rank'];
const msg={
 en:{title:'Explore the CAF discrimination survey',labels:['Military component','Survey year','Results by'],regular:'Regular Force',reserve:'Primary Reserve',summary:'Component summary',gender:'Gender',rank:'Rank',cats:['Component','Gender','CAF Rank'],full:'Show all 42 results',restore:'Use filters',source:'Download all survey results (CSV)',scope:'Your Say survey responses, not formal complaints. Results are published separately for each component. The survey source does not give a recall period, respondent counts or weighting with this table.',count:n=>n+' results shown.'},
 fr:{title:'Explorer les résultats sur la discrimination dans les FAC',labels:['Composante militaire','Année du sondage','Résultats par'],regular:'Force régulière',reserve:'Première réserve',summary:'Sommaire de la composante',gender:'Genre',rank:'Grade',cats:['Composante','Genre','Grade des FAC'],full:'Afficher les 42 résultats',restore:'Utiliser les filtres',source:'Télécharger tous les résultats du sondage (CSV)',scope:'Il s’agit de réponses au sondage Votre opinion compte, et non de plaintes officielles. Les résultats sont publiés séparément pour chaque composante. La source ne précise pas la période de référence, le nombre de réponses ou la pondération pour ce tableau.',count:n=>n+' résultats affichés.'}
};
const add=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
function unitOf(lang,txt){
 const t=msg[lang];if(txt===t.regular)return 'regular';if(txt===t.reserve)return 'reserve';
 if(lang==='en')return txt.startsWith(t.regular+' ')?'regular':txt.startsWith(t.reserve+' ')?'reserve':null;
 const x=txt.toLowerCase();return x.endsWith(' de la force régulière')?'regular':x.endsWith(' de la première réserve')?'reserve':null;
}
function mount(lang){
 const t=msg[lang],id='dnd-your-say-discrimination-'+lang;
 const root=document.getElementById('lang-'+lang)?.querySelector('section[aria-labelledby="'+(lang==='en'?'caf':'fac')+'"]');
 if(!root||document.getElementById(id))return;
 const a=root.querySelectorAll('a[href="data/caf/experienced-discrimination-'+lang+'.csv"][download]');
 if(a.length!==1)return;
 const link=a[0],detail=link.closest('details'),wrap=detail?.querySelectorAll('.table-scroll[data-export-ready="true"][data-no-visual]');
 if(wrap?.length!==1)return;
 const tables=wrap[0].querySelectorAll('table');if(tables.length!==1)return;
 const table=tables[0],body=table.tBodies[0];
 if(table.tHead?.rows.length!==1||table.tHead.rows[0].cells.length!==5||table.tBodies.length!==1||!body||body.rows.length!==42)return;
 const keys=new Set(),groups=new Map();
 const rows=Array.from(body.rows,r=>{
  if(r.cells.length!==5)return null;
  const [category,subject,year]=Array.from(r.cells,c=>c.textContent.trim()),kind=KEYS[t.cats.indexOf(category)],unit=unitOf(lang,subject);
  if(!kind||!unit||!YEARS.includes(year)||r.hidden)return null;
  const key=[year,unit,kind,subject].join('|');if(keys.has(key))return null;keys.add(key);
  const g=[year,unit,kind].join('|');groups.set(g,(groups.get(g)||0)+1);
  return {r,year,kind,unit};
 });
 if(rows.some(r=>!r)||YEARS.some(y=>UNITS.some(u=>KEYS.some((k,i)=>groups.get([y,u,k].join('|'))!==[1,2,4][i]))))return;
 const container=add('div');container.id=id;
 const h=add('h4',t.title);h.id=id+'-title';container.setAttribute('role','region');container.setAttribute('aria-labelledby',h.id);
 const fields=add('div'),caption=add('p',t.scope),status=add('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 function field(label,opts,initial){
  const q=add('label',label+' '),s=add('select');
  for(const [v,text] of opts){const o=add('option',text);o.value=v;s.append(o);}
  s.value=initial;q.append(s);fields.append(q,document.createTextNode(' '));return s;
 }
 const c=field(t.labels[0],UNITS.map(k=>[k,t[k]]),'regular');
 const y=field(t.labels[1],YEARS.map(k=>[k,k]),'2024');
 const k=field(t.labels[2],KEYS.map(x=>[x,t[x]]),'summary');
 const toggle=add('button',t.full);toggle.type='button';
 let active=true;
 function paint(){
  let visible=0;
  for(const row of rows){row.r.hidden=active&&!(row.year===y.value&&row.kind===k.value&&row.unit===c.value);if(!row.r.hidden)visible++;}
  fields.hidden=!active;toggle.textContent=active?t.full:t.restore;status.textContent=t.count(visible);
 }
 fields.addEventListener('change',paint);toggle.addEventListener('click',()=>{active=!active;paint();});
 container.append(h,caption,fields,toggle,status);
 wrap[0].before(container);link.textContent=t.source;paint();
}
const init=()=>Object.keys(msg).forEach(mount);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
