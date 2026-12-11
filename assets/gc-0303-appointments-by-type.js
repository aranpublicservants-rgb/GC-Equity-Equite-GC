(()=>{
  'use strict';
  const host=document.querySelector('[data-gc0303-reader]');
  if(!host)return;
  const source=new URL('../data/psc-appointments-by-type/gc-0303-appointments-by-type.json',document.currentScript.src);
  const dict={
    en:{group:'Select a group',name:'Appointment shares and counts',year:'Fiscal year',unann:'Non-advertised share',ann:'Advertised share',count:'Both types: appointment count',held:'Suppressed',download:'Download selected group (CSV)',loading:'Loading appointment results…',error:'Could not load the table. Use the download or study below.'},
    fr:{group:'Choisir un groupe',name:'Parts et nombres de nominations',year:'Exercice financier',unann:'Part des nominations non annoncées',ann:'Part des nominations annoncées',count:'Deux types : nombre de nominations',held:'Supprimé',download:'Télécharger les résultats du groupe choisi (CSV)',loading:'Chargement des résultats…',error:'Impossible de charger le tableau. Utilisez le fichier ou l’étude ci-dessous.'}
  };
  const locale=()=>document.documentElement.lang.startsWith('fr')?'fr':'en';
  const node=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
  const initial=new URLSearchParams(location.search).get('appointmentGroup');
  let selection=initial,error=false,groups;
  const label=node('label');label.htmlFor='gc0303-group';
  const select=node('select');select.id='gc0303-group';
  const out=node('div');out.className='gc0303-table';out.tabIndex=0;out.setAttribute('role','region');
  const download=node('button');download.type='button';
  const fields=['non-advertised-share','advertised-share','combined-appointment-count'];
  function render(){
    const lang=locale(), words=dict[lang], idx=lang==='fr'?1:0;
    if(!groups){const notice=node('p',error?words.error:words.loading);notice.setAttribute('role','status');host.replaceChildren(notice);return;}
    label.textContent=words.group;download.textContent=words.download;
    const keys=Object.keys(groups);
    if(!Object.hasOwn(groups,selection))selection=keys[0];
    select.replaceChildren(...keys.map(key=>{const opt=node('option',groups[key][lang]);opt.value=key;return opt;}));
    select.value=selection;
    const current=groups[selection], count=Object.hasOwn(Object.values(current.years)[0],fields[2]), fs=fields.slice(0,count?3:2);
    const column=[words.year,words.unann,words.ann,...(count?[words.count]:[])];
    const caption=words.name+' : '+current[lang];out.setAttribute('aria-label',caption);
    const table=node('table'), head=node('thead'), headRow=node('tr'), body=node('tbody');
    table.append(node('caption',caption),head,body);
    head.append(headRow);
    column.forEach(value=>{const cell=node('th',value);cell.scope='col';headRow.append(cell);});
    const matrix=Object.entries(current.years).map(([year,record])=>{
      const tr=node('tr'),th=node('th',year);th.scope='row';tr.append(th);
      const raw=fs.map(measure=>record[measure][idx]);
      for(const value of raw)tr.append(node('td',value==='*'?words.held:value));
      body.append(tr);
      return [year,...raw];
    });
    out.replaceChildren(table);
    download.onclick=()=>{
      const doc=[[words.group,current[lang]],['Source',sourceInfo[lang]],['Table',current.table],column,...matrix];
      const quote=s=>'"'+String(s).replaceAll('"','""')+'"';
      const url=URL.createObjectURL(new Blob(['\ufeff'+doc.map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
      const a=node('a');a.href=url;a.download='gc-0303-'+selection+'-'+lang+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
  }
  let sourceInfo;
  select.addEventListener('change',()=>{
    selection=select.value;const url=new URL(location.href);url.searchParams.set('appointmentGroup',selection);history.replaceState(history.state,'',url);render();
  });
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
  fetch(source).then(res=>{if(!res.ok)throw Error(res.status);return res.json();}).then(data=>{
    if(Object.keys(data?.groups??{}).length!==13||!data?.source?.en||!data?.source?.fr)throw Error('Data structure');
    groups=data.groups;sourceInfo=data.source;host.replaceChildren(label,select,out,download);render();
  }).catch(()=>{error=true;render();});
})();
