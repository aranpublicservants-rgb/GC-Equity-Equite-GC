/* GC-0253 and GC-0254. One aggregate comparison, reused on both topic pages. */
(()=>{'use strict';
const script=document.currentScript,base=new URL('.',script.src);
const data=[
 ['October 2 file','Fichier du 2 octobre',68628,'GC-0253'],
 ['November 5 file','Fichier du 5 novembre',72822,'GC-0254'],
 ['Records added between files','Enregistrements ajoutés entre les deux versions',4194,'GC-0253;GC-0254'],
 ['Of those added: submitted on or before October 2','Parmi les ajouts : demandes soumises le 2 octobre ou avant',3753,'GC-0253;GC-0254'],
 ['Of those added: submitted October 3 to November 4','Parmi les ajouts : demandes soumises du 3 octobre au 4 novembre',441,'GC-0253;GC-0254']
];
const paths=['fswep_depts_ads_referrals_opengov-as-of-october-2-2026-single-tab.csv.gz','fswep_depts_ads_referrals_opengov-as-of-november-5-2026-single-tab.csv.gz'];
const e=(type,text)=>{const el=document.createElement(type);if(text!=null)el.textContent=text;return el;};
function render(){
 const fr=document.documentElement.lang.startsWith('fr'),i=fr?1:0,L=(en,f)=>fr?f:en;
 const title=L('Student referral requests: October and November 2026','Demandes de présentation d’étudiants : octobre et novembre 2026');
 for(const panel of document.querySelectorAll('[data-fswep-snapshots]')){
  panel.replaceChildren(e('h2',title));
  panel.append(e('p',L('These are departmental requests for referrals, not hires, offers, or unique candidates. Most of the increase comes from older requests added to the November file. Advertisement labels changed between files, so these figures should not be used to compare individual advertisements.','Il s’agit de demandes de présentation soumises par des ministères, et non d’embauches, d’offres ou de personnes candidates distinctes. La plupart des ajouts correspondent à des demandes plus anciennes ajoutées au fichier de novembre. Les libellés des annonces ont changé; les chiffres ne permettent donc pas de comparer les annonces individuelles.')));
  const rowlabel=L('Measure','Mesure'),value=L('Request records','Enregistrements de demandes');
  const wrap=e('div');wrap.className='table-scroll';wrap.style.cssText='overflow:auto;max-width:100%';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',title);
  const table=e('table');table.style.cssText='min-width:0;width:100%;border-collapse:collapse';
  const cap=e('caption',L('Comparison of published referral request files','Comparaison des fichiers publiés de demandes de présentation'));
  const h=e('thead'),body=e('tbody'),hr=e('tr');
  [rowlabel,value].forEach(label=>{const th=e('th',label);th.scope='col';hr.append(th);});h.append(hr);
  for(const row of data){const tr=e('tr'),th=e('th',row[i]);th.scope='row';tr.append(th,e('td',row[2].toLocaleString(fr?'fr-CA':'en-CA')));body.append(tr);}
  table.append(cap,h,body);wrap.append(table);panel.append(wrap);
  const b=e('button',L('Download summary (CSV)','Télécharger le sommaire (CSV)'));b.type='button';panel.append(b);
  b.addEventListener('click',()=>{
   const q=x=>'"'+String(x).replaceAll('"','""')+'"',rows=[[rowlabel,value,L('Source IDs','Identifiants des sources')],...data.map(r=>[r[i],r[2],r[3]])];
   const a=e('a');a.download='fswep-referrals-snapshot-comparison-2026-'+(fr?'fr':'en')+'.csv';
   a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  });
  const p=e('p');p.append(L('Sources: ','Sources : '));
  paths.forEach((file,n)=>{if(n)p.append(' · ');const a=e('a',n?L('November 5 (GC-0254)','5 novembre (GC-0254)'):L('October 2 (GC-0253)','2 octobre (GC-0253)'));a.href=new URL('data/open-canada-2026-11/psc-fswep-referrals/'+file,base).href;p.append(a);});
  panel.append(p);
 }
}
render();new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
