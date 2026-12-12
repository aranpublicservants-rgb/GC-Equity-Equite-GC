/* Progressive selector for the original GC-0306 group tables only. */
(() => {
  'use strict';
  const section = document.getElementById('psc-acting-appointments');
  if (!section) return;
  const groups = ['en', 'fr'].map(lang => {
    const panel = section.querySelector(':scope > div.gce-acting-' + lang);
    if (!panel) return null;
    const items = [...panel.querySelectorAll(':scope > details')];
    const names = items.map(item => item.querySelector(':scope > summary')?.textContent.trim());
    if (items.length !== 8 || names.some(name => !name) ||
        items.some(item => item.querySelectorAll('tbody > tr').length !== 10)) return null;
    const label = document.createElement('label');
    label.className = 'gce-acting-group-picker';
    label.textContent = lang === 'fr' ? 'Afficher les résultats pour' : 'Show results for';
    const select = document.createElement('select');
    names.forEach((name, i) => select.add(new Option(name, String(i))));
    label.append(select);
    return { items, label, select };
  });
  if (groups.some(group => !group)) return;
  let selected = 0;
  function show() {
    groups.forEach(({items, label, select}) => {
      label.hidden = false;
      select.selectedIndex = selected;
      items.forEach((item, i) => { item.hidden = i !== selected; item.open = i === selected; });
    });
  }
  groups.forEach(({items, label, select}) => {
    items[0].before(label);
    select.addEventListener('change', () => { selected = select.selectedIndex; show(); });
  });
  window.addEventListener('beforeprint', () => {
    groups.forEach(({items, label}) => {
      label.hidden = true;
      items.forEach(item => { item.hidden = false; item.open = true; });
    });
  });
  window.addEventListener('afterprint', show);
  show();
})();
