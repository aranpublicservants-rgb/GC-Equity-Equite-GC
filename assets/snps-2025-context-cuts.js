/* Published cells only. Group and employer labels remain exactly as supplied by PSC. */
(() => {
 'use strict';
 const script = document.currentScript;
 const dataURL = new URL('snps-2025-context-cuts.json', script.src);
 const nodes = [...document.querySelectorAll('details[data-snps-context]')];
 const fr = () => document.documentElement.lang.toLowerCase().startsWith('fr');
 const t = (en, f) => fr() ? f : en;
 const labels = {
  STA_14A: ['Experienced staffing bias or barriers', 'Préjugés ou obstacles vécus en dotation'],
  STA_13: ['Staffing processes reduce bias and barriers', 'Processus de dotation réduisant les préjugés et les obstacles'],
  STA_01E: ['Fairness of selecting a person for a position', 'Équité de la sélection pour un poste'],
  STA_01F: ['Fairness of non-advertised appointments', 'Équité des nominations non annoncées'],
  STA_12A: ['Requested assessment accommodation', 'Demande de mesures d’adaptation en matière d’évaluation'],
  STA_12B: ['Assessment accommodation provided', 'Mesures d’adaptation en matière d’évaluation fournies'],
  STA_12D: ['Satisfied with assessment accommodation', 'Satisfaction à l’égard des mesures d’adaptation en matière d’évaluation'],
  STA_12E: ['Needed accommodation but did not request it', 'Mesures d’adaptation nécessaires mais non demandées']
 };
 const el = (tag, text) => {const n = document.createElement(tag);if (text !== undefined) n.textContent = text;return n;};
 let data;
 for (const panel of nodes) {
  const kind = panel.dataset.snpsContext;
  const output = panel.querySelector('[data-snps-output]');
  const overview = panel.querySelector('summary');
  const status = el('p');
  status.setAttribute('role','status');
  output.append(status);
  let model, org = 'Federal Public Service', question = 'STA_14A', group = '';
  function render() {
   overview.textContent = t('Explore published 2025 survey responses', 'Explorer les réponses publiées au sondage de 2025');
   if (!model) return;
   const focus = document.activeElement?.dataset.snpsControl;
   output.replaceChildren(status);
   status.textContent = '';
   const scope = model.cuts[kind].organizations;
   const rows = (scope[org].questions[question] || []).map(r=>[...model.groups[r[0]],...model.responses[r[1]],r[2],r[3]]);
   const lang = fr() ? 1 : 0;
   const fields = el('div');
   fields.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:.75rem;margin-block:.75rem;min-width:0';
   function field(key, title, values, value, update) {
    const label = el('label', title);
    const select = el('select');
    select.style.cssText = 'display:block;width:100%;min-width:0;max-width:100%;min-height:44px;margin-top:.25rem';
    select.dataset.snpsControl = key;
    select.append(...values.map(([v, name]) => new Option(name, v)));
    select.value = value;
    select.addEventListener('change', () => {update(select.value);render();});
    label.append(select);
    fields.append(label);
   }
   const sorted = Object.entries(scope).filter(([k]) => k !== 'Federal Public Service');
   const orgLabel = ([en, a]) => (fr() ? a.fr : en);
   sorted.sort((a,b) => orgLabel(a).localeCompare(orgLabel(b), fr() ? 'fr-CA' : 'en-CA'));
   field('org', t('Department or agency', 'Ministère ou organisme'), [['Federal Public Service',t('Federal public service (published total)', 'Fonction publique fédérale (total publié)')], ...sorted.map(e => [e[0],orgLabel(e)])], org, v=>{org=v;group='';});
   field('question', t('Survey question', 'Question du sondage'), Object.keys(model.questions).map(q => [q,labels[q][lang]]), question, v=>{question=v;group='';});
   const groups = [...new Map(rows.map(r => [r[0],r[lang]])).entries()].sort((a,b)=>a[1].localeCompare(b[1],fr()?'fr-CA':'en-CA'));
   field('group',t('Published group', 'Groupe publié'),[['',t('All published groups','Tous les groupes publiés')], ...groups],group,v=>{group=v;});
   output.append(fields, el('p', model.questions[question][lang]));
   const shown = group ? rows.filter(r => r[0] === group) : rows;
   if (shown.length) {
    const wrap = el('div');
    wrap.style.cssText = 'overflow-x:auto;max-width:100%;min-width:0';
    wrap.setAttribute('role','region');
    wrap.setAttribute('aria-label',t('Survey response table', 'Tableau des réponses au sondage'));
    wrap.tabIndex = 0;
    const table = el('table');
    table.style.cssText = 'min-width:29rem;width:100%';
    table.createCaption().textContent = t('2025 published survey responses', 'Réponses publiées au sondage de 2025');
    const head = table.createTHead().insertRow();
    for (const text of [t('Group','Groupe'),t('Response','Réponse'),t('Weighted share (0 to 1)','Part pondérée (de 0 à 1)'),t('Published weighted total','Total pondéré publié')]) {
     const th=el('th',text);th.scope='col';head.append(th);
    }
    const body=table.createTBody();
    for (const r of shown) {
     const tr=body.insertRow();
     for (const [i,value] of [r[lang],r[2+lang],r[4],r[5]].entries()) {
      const cell=el(i===0?'th':'td',value.trim() ? value : t('Not published','Non publié'));
      if(i===0)cell.scope='row';tr.append(cell);
     }
    }
    wrap.append(table);
    output.append(wrap);
   } else status.textContent=t('The source publishes no rows for that selection.','La source ne publie aucune ligne pour cette sélection.');
   if (focus) output.querySelector('[data-snps-control="'+focus+'"]')?.focus({preventScroll:true});
  }
  async function load() {
   if (!panel.open || model) return;
   status.textContent=t('Loading published survey responses…','Chargement des réponses publiées au sondage…');
   try {
    data ||= fetch(dataURL).then(r=>{if(!r.ok)throw Error('data');return r.json();}).catch(error=>{data=undefined;throw error;});
    model=await data;
    render();
   } catch {
    status.textContent=t('Could not load the on-page table. The original file remains available below.','Impossible de charger le tableau. Le fichier original demeure accessible ci-dessous.');
   }
  }
  panel.addEventListener('toggle',load);
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
  load();
 }
})();
