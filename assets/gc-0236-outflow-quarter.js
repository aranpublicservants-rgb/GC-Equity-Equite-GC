(() => {
  'use strict';
  const host = document.querySelector('#psc-outflow-quarter');
  if (!host) return;
  const mount = host.querySelector('[data-outflow-reader]');
  const raw = host.querySelector('[data-outflow-original]').href;
  const periods = ['2026-2027', '2025-2026'];
  const aggregate = new Set(['Public Service - Total', 'Public Service - Average', 'Large - Average', 'Medium - Average', 'Small - Average', 'Micro - Average']);
  const move = new Set(['Lateral or downward to other organization', 'Promotion to other organization']);
  const yearLabels = {en:['2026-2027, April to September','2025-2026, April to September'],fr:['2026-2027, d’avril à septembre','2025-2026, d’avril à septembre']};
  const copy = {
    en:{period:'Fiscal year and quarter',reason:'Reason for leaving the organization',scope:'Show results for',groups:['Organizations','Public service total and averages'],org:'Organization or aggregate',count:'Count, April 1 to September 30',unavailable:'Not applicable',nothing:'No results published for this selection.',fetch:'Loading the counts.',error:'The table could not load. The publisher CSV is available below.',csv:'Download these results (CSV)',moveNote:'The public service total does not show movements between organizations as outflow from the public service. Its comparison is not applicable for this reason.',status:'Publication status',published:'Published',table:'Moves and departures',id:'Source ID'},
    fr:{period:'Exercice et trimestre',reason:'Motif de départ de l’organisation',scope:'Afficher les résultats pour',groups:['Organisations','Total et moyennes de la fonction publique'],org:'Organisation ou résultat agrégé',count:'Nombre du 1er avril au 30 septembre',unavailable:'Sans objet',nothing:'Aucun résultat publié pour cette sélection.',fetch:'Chargement des résultats.',error:'Le tableau n’a pas pu être chargé. Le fichier CSV de l’éditeur est accessible ci-dessous.',csv:'Télécharger ces résultats (CSV)',moveNote:'Le total de la fonction publique ne compte pas les mouvements entre organisations comme des sorties de la fonction publique. La comparaison est sans objet pour ce motif.',status:'État de publication',published:'Publié',table:'Mouvements et départs',id:'ID de source'}
  };
  const slugs = new Map([['Lateral or downward to other organization','lateral-downward'],
    ['Other separation from public service','other-separation'],['Promotion to other organization','promotion'],
    ['Resignation','resignation'],['Retirement','retirement']]);
  const initial = new URL(location.href).searchParams;
  const startYear = initial.get('outflow-year');
  let state = {year:periods.includes(startYear) ? startYear : periods[0],
    reason:[...slugs].find(([,v])=>v===initial.get('outflow-reason'))?.[0] || 'Resignation',
    scope:initial.get('outflow-scope')==='aggregates'?'aggregates':'organizations'},
    rows = null, loading = false, failed = false;
  function remember() {
    const u = new URL(location.href);
    u.searchParams.set('outflow-year',state.year);
    u.searchParams.set('outflow-reason',slugs.get(state.reason));
    u.searchParams.set('outflow-scope',state.scope);
    history.replaceState(history.state,'',u.href);
  }
  const lg = () => document.documentElement.lang.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  function el(parent, tag, content, attrs={}) {
    const node = document.createElement(tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    if (content !== undefined) node.textContent = content;
    parent.append(node);
    return node;
  }
  // Quoted PSC fields can contain commas. Keep the complete publisher source unchanged.
  function decode(csv) {
    const input = csv.replace(/^\uFEFF/,'');
    const lines = input.trimEnd().split(/\r?\n/);
    const fields = line => {
      const tokens = line.match(/"(?:[^"]|"")*"|[^,]+|(?<=,)$/g) || [];
      return tokens.map(v => v.startsWith('"') ? v.slice(1,-1).replaceAll('""','"') : v);
    };
    const expected = ['department_e','department_f','fiscal_year','quarter','sep_reason_e','sep_reason_f','count','qtr_count','pct_chg_qtr'];
    if (fields(lines.shift()).join('|') !== expected.join('|')) throw new Error('Unexpected PSC OUTflow schema');
    const selected = [];
    const seen = new Set();
    for (const line of lines) {
      const [oe,of,year,q,re,rf,,value] = fields(line);
      if (!periods.includes(year) || q !== 'Q2') continue;
      if (![oe,of,re,rf].every(Boolean) || !slugs.has(re) || !/^\d+$/.test(value)) throw new Error('Unexpected source cell');
      const key = JSON.stringify([oe,year,re]);
      if (seen.has(key)) throw new Error('Duplicate row');
      seen.add(key);
      selected.push({oe,of,year,re,rf,count: Number(value)});
    }
    if (selected.length !== 820 || selected.filter(r=>aggregate.has(r.oe)).length !== 60 ||
        periods.some(y => selected.filter(r=>r.year===y).length !== 410)) throw new Error('Incorrect PSC edition');
    return selected;
  }
  function csv(headers, cells, file) {
    const quoted = value => '"' + String(value).replaceAll('"', '""') + '"';
    const body = '\uFEFF' + [headers,...cells].map(r=>r.map(quoted).join(',')).join('\r\n')+'\r\n';
    const url = URL.createObjectURL(new Blob([body],{type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url; a.download = file; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function paint() {
    const lang = lg(), t=copy[lang], fr=lang==='fr';
    mount.replaceChildren();
    if (!rows) {el(mount,'p',failed?t.error:t.fetch,{role:'status'}); return;}
    const combo = (label, id, values, current, change) => {
      el(mount,'label',label,{for:id});
      const sel = el(mount,'select',undefined,{id});
      for (const [key,name] of values) el(sel,'option',name,{value:key});
      sel.value = current;
      sel.addEventListener('change',()=>{change(sel.value);remember();draw();});
    };
    combo(t.period,'psc-outflow-year',periods.map((p,i)=>[p,yearLabels[lang][i]]),state.year,v=>state.year=v);
    const reasons = [...new Map(rows.map(r=>[r.re,fr?r.rf:r.re]))].sort((a,b)=>a[1].localeCompare(b[1],lang));
    combo(t.reason,'psc-outflow-reason',reasons,state.reason,v=>state.reason=v);
    combo(t.scope,'psc-outflow-scope',[['organizations',t.groups[0]],['aggregates',t.groups[1]]],state.scope,v=>state.scope=v);
    const result = el(mount,'div',undefined,{id:'psc-outflow-result'});
    const label=el(mount,'p','',{'role':'status'});
    function draw() {
      result.replaceChildren();
      label.textContent='';
      const visible = rows.filter(r=>r.year===state.year && r.re===state.reason && aggregate.has(r.oe)===(state.scope==='aggregates'));
      if (state.scope==='organizations') visible.sort((a,b)=>(fr?a.of:a.oe).localeCompare(fr?b.of:b.oe,lang));
      if (!visible.length) {label.textContent=t.nothing;return;}
      const period=yearLabels[lang][periods.indexOf(state.year)];
      const reason=reasons.find(([k])=>k===state.reason)[1];
      const wrap=el(result,'div',undefined,{class:'outflow-table',role:'region',tabindex:'0','aria-labelledby':'psc-outflow-caption'});
      const table=el(wrap,'table');
      el(table,'caption',t.table+(fr?'\u00a0: ':': ')+period+' | '+reason,{id:'psc-outflow-caption'});
      const h=el(el(table,'thead'),'tr');
      [t.org,t.count].forEach(v=>el(h,'th',v,{scope:'col'}));
      const body=el(table,'tbody');
      const filtered=[];
      let hasNA=false;
      for (const r of visible) {
        const name=fr?r.of:r.oe;
        const na=r.oe==='Public Service - Total' && move.has(r.re);
        hasNA ||= na;
        const tr=el(body,'tr');
        el(tr,'th',name,{scope:'row'});
        el(tr,'td',na?t.unavailable:new Intl.NumberFormat(lang+'-CA').format(r.count));
        filtered.push([name,period,reason,na?'':r.count,na?t.unavailable:t.published,'GC-0236']);
      }
      if (hasNA) el(result,'p',t.moveNote);
      const download=el(result,'button',t.csv,{type:'button'});
      download.addEventListener('click',()=>csv([t.org,t.period,t.reason,t.count,t.status,t.id],filtered,
        'psc-outflow-q2-'+state.year+'-'+state.scope+'-'+lang+'.csv'));
    }
    draw();
  }
  new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  paint();
  // One read per page, after the narrow reader enters view; raw download remains available.
  function load(){
    if(loading)return;
    loading=true;
    fetch(raw).then(res=>{if(!res.ok)throw new Error('HTTP '+res.status);return res.text();})
      .then(src=>{rows=decode(src); paint();}).catch(()=>{failed=true; paint();});
  }
  if ('IntersectionObserver' in window) {
    const io=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){io.disconnect();load();}},{rootMargin:'300px'});
    io.observe(host);
  } else load();
})();
