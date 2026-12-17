(() => {
 'use strict';
 const script=document.currentScript, root=document.getElementById('snps-2025-staffing-barrier-stages');
 if(!root||!script)return;
 const make=(tag,parent,text) => {
   const e=document.createElement(tag);
   if(text!==undefined)e.textContent=text;
   parent.append(e);return e;
 };
 const view=root.querySelector('[data-snps-stages-view]');
 const t=(en,fr)=>/^fr/i.test(document.documentElement.lang)?fr:en;
 const source=script.src;
 const record='8766bf91-d14c-423b-a5d1-ac47f5b4dd22';
 const ids={
   'GC-0148':'aae3c25b-c61d-425a-9a1e-ed0deb7865b1','GC-0149':'7b6df281-e5ff-47a3-a3e3-aba70168fefd',
   'GC-0151':'8c22ddff-2ff6-4e33-be6b-a1973005d861','GC-0152':'2c7fd358-5262-446e-9ddf-980252552e76',
   'GC-0153':'c46d24c1-dcbc-4cce-87a1-fc42e6311720','GC-0159':'ff6d0c37-9b0d-4eca-9f32-d348f8048d48',
   'GC-0160':'242e8a2e-4604-48c2-afaa-5fff0aba51f6','GC-0163':'5a913b41-78d7-4378-9fa5-6be450950731',
   'GC-0164':'7a37434b-a859-477c-a753-0a1c5fc77e0d','GC-0165':'143635eb-63b9-4756-8831-d8a2b0585e78',
   'GC-0166':'692c27f1-7dba-48d8-9e6d-8dcddb35bb87','GC-0167':'00b9cfee-3b00-4d2a-980b-72c81017af74',
 };
 const publisher=(id,language)=>language==='fr'?
   'https://ouvert.canada.ca/data/fr/dataset/'+record+'/resource/'+ids[id]:
   'https://open.canada.ca/data/en/dataset/'+record+'/resource/'+ids[id];

 async function init(){
  const r=await fetch(new URL('../data/snps-2025-staffing-barrier-stages.json',source),{credentials:'same-origin'});
  if(!r.ok)throw Error('Unable to load survey data');
  const {dimensions,questions,rows}=await r.json();
  const controls=make('div',view);
  const dbox=make('div',controls), qbox=make('div',controls);
  const dl=make('label',dbox), ql=make('label',qbox);
  const d=make('select',dbox), q=make('select',qbox);
  d.id='snps-stages-dimension';dl.htmlFor=d.id;
  q.id='snps-stages-question';ql.htmlFor=q.id;
  const status=make('p',view);status.setAttribute('role','status');
  const output=make('div',view);
  function set(el,items,preferred){
   el.replaceChildren();
   for(const [value,label] of items){const opt=make('option',el,label);opt.value=value;}
   if([...el.options].some(o=>o.value===preferred))el.value=preferred;
  }
  const localText=ary=>t(ary[0],ary[1]);
  const short=code=>localText(questions[code]).split('? ').slice(1).join('? ');
  function labels(){
   dl.textContent=t('Compare by','Comparer selon');ql.textContent=t('Staffing stage','Étape de dotation');
   set(d,Object.entries(dimensions).map(([id,n])=>[id,localText(n)]),d.value||new URL(location.href).searchParams.get('snpsstagecut'));
   set(q,Object.keys(questions).map(id=>[id,short(id)]),q.value);
   draw();
  }
  const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
  function draw(){
   const selected=rows.filter(r=>r[0]===d.value&&r[3]===q.value);
   const locale=t('en-CA','fr-CA'), i=t(1,2);
   const pct=new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1});
   const count=new Intl.NumberFormat(locale);
   output.replaceChildren();
   const box=make('div',output);box.className='table-wrap';box.style.overflowX='auto';box.tabIndex=0;
   box.setAttribute('role','region');box.setAttribute('aria-label',t('Staffing barriers comparison table','Tableau comparatif des obstacles à la dotation'));
   const table=make('table',box);
   make('caption',table,localText(questions[q.value]));
   const head=make('tr',make('thead',table));
   for(const text of [t('Respondent group','Groupe de répondants'),t('Selected (%)','Sélectionné (%)'),t('Weighted base','Base pondérée')])make('th',head,text).scope='col';
   const body=make('tbody',table);
   for(const r of selected){
    const tr=make('tr',body);make('th',tr,r[i]).scope='row';
    make('td',tr,r[6]==='published'?pct.format(Number(r[4])/100):t('Not published','Non publié'));
    make('td',tr,r[6]==='published'?count.format(Number(r[5])):t('Not published','Non publié'));
   }
   const exact=make('a',make('p',output),t('Publisher table','Tableau du diffuseur')+' ('+d.value+')');
   exact.dataset.snpsStagesSource='';
   exact.href=publisher(d.value,t('en','fr'));
   const save=make('button',output,t('Download this table (CSV)','Télécharger ce tableau (CSV)'));save.type='button';
   save.setAttribute('aria-label',save.textContent+': '+localText(questions[q.value]));
   const dlStatus=make('span',output);dlStatus.setAttribute('role','status');dlStatus.className='gce-download-status';
   save.addEventListener('click',()=>{
    const text='\ufeff'+[['source_id','group_en','group_fr','question_code','question_en','question_fr','selected_pct','weighted_base','status','source_url_en','source_url_fr'],...selected.map(r=>[...r.slice(0,4),...questions[r[3]],...r.slice(4),publisher(r[0],'en'),publisher(r[0],'fr')])].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
    const name='snps-2025-'+d.value+'-'+q.value+'.csv';
    let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,'text/csv;charset=utf-8'):undefined;
    if(ok===undefined){const href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=make('a',document.body);a.download=name;a.href=href;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);ok=true;}
    dlStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?'downloadStarted':'downloadFailed',t('en','fr')):t(ok?'Download started.':'The download could not start.',ok?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer.');
   });
   status.textContent=t('Source: ','Source : ')+d.value;
  }
  d.addEventListener('change',draw);q.addEventListener('change',draw);
  new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  labels();
 }
 init().catch(()=>{make('p',view,t('The table could not load. Use the complete CSV below.','Impossible de charger le tableau. Utilisez le fichier CSV complet ci-dessous.'));});
})();
