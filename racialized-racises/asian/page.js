(() => {
  'use strict';
  const root = document.getElementById('organization-filter');
  const template = document.getElementById('department-data');
  if (!root || !template) return;
  const records = JSON.parse(template.content.textContent);
  const fr = document.documentElement.lang.startsWith('fr');
  const t = (en, french) => fr ? french : en;
  const picker = document.getElementById('department-select');
  const output = document.getElementById('department-output');
  const button = document.getElementById('download-current');
  const languageLink = document.querySelector('.asian-language');
  const alternate = languageLink?.href;
  const headers = [
    t('Group','Groupe'),t('Yes (%)','Oui (%)'),t('No (%)','Non (%)'),
    t('Don’t know (%)','Ne sait pas (%)'),t('Weighted base','Base pondérée')
  ];
  const organizations = [...new Map(records.map(r => [r[0], r[fr ? 1 : 0]]))];
  organizations.sort((a,b) => a[1].localeCompare(b[1], fr ? 'fr-CA' : 'en-CA'));
  for (const [id, label] of organizations) picker.add(new Option(label, id));
  function el(tag, parent, label) {
    const node = document.createElement(tag);
    if (label !== undefined) node.textContent = label;
    if (parent) parent.append(node);
    return node;
  }
  function filtered() { return records.filter(r => r[0] === picker.value); }
  function syncLanguageLink() {
    if (!alternate) return;
    const target = new URL(alternate);
    if (picker.value) {
      target.searchParams.set('organization', picker.value);
      target.hash = '#department-results';
    } else {
      const currentHash = location.hash;
      if (currentHash) {
        try {
          // The English and French pages use the same section IDs.
          if (document.getElementById(decodeURIComponent(currentHash.slice(1)))) {
            target.hash = currentHash;
          }
        } catch { /* A malformed fragment is not a section target. */ }
      }
    }
    languageLink.href = target.href;
  }
  function draw() {
    syncLanguageLink();
    output.replaceChildren();
    const current = filtered();
    button.hidden = !current.length;
    if (!current.length) return;
    const title = picker.selectedOptions[0].textContent;
    const wrap = el('div',output);
    wrap.className = 'asian-scroll';
    wrap.tabIndex = 0;
    wrap.setAttribute('role','region');
    wrap.setAttribute('aria-label',title);
    const table = el('table',wrap);
    el('caption',table,title);
    const head = el('tr',el('thead',table));
    for (const h of headers) el('th',head,h).scope = 'col';
    const body = el('tbody',table);
    for (const r of current) {
      const row = el('tr',body);
      el('th',row,r[fr ? 3 : 2]).scope = 'row';
      for (const v of r.slice(4,7)) el('td',row,(fr ? v.replace('.',',')+' %' : v+'%'));
      el('td',row,r[7].toLocaleString(fr ? 'fr-CA' : 'en-CA'));
    }
  }
  function cell(value) { return '"'+String(value).replaceAll('"','""')+'"'; }
  button.addEventListener('click', () => {
    const selected = filtered();
    if (!selected.length) return;
    const rows = [
      [t('Organization','Organisation'),...headers],
      ...selected.map(r => [r[fr ? 1 : 0],r[fr ? 3 : 2],...r.slice(4)])
    ];
    const url = URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row => row.map(cell).join(',')).join('\r\n')+'\r\n'], {type:'text/csv;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = t('staffing-barriers-selected-organization.csv','obstacles-dotation-organisme-choisi.csv');
    a.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  });
  picker.addEventListener('change',draw);
  const requested = new URL(location.href).searchParams.get('organization');
  if (organizations.some(([id]) => id === requested)) {
    picker.value = requested;
    draw();
  } else {
    syncLanguageLink();
  }
  window.addEventListener('hashchange', syncLanguageLink);
  root.hidden = false;
})();
