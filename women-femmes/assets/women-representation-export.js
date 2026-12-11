(() => {
  const table=document.getElementById('tdept');
  const control=document.getElementById('women-dept-filtered-csv');
  if(!table||!control)return;
  const quote=value=>'"'+String(value??'').replace(/"/g,'""')+'"';
  control.addEventListener('click',()=>{
    const fr=document.documentElement.lang.startsWith('fr'), locale=fr?'fr':'en';
    const localized=cell=>cell.querySelector('span.'+locale)?.textContent.trim()||'';
    const fields=fr?['Date','Organisme','Employés','Femmes (nombre)','Femmes (%)','Disponibilité (%)','Écart (points, calculé)','Remarques']:['Date','Organization','Employees','Women (number)','Women (%)','Workforce availability (%)','Difference (points, calculated)','Notes'];
    const rows=[...table.tBodies[0].rows].filter(r=>!r.hidden).map(r=>{
      const c=[...r.cells];
      return ['2025-03-31',localized(c[0]),...c.slice(1,6).map(x=>x.dataset.sort??''),localized(c[6])];
    });
    const url=URL.createObjectURL(new Blob(['\ufeff'+[fields,...rows].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;
    link.download='women-representation-filtered-'+locale+'.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
})();
