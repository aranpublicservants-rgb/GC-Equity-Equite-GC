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
    return () => {
      const ids = qs.filter(([,q])=>q.id==='Q65');
      if(ids.length!==1 || sel.value===ids[0][0]) return;
      sel.value=ids[0][0];
      draw();
    };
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


  function barrierFinder(d, selectDiscriminationQuestion) {
    const box = $('isc-black-barrier-finder');
    if (!box) return;
    const select = $('isc-bf-topic');
    const grid = box.querySelector('.ibf-grid');
    const status = box.querySelector('.ibf-status');
    const unavailable = t('Not published in this source','Non publié dans cette source');
    const pct = v => validPercent(v) ? number(v)+t('%',' %') : unavailable;
    const integer = v => count(v) ? number(v) : unavailable;
    const pair = (host, label, value) => {
      const line = el('p',host);
      el('span',line,label+t(': ',' : '));
      el('strong',line,value);
    };
    const source = (host, anchor, name) => {
      const a = el('a',el('p',host),name);
      a.className='ibf-source'; a.href=anchor;
      return a;
    };
    const card = (context, title) => {
      const panel = el('article',grid); panel.className='ibf-card';
      el('p',panel,context).className='ibf-kicker';
      el('h3',panel,title);
      return panel;
    };
    const emphasize = (host, value) => {el('p',host,value).className='ibf-value';};
    const limit = (host, text) => {el('p',host,text).className='ibf-scope';};
    const only = rows => rows.length===1 ? rows[0] : null;
    const staffing = () => {
      const selected = d.snps.rows.filter(r=>r[0]===2025 && r[1]==='2025:Black' && r[2]==='STA_14A');
      const yes=only(selected.filter(r=>r[3]==='Yes'));
      const base=only(selected.filter(r=>r[3]==='All respondents'));
      const survey=card(t('PSC staffing survey, 2025','Sondage de la CFP sur la dotation, 2025'),
        d.snps.questions['2025']?.STA_14A?.[lang] || t('Staffing experiences reported in the survey','Expérience de la dotation déclarée dans le sondage'));
      const local=typeof yes?.[5]==='number' && yes[5]>=0 && yes[5]<=1 ? Math.round(yes[5]*1000)/10 : null;
      // GC-0165, STA_14A, Black subgroup, Yes, 2025: published federal row.
      // Pinned against communities/black/index.html (58d6690141cc682038332c54a177904dc8eabad0).
      const compared=el('div',survey);compared.className='ibf-compare';
      for (const [label,value,weight] of [
        [t('ISC','SAC'),local,base?.[6]],
        [t('Federal public service','Fonction publique fédérale'),16.6,6115]
      ]){
        const mark=el('div',compared);mark.className='ibf-row';
        el('span',mark,label);el('strong',mark,pct(value));
        if(validPercent(value)){
          const meter=el('meter',mark);meter.min=0;meter.max=100;meter.value=value;meter.setAttribute('aria-hidden','true');
        }
        el('small',mark,t('Weighted base: ','Base pondérée : ')+integer(weight));
      }
      limit(survey,t('Black respondents who answered yes to the same question. The federal result includes ISC. The difference is descriptive; it does not establish what caused it.','Répondants noirs ayant répondu oui à la même question. Le résultat fédéral comprend SAC. L’écart est descriptif et ne permet pas d’en établir la cause.'));
      source(survey,'#staffing-survey',t('See the ISC question and all responses','Voir la question et toutes les réponses de SAC'));
      source(survey,'../../communities/black/?lang='+lang+'#black-staffing-2025',t('See the federal comparison and its source','Voir la comparaison fédérale et sa source'));
      const rep=card(t('Treasury Board, March 31, 2025','Conseil du Trésor, 31 mars 2025'),
        t('Black employees in the ISC workforce','Personnel noir dans l’effectif de SAC'));
      const workforce=only(d.subgroups.filter(r=>r.en==='Black' && r.source==='tbs-subgroups' && r.year===2025));
      emphasize(rep,pct(workforce?.share));
      limit(rep,workforce && count(workforce.count) && count(workforce.total) ?
        t(number(workforce.count)+' of '+number(workforce.total)+' staff counted for employment equity. No Black-specific availability estimate is published for ISC in this source.',number(workforce.count)+' sur '+number(workforce.total)+' employés visés par l’équité en matière d’emploi. Cette source ne publie pas d’estimation de disponibilité propre au personnel noir de SAC.') : unavailable);
      source(rep,'#representation',t('See the workforce series','Voir les données sur l’effectif au fil du temps'));
      const activity=card(t('PSC staffing activity, 2024–25','Activités de dotation de la CFP, 2024–2025'),
        t('Applications and staffing events','Candidatures et activités de dotation'));
      for (const [type,frLabel] of [['Applicants','Candidats'],['Hires','Embauches'],['Promotions','Promotions'],['Acting appointments','Nominations intérimaires']]){
        const row=only(d.psc.filter(x=>x.en==='Black'&&x.source==='psc-ee'&&/^2024[–-](?:20)?25$/.test(x.year)&&x.typeEn===type));
        pair(activity,t(type,frLabel),integer(row?.count));
      }
      limit(activity,t('Published ISC counts for Black people. These measures count different populations or events. Hires are not matched to applicants.','Nombres publiés de personnes noires à SAC. Les mesures portent sur des populations ou des événements différents. Les embauches ne sont pas reliées aux candidatures.'));
      source(activity,'#appointments',t('See staffing counts by year','Voir les nombres par exercice'));
    };
    const workplace = () => {
      const exp=card(t('Public Service Employee Survey, 2024','Sondage auprès des fonctionnaires fédéraux, 2024'),
        t('Reported discrimination at work','Discrimination au travail déclarée'));
      const q=Object.entries(d.pses.questions).filter(([,v])=>v.id==='Q65');
      const metric=d.pses.metrics[0]==='answer1'&&d.pses.metrics[13]==='anscount';
      const cmp=el('div',exp);cmp.className='ibf-compare';
      for (const [key,description] of [['1',t('Black ISC respondents','Répondants noirs de SAC')],['2',t('ISC respondents who are not Black','Répondants non noirs de SAC')]]){
        const entries=Object.entries(d.pses.groups).filter(([,g])=>g.code==='EEDV_19 = '+key);
        const row=metric&&q.length===1&&entries.length===1 ? only(d.pses.rows.filter(r=>r[0]==='17'&&String(r[1])===entries[0][0]&&String(r[2])===q[0][0])) : null;
        const mark=el('div',cmp);mark.className='ibf-row';
        el('span',mark,description);
        el('strong',mark,pct(row?.[3]));
        if(validPercent(row?.[3])){
          const meter=el('meter',mark);meter.min=0;meter.max=100;meter.value=row[3];meter.setAttribute('aria-hidden','true');
        }
        el('small',mark,t('Rounded responses: ','Réponses arrondies : ')+integer(row?.[16]));
      }
      limit(exp,t('The bars use the same 0 to 100% scale for the same question. They show survey responses, not the whole workforce.','Les barres utilisent la même échelle de 0 à 100 % pour la même question. Elles représentent les réponses au sondage, pas l’ensemble de l’effectif.'));
      const evidence = source(exp,'#experience',t('See the survey question and response counts','Voir la question et le nombre de réponses'));
      evidence.addEventListener('click', event => {
        if(!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) selectDiscriminationQuestion();
      });
      const branch=card(t('Public Service Employee Survey, 2024','Sondage auprès des fonctionnaires fédéraux, 2024'),
        t('Compare published results by ISC branch','Comparer les résultats publiés par secteur de SAC'));
      limit(branch,t('Some branch results are not published. Check the response counts beside any result and avoid ranking branches with small counts.','Certains résultats par secteur ne sont pas publiés. Consultez les nombres de réponses et évitez de classer les secteurs dont les effectifs sont faibles.'));
      source(branch,'../../branch-equity.html?lang='+lang+'&q65org=isc&q65group=Black#q65-comparisons',
        t('Open the branch comparison for Black and non-Black respondents','Ouvrir la comparaison par secteur pour les répondants noirs et non noirs'));
    };
    const draw = () => {
      grid.replaceChildren();
      if (select.value==='experience') workplace(); else staffing();
      status.textContent=t('Now showing: ','Données affichées : ')+select.options[select.selectedIndex].text+'.';
    };
    draw();
    select.addEventListener('change',draw);
    box.querySelector('.ibf-controls').hidden=false;
  }

  fetch(datum).then(r=>{
    if(!r.ok || r.url!==datum.href) throw Error('Source did not load');
    return r.json();
  }).then(d=>{
    representations(d);
    const selectDiscriminationQuestion=experience(d);
    branches(d);staffingSurvey(d);appointments(d);
    barrierFinder(d,selectDiscriminationQuestion);
  }).catch(()=>{
    const barrierStatus=document.querySelector('#isc-black-barrier-finder .ibf-status');
    if(barrierStatus) barrierStatus.textContent=t('The comparison could not load. See the source sections below.','La comparaison n’a pas pu être chargée. Consultez les sections de sources ci-dessous.');
    for(const section of document.querySelectorAll('[data-content]')){
      if(!section.children.length) el('p',section,t('This view could not be loaded. See the source links below.','Impossible de charger cette vue. Consultez les liens vers les sources ci-dessous.'));
    }
  });

// Open the published chart beside each table once it is built.
(()=>{const seen=new WeakSet();const go=()=>document.querySelectorAll('.dv-local-options:not([open]) > summary').forEach(s=>{const d=s.parentElement;if(seen.has(d))return;seen.add(d);s.click();});
go();new MutationObserver(go).observe(document.body,{childList:true,subtree:true});})();
})();
