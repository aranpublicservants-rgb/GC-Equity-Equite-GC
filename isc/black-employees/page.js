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
      const frenchStaffingSource = {
        'psc-ee':'https://www5.psc-cfp.gc.ca/dsad-dsda/ee-by-org/index-fr.html',
        'snps-2025':'https://ouvert.canada.ca/data/fr/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22',
        'snps-method':'https://www.canada.ca/fr/commission-fonction-publique/services/publications/sondage-dotation-impartialite-politique-2025.html',
      }[key];
      if (fr && frenchStaffingSource) {
        el('a',box,source[lang]).href = frenchStaffingSource;
        return;
      }
      el('a',box,source[lang]).href = fr && key === 'tbs-subgroups' ? 'https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/statistiques-ressources-humaines/statistiques-diversite-inclusion/repartition-employes-fonction-publique-canada-sous-groupe-designe-ministere-membres-minorites-visibles.html' : source.url;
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
      // The response distribution stays in the table below. A chart of the same
      // values would repeat them without adding information.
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
        // A row published with zero responses carries placeholder percentages, not results.
        if(!raw || raw[15]===0) return [branch[lang], null, null];
        return [branch[lang], raw[3+i], raw[15]];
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
    // GC-0165, 2025: exact Black-group options, published shares and question-specific weighted bases.
    // Source archive git blob: 8154bbac77d6486e396cc460df3dbcc5a90c2d92.
    // Each option is [English, French, ISC share, ISC weighted count, federal share].
    const federal2025 = {"STA_14A":{"base":[174,6115],"values":[["Yes","Oui",0.257,45.0,0.166],["No","Non",0.423,73.0,0.464],["Don't know","Je ne sais pas",0.32,56.0,0.37]]},"STA_13":{"base":[309,13601],"values":[["Yes","Oui",0.325,100.0,0.329],["No","Non",0.311,96.0,0.219],["Don't know","Je ne sais pas",0.365,113.0,0.452]]},"STA_01E":{"base":[233,10016],"values":[["Not at all","Pas du tout",0.174,41.0,0.133],["To a minimal extent","Dans une faible mesure",0.172,40.0,0.139],["To a moderate extent","Dans une certaine mesure",0.24,56.0,0.297],["To a great extent","Dans une large mesure",0.414,96.0,0.431]]},"STA_01F":{"base":[205,8529],"values":[["Not at all","Pas du tout",0.219,45.0,0.201],["To a minimal extent","Dans une faible mesure",0.139,29.0,0.15],["To a moderate extent","Dans une certaine mesure",0.225,46.0,0.279],["To a great extent","Dans une large mesure",0.416,85.0,0.369]]},"STA_01A":{"base":[248,11121],"values":[["Not at all","Pas du tout",0.153,38.0,0.139],["To a minimal extent","Dans une faible mesure",0.222,55.0,0.169],["To a moderate extent","Dans une certaine mesure",0.253,63.0,0.322],["To a great extent","Dans une large mesure",0.371,92.0,0.371]]},"STA_09C":{"base":[167,5784],"values":[["Yes","Oui",0.117,19.0,0.168],["No","Non",0.695,116.0,0.702],["The process is still ongoing","Le processus est toujours en cours",0.188,31.0,0.13]]},"STA_04":{"base":[309,13552],"values":[["Yes","Oui",0.185,57.0,0.221],["No, I did not have any opportunity to act","Non, je n’ai pas eu l'occasion d’occuper un poste par intérim",0.771,238.0,0.752],["No, I had the opportunity but decided not to act","Non, j’ai eu l’occasion d'occuper un poste par intérim, mais j’ai refusé l’offre",0.044,14.0,0.027]]},"STA_16A":{"base":[309,13565],"values":[["Yes","Oui",0.606,187,0.625],["No","Non",0.394,122,0.375]]}};
    // GC-0140: exact Black subgroup, 2023 STA_57 and STA_56. Source archive blob 87e225575d8d7ad51685807134893bb32a5cbc87.
    const federal2023 = {"STA_57":{"base":[133,6546],"values":[["Yes","Oui",0.303,40,0.224],["No","Non",0.48,64,0.447],["Don't know","Je ne sais pas",0.218,29,0.329]]},"STA_56":{"base":[258,12945],"values":[["Yes","Oui",0.488,126,0.502],["No","Non",0.199,51,0.184],["Don't know","Je ne sais pas",0.312,80,0.314]]}};
    const matchedComparison=(y,q,base,values)=>{
      const byYear=y==='2025' ? federal2025 : (y==='2023' ? federal2023 : null);
      const record=byYear && Object.hasOwn(byYear,q) ? byYear[q] : null;
      if(y==='2023' && (base?.[4]!=='Tous les répondants' || base?.[7]!==77 || values.some(row=>row[7]!==77))) return null;
      if(!record || base?.[5]!==1 || base?.[6]!==record.base[0] || record.values.length!==values.length) return null;
      const exact=record.values.every(([en,fr,share,n])=>values.filter(r=>
        r[3]===en&&r[4]===fr&&r[5]===share&&r[6]===n).length===1);
      return exact ? record : null;
    };
    // GC-0146, CFPPSC_SNPS04-1, SHA-256 ac5ca49cab83601a29065825dbaa59ae0a667c6d9b88e8d331ba19e840bce807.
    // The publisher's "Not members of visible minorities" category is not "Not Black".
    const localComparatorGroup = '2025:Not members of visible minorities';
    function verifiedLocalComparator(cycle, question) {
      if (cycle!=='2025' || question!=='STA_14A') return null;
      const source = d.snps.sources?.[68];
      const key = '8766bf91-d14c-423b-a5d1-ac47f5b4dd22/resource/0aa3b961-db7b-492e-a692-01af431ad854';
      if (source?.year!==2025 || source.url!==
          'https://open.canada.ca/data/dataset/'+key+'/download/cfppsc_snps04-1.csv') return null;
      const actual = d.snps.rows.filter(r=>r[0]===2025&&r[1]===localComparatorGroup&&r[2]===question);
      const expected = [
        ['Yes','Oui',0.128,302],['No','Non',0.639,1508],["Don't know",'Je ne sais pas',0.233,551],
        ['All respondents','Tous les répondants',1,2361],
      ];
      if (actual.length!==4 || expected.some(([en,fr,p,n])=>actual.filter(r=>
        r[3]===en&&r[4]===fr&&r[5]===p&&r[6]===n&&r[7]===68).length!==1)) return null;
      return {key,base:2361,values:Object.fromEntries(actual.filter(r=>r[3]!=='All respondents').map(r=>[r[3],r[5]]))};
    }
    // GC-0165, CFPPSC_SNPS22, SHA-256 ee680c33bf5fb3c47ffd56b19e7a1c1e019fc94154157f559b64261262649cbf.
    // Question order, English and French labels; each pair is [published share, rounded weighted count].
    // Pairs are ISC selected, ISC not selected, federal selected, federal not selected.
    const stagePairs2025 = [
      ['Job application','Soumission de la demande d’emploi',[0.069,3],[0.931,42],[0.279,279],[0.721,722]],
      ['Automated screening','Présélection automatisée',[0.137,6],[0.863,39],[0.202,202],[0.798,798]],
      ['Organizational screening','Présélection organisationnelle',[0.465,21],[0.535,24],[0.443,443],[0.557,557]],
      ['Written exam','Examen écrit',[0.377,17],[0.623,28],[0.137,137],[0.863,864]],
      ['Interviews','Entrevue',[0.545,24],[0.455,20],[0.403,403],[0.597,597]],
      ['Reference checks','Vérification des références',[0,0],[1,45],[0.086,86],[0.914,915]],
      ['Appointments','Nomination',[0.07,3],[0.93,42],[0.33,330],[0.67,671]],
      ['Second language evaluation','Évaluation de langue seconde',[0.069,3],[0.931,42],[0.126,126],[0.874,874]],
      ['Security clearance','Autorisation de sécurité',[0,0],[1,45],[0.023,23],[0.977,978]],
    ];
    // GC-0140, CFPPSC_SNPS21, SHA-256 1629080d8cd47f081d555d671640adc82b7515cabcb4e3358d6590676e55ca2d.
    // The two cycles offered different response options; keep the published choices separate.
    const stagePairs2023 = [
      ["Job application","Soumission de la demande d'emploi",[0.229,9],[0.771,31],[0.223,326],[0.777,1134]],
      ['Automated screening','Présélection automatisée',[0.079,3],[0.921,37],[0.274,400],[0.726,1060]],
      ['Organizational screening','Présélection organisationnelle',[0.225,9],[0.775,31],[0.379,553],[0.621,907]],
      ['Written exam','Examen écrit',[0.230,9],[0.770,31],[0.182,266],[0.818,1194]],
      ['Interviews','Entrevue',[0.384,15],[0.616,25],[0.362,528],[0.638,932]],
      ['Reference checks','Vérification des références',[0,0],[1,40],[0.111,162],[0.889,1299]],
      ['Appointments','Nomination',[0.230,9],[0.770,31],[0.346,506],[0.654,954]],
      ['Other (please specify)','Autre (veuillez préciser)',[0.075,3],[0.925,37],[0.147,215],[0.853,1245]],
    ];
    // Explicit All respondents rows in both published populations, not sums of rounded cells.
    const resourceHost = 'https://open.canada.ca/data/dataset/';
    const stageCycles = {
      '2023':{sourceId:77, code:'STA_58', pairs:stagePairs2023, bases:[40,1460], prior:true,
        sourceURL:resourceHost+'88f45a5c-bc57-4483-bc85-2c19bc342039/resource/1c3e883f-b5c4-4ac8-96f0-f9757139bd13/download/cfppsc_snps21.csv',
        period:t('between September 16, 2022 and September 15, 2023','entre le 16 septembre 2022 et le 15 septembre 2023')},
      '2025':{sourceId:71, code:'STA_14C', pairs:stagePairs2025, bases:[45,1000], prior:false,
        sourceURL:'https://open.canada.ca/data/dataset/8766bf91-d14c-423b-a5d1-ac47f5b4dd22/resource/143635eb-63b9-4756-8831-d8a2b0585e78/download/cfppsc_snps22.csv',
        period:t('between April 1, 2024 and March 31, 2025','entre le 1er avril 2024 et le 31 mars 2025')},
    };
    function verifiedStages(local, cycle, config) {
      return config.pairs.map(([en,french,iscYes,iscNo,federalYes],i)=>{
        const code = config.code + '_' + (i+1);
        const q = d.snps.questions[cycle]?.[code];
        if (!q?.en?.startsWith(code+' -- ') || !q.en.endsWith('? '+en) ||
            !q?.fr?.startsWith(code+' -- ') || !q.fr.endsWith('? '+french)) return null;
        const rows = local.filter(r=>r[2]===code);
        // Check each matching ISC response against the independently pinned publisher extract.
        const exactly = (enLabel,frLabel,[share,n])=>rows.filter(r=>
          r[3]===enLabel&&r[4]===frLabel&&r[5]===share&&r[6]===n&&r[7]===config.sourceId).length===1;
        if (rows.length!==3 || !exactly('All respondents','Tous les répondants',[1,config.bases[0]]) ||
            !exactly('Selected','Sélectionné',iscYes) || !exactly('Not selected','Non sélectionné',iscNo)) return null;
        const selected = rows.find(r=>r[3]==='Selected');
        return [t(en,french),selected[5],federalYes[0]];
      });
    }
    function addStageComparison(local, percent, cycle) {
      const config = stageCycles[cycle];
      if (!config) return;
      const source = d.snps.sources?.[config.sourceId];
      if (source?.year!==Number(cycle) || source.url!==config.sourceURL) return;
      const stages = verifiedStages(local, cycle, config);
      if (stages.some(row=>row===null)) return;
      const details = el('details',host);
      details.dataset.staffingStageComparison = '';
      el('summary',details,t('See where Black respondents reported staffing barriers',
        'Voir à quelles étapes des répondants noirs ont déclaré des obstacles en dotation'));
      let rendered = false;
      details.addEventListener('toggle',()=>{
        if (!details.open || rendered) return;
        rendered = true;
        el('p',details,t(
          `This follow-up question was for Black survey respondents who reported bias or barriers after taking part in an advertised staffing process ${config.period}. They could select more than one stage, so these percentages do not have to add to 100%.`,
          `Cette question de suivi s’adressait aux personnes répondantes noires qui ont déclaré des préjugés ou des obstacles après avoir participé à un processus de dotation annoncé ${config.period}. Elles pouvaient choisir plus d’une étape. Les pourcentages n’ont donc pas à totaliser 100 %.`));
        if (config.prior) el('p',details,t(
          'The 2023 and 2025 surveys offered different choices. “Other” appears only in 2023. It cannot be compared with the two choices added in 2025: second language evaluation and security clearance.',
          'Les sondages de 2023 et de 2025 proposaient des choix différents. « Autre » figure seulement en 2023. Ce choix ne peut pas être comparé aux deux choix ajoutés en 2025 : évaluation de langue seconde et autorisation de sécurité.'));
        const bases = t('Weighted response bases: ISC ','Bases de réponses pondérées : SAC ') +
          fmt(config.bases[0],'count')+' · '+t('Federal public service ','Fonction publique fédérale ')+fmt(config.bases[1],'count');
        el('p',details,bases+'. '+t(
          'These are weighted totals, not headcounts. The ISC base is small, and the federal results include ISC. The figures do not show the chance of facing a barrier at each stage or prove there were no barriers where a published value is zero.',
          'Ces totaux pondérés ne correspondent pas à un nombre de personnes. La base à SAC est petite et les résultats fédéraux comprennent SAC. Les chiffres n’indiquent pas la probabilité de rencontrer un obstacle à chaque étape. Un zéro publié ne prouve pas l’absence d’obstacles.'));
        table(details,t(`Hiring stages selected in the ${cycle} staffing survey (${config.code})`,
          `Étapes de l’embauche sélectionnées dans le sondage sur la dotation de ${cycle} (${config.code})`),[
          t('Hiring stage','Étape de l’embauche'),
          t('ISC share (%), weighted base ','Part à SAC (%), base pondérée ')+fmt(config.bases[0],'count'),
          t('Federal share (%), weighted base ','Part dans la fonction publique fédérale (%), base pondérée ')+fmt(config.bases[1],'count')
        ],stages.map(([stage,isc,fed])=>[stage,fmt(percent(isc)),fmt(percent(fed))]),`staffing-survey-${cycle}-${config.code}-stages`);
        details.querySelector('table')?.setAttribute('data-no-visual','');
        const sources = el('p',details,t('Sources: ','Sources : '));
        // Use the exact validated source above. Link to its localized resource record, not the multi-file dataset landing page.
        const resourcePath = new URL(source.url).pathname.replace(/^\/data\/dataset\//, '').split('/download/')[0];
        el('a',sources,t('Published survey data','Données publiées du sondage')).href =
          t('https://open.canada.ca/data/en/dataset/', 'https://ouvert.canada.ca/data/fr/dataset/') + resourcePath;
        sources.append(document.createTextNode(' · '));
        el('a',sources,t('Survey questionnaire','Questionnaire du sondage')).href=config.prior?t(
          'https://www.canada.ca/en/public-service-commission/services/staffing-and-non-partisanship-survey/2023-staffing-non-partisanship-survey.html',
          'https://www.canada.ca/fr/commission-fonction-publique/services/sondage-dotation-et-impartialite-politique/sondage-dotation-impartialite-politique-2023.html'):t(
          'https://www.canada.ca/en/public-service-commission/services/staffing-and-non-partisanship-survey/2025-staffing-non-partisanship-survey.html',
          'https://www.canada.ca/fr/commission-fonction-publique/services/sondage-dotation-et-impartialite-politique/sondage-dotation-impartialite-politique-2025.html');
      });
    }
    const draw=()=>{
      host.replaceChildren();
      const selected=sourceRows(year.value).filter(r=>r[2]===sel.value);
      const q=d.snps.questions[year.value]?.[sel.value];
      if(!selected.length||!q){if(availability)availability.textContent='';return;}
      const percent=v=>typeof v==='number'&&v>=0&&v<=1 ? Math.round(v*1000)/10 : null;
      const bases=selected.filter(r=>r[3]==='All respondents');
      const base=bases[0];
      const values=selected.filter(r=>r[3]!=='All respondents');
      if(availability)availability.textContent=values.some(r=>validPercent(percent(r[5]))||count(r[6])) ? '' :
        t('This extract gives no figures for the response options below. A missing result is not zero.', 'Cet extrait ne donne aucun chiffre pour les réponses ci-dessous. Une valeur manquante n’est pas un zéro.');
      const comparison=matchedComparison(year.value,sel.value,bases.length===1?base:null,values);
      const localComparator=comparison?verifiedLocalComparator(year.value,sel.value):null;
      // The weighted share by response stays in the table below, including the
      // federal comparison column. A chart of the same values would repeat it.
      const headers=[t('Response','Réponse'),t('Weighted share (%)','Pourcentage pondéré (%)'),t('Weighted count','Nombre pondéré')];
      const rows=values.map(r=>[r[fr?4:3],fmt(percent(r[5])),fmt(r[6],'count')]);
      if(comparison){
        headers[1]=t('ISC share (%), weighted base ','Part à SAC (%), base pondérée ')+fmt(comparison.base[0],'count');
        headers[2]=t('ISC weighted count','Nombre pondéré à SAC');
        headers.push(t('Federal share (%), weighted base ','Part dans la fonction publique fédérale (%), base pondérée ')+fmt(comparison.base[1],'count'));
        rows.forEach((row,i)=>row.push(fmt(percent(comparison.values.find(x=>x[0]===values[i][3])[4]))));
      }
      if(localComparator){
        // Preserve all existing columns and values; add one published comparator to the same table and CSV.
        headers[1]=t('Black respondents at ISC (%), weighted base ','Répondants noirs à SAC (%), base pondérée ')+fmt(comparison.base[0],'count');
        headers[2]=t('Black respondents at ISC, weighted count','Répondants noirs à SAC, nombre pondéré');
        headers[3]=t('Black respondents in the federal public service (%), weighted base ',
          'Répondants noirs dans la fonction publique fédérale (%), base pondérée ')+fmt(comparison.base[1],'count');
        headers.push(t('ISC: Not members of visible minorities (%), weighted base ',
          'SAC : Ne font pas partie de minorités visibles (%), base pondérée ')+fmt(localComparator.base,'count'));
        rows.forEach((row,i)=>row.push(fmt(percent(localComparator.values[values[i][3]]))));
      }
      table(host,q[lang],headers,rows,'staffing-survey-'+year.value+'-'+sel.value);
      if(localComparator){
        const note=el('p',host,t('“Not members of visible minorities” is the publisher’s category. It does not mean all respondents at ISC who did not identify as Black. ',
          '« Ne font pas partie de minorités visibles » est la catégorie utilisée par l’organisme qui publie les données. Elle ne désigne pas toutes les personnes à SAC qui ne se sont pas identifiées comme noires. '));
        el('a',note,t('Source for the ISC comparison group','Source pour le groupe de comparaison à SAC')).href=
          t('https://open.canada.ca/data/en/dataset/','https://ouvert.canada.ca/data/fr/dataset/')+localComparator.key;
      }
      if(year.value==='2025' && sel.value==='STA_16A'){
        el('p',host,t(
          'This question asks whether respondents would consider requesting an investigation from the Public Service Commission or the responsible deputy head, or filing a staffing complaint with the federal labour relations board. It does not measure whether anyone used these options.',
          'Cette question demande si les personnes répondantes envisageraient de demander une enquête à la Commission de la fonction publique ou à l’administrateur général responsable, ou de déposer une plainte en matière de dotation auprès de la commission fédérale des relations de travail. Elle ne mesure pas le recours réel à ces mécanismes.'));
      }
      if(comparison){
        el('p',host,t('Weighted base for this question: ISC ','Base pondérée pour cette question : SAC ')+fmt(comparison.base[0],'count')+' · '+t('Federal public service ','Fonction publique fédérale ')+fmt(comparison.base[1],'count'));
        const cycleScope=year.value==='2023' && sel.value==='STA_56'
          ? t('Black respondents who answered the same 2023 question about staffing assessment methods.',
              'Répondants noirs ayant répondu à la même question du sondage de 2023 sur les méthodes d’évaluation utilisées en dotation.')
          : year.value==='2023'
          ? t('Black respondents who answered the same 2023 question after taking part in a staffing process between September 16, 2022 and September 15, 2023.',
              'Répondants noirs ayant répondu à la même question du sondage de 2023 après avoir participé à un processus de dotation entre le 16 septembre 2022 et le 15 septembre 2023.')
          : t('Black respondents who answered the same question in 2025.', 'Répondants noirs ayant répondu à la même question en 2025.');
        el('p',host,cycleScope+' '+t(
          'The federal result includes ISC. The response bases and counts are weighted, not employee headcounts. This describes survey responses, not staffing outcomes, and does not establish what caused any difference.',
          'Le résultat fédéral comprend SAC. Les bases et les nombres de réponses sont pondérés et ne sont pas des nombres d’employés. Ces chiffres décrivent les réponses au sondage, et non les résultats des processus de dotation, et ne permettent pas d’établir la cause d’un écart.'));
      }else{
        el('p',host,t('Weighted base for this question: ','Base pondérée pour cette question : ')+fmt(base?.[6],'count'));
      }
      if(year.value==='2023'){
        const source=el('p',host,t('Sources: ','Sources : '));
        el('a',source,t('2023 staffing survey open data','Données ouvertes du sondage sur la dotation de 2023')).href=t(
          'https://open.canada.ca/data/en/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039',
          'https://ouvert.canada.ca/data/fr/dataset/88f45a5c-bc57-4483-bc85-2c19bc342039');
        source.append(document.createTextNode(' · '));
        el('a',source,t('2023 PSC survey questionnaire','Questionnaire du sondage de la CFP de 2023')).href=t(
          'https://www.canada.ca/en/public-service-commission/services/staffing-and-non-partisanship-survey/2023-staffing-non-partisanship-survey.html',
          'https://www.canada.ca/fr/commission-fonction-publique/services/sondage-dotation-et-impartialite-politique/sondage-dotation-impartialite-politique-2023.html');
      }else{
        links(host,d,['snps-'+year.value,'snps-method']);
      }
      if(comparison && ((year.value==='2025' && sel.value==='STA_14A') ||
          (year.value==='2023' && sel.value==='STA_57'))){
        addStageComparison(sourceRows(year.value),percent,year.value);
      }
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
    // PSC employment equity dashboard, Black subgroup, DIS and publisher's ZZZ total.
    // Exact counts and SG_PSHAR_DEPT shares; never calculate appointment or conversion rates.
    const sourceComparisons = {"2021-2022":{"Applicants":[1046,0.09456649489196275,26778,0.08103887614470666],"Hires":[42,0.04407135362014691,1629,0.056321958303080594],"Promotions":[34,0.038680318543799774,1393,0.0475670138296056],"Acting appointments":[28,0.034912718204488775,1313,0.051882878255028256],"Employees":[265,0.0394227908360607,9862,0.041432274489868796]},"2022-2023":{"Applicants":[1666,0.1044776119402985,29284,0.08402387237461265],"Hires":[47,0.04459203036053131,2370,0.07105807573531617],"Promotions":[49,0.041631265930331354,1659,0.05],"Acting appointments":[37,0.038302277432712216,1605,0.054614128215598204],"Employees":[293,0.04007111597374179,11819,0.046297094239402085]},"2023-2024":{"Applicants":[1970,0.11938670383613115,29754,0.09658006465936976],"Hires":[52,0.04311774461028192,1978,0.06788153334019699],"Promotions":[47,0.04162976085031001,1788,0.057616086101891534],"Acting appointments":[43,0.04365482233502538,1421,0.05588327827591631],"Employees":[339,0.04161040873941328,13240,0.04970828296177268]},"2024-2025":{"Applicants":[2111,0.14751921733053808,28611,0.10234955749046655],"Hires":[59,0.07292954264524104,1255,0.06358937981353871],"Promotions":[52,0.05344295991778006,1477,0.05805361213741058],"Acting appointments":[23,0.027283511269276393,1424,0.057698541329011345],"Employees":[379,0.04518359561278016,13731,0.05146281679372147]}};
    const comparableYears=Object.keys(sourceComparisons).filter(year=>mayCompare(year));
    function mayCompare(year){
      const data=sourceComparisons[year];
      return Boolean(data)&&measures.every(measure=>{
        const exact=rows.filter(r=>r.year===year&&r.typeEn===measure);
        const [iscCount,iscShare]=data[measure];
        return exact.length===1&&exact[0].count===iscCount&&exact[0].share===iscShare;
      });
    }
    const measureTitle=key=>rows.find(r=>r.typeEn===key)?.[fr?'typeFr':'typeEn'] || key;
    const controls=el('div',host);
    const panel=el('div',host); panel.id='isc-black-appointments-table-view';
    const sharing=el('button',controls,t('Compare with the PSC public service total','Comparer avec le total de la fonction publique de la CFP'));
    sharing.type='button';
    sharing.setAttribute('aria-controls',panel.id);
    const fiscal=el('div',controls);
    const select=el('select',fiscal); select.id='isc-black-appointments-comparison-year';
    const yearLabel=el('label',fiscal,t('Fiscal year','Exercice'));
    yearLabel.htmlFor=select.id;
    fiscal.insertBefore(yearLabel,select);
    options(select,comparableYears.map(year=>[year,year]),comparableYears.at(-1));
    let mode=false;
    const share=v=>fmt(Math.round(v*1000)/10);
    function render(){
      panel.replaceChildren();
      fiscal.hidden=!mode;
      sharing.hidden=!comparableYears.length;
      controls.hidden=!comparableYears.length;
      sharing.setAttribute('aria-pressed',String(mode));
      if(!mode){
        table(panel,t('Published ISC staffing activity and workforce counts','Activités de dotation et effectifs publiés de SAC'),
          [t('Fiscal year','Exercice'),...measures.map(measureTitle)],
          years.map(y=>[y,...measures.map(key=>fmt(map.get(y+'|'+key)?.count,'count'))]),'appointments');
        return;
      }
      const year=select.value;
      if(!comparableYears.includes(year)) return;
      el('p',panel,t(
        'Each percentage is the share for Black people in that measure and organization. The public service total from the Public Service Commission (PSC) includes ISC. The groups counted for applications, hires, promotions, acting appointments and employees differ. These are not conversion, success or promotion rates. The dashboard does not provide a full set of comparable results for 2025–26.',
        'Chaque pourcentage indique la part des personnes noires pour la mesure et l’organisation. Le total de la fonction publique publié par la Commission de la fonction publique (CFP) comprend SAC. Les populations comptées pour les candidatures, les embauches, les promotions, les nominations intérimaires et l’effectif diffèrent. Il ne s’agit pas de taux de conversion, de réussite ou de promotion. Le tableau de bord ne fournit pas un ensemble complet de résultats comparables pour 2025–2026.'));
      table(panel,t('Published shares and counts for Black people','Parts et nombres publiés pour les personnes noires')+' · '+year,[
        t('Measure','Mesure'),t('Fiscal year','Exercice'),t('ISC Black count','Nombre de personnes noires à SAC'),
        t('ISC share (%)','Part à SAC (%)'),
        t('PSC public service total: Black count','Total de la fonction publique (CFP) : nombre de personnes noires'),
        t('PSC public service total: share (%)','Total de la fonction publique (CFP) : part (%)')
      ],measures.map(m=>{
        const [n1,s1,n2,s2]=sourceComparisons[year][m];
        return [measureTitle(m),year,fmt(n1,'count'),share(s1),fmt(n2,'count'),share(s2)];
      }),'appointments-psc-comparison-'+year);
      el('p',panel,t(
        'For 2024–25, this PSC dashboard counts 379 Black employees at ISC. The separate Treasury Board workforce table shows 380 on March 31, 2025. Keep the counts with their own sources.',
        'En 2024–2025, ce tableau de bord de la CFP compte 379 employés noirs à SAC. Le tableau distinct de l’effectif du Conseil du Trésor en compte 380 au 31 mars 2025. Utilisez chaque chiffre avec sa propre source.'));
    }
    sharing.addEventListener('click',()=>{mode=!mode;render();});
    select.addEventListener('change',render);
    render();
    links(host,d,['psc-ee']);
  }


  // Staffing activity (PSC) and employee survey answers (PSES) count different
  // populations and report on different periods. This view aligns the published
  // periods on one axis. It never converts one source into the other and never
  // estimates a missing period.
  function trends(d) {
    const host = target('trends');
    if (!host) return;
    const status = document.querySelector('[data-trends-status]');
    // These are survey fieldwork dates, not the 12-month reference windows in the questions.
    const cycles = new Map([
      ['2019', {
        source: 'GC-0034', pair: ['Q58', 'Q66'], condition: 'Q111A = 1', demcode: '2179',
        dataset: '2e4a1eb3-82ba-4a14-a5a3-f40bc11660bf', resource: '44fd0b25-c2e1-4089-a3f6-6acb94d92c8d',
        fieldwork: t('July 22 to September 6, 2019', 'du 22 juillet au 6 septembre 2019')
      }],
      ['2020', {
        source: 'GC-0043', pair: ['Q55', 'Q62'], condition: 'Q121A = 1', demcode: '2043',
        dataset: '4301f4bb-1daa-4b50-afab-d1193b5d2284', resource: '63f972a8-8bf2-4584-a735-e5d0c07a9eb6',
        fieldwork: t('November 30, 2020 to January 29, 2021', 'du 30 novembre 2020 au 29 janvier 2021')
      }],
      ['2022–23', {
        source: 'GC-0061', pair: ['Q57', 'Q64'], condition: 'EEDV_07 = 1', demcode: '9012',
        dataset: '9f9501f3-8188-4386-87ba-50730a979044', resource: '18a2505d-b486-4ec1-85ef-af1b69575af9',
        fieldwork: t('November 21, 2022 to February 5, 2023', 'du 21 novembre 2022 au 5 février 2023')
      }],
      ['2024', {
        source: 'GC-0077', pair: ['Q58', 'Q65'], condition: 'EEDV_19 = 1', demcode: '8515',
        dataset: '7f625e97-9d02-4c12-a756-1ddebb50e69f', resource: 'fa2dc381-0d55-44d8-8d1d-3fb2f7f2b9f8',
        fieldwork: t('October 28 to December 31, 2024', 'du 28 octobre au 31 décembre 2024')
      }],
    ]);
    const periods = [
      { label: '2019-2020', short: '19-20', survey: '2019' },
      { label: '2020-2021', short: '20-21', survey: '2020' },
      { label: '2021-2022', short: '21-22', fiscal: '2021-2022' },
      { label: '2022-2023', short: '22-23', fiscal: '2022-2023', survey: '2022–23' },
      { label: '2023-2024', short: '23-24', fiscal: '2023-2024' },
      { label: '2024-2025', short: '24-25', fiscal: '2024-2025', survey: '2024' }
    ];
    const staff = type => periods.map(period => {
      const row = period.fiscal ? d.psc.find(r => r.en === 'Black' && r.source === 'psc-ee' && r.typeEn === type && r.year === period.fiscal) : null;
      return { period, value: row && Number.isFinite(row.share) ? Math.round(row.share * 1000) / 10 : null };
    });
    function validateSurvey(rows) {
      if (!Array.isArray(rows)) throw Error('Missing survey data');
      const survey = new Map();
      for (const row of rows) {
        if (row?.group !== 'isc-black' || !cycles.has(row.year) ||
            (row.theme !== 'harassment' && row.theme !== 'discrimination')) continue;
        const cycle = cycles.get(row.year);
        const key = row.year + ':' + row.theme;
        if (survey.has(key) || row.q !== cycle.pair[row.theme === 'harassment' ? 0 : 1] ||
            row.sourceId !== cycle.source || row.condition !== cycle.condition || row.demcode !== cycle.demcode ||
            row.measure !== 'published-yes' || !validPercent(row.percent) || !count(row.n) || row.n === 0) {
          throw Error('Unexpected survey row');
        }
        survey.set(key, row.percent);
      }
      if (survey.size !== cycles.size * 2) throw Error('Incomplete survey data');
      return survey;
    }
    const survey = (values, theme) => periods.map(period => ({
      period, value: period.survey ? values.get(period.survey + ':' + theme) : null
    }));
    const ink = 'primary', accent = 'secondary';
    const redraws = [];
    function panel(parent, { title, series, max, note }) {
      const box = el('div', parent); box.className = 'isc-trend-panel';
      el('p', box, title).className = 'isc-trend-title';
      const plot = el('div', box); plot.className = 'isc-trend-plot';
      const legend = el('p', box); legend.className = 'isc-trend-legend';
      series.forEach(s => {
        const key = el('span', legend); key.className = 'isc-trend-key';
        const stroke = el('i', key);
        stroke.style.borderTopColor = 'var(--isc-trend-' + s.color + ')';
        stroke.style.borderTopStyle = s.dash ? 'dashed' : 'solid';
        if (s.dotsOnly) {
          stroke.style.width = '.45rem';
          stroke.style.borderRadius = '50%';
          stroke.style.borderTopWidth = '.45rem';
        }
        const points = s.points.filter(p => p.value !== null);
        el('span', key, s.name + (points.length ? ' · ' + number(points[points.length - 1].value) + ' %' : ''));
      });
      if (note) el('p', box, note).className = 'isc-trend-note';
      const draw = () => {
        plot.replaceChildren();
        const width = Math.max(250, Math.round(plot.clientWidth || 600));
        const small = width < 430;
        const height = small ? 164 : 182, left = small ? 26 : 32, right = small ? 17 : 20, top = 12, bottom = small ? 30 : 26;
        const innerW = width - left - right, innerH = height - top - bottom;
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
        svg.setAttribute('role', 'img');
        const described = series.map(s => s.name + ': ' + s.points.filter(p => p.value !== null)
          .map(p => p.period.label + ' ' + number(p.value) + ' %').join(', ')).join('. ');
        svg.setAttribute('aria-label', title + '. ' + described);
        const add = (tag, attrs) => { const n = document.createElementNS(ns, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); svg.append(n); return n; };
        const x = i => left + (periods.length === 1 ? innerW / 2 : i * innerW / (periods.length - 1));
        const y = v => top + innerH - (v / max) * innerH;
        const steps = max % 5 === 0 && max / 5 <= 5 ? max / 5 : 4;
        for (let t = 0; t <= steps; t++) {
          const v = max * t / steps;
          add('line', { x1: left, x2: width - right, y1: y(v), y2: y(v), 'stroke-width': 1 }).style.stroke = 'var(--isc-trend-grid)';
          add('text', { x: left - 4, y: y(v) + 3, 'text-anchor': 'end', 'font-size': small ? 8 : 10 }).style.fill = 'var(--isc-trend-axis)';
          svg.lastElementChild.textContent = number(v) + (t === steps ? ' %' : '');
        }
        periods.forEach((period, i) => {
          add('text', { x: x(i), y: height - 7, 'text-anchor': 'middle', 'font-size': small ? 8 : 10 }).style.fill = 'var(--isc-trend-axis)';
          svg.lastElementChild.textContent = small ? period.short : period.label;
        });
        series.forEach(s => {
          const pts = s.points.map((p, i) => p.value === null ? null : [x(i), y(p.value)]).filter(Boolean);
          if (!s.dotsOnly && pts.length > 1) {
            add('path', { d: pts.map((pt, k) => (k ? 'L' : 'M') + pt[0] + ' ' + pt[1]).join(' '), fill: 'none', 'stroke-width': 2, 'stroke-dasharray': s.dash ? '6 4' : 'none', 'stroke-linejoin': 'round' }).style.stroke = 'var(--isc-trend-' + s.color + ')';
          }
          s.points.forEach((p, i) => {
            if (p.value === null) return;
            add('circle', { cx: x(i), cy: y(p.value), r: 3.2 }).style.fill = 'var(--isc-trend-' + s.color + ')';
          });
        });
        plot.append(svg);
      };
      draw();
      redraws.push(draw);
    }
    const build = rows => {
      host.replaceChildren();
      const pairs = [
        { id: 'access',
          caption: t('Access to jobs and reported discrimination','Accès aux emplois et discrimination déclarée'),
          staff: [
            { points: staff('Applicants'), name: t('Applicants','Personnes candidates'), color: ink },
            { points: staff('Hires'), name: t('Hires','Embauches'), color: accent, dash: true }
          ],
          survey: { points: survey(rows, 'discrimination'), name: t('Discrimination','Discrimination') } },
        { id: 'progression',
          caption: t('Advancement and reported harassment','Avancement et harcèlement déclaré'),
          staff: [
            { points: staff('Promotions'), name: t('Promotions','Promotions'), color: ink },
            { points: staff('Acting appointments'), name: t('Acting appointments','Nominations intérimaires'), color: accent, dash: true }
          ],
          survey: { points: survey(rows, 'harassment'), name: t('Harassment','Harcèlement') } }
      ];
      for (const pair of pairs) {
        const figure = el('figure', host); figure.className = 'isc-trend-figure'; figure.dataset.trendPair = pair.id;
        el('figcaption', figure, pair.caption);
        const panels = el('div', figure); panels.className = 'isc-trend-panels';
        panel(panels, {
          title: t('Black share of ISC staffing activity, by fiscal year (PSC, %)','Part de personnes noires dans les activités de dotation à SAC, par exercice (CFP, %)'),
          max: pair.id === 'access' ? 20 : 10,
          series: pair.staff,
          note: t('One source, one definition, so these points are joined across the fiscal years the dashboard publishes.','Une seule source et une seule définition : les points sont reliés pour les exercices publiés par le tableau de bord.')
        });
        panel(panels, {
          title: t('Black ISC respondents reporting this experience, by survey cycle (PSES, %)','Répondants noirs de SAC ayant déclaré cette expérience, par cycle de sondage (SAFF, %)'),
          max: 25,
          series: [{ name: pair.survey.name, points: pair.survey.points, color: accent, dotsOnly: true }],
          note: t('Each dot is a published survey cycle. Respondents were asked about the previous 12 months, not a fiscal year.',
                  'Chaque point correspond à un cycle du sondage. Les questions portaient sur les 12 mois précédents, et non sur un exercice.') +
                (pair.id === 'progression' ? t(' The definition of harassment changed in 2024.', ' La définition du harcèlement a changé en 2024.') : '')
        });
      }
      el('p', host, t('The survey ran during two of the four staffing years shown. The sources cover different time windows and do not link individuals across the two datasets.', 'Le sondage a eu lieu pendant deux des quatre exercices de dotation présentés. Les périodes de référence diffèrent, et les données ne permettent pas de relier les réponses aux dossiers de dotation.')).className = 'isc-trend-caption';
      el('p', host, t('Survey collection dates: ', 'Dates de collecte du sondage : ') +
        [...cycles.values()].map(cycle => cycle.fieldwork).join(' · ')).className = 'isc-trend-caption';
      table(host, t('Published values behind both figures','Valeurs publiées derrière les deux figures'), [
        t('Fiscal year','Exercice'),
        t('Applicants (%)','Personnes candidates (%)'),
        t('Hires (%)','Embauches (%)'),
        t('Promotions (%)','Promotions (%)'),
        t('Acting appointments (%)','Nominations intérimaires (%)'),
        t('Discrimination reported (%)','Discrimination déclarée (%)'),
        t('Harassment reported (%)','Harcèlement déclaré (%)')
      ], periods.map((period, i) => [period.label,
        fmt(staff('Applicants')[i].value), fmt(staff('Hires')[i].value), fmt(staff('Promotions')[i].value),
        fmt(staff('Acting appointments')[i].value), fmt(survey(rows,'discrimination')[i].value), fmt(survey(rows,'harassment')[i].value)
      ]), 'trends');
      // This table is an exact-value companion to two charts of different sources.
      // The shared chart builder would treat each column as one series, so the table
      // opts out and stays a table.
      const companion = host.querySelector('table');
      if (companion) companion.setAttribute('data-no-visual', '');
      links(host, d, ['psc-ee']);
      const surveySources = el('p', host, t('Public Service Employee Survey data: ', 'Données du Sondage auprès des fonctionnaires fédéraux : '));
      const portal = fr ? 'https://ouvert.canada.ca/data/fr/dataset/' : 'https://open.canada.ca/data/en/dataset/';
      for (const [year, cycle] of cycles) {
        if (year !== '2019') surveySources.append(document.createTextNode(' · '));
        el('a', surveySources, year).href = portal + cycle.dataset + '/resource/' + cycle.resource;
      }
      if (status) status.textContent = '';
    };
    if (status) status.textContent = t('Loading the published series.','Chargement des séries publiées.');
    fetch(new URL('../data/isc-black-matched-comparisons.json', script.src), { credentials: 'same-origin' })
      .then(r => { if (!r.ok) throw Error('Comparison data did not load'); return r.json(); })
      .then(rows => {
        build(validateSurvey(rows));
        if (typeof ResizeObserver === 'function') {
          let frame = 0;
          new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => redraws.forEach(draw => draw())); }).observe(host);
        }
      })
      .catch(() => {
        if (status) status.textContent = t('The staffing and survey series could not load. The published tables on this page still show each source separately.','Les séries sur la dotation et le sondage n’ont pas pu se charger. Les tableaux publiés sur cette page présentent chaque source séparément.');
      });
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
        el('small',mark,t('Rounded response count: ','Nombre de réponses arrondi : ')+integer(row?.[16]));
      }
      limit(exp,t('The bars use the same 0 to 100% scale for the same question. They show survey responses, not the whole workforce.','Les barres utilisent la même échelle de 0 à 100 % pour la même question. Elles représentent les réponses au sondage, pas l’ensemble de l’effectif.'));
      const evidence = source(exp,'#experience',t('See the survey question and response counts','Voir la question et le nombre de réponses'));
      evidence.addEventListener('click', event => {
        if(!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) selectDiscriminationQuestion();
      });
      const branch=card(t('Public Service Employee Survey, 2024','Sondage auprès des fonctionnaires fédéraux, 2024'),
        t('Compare published results by ISC branch','Comparer les résultats publiés par secteur de SAC'));
      limit(branch,t('Some branch results are not published. Check how many people answered before comparing branches. Avoid ranking branches when few people answered.','Certains résultats par secteur ne sont pas publiés. Vérifiez combien de personnes ont répondu avant de comparer les secteurs. Évitez de classer les secteurs lorsque peu de personnes ont répondu.'));
      source(branch,'#branches',t('See ISC results by branch','Voir les résultats par secteur à SAC'));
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
    branches(d);staffingSurvey(d);appointments(d);trends(d);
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
