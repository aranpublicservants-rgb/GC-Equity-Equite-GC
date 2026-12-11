(() => {
  'use strict';
  const node = document.getElementById('service-roles-data');
  const root = document.getElementById('service-roles-body');
  if (!node || !root) return;
  const fr = document.documentElement.lang.startsWith('fr'), li = fr ? 1 : 0;
  const L = (en, french) => fr ? french : en;
  const title = document.getElementById('service-roles-title');
  const csvName = 'pses-2024-gc-0072-public-service-roles.csv';
  const publishedSource = 'https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-6-sous-ensemble-6.csv';
  const el = (tag, parent, label = '') => {
    const v = document.createElement(tag);
    v.textContent = label;
    if (parent) parent.append(v);
    return v;
  };
  function sourceLink(target, href, words, download = false) {
    const a = el('a', target, words);
    a.href = href;
    if (download) a.download = '';
    return a;
  }
  const {orgs, questions, groups, rows} = JSON.parse(node.textContent);
  const index = new Map(rows.map(r => [r.slice(0, 3).join('|'), r.slice(3)]));
  const clean = n => Number.isInteger(n) && n >= 0 && n <= 100;
  const labels = {
    Q24: L('Feeling safe speaking about racism', 'Sentiment de pouvoir parler du racisme en sécurité'),
    Q42: L('Feeling able to start formal recourse', 'Sentiment de pouvoir amorcer un recours officiel'),
    Q50: L('Comfort raising racism concerns with someone in authority', 'Aisance à faire part de préoccupations liées au racisme à une personne en situation d’autorité')
  };
  title.textContent = L('Providing services to the public and speaking up at work', 'Services au public et prise de parole au travail');
  el('p', root, L(
    'Compare 2024 survey responses from people who said they provide services to the public with responses from people who said they do not. Choose the federal public service as a whole or one of 70 organizations.',
    'Comparez les réponses au sondage de 2024 des personnes qui ont indiqué fournir des services au public avec celles des personnes qui ont indiqué ne pas en fournir. Choisissez l’ensemble de la fonction publique fédérale ou l’un des 70 organismes.'
  ));
  el('p', root, L(
    'These are perceptions, not counts of complaints, reprisals or services delivered. The comparison does not show that providing services caused a difference. Percentages show agreement; the number of responses is published rounded.',
    'Il s’agit de perceptions, et non de décomptes de plaintes, de représailles ou de services fournis. La comparaison ne montre pas que la prestation de services a causé un écart. Les pourcentages indiquent la proportion des répondants qui sont d’accord; le nombre de réponses publié est arrondi.'
  ));
  const style = el('style', root);
  style.textContent = `#service-roles-body .q107-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
#service-roles-body .q107-controls select{display:block;max-width:100%;width:100%;min-height:2.75rem}
#service-roles-body :is(select,button,div[tabindex]):focus-visible{outline:2px solid currentColor;outline-offset:2px}
#service-roles-body table{width:100%;min-width:0;table-layout:fixed;overflow-wrap:anywhere}
#service-roles-body th:first-child{width:45%}
#service-roles-body table :is(th,td){padding:.45rem .4rem;border-bottom:1px solid var(--gce-page-line,#c9d8e6)}
#service-roles-body .q107-track{display:block;height:.4rem;width:100%;margin-top:.3rem;background:rgba(128,128,128,.16);border-radius:.3rem}
#service-roles-body .q107-track span{display:block;height:100%;background:#2D6099;border-radius:.3rem}
html.dark #service-roles-body .q107-track span{background:#7fb0e0}
@media(max-width:640px){#service-roles-body .q107-controls{grid-template-columns:minmax(0,1fr)}}
@media(forced-colors:active){#service-roles-body .q107-track{outline:1px solid CanvasText}#service-roles-body .q107-track span{background:CanvasText}}`;
  const controls = el('div', root);
  controls.className = 'q107-controls';
  const select = (id, label) => {
    const wrap = el('label', controls, label);
    const box = el('select', wrap);
    box.id = id;
    return box;
  };
  const org = select('q107-org', L('Organization', 'Organisme'));
  const question = select('q107-question', L('Survey question', 'Question du sondage'));
  const on = id => id === '00' ? L('Federal public service', 'Fonction publique fédérale') : orgs[id][li];
  for (const id of ['00', ...Object.keys(orgs).filter(x => x !== '00').sort((a,b) => on(a).localeCompare(on(b), fr ? 'fr-CA' : 'en-CA'))]) el('option', org, on(id)).value = id;
  for (const q of Object.keys(labels)) el('option', question, labels[q]).value = q;
  const url = new URL(location.href);
  if (Object.hasOwn(orgs, url.searchParams.get('q107Org'))) org.value = url.searchParams.get('q107Org');
  if (Object.hasOwn(labels, url.searchParams.get('q107Question'))) question.value = url.searchParams.get('q107Question');
  const wording = el('p', root);
  wording.id = 'q107-wording';
  wording.setAttribute('aria-live','polite');
  const region = el('div',root);
  region.className = 'scroll'; region.tabIndex = 0;
  region.setAttribute('role','region');
  region.setAttribute('aria-labelledby','q107-caption');
  const table = el('table',region);
  table.setAttribute('data-no-visual',''); table.setAttribute('data-gce-local','opt-out');
  const caption = el('caption',table); caption.id = 'q107-caption';
  const th = el('tr',el('thead',table));
  for (const s of [L('Service role', 'Rôle de prestation de services'),L('Agreement', 'Accord'),L('Rounded responses', 'Réponses (nombre arrondi)')]) el('th',th,s).scope='col';
  const tbody = el('tbody',table);
  const button = el('button',el('p',root),L('Download this comparison (CSV)','Télécharger cette comparaison (CSV)'));
  button.type='button';
  button.className='gcw-btn';
  const full = el('p',root);
  sourceLink(full,'../data/'+csvName,L('Download all 2024 results shown here (bilingual CSV)','Télécharger tous les résultats de 2024 présentés ici (CSV bilingue)'),true);
  const cite = el('p',root,L('Treasury Board of Canada Secretariat source: ','Source du Secrétariat du Conseil du Trésor du Canada : '));
  sourceLink(cite,publishedSource,L('Original 2024 survey data, Subset 6 (bilingual CSV)','Données originales du sondage de 2024, sous-ensemble 6 (CSV bilingue)'));
  cite.append(' · ');
  sourceLink(cite,L('https://www.canada.ca/en/treasury-board-secretariat/services/innovation/public-service-employee-survey/2024-25/2024-25-public-service-employee-survey.html','https://www.canada.ca/fr/secretariat-conseil-tresor/services/innovation/sondage-fonctionnaires-federaux/2024-25/sondage-aupres-fonctionnaires-federaux-2024-25.html'),L('2024 survey documentation','Documentation du sondage de 2024'));
  cite.append(' (GC-0072).');
  const fmt = new Intl.NumberFormat(fr ? 'fr-CA' : 'en-CA');
  const missing = L('Not published','Non publié');
  const get = (g) => index.get([org.value,question.value,g].join('|')) || ['', ''];
  function render(update) {
    caption.textContent = L('2024 survey: ','Sondage de 2024 : ')+on(org.value);
    wording.textContent = questions[question.value][li];
    tbody.replaceChildren();
    for (const g of Object.keys(groups)) {
      const [pct,n] = get(g);
      const tr = el('tr',tbody);
      el('th',tr,groups[g][li]).scope='row';
      const agree = el('td',tr,pct === '' ? missing : pct+L('%',' %'));
      if (pct !== '' && clean(Number(pct))) {
        const track = el('span',agree);
        track.className='q107-track';track.setAttribute('aria-hidden','true');
        el('span',track).style.width=Number(pct)+'%';
      }
      el('td',tr,n === '' ? missing : fmt.format(Number(n)));
    }
    if (update) {
      const u = new URL(location.href);
      u.searchParams.set('q107Org',org.value); u.searchParams.set('q107Question',question.value);
      history.replaceState(null,'',u);
    }
  }
  org.addEventListener('change',()=>render(true));question.addEventListener('change',()=>render(true));
  render(false);
  button.addEventListener('click',()=>{
    const columns=['source_id','survey_year','level1_id','organization_en','organization_fr','question_code','question_en','question_fr','service_role_code','demcode','service_role_en','service_role_fr','published_agreement_percent','published_rounded_response_count','publisher_status','publisher_source_url'];
    const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
    const selected = Object.keys(groups).map(g=>{
      const [pct,n]=get(g);
      return ['GC-0072','2024',org.value,...orgs[org.value],question.value,...questions[question.value],g==='1906'?'Q107 = 1':'Q107 = 2',g,...groups[g],pct,n,pct === '' ? 'not published' : 'published',publishedSource];
    });
    const body=[columns,...selected].map(r=>r.map(quote).join(',')).join('\r\n');
    const u=URL.createObjectURL(new Blob(['\ufeff',body],{type:'text/csv;charset=utf-8'}));
    const a=el('a',root);a.href=u;a.download='pses-2024-gc-0072-q107-'+org.value+'-'+question.value.toLowerCase()+'.csv';a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(u),1000);
  });
})();
