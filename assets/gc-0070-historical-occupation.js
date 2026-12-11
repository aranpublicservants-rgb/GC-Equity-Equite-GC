(() => {
  'use strict';
  const root = document.getElementById('gc0070-reader'), node = document.getElementById('gc0070-data');
  if (!root || !node) return;
  const d = JSON.parse(node.textContent), fr = document.documentElement.lang.startsWith('fr');
  const L = (en, french) => fr ? french : en;
  const el = (tag, parent, text = '') => {const x=document.createElement(tag);x.textContent=text;parent.append(x);return x;};
  const link = (p, url, text, down=false) => {const a=el('a',p,text);a.href=url;if(down)a.download='';return a;};
  const source='https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-4-sous-ensemble-4_hist.csv';
  const localFile='pses-gc-0070-historical-occupation.csv';
  const labels={
    Q42:L('Feeling able to start formal recourse','Sentiment de pouvoir amorcer un recours officiel'),
    Q58:L('Experienced harassment at work','Harcèlement vécu au travail'),
    Q65:L('Experienced discrimination at work','Discrimination vécue au travail')
  };
  const cycles={'2019':'2019','2020':'2020','2022':L('2022–23','2022–2023')};
  const supporting={
    '2019':'../data/open-canada-2026-11/pses-supporting-documentation/pses2019-supporting-documentation.xlsx',
    '2020':'../data/open-canada-2026-11/pses-supporting-documentation/pses2020-supporting-documentation.xlsx',
    '2022':'../data/ee-reports/pses2022-23-supporting-documentation.xlsx'
  };
  document.getElementById('gc0070-title').textContent=L('Historical workplace results by occupational group','Résultats historiques sur le milieu de travail selon le groupe professionnel');
  el('p',root,L('Read federal public service results for one survey cycle and one question. The survey publisher’s occupational group codes identify groups, not ranks. The 2024 results are in the separate comparison above.','Consultez les résultats pour la fonction publique fédérale pour un cycle et une question. Les codes de groupes professionnels de l’éditeur désignent des groupes, et non des rangs. Les résultats de 2024 figurent dans la comparaison distincte ci-dessus.'));
  el('p',root,L('The published rounded response count is not the number of incidents or the exact denominator. A published 0% is different from a result that was not published. Occupations and respondent groups may change between surveys. The table does not calculate changes across cycles.','Le nombre de réponses publié et arrondi ne correspond ni au nombre d’incidents ni au dénominateur exact. Un résultat publié de 0 % diffère d’un résultat non publié. Les groupes professionnels et les groupes de répondants peuvent changer d’un sondage à l’autre. Le tableau ne calcule pas de variations entre les cycles.'));
  el('p',root,L('Some groups are not shown because their English and French labels differ across the available source files. Their records remain in the original source.','Certains groupes ne sont pas affichés parce que leurs libellés français et anglais diffèrent selon les fichiers sources disponibles. Leurs données restent dans la source originale.'));
  el('style',root,`#gc0070-reader .gc0070-filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
#gc0070-reader .gc0070-filters select{display:block;width:100%;max-width:100%;min-height:2.75rem}
#gc0070-reader :is(select,button,[role=region]):focus-visible{outline:2px solid currentColor;outline-offset:2px}
#gc0070-reader table{width:100%;min-width:0;table-layout:fixed;overflow-wrap:anywhere}
#gc0070-reader table :is(th,td){padding:.4rem .35rem;border-bottom:1px solid var(--gce-page-line,#c9d8e6)}
#gc0070-reader th:first-child{width:40%}
@media(max-width:640px){#gc0070-reader .gc0070-filters{grid-template-columns:minmax(0,1fr)}}`);
  const form=el('div',root);form.className='gc0070-filters';
  const selector=(id,name,options)=>{
    const label=el('label',form,name),s=el('select',label);s.id=id;
    for(const [key,text] of Object.entries(options))el('option',s,text).value=key;
    return s;
  };
  const cycle=selector('gc0070-cycle',L('Survey cycle','Cycle du sondage'),cycles);
  const question=selector('gc0070-question',L('Survey question','Question du sondage'),labels);
  const initial=new URL(location.href);
  cycle.value=Object.hasOwn(cycles,initial.searchParams.get('occHistoryCycle'))?initial.searchParams.get('occHistoryCycle'):'2022';
  question.value=Object.hasOwn(labels,initial.searchParams.get('occHistoryQuestion'))?initial.searchParams.get('occHistoryQuestion'):'Q58';
  const wording=el('p',root);wording.id='gc0070-wording';wording.setAttribute('aria-live','polite');
  const reg=el('div',root);reg.className='scroll';reg.tabIndex=0;reg.setAttribute('role','region');reg.setAttribute('aria-labelledby','gc0070-caption');reg.style.maxHeight='29rem';reg.style.overflow='auto';
  const t=el('table',reg);t.setAttribute('data-no-visual','');t.setAttribute('data-gce-local','opt-out');
  const caption=el('caption',t);caption.id='gc0070-caption';
  const th=el('tr',el('thead',t));
  el('th',th,L('Occupational group code','Code du groupe professionnel')).scope='col';
  const col=el('th',th);col.scope='col';
  el('th',th,L('Rounded responses','Réponses (nombre arrondi)')).scope='col';
  const body=el('tbody',t);
  const download=el('button',el('p',root),L('Download this table (CSV)','Télécharger ce tableau (CSV)'));
  download.type='button';download.className='gcw-btn';
  const files=el('p',root);
  link(files,'../data/'+localFile,L('Download all historical results shown here (bilingual CSV)','Télécharger tous les résultats historiques présentés ici (CSV bilingue)'),true);
  const primary=el('p',root,L('Treasury Board of Canada Secretariat sources: ','Sources du Secrétariat du Conseil du Trésor du Canada : '));
  link(primary,source,L('Historical occupational source (bilingual CSV)','Source historique sur les groupes professionnels (CSV bilingue)'));
  primary.append(' · ');
  const docs=link(primary,'',L('Original survey documentation (bilingual XLSX)','Documentation originale du sondage (XLSX bilingue)'));
  const fmt=new Intl.NumberFormat(fr?'fr-CA':'en-CA');
  const rows=()=>d.rows.filter(r=>r[0]===cycle.value&&r[1]===question.value);
  function render(remember){
    const y=cycle.value,q=question.value,current=d.questions[y][q];docs.href=supporting[y];
    wording.textContent=current[fr?2:1];caption.textContent=cycles[y]+L(' federal public service: ',' fonction publique fédérale : ')+labels[q];
    col.textContent=q==='Q42'?L('Agreed','D’accord'):L('Answered yes','Ont répondu oui');
    body.replaceChildren();
    for(const r of rows()){
      const [, , , , , en, french, value, n]=r;
      const tr=el('tr',body);el('th',tr,fr?french:en).scope='row';
      el('td',tr,value===''?L('Not published','Non publié'):value+L('%',' %'));
      el('td',tr,n===''?L('Not published','Non publié'):fmt.format(Number(n)));
    }
    if(remember){const u=new URL(location.href);u.searchParams.set('occHistoryCycle',y);u.searchParams.set('occHistoryQuestion',q);history.replaceState(null,'',u);}
  }
  cycle.addEventListener('change',()=>render(true));question.addEventListener('change',()=>render(true));render(false);
  download.addEventListener('click',()=>{
    const q=question.value,y=cycle.value;
    const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
    const data=rows().map(([a,b,g,g0,c,e,f,v,n])=>['GC-0070',a==='2022'?'2022-23':a,a,b,...d.questions[a][b],g,g0,c,e,f,b==='Q42'?'AGREE':'ANSWER1',v,n,v===''?'not published':'published',source]);
    const href=URL.createObjectURL(new Blob(['\ufeff',[d.cols,...data].map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const a=el('a',root);a.href=href;a.download='pses-gc-0070-'+y+'-'+q.toLowerCase()+'.csv';a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000);
  });
})();
