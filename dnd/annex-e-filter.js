(() => {
  'use strict';
  const labels = {
    en: { title:'Explore departures by years of service', component:'Military component', regular:'Regular Force', reserve:'Primary Reserve', measure:'Measure', rates:'Average departure rate (2015/16 to 2019/20)', members:'Member count (2019/20)', min:'From year', max:'To year', original:'Show original tables', filtered:'Use filters', source:'Download the full source CSV', invalid:'Choose a start year no later than the end year.', rateNote:'Rates are averages for 2015/16 to 2019/20. Small groups can have unstable rates.', countNote:'These are 2019/20 member counts, not departures or denominators for the average rates.', reserveNote:'Years of service count Primary Reserve service only.', rows:(n)=>n===1?'1 year shown.':`${n} years shown.` },
    fr: { title:'Explorer les départs selon les années de service', component:'Composante militaire', regular:'Force régulière', reserve:'Première réserve', measure:'Mesure', rates:'Taux moyen de départ (2015-2016 à 2019-2020)', members:'Effectif (2019-2020)', min:'Première année', max:'Dernière année', original:'Afficher les tableaux d’origine', filtered:'Utiliser les filtres', source:'Télécharger le fichier CSV source complet', invalid:'L’année de début doit précéder ou égaler l’année de fin.', rateNote:'Les taux sont des moyennes de 2015-2016 à 2019-2020. Ils peuvent être instables pour les petits groupes.', countNote:'Il s’agit des effectifs de 2019-2020, et non du nombre de départs ou des dénominateurs des taux moyens.', reserveNote:'Seules les années de service dans la Première réserve sont comptées.', rows:(n)=>n===1?'1 année affichée.':`${n} années affichées.` },
  };
  const units = ['regular','reserve'];
  const el = (tag, value) => { const node=document.createElement(tag); if(value!==undefined) node.textContent=value; return node; };
  const years = Array.from({length:36},(_,i)=>[String(i),String(i)]);
  function mount(lang) {
    const heading=document.getElementById(lang==='en'?'caf':'fac');
    const locale=document.getElementById('lang-'+lang);
    const section=heading?.closest('section');
    const id='dnd-caf-departure-filter-'+lang;
    if(!section || !locale?.contains(section) || document.getElementById(id)) return;
    const t=labels[lang];
    const tables=units.map(unit=>{
      const href=`data/caf/attrition-${unit}-${lang}.csv`;
      const found=section.querySelectorAll(`a[href="${href}"]`);
      if(found.length!==1) return null;
      const detail=found[0].closest('details');
      const list=detail?.querySelectorAll('table');
      const table=list?.length===1?list[0]:null;
      if(!detail || !section.contains(detail) || table?.tHead?.rows.length!==1 || table?.tBodies.length!==1) return null;
      const header=table.tHead.rows[0];
      const rows=Array.from(table.tBodies[0].rows);
      if(header.cells.length!==5 || rows.length!==36 || rows.some((r,i)=>r.cells.length!==5 || r.cells[0].tagName!=='TH' || r.cells[0].textContent.trim()!==String(i))) return null;
      const states=[header,...rows].map(r=>({row:r,hidden:r.hidden,cells:Array.from(r.cells,c=>[c,c.hidden])}));
      return {unit,href,detail,states,hidden:detail.hidden,open:detail.open};
    });
    if(tables.some(item=>!item) || tables[0].detail===tables[1].detail || tables[0].detail.parentElement!==tables[1].detail.parentElement) return;
    const host=el('div');host.id=id;
    const title=el('h4',t.title);title.id=id+'-heading';host.setAttribute('role','region');host.setAttribute('aria-labelledby',title.id);
    const controls=el('div');
    function select(label,choices,initial) {
      const wrap=el('label',label+' ');
      const input=el('select');
      for(const [v,name] of choices){const option=el('option',name);option.value=v;input.append(option);}
      input.value=initial;wrap.append(input);controls.append(wrap,document.createTextNode(' '));return input;
    }
    const unit=select(t.component,units.map(k=>[k,t[k]]),'regular');
    const metric=select(t.measure,['rates','members'].map(k=>[k,t[k]]),'rates');
    const lo=select(t.min,years,'0'),hi=select(t.max,years,'35');
    const toggle=el('button',t.original);toggle.type='button';
    const rationale=el('p');
    const info=el('p');info.setAttribute('role','status');
    const source=el('a',t.source);source.setAttribute('download','');
    const sourceLine=el('p');sourceLine.append(source);
    let active=true;
    function restore() {
      for(const {detail,hidden,open,states} of tables) {
        detail.hidden=hidden;detail.open=open;
        for(const item of states){item.row.hidden=item.hidden;for(const [cell,before] of item.cells)cell.hidden=before;}
      }
    }
    function paint() {
      controls.hidden=!active;rationale.hidden=!active;sourceLine.hidden=!active;info.hidden=!active;
      toggle.textContent=active?t.original:t.filtered;
      if(!active){restore();return;}
      const low=Number(lo.value),high=Number(hi.value);
      const selected=tables.find(item=>item.unit===unit.value);
      source.setAttribute('href',selected.href);
      rationale.textContent=(metric.value==='rates'?t.rateNote:t.countNote)+(unit.value==='reserve'?' '+t.reserveNote:'');
      info.textContent=low>high?t.invalid:t.rows(high-low+1);
      const columns=metric.value==='rates'?[0,2,4]:[0,1,3];
      for(const item of tables){
        item.detail.hidden=item!==selected;item.detail.open=item===selected;
        item.states.forEach(({row,cells},i)=>{
          row.hidden=i>0&&(i-1<low||i-1>high);
          for(const [index,[cell]] of cells.entries())cell.hidden=!columns.includes(index);
        });
      }
    }
    controls.addEventListener('change',paint);
    toggle.addEventListener('click',()=>{active=!active;paint();});
    host.append(title,controls,toggle,rationale,info,sourceLine);
    const [a,b]=tables.map(item=>item.detail);
    const first=a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?a:b;
    first.before(host);
    paint();
  }
  const init=()=>Object.keys(labels).forEach(mount);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
