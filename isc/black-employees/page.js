(() => {
  'use strict';
  const script = document.currentScript;
  const fr = document.documentElement.lang.startsWith('fr');
  const lang = fr ? 'fr' : 'en';
  const t = (en, french) => fr ? french : en;
  const $ = id => document.getElementById(id);
  const target = key => document.querySelector('[data-content="'+key+'"]');
  const controls = key => document.querySelector('[data-controls="'+key+'"]');
  const datum = new URL('../racialized-employees/data.json', script.src);
  const na = t('Not published','Non publié');
  const validPercent = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;
  const count = value => Number.isInteger(value) && value >= 0 && value !== 9999;
  const number = v => v.toLocaleString(fr ? 'fr-CA' : 'en-CA');
  const fmt = (v, kind) => (kind === 'count' ? count(v) : validPercent(v)) ? number(v) : na;

  // Keep the same contents menu. On phones the evidence comes before it.
  const main = $('main');
  const overview = main.querySelector(':scope > .page-heading');
  function mountOverviewMenu(){
    const layout = main.closest('.gce-page-layout');
    const menu = layout?.querySelector(':scope > .gce-native-section-menu');
    if(!menu || !overview) return false;
    const phone = matchMedia('(max-width:850px)');
    const placeMenu = () => {
      if(phone.matches) overview.after(menu);
      else layout.prepend(menu);
    };
    placeMenu();
    phone.addEventListener('change',placeMenu);
    return true;
  }
  if(overview && !mountOverviewMenu()){
    const waitForMenu = new MutationObserver(() => {
      if(mountOverviewMenu()) waitForMenu.disconnect();
    });
    waitForMenu.observe(document.body,{childList:true});
    setTimeout(() => waitForMenu.disconnect(),3000);
  }

  const sibling = document.querySelector('[data-language-sibling]');
  if(sibling){
    const sync=()=>{
      const alt = new URL(sibling.getAttribute('href'),location.href);
      alt.hash = location.hash;
      sibling.href = alt.href;
    };
    sync();
    addEventListener('hashchange',sync);
  }

  function el(tag, parent, content) {
    const out = document.createElement(tag);
    if (content !== undefined) out.textContent = content;
    if (parent) parent.append(out);
    return out;
  }
  function links(host, d, keys) {
    const box = el('p',host,t('Sources: ','Sources : '));
    keys.forEach((key, i) => {
      const source = d.sources.find(s => s.id === key);
      if (!source || !source.url.startsWith('https://')) throw Error('Source missing');
      if (i) box.append(document.createTextNode(' · '));
      el('a',box,source[lang]).href = source.url;
    });
  }
  function exportButton(host, headers, rows, id) {
    const button = el('button',host,t('Download this table (CSV)','Télécharger ce tableau (CSV)'));
    button.type = 'button';
    button.onclick = () => {
      function quote(v) {
        const s = String(v);
        const safe = /^[\s\uFEFF]*[=+@-]/u.test(s) ? "'" + s : s;
        return '"' + safe.replace(/"/g,'""') + '"';
      }
      const csv = '\uFEFF'+[headers,...rows].map(cells=>cells.map(quote).join(',')).join('\r\n')+'\r\n';
      const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
      const a = el('a',document.body);
      a.href=url;
      a.download='isc-black-'+id+'-'+lang+'.csv';
      a.click();
      a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
  }
  function table(host, title, headers, rows, id) {
    const scroller = el('div',host); scroller.className='scroll-table';scroller.tabIndex=0;
    scroller.setAttribute('role','region');scroller.setAttribute('aria-label',title);
    const t = el('table',scroller); el('caption',t,title);
    const heads = el('tr',el('thead',t));
    headers.forEach(label=>{el('th',heads,label).scope='col';});
    const body = el('tbody',t);
    rows.forEach(values=>{
      const row=el('tr',body);
      el('th',row,values[0]).scope='row';
      values.slice(1).forEach(v=>el('td',row,v));
    });
    exportButton(host, headers, rows, id);
  }
  function plot(host, title, pairs, max=100) {
    const real=pairs.filter(([,v])=>validPercent(v));
    if(!real.length) return;
    const figure=el('figure',host);
    figure.className = 'isc-black-plot';
    el('figcaption',figure,title+' ('+t('scale','échelle')+' 0–'+number(max)+' %)');
    for(const [label,v] of real){
      const row=el('p',figure);
      el('span',row,label);
      const scale=el('span',row);scale.className='scale';scale.setAttribute('aria-hidden','true');
      const bar=el('span',scale);bar.className='bar';bar.style.width=(v/max*100)+'%';
      el('span',row,number(v)+' %').className='value';
    }
  }
  function options(select, pairs, preferred) {
    const previous=select.value;
    select.replaceChildren(...pairs.map(([value, text])=>new Option(text,value)));
    if(pairs.some(([key])=>String(key)===previous))select.value=previous;
    else if(pairs.some(([key])=>String(key)===String(preferred))) select.value=preferred;
  }
  function representations(d) {
    const host=target('representation');
    const rows=d.subgroups.filter(r=>r.en==='Black').sort((a,b)=>a.year-b.year);
    if(rows.length<1 || rows.some(x=>x.source!=='tbs-subgroups')) throw Error('Representation source missing');
    const max=Math.max(5,...rows.filter(x=>validPercent(x.share)).map(x=>Math.ceil(x.share)));
    plot(host,t('Black employees as a share of ISC staff counted for employment equity','Part du personnel noir dans l’effectif de SAC visé par l’équité en matière d’emploi'),
      rows.map(r=>[r.year,r.share]),max);
    table(host,t('Workforce on March 31, by year','Effectif au 31 mars, par année'),
      [t('Year','Année'),t('Black employees','Personnel noir'),t('ISC staff counted for employment equity','Effectif de SAC visé par l’équité en matière d’emploi'),t('Share (%)','Part (%)')],
      rows.map(r=>[r.year,fmt(r.count,'count'),fmt(r.total,'count'),fmt(r.share)]),'representation');
    links(host,d,['tbs-subgroups']);
  }
  function experience(d) {
    const sel=$('pses-question'), host=target('experience');
    const groups=Object.entries(d.pses.groups).filter(([,g])=>g.en==='Black'&&g.code==='EEDV_19 = 1');
    if(groups.length!==1 || d.pses.metrics[0]!=='answer1' || d.pses.metrics[13]!=='anscount') throw Error('Unexpected PSES dataset');
    const data=new Map(d.pses.rows.filter(r=>r[0]==='17' && String(r[1])===groups[0][0]).map(r=>[String(r[2]),r]));
    // Comparison groups stay separate: employees who are not Black (EEDV_19 = 2) and all ISC respondents.
    const other=Object.entries(d.pses.groups).filter(([,g])=>g.code==='EEDV_19 = 2'&&g.en==='Not Black');
    const everyone=Object.entries(d.pses.groups).filter(([,g])=>g.kind==='main'&&g.en==='All respondents');
    if(other.length!==1||everyone.length!==1) throw Error('Comparison groups missing');
    const rowsFor=id=>new Map(d.pses.rows.filter(r=>r[0]==='17' && String(r[1])===id).map(r=>[String(r[2]),r]));
    const notBlack=rowsFor(other[0][0]), allRespondents=rowsFor(everyone[0][0]);
    const qs=Object.entries(d.pses.questions).filter(([id])=>data.has(id));
    options(sel,qs.map(([id,q])=>[id,q[lang]]),qs.find(([,q])=>q.id==='Q65')?.[0]);
    const draw=()=>{
      host.replaceChildren();
      const q=d.pses.questions[sel.value], row=data.get(sel.value);
      if(!q||!row)return;
      // PSES release stores the two derived mobility rows as D57_1/D57_2;
      // the question dictionary gives the corresponding published labels under Q57_1/Q57_2.
      const key=({D57_1:'Q57_1',D57_2:'Q57_2'})[q.id]||q.id;
      const labels=d.pses.responseOptions[key]?.[lang]||[];
      const values=labels.flatMap((label,i)=>label?[[label,row[3+i]]]:[]);
      if(!values.length) throw Error('Missing response definitions');
      const base=fmt(row[16],'count');
      plot(host,t('Response distribution among Black ISC respondents','Répartition des réponses parmi les répondants noirs de SAC'),values);
      const nb=notBlack.get(sel.value), ar=allRespondents.get(sel.value);
      table(host,q[lang],[t('Response','Réponse'),t('Black respondents (%)','Répondants noirs (%)'),t('Employees who are not Black (%)','Employés qui ne sont pas noirs (%)'),t('All ISC respondents (%)','Ensemble des répondants de SAC (%)'),
          t('Rounded responses, Black','Réponses arrondies, noirs'),t('Rounded responses, not Black','Réponses arrondies, non noirs'),t('Rounded responses, all respondents','Réponses arrondies, ensemble')],
        labels.flatMap((label,i)=>label?[[label,fmt(row[3+i]),fmt(nb?.[3+i]),fmt(ar?.[3+i]),base,fmt(nb?.[16],'count'),fmt(ar?.[16],'count')]]:[]),'employee-survey-'+q.id);
      el('p',host,t('Employees who are not Black and all ISC respondents are separate comparison groups. ','Les employés qui ne sont pas noirs et l’ensemble des répondants de SAC sont des groupes de comparaison distincts. '));
      links(host,d,['pses','pses-options']);
    };
    controls('experience').hidden=false;
    draw();sel.onchange=draw;
  }
  function branches(d) {
    const sel=$('branch-question'), response=$('branch-answer'), host=target('branches');
    const groups=Object.entries(d.branch.groups).filter(([,g])=>g.en==='Black'&&g.code==='Q114A = 1');
    if(groups.length!==1 || d.branch.metrics[0]!=='ANS1' || d.branch.metrics[12]!=='ANSCOUNT') throw Error('Unexpected branch dataset');
    const data=new Map(d.branch.rows.filter(r=>String(r[1])===groups[0][0]).map(r=>[r[0]+'|'+r[2],r]));
    const qs=d.branch.questions.map((q,i)=>[String(i),q]);
    const dictionary=id=>d.pses.responseOptions[id]?.[lang]||[];
    const matched=qs.filter(([,q])=>dictionary(q.id).some(Boolean));
    options(sel,matched.map(([id,q])=>[id,q[lang]]),matched.find(([,q])=>q.id==='Q65')?.[0]);
    const draw=()=>{
      host.replaceChildren();
      const q=d.branch.questions[sel.value];if(!q)return;
      const i=Number(response.value);
      const answer=dictionary(q.id)[i];if(!answer)return;
      const rows=d.branch.branches.map(branch=>{
        const raw=data.get(branch.id+'|'+sel.value);
        return [branch[lang], raw?.[3+i], raw?.[15]];
      });
      window.iscBranchComparison(host,{
        fr,title:t('2024 PSES: ','SAFF 2024 : ')+q[lang],series:[answer],
        rows:rows.map(([branch,value])=>[branch,value])
      });
      table(host,q[lang],[t('Branch','Secteur'),answer+' (%)',t('Rounded responses to this question','Réponses arrondies à cette question')],
        rows.map(([name,pct,base])=>[name,fmt(pct),fmt(base,'count')]),'branches-'+q.id+'-'+(i+1));
      links(host,d,['pses-branches','pses-options']);
    };
    const update=()=>{
      const q=d.branch.questions[sel.value]; if(!q)return;
      options(response,dictionary(q.id).flatMap((label,i)=>label?[[String(i),label]]:[]),'0');draw();
    };
    controls('branches').hidden=false;
    update();sel.onchange=update;response.onchange=draw;
  }
  function staffingSurvey(d) {
    const year=$('snps-year'), sel=$('snps-question'), host=target('staffing-survey');
    const availability=document.querySelector('[data-staffing-availability]');
    const sourceRows=y=>d.snps.rows.filter(r=>r[0]===Number(y)&&r[1]===y+':Black');
    const draw=()=>{
      host.replaceChildren();
      const selected=sourceRows(year.value).filter(r=>r[2]===sel.value);
      const q=d.snps.questions[year.value]?.[sel.value];
      if(!selected.length||!q){if(availability)availability.textContent='';return;}
      const percent=v=>typeof v==='number'&&v>=0&&v<=1 ? Math.round(v*1000)/10 : null;
      const base=selected.find(r=>r[3]==='All respondents');
      const values=selected.filter(r=>r[3]!=='All respondents');
      if(availability)availability.textContent=values.some(r=>validPercent(percent(r[5]))||count(r[6])) ? '' :
        t('This extract gives no figures for the response options below. A missing result is not zero.', 'Cet extrait ne donne aucun chiffre pour les réponses ci-dessous. Une valeur manquante n’est pas un zéro.');
      plot(host,t('Published weighted share by response','Pourcentage pondéré publié, selon la réponse'),
        values.map(r=>[r[fr?4:3],percent(r[5])]));
      table(host,q[lang],[t('Response','Réponse'),t('Weighted share (%)','Pourcentage pondéré (%)'),t('Weighted count','Nombre pondéré')],
        values.map(r=>[r[fr?4:3],fmt(percent(r[5])),fmt(r[6],'count')]),'staffing-survey-'+year.value+'-'+sel.value);
      el('p',host,t('Weighted base for this question: ','Base pondérée pour cette question : ')+fmt(base?.[6],'count'));
      links(host,d,['snps-'+year.value,'snps-method']);
    };
    const update=()=>{
      const questions=[...new Set(sourceRows(year.value).map(r=>r[2]))].sort();
      options(sel,questions.map(id=>[id,d.snps.questions[year.value]?.[id]?.[lang] || id]),year.value==='2025'?'STA_14A':'STA_57');draw();
    };
    controls('staffing-survey').hidden=false;
    update();year.onchange=update;sel.onchange=draw;
  }
  function appointments(d) {
    const host=target('appointments');
    const rows=d.psc.filter(r=>r.en==='Black');
    if(!rows.length||rows.some(r=>r.source!=='psc-ee')) throw Error('Unexpected staffing records');
    const measures=['Applicants','Hires','Promotions','Acting appointments','Employees'];
    const map=new Map(rows.map(r=>[r.year+'|'+r.typeEn,r]));
    const years=[...new Set(rows.map(r=>r.year))].sort();
    table(host,t('Published ISC staffing activity and workforce counts','Activités de dotation et effectifs publiés de SAC'),
      [t('Fiscal year','Exercice'),...measures.map(key=>{
        const record=rows.find(r=>r.typeEn===key);
        return record?.[fr?'typeFr':'typeEn'] || key;
      })],years.map(y=>[y,...measures.map(key=>fmt(map.get(y+'|'+key)?.count,'count'))]),'appointments');
    links(host,d,['psc-ee']);
  }

  fetch(datum).then(r=>{
    if(!r.ok || r.url!==datum.href) throw Error('Source did not load');
    return r.json();
  }).then(d=>{
    representations(d);experience(d);branches(d);staffingSurvey(d);appointments(d);
  }).catch(()=>{
    for(const section of document.querySelectorAll('[data-content]')){
      if(!section.children.length) el('p',section,t('This view could not be loaded. See the source links below.','Impossible de charger cette vue. Consultez les liens vers les sources ci-dessous.'));
    }
  });

// Open the published chart beside each table once it is built.
(()=>{const seen=new WeakSet();const go=()=>document.querySelectorAll('.dv-local-options:not([open]) > summary').forEach(s=>{const d=s.parentElement;if(seen.has(d))return;seen.add(d);s.click();});
go();new MutationObserver(go).observe(document.body,{childList:true,subtree:true});})();
})();
