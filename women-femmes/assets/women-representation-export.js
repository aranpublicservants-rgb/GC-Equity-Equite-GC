(() => {
  const table=document.getElementById('tdept');
  const control=document.getElementById('women-dept-filtered-csv');
  if(!table||!control)return;
  const status=document.createElement('p');
  status.className='status';
  status.setAttribute('role','status');
  status.setAttribute('aria-live','polite');
  control.after(status);
  const locale=()=>document.documentElement.lang.startsWith('fr')?'fr':'en';
  const caption=lang=>table.caption?.querySelector('span.'+lang)?.textContent.trim()||'';
  const label=()=>{
    const lang=locale();
    const visible=control.querySelector('span.'+lang)?.textContent.trim()||'';
    control.setAttribute('aria-label',caption(lang)?visible+': '+caption(lang):visible);
  };
  label();
  new MutationObserver(()=>{label();status.textContent='';})
    .observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  control.addEventListener('click',()=>{
    const fr=locale()==='fr', lang=fr?'fr':'en';
    const downloads=window.GCEDownloads;
    status.lang=lang+'-CA';
    if(!downloads){
      status.textContent=fr
        ?'Le téléchargement n’a pas pu commencer. Essayez plutôt de copier ou d’imprimer.'
        :'The download could not start. Try copy or print instead.';
      return;
    }
    const localized=cell=>cell.querySelector('span.'+lang)?.textContent.trim()||'';
    const fields=fr?['Date','Organisme','Employés','Femmes (nombre)','Femmes (%)','Disponibilité (%)','Écart (points, calculé)','Remarques']:['Date','Organization','Employees','Women (number)','Women (%)','Workforce availability (%)','Difference (points, calculated)','Notes'];
    const rows=[...table.tBodies[0].rows].filter(r=>!r.hidden).map(r=>{
      const c=[...r.cells];
      return ['2025-03-31',localized(c[0]),...c.slice(1,6).map(x=>x.dataset.sort??''),localized(c[6])];
    });
    const name=downloads.filename({
      title:caption(lang),
      scope:fr?'organismes filtrés':'filtered organizations',
      lang
    });
    const started=downloads.downloadText(
      name,downloads.csvText([fields,...rows]),'text/csv;charset=utf-8');
    status.textContent=started
      ?downloads.statusText('downloadStarted',lang)+' '+(fr
        ?'Organismes filtrés exportés. Le tableau complet reste disponible ci-dessus.'
        :'Filtered organizations exported. The complete table remains available above.')
      :downloads.statusText('downloadFailed',lang);
  });
})();
