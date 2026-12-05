/* Deep link and current-view CSV for the existing ISC staffing survey selection. */
(() => {
 'use strict';
 const card=document.querySelector('#snps-2025-staffing-barriers');
 const panel=card?.querySelector('details[data-snps-context="indigenous"]');
 const output=panel?.querySelector('[data-snps-output]');
 if(!output)return;
 const isc='Indigenous Services Canada';
 const requested=new URLSearchParams(location.search).getAll('org');
 let seed=requested.length===1&&requested[0]===isc&&location.hash==='#snps-2025-staffing-barriers';
 const toolbar=document.createElement('p');
 const button=document.createElement('button');
 button.type='button';button.disabled=true;button.id='isc-staffing-current-csv';
 toolbar.hidden=true;toolbar.append(button);output.after(toolbar);
 const org=()=>output.querySelector('[data-snps-control="org"]');
 const french=()=>document.documentElement.lang.toLowerCase().startsWith('fr');
 const rows=()=>Array.from(output.querySelectorAll('table tr'),row=>Array.from(row.cells,cell=>cell.textContent.trim()));
 function refresh(){
  const select=org();
  if(seed&&select){
   seed=false;
   if(Array.from(select.options).some(option=>option.value===isc)){
    select.value=isc;
    select.dispatchEvent(new Event('change',{bubbles:true}));
   }
  }
  toolbar.hidden=org()?.value!==isc;
  button.textContent=french()?'Télécharger les résultats affichés pour SAC (CSV)':'Download current ISC results (CSV)';
  button.disabled=toolbar.hidden||!output.querySelector('table tbody tr');
 }
 button.addEventListener('click',()=>{
  if(org()?.value!==isc)return;
  const records=rows();
  if(records.length<2)return;
  const cell=value=>'"'+value.replace(/"/g,'""')+'"';
  const body='\uFEFF'+records.map(record=>record.map(cell).join(',')).join('\r\n')+'\r\n';
  const url=URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download=french()?'sac-dotations-resultats-affiches.csv':'isc-staffing-current-results.csv';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
 });
 new MutationObserver(refresh).observe(output,{subtree:true,childList:true});
 new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 if(seed)panel.open=true;
 refresh();
})();
