(()=>{
'use strict';
const root=document.documentElement,main=document.getElementById('main'),button=document.getElementById('lang');
const choice=document.getElementById('branch-question'),exportButton=document.getElementById('branch-filtered');
const panels=[...document.querySelectorAll('[data-branch-question]')];
const language=u=>u.searchParams.get('lang')==='fr'?'fr':'en';
let lang=language(new URL(location.href)),active;
function localize(){
 root.lang=lang==='fr'?'fr-CA':'en-CA';
 document.title=lang==='fr'?'Personnel en situation de handicap à Services aux Autochtones Canada | Équité-GC':'Employees with disabilities at Indigenous Services Canada | GC Equity';
 for(const node of document.querySelectorAll('[data-en][data-fr]'))node.textContent=node.dataset[lang];
 for(const node of document.querySelectorAll('[data-aria-en][data-aria-fr]'))node.setAttribute('aria-label',node.dataset[lang==='fr'?'ariaFr':'ariaEn']);
 for(const node of main.querySelectorAll('a[href]')){
  const u=new URL(node.getAttribute('href'),location.href);
  if(u.origin===location.origin && !node.hasAttribute('download') && !node.getAttribute('href').startsWith('#')){u.searchParams.set('lang',lang);node.href=u.href;}
  if(node.dataset.hrefFr&&node.dataset.hrefEn)node.href=node.dataset[lang==='fr'?'hrefFr':'hrefEn'];
 }
 button.textContent=lang==='fr'?'English':'Français';
 button.lang=lang==='fr'?'en':'fr';
 button.setAttribute('aria-label',lang==='fr'?'Read this page in English':'Lire cette page en français');
 button.hidden=false;
}
button.addEventListener('click',()=>{
 lang=lang==='fr'?'en':'fr';
 const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(history.state,'',url.href);
 localize();showBranches();
});
function showBranches(){
 active=panels.find(p=>p.dataset.branchQuestion===choice.value)||panels[0];
 for(const p of panels)p.hidden=p!==active;
 const chart=document.getElementById('isc-disability-branch-chart');
 chart.replaceChildren();
 const table=active.querySelector('table');
 // Read only the published percentage before the response count; no value is inferred.
 const percent=cell=>{
  const match=cell.textContent.trim().match(/^(\d+(?:[.,]\d+)?)\s*%/u);
  return match?Number(match[1].replace(',','.')):null;
 };
 window.iscBranchComparison(chart,{
  fr:lang==='fr',title:(lang==='fr'?'SAFF 2024 : ':'2024 PSES: ')+table.caption.textContent.trim(),
  series:lang==='fr'?['Avec handicap','Sans handicap']:['With disabilities','Without disabilities'],
  rows:[...table.tBodies[0].rows].map(row=>[row.cells[0].textContent.trim(),...Array.from(row.cells).slice(1,3).map(percent)])
 });
}
choice.addEventListener('change',showBranches);
exportButton.addEventListener('click',()=>{
 const q=v=>'"'+String(v).replaceAll('"','""')+'"';
 const csv=[...active.querySelector('table').rows].map(r=>[...r.cells].map(c=>q(c.textContent.trim())).join(',')).join('\r\n');
 const link=document.createElement('a');
 link.download='isc-disability-branches-'+active.dataset.branchQuestion+'-'+lang+'.csv';
 const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));link.href=url;
 link.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
});
document.querySelector('.isd-interactive').hidden=false;
localize();showBranches();
// Reuse the shared section menu, after the title on a narrow screen.
const phone=matchMedia('(max-width:850px)'),intro=main.querySelector('.isd-hero');
let menu;
function placeMenu(){
 const layout=main.parentElement;
 if(!layout.matches('.gce-page-layout'))return false;
 menu??=layout.querySelector(':scope > .gce-section-menu');
 if(!menu)return false;
 const move=phone.matches?menu.parentElement!==main:menu.parentElement!==layout;
 if(move){
  const focus=menu.contains(document.activeElement)?document.activeElement:null;
  if(phone.matches)intro.after(menu);else main.before(menu);
  focus?.focus({preventScroll:true});
 }
 return true;
}
if(!placeMenu()){
 const observer=new MutationObserver(()=>{if(placeMenu())observer.disconnect();});
 observer.observe(document.body,{childList:true,subtree:true});
}
phone.addEventListener('change',placeMenu);

// Open the published chart beside each table once it is built.
(()=>{const seen=new WeakSet();const go=()=>document.querySelectorAll('.dv-local-options:not([open]) > summary').forEach(s=>{const d=s.parentElement;if(seen.has(d))return;seen.add(d);s.click();});
go();new MutationObserver(go).observe(document.body,{childList:true,subtree:true});})();
})();

/* Filter the existing 2024 workplace survey table without changing its data. */
(() => {
  'use strict';
  const section=document.querySelector('#main > section#workplace');
  const region=section?.querySelector(':scope > .isd-scroll');
  const table=region?.querySelector(':scope > table');
  const figures=[...section?.querySelectorAll(':scope > figure.isd-chart')||[]];
  const q65=figures.find(figure=>figure.querySelector('figcaption [data-en]')?.dataset.en?.endsWith('(Q65)'));
  if(!table||table.tBodies.length!==1||section.querySelector('#isd-workplace-theme'))return;
  const rows=[...table.tBodies[0].rows];
  const codes=rows.map(row=>row.cells[0]?.querySelector('[data-en]')?.dataset.en?.match(/\((Q\d+[a-z]?)\)$/i)?.[1]);
  if(codes.join(',')!=='Q58,Q63,Q65,Q70,Q72,Q42,Q12,Q43,Q44e,Q45')return;
  const themes={
    all:{en:'All themes',fr:'Tous les thèmes',codes},
    harassment:{en:'Harassment and discrimination',fr:'Harcèlement et discrimination',codes:['Q58','Q63','Q65','Q70','Q72']},
    recourse:{en:'Recourse and reprisal',fr:'Recours et représailles',codes:['Q42']},
    career:{en:'Belonging and career development',fr:'Sentiment d’appartenance et perfectionnement professionnel',codes:['Q12','Q43','Q44e','Q45']},
  };
  const ui=document.createElement('div'),label=document.createElement('label'),pick=document.createElement('select'),status=document.createElement('p');
  ui.className='isd-workplace-themes';
  pick.id='isd-workplace-theme';label.htmlFor=pick.id;
  status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
  ui.append(label,pick,status);(q65||region).before(ui);
  let selected='all',locale='',announce=false;
  function render(){
    const lang=document.documentElement.lang.toLowerCase().startsWith('fr')?'fr':'en';
    if(lang!==locale){
      label.textContent=lang==='fr'?'Thème des questions du tableau':'Theme of questions in the table';
      pick.replaceChildren(...Object.entries(themes).map(([key,theme])=>new Option(theme[lang],key)));
      pick.value=selected;locale=lang;
    }
    const active=themes[selected].codes;
    rows.forEach((row,i)=>row.toggleAttribute('data-isd-workplace-theme-off',!active.includes(codes[i])));
    q65?.toggleAttribute('data-isd-workplace-theme-off',!active.includes('Q65'));
    if(announce){
      const n=active.length;
      status.textContent=lang==='fr'?(n===1?'1 question affichée':n+' questions affichées'):(n===1?'1 question shown':n+' questions shown');
    }
  }
  pick.addEventListener('change',()=>{selected=pick.value;announce=true;render();});
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
})();
