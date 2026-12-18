(() => {
'use strict';
const doc=typeof document==='undefined'?null:document;
const id='department-of-finance-canada', all='all';
function read(d,m,t,g,p,q,year,key,lang){
 const fr=lang==='fr', question=m.definitions[q], group=key===all?null:p.groups[key];
 if(!question||!Object.hasOwn(d.overall,q)||(key!==all&&!group))return null;
 const history=g.groups.find(x=>x.group===key);
 const same=t.rows.find(x=>x.q===q);
 const row=year==='2024'?(key===all?d.overall[q]:group.questions[q]):
  q==='Q42'&&year==='2011'?null:
  key===all?same?.values[year]:same&&history?.published?.[year]?history.rows.find(x=>x.q===q)?.values[year]:null;
 const source=year==='2024'?(key===all?m.sources.overall:m.sources.pses):(key===all?t:g).sources[year]?.url;
 const pct=String(row?.[0]??''), base=String(row?.[1]??'');
 const num=/^\d+(?:[.,]\d+)?$/;
 return {question:question[lang], label:key===all?(fr?'Tous les répondants':'All respondents'):(fr?(group.fr||history?.fr||key):key),
 code:row?.[2]||(year==='2024'?q:''), pct:num.test(pct)?pct:'', base:num.test(base)?base:'', source };
}
if(typeof module==='object')module.exports={read};
if(!doc)return;
const script=doc.currentScript;
const base=new URL('../',script.src), json=async path=>{const r=await fetch(new URL(path,base));if(!r.ok)throw Error('data');return r.json();};
const d=JSON.parse(doc.getElementById('dp-data')?.textContent||'null');
if(d?.id!==id||!d.psesEntry?.path)return;
const decode=async()=>{const r=await fetch(new URL(d.psesEntry.path,base));if(!r.ok)throw Error('profile');const bytes=Uint8Array.from(atob((await r.text()).trim()),x=>x.charCodeAt(0));return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();};
const make=(tag,text)=>{const e=doc.createElement(tag);if(text!=null)e.textContent=text;return e;};
const csv=rows=>'\ufeff'+rows.map(row=>row.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
Promise.all([json('assets/department-page-model.json'),json('assets/department-survey-trends/'+id+'.json'),json('assets/department-group-trends/'+id+'.json'),decode()]).then(([m,t,g,p])=>{
 if(p.organization!==d.psesOrganization||t.organization!==id||g.organization!==id||!m.definitions.Q12||!d.overall.Q12)throw Error('identity');
 const state={year:'2024',q:'Q12',a:all,b:''}, refresh=[];
 const prepared=[];
 for(const l of ['en','fr']){
  const fr=l==='fr', L=(a,b)=>fr?b:a;
  const page=doc.getElementById('lang-'+l), mount=page.querySelector('[data-finance-survey-reader]');
  if(!mount)throw Error('mount');
  const block=make('section'), h=make('h3',L('Explore survey results','Explorer les résultats du sondage'));h.tabIndex=-1;h.id='finance-survey-'+l;
  block.append(h,make('p',L('Choose a survey year and a question, then compare up to two groups. These are survey responses, not counts of employees.','Choisissez une année et une question, puis comparez jusqu’à deux groupes. Il s’agit de réponses au sondage, pas de dénombrements du personnel.')));
  function control(key,label){const wrap=make('label',label+' '), s=make('select');wrap.append(s);block.append(wrap);s.addEventListener('change',()=>{state[key]=s.value;refresh.forEach(fn=>fn());});return s;}
  const year=control('year',L('Survey year','Année du sondage')), question=control('q',L('Question','Question')), a=control('a',L('First group','Premier groupe')), b=control('b',L('Compare with','Comparer avec'));
  const result=make('div'), status=make('p'), download=make('button',L('Download displayed results (CSV)','Télécharger les résultats affichés (CSV)'));status.setAttribute('role','status');download.type='button';block.append(status,result,download);
  const heads=[L('Group','Groupe'),L('Published result','Résultat publié'),L('Rounded responses','Réponses arrondies'),L('Original question code','Code original de la question')], missing=L('Not published or not comparable','Non publié ou non comparable');
  let file=[];
  download.addEventListener('click',()=>{const link=make('a'),url=URL.createObjectURL(new Blob([csv(file)],{type:'text/csv;charset=utf-8'}));link.href=url;link.download='finance-pses-'+state.year+'-'+l+'.csv';doc.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);});
  function options(s,items,key){s.replaceChildren(...items.map(([v,label])=>{const item=make('option',label);item.value=v;return item;}));s.value=state[key];}
  const update=()=>{
   const years=t.cycles.filter(c=>c==='2024'||t.rows.some(x=>x.values[c]&&!(x.q==='Q42'&&c==='2011'))).slice().reverse();
   const qs=Object.entries(m.definitions).filter(([q])=>Object.hasOwn(d.overall,q)&&(state.year==='2024'||t.rows.some(x=>x.q===q&&x.values[state.year]&&!(q==='Q42'&&state.year==='2011'))));
   if(!qs.some(([q])=>q===state.q))state.q=qs[0][0];
   const readRow=k=>read(d,m,t,g,p,state.q,state.year,k,l);
   const choices=[[all,readRow(all).label],...Object.keys(p.groups).filter(k=>state.year==='2024'||g.groups.some(x=>x.group===k&&x.published?.[state.year])).map(k=>[k,readRow(k).label])];
   if(!choices.some(x=>x[0]===state.a))state.a=all;
   if(state.a===state.b||!choices.some(x=>x[0]===state.b))state.b='';
   options(year,years.map(y=>[y,fr&&y==='2022-23'?'2022-2023':y]),'year');options(question,qs.map(([q,x])=>[q,x[l]]),'q');
   options(a,choices,'a');options(b,[['',L('No comparison','Aucune comparaison')],...choices.filter(x=>x[0]!==state.a)],'b');
   const rows=[state.a,...(state.b?[state.b]:[])].map(readRow);
   const cap=state.year+' · '+rows[0].question, wrapper=make('div'), table=make('table'), thead=make('thead'), tr=make('tr'), tbody=make('tbody');
   wrapper.className='table-scroll';wrapper.tabIndex=0;wrapper.setAttribute('role','region');wrapper.setAttribute('aria-label',cap);wrapper.dataset.exportReady='true';wrapper.dataset.noVisual='';
   table.append(make('caption',cap),thead,tbody);thead.append(tr);
   for(const label of heads){const th=make('th',label);th.scope='col';tr.append(th);}
   file=[[L('Survey year','Année du sondage'),L('Question','Question'),...heads,L('Source','Source')]];
   for(const r of rows){const line=make('tr'), th=make('th',r.label);th.scope='row';line.append(th);
    const pct=r.pct?r.pct.replace('.',fr?',':'.')+(fr?' %':'%'):missing;
    [pct,r.base||missing,r.code||missing].forEach(x=>line.append(make('td',x)));tbody.append(line);
    file.push([state.year,r.question,r.label,pct,r.base||missing,r.code||missing,r.source||'']);
   }
   wrapper.append(table);const source=make('p',L('Official sources: ','Sources officielles : '));source.className='source';
   [...new Set(rows.map(r=>r.source).filter(Boolean))].forEach((url,i)=>{const link=make('a',L('Source ','Source ')+(i+1));link.href=url;source.append(i?' · ':'',link);});
   result.replaceChildren(wrapper,source);status.textContent=L('Results shown: ','Résultats affichés : ')+rows.length;
  };
  refresh.push(update);prepared.push({block,mount,page,l});
 }
 refresh.forEach(fn=>fn());
 for(const {block,mount,page,l} of prepared){
  mount.append(block);
  for(const existing of page.querySelectorAll('.dp-survey,.dp-trend,.dp-group-trends')){
   const detail=make('details'), summary=make('summary',l==='fr'?'Tableaux et sources de référence':'Reference tables and sources');
   existing.before(detail);detail.append(summary,existing);
  }
  new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1&&node.matches('.dp-trend,.dp-group-trends')&&!node.closest('details')){
   const detail=make('details'), summary=make('summary',l==='fr'?'Tableaux et sources de référence':'Reference tables and sources');node.before(detail);detail.append(summary,node);
  }}).observe(page,{childList:true,subtree:true});
 }
}).catch(()=>{ /* The page retains its original survey tables when data are unavailable. */ });
})();