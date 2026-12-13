(() => {
  'use strict';
  const host=document.getElementById('experience-intersections');
  const controls=host?.querySelector('[data-p18-controls]');
  const pick=controls?.querySelector('select');
  const download=controls?.querySelector('[data-p18-download]');
  const panels=[...host?.querySelectorAll('[data-p18-group]')||[]];
  const groups=['indigenous-women','indigenous-executives'];
  if(!host||!pick||!download||panels.length!==2||!groups.every((id,i)=>panels[i].dataset.p18Group===id&&panels[i].querySelectorAll('tbody tr').length===16))return;
  const fr=document.documentElement.lang.toLowerCase().startsWith('fr'),lang=fr?'fr':'en';
  const key='iscIntersectionGroup', read=()=>{const v=new URL(location.href).searchParams.get(key);return groups.includes(v)?v:groups[0];};
  const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"';
  let selected=read();
  function render(){
    pick.value=selected;
    const panel=panels[groups.indexOf(selected)];
    panels.forEach(p=>p.toggleAttribute('data-p18-inactive',p!==panel));
    const headers=fr?['Organisation','Groupe','Question','Réponse publiée','Pourcentage publié','Réponses arrondies','État de la publication','Marqueur source']:['Organization','Group','Question','Published response','Published percentage','Rounded responses','Publication status','Source marker'];
    const rows=[...panel.querySelectorAll('tbody tr')].map(row=>[fr?'Services aux Autochtones Canada':'Indigenous Services Canada',panel.dataset.p18Label,row.dataset.code,row.dataset.field,row.dataset.pct,row.dataset.n,row.dataset.status==='published'?(fr?'Publié':'Published'):(fr?'Non publié':'Not published'),row.dataset.marker]);
    const csv='\ufeff'+[headers,...rows].map(line=>line.map(quote).join(',')).join('\r\n')+'\r\n';
    download.href='data:text/csv;charset=utf-8,'+encodeURIComponent(csv);
    download.download='isc-indigenous-intersections-2024-'+selected+'-'+lang+'.csv';
  }
  pick.addEventListener('change',()=>{
    selected=pick.value;
    const u=new URL(location.href);
    if(selected===groups[0])u.searchParams.delete(key);else u.searchParams.set(key,selected);
    history.replaceState(history.state,'',u.href);render();
  });
  window.addEventListener('popstate',()=>{selected=read();render();});
  render();controls.hidden=false;
})();
