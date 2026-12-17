(() => {
  'use strict';
  const host=document.querySelector('#snps-2025-assessment-accommodations-received [data-snac-app]');
  if(!host || !document.currentScript)return;
  const file=new URL('snps-2025-assessment-accommodations-received.json',document.currentScript.src);
  const locale=()=>document.documentElement.lang.toLowerCase().startsWith('fr')?1:0;
  const tr=(a,b)=>[a,b][locale()];
  const el=(tag,s)=>{const n=document.createElement(tag); if(s!==undefined)n.textContent=s; return n;};
  const csvEscape=v=>{let s=String(v);if(/^[=@\t\r]|^[+-](?![0-9.]+$)/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  let payload,failed=false,selected='0:0';
  const status=(a,b)=>{const p=el('p',tr(a,b));p.setAttribute('role','status');host.replaceChildren(p);};
  function render(){
    if(failed)return status('The table could not load. Download the published results below.','Le tableau n’a pas pu être chargé. Téléchargez les résultats publiés ci-dessous.');
    if(!payload)return status('Loading the published results…','Chargement des résultats publiés…');
    const loc=locale(),label=el('label',tr('Federal result or disability group','Résultat fédéral ou groupe lié au handicap')),select=el('select'),target=el('div');
    select.id='snac-selected-group';label.htmlFor=select.id;target.setAttribute('data-no-visual','');
    payload.cuts.forEach((cut,i)=>{
      const og=el('optgroup');og.label=cut.label[loc];
      cut.groups.forEach((group,j)=>{const opt=el('option',group.label[loc]);opt.value=i+':'+j;og.append(opt);});select.append(og);
    });
    select.value=selected;
    const dataView=()=>{
      const [i,j]=select.value.split(':').map(Number),cut=payload.cuts[i],group=cut.groups[j];
      const table=el('table'),head=el('thead'),row=el('tr'),body=el('tbody');
      const fmt=new Intl.NumberFormat(tr('en-CA','fr-CA'),{maximumFractionDigits:2});
      for(const v of [tr('Assessment accommodation','Mesure d’adaptation en matière d’évaluation'),tr('Selected (%)','Sélectionnée (%)'),tr('Weighted base','Base pondérée')]){const c=el('th',v);c.scope='col';row.append(c);}
      head.append(row);
      for(const r of group.rows){
        const result=el('tr'),reason=el('th',r[8+loc]);reason.scope='row';
        result.append(reason,el('td',fmt.format(Number(r[13]))+tr('%','\u00a0%')),el('td',fmt.format(r[14])));body.append(result);
      }
      const title=group.label[loc]+' · '+tr('2025 Staffing and Non-Partisanship Survey','Sondage sur la dotation et l’impartialité politique de 2025');
      table.append(el('caption',title),head,body);
      const btn=el('button',tr('Download the selected group (CSV)','Télécharger les résultats du groupe sélectionné (CSV)'));
      btn.type='button';
      btn.setAttribute('aria-label',btn.textContent+': '+title);
      const dlStatus=el('span');dlStatus.setAttribute('role','status');dlStatus.className='gce-download-status';
      btn.onclick=()=>{
        const text='\ufeff'+[payload.head,...group.rows].map(r=>r.map(csvEscape).join(',')).join('\r\n')+'\r\n';
        const name='snps-2025-assessment-accommodations-received-'+cut.id+'-'+(j+1)+'.csv';
        let ok=window.GCEDownloads?window.GCEDownloads.downloadText(name,text,'text/csv;charset=utf-8'):undefined;
        if(ok===undefined){const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const link=el('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);ok=true;}
        dlStatus.textContent=window.GCEDownloads?window.GCEDownloads.statusText(ok?'downloadStarted':'downloadFailed',tr('en','fr')):tr(ok?'Download started.':'The download could not start.',ok?'Téléchargement commencé.':'Le téléchargement n’a pas pu commencer.');
      };
      const link=el('a',tr('Original publisher data for this breakdown','Données originales de la source pour cette ventilation'));
      link.href=tr('https://open.canada.ca/data/en/dataset/','https://ouvert.canada.ca/data/fr/dataset/')+payload.package+'/resource/'+cut.resource;
      const source=el('p');source.append(link);
      target.replaceChildren(el('p',payload.question[loc]),table,btn,dlStatus,source);
    };
    select.addEventListener('change',()=>{selected=select.value;dataView();});
    host.replaceChildren(label,select,target);dataView();
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
  fetch(file).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(d=>{
    if(d.surveyYear!==2025||d.codes.join(',')!==Array.from({length:12},(_,i)=>'STA_12C_'+(i+1)).join(',')||d.cuts.map(c=>c.id+':'+c.groups.length).join(',')!=='GC-0143:1,GC-0145:3,GC-0167:17'||d.cuts.some(c=>c.groups.some(g=>g.rows.length!==12)))throw Error('Unexpected source scope');
    payload=d;render();
  }).catch(()=>{failed=true;render();});
})();
