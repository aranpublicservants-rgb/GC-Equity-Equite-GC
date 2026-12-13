'use strict';
(() => {
  const root = document.getElementById('dta-pses2024-racial-group-detail');
  if (!root) return;
  const quote = value => '"' + String(value).replaceAll('"', '""') + '"';
  const csvLine = cells => cells.map(quote).join(',');
  const queryKey = 'dta-racial-question';
  const valid = new Set(['Q84', 'Q85', 'Q86', 'Q87', 'Q88']);
  const localized = [];
  const apply = value => {
    if (!valid.has(value)) return;
    for (const {select, panels} of localized) {
      select.value = value;
      for (const panel of panels) panel.hidden = panel.dataset.dtaRacialPanel !== value;
    }
  };
  const applyBookmark = () => {
    const values = new URL(location.href).searchParams.getAll(queryKey);
    apply(values.length === 1 && valid.has(values[0]) ? values[0] : 'Q84');
  };
  for (const locale of root.querySelectorAll('[data-dta-racial-locale]')) {
    const control = locale.querySelector('[data-dta-racial-control]');
    const select = locale.querySelector('[data-dta-racial-select]');
    const button = locale.querySelector('[data-dta-racial-download]');
    const all = locale.querySelector('[data-dta-racial-csv-header]');
    const panels = [...locale.querySelectorAll('[data-dta-racial-panel]')];
    localized.push({select, panels, control});
    select.addEventListener('change', () => {
      const question = select.value;
      if (!valid.has(question)) return;
      apply(question);
      const bookmark = new URL(location.href);
      bookmark.searchParams.set(queryKey, question);
      history.replaceState(history.state, '', bookmark);
    });
    button.addEventListener('click', () => {
      const panel = panels.find(p => !p.hidden);
      if (!panel) return;
      const header = JSON.parse(all.dataset.dtaRacialCsvHeader);
      const rows = [...panel.querySelectorAll('[data-dta-racial-row]')].map(row => JSON.parse(row.dataset.dtaRacialRow));
      const bytes = '\uFEFF' + [header, ...rows].map(csvLine).join('\r\n') + '\r\n';
      const url = URL.createObjectURL(new Blob([bytes], {type:'text/csv;charset=utf-8'}));
      const temporary = document.createElement('a');
      temporary.href = url;
      temporary.download = `dta-pses2024-racial-groups-${select.value.toLowerCase()}-${locale.dataset.dtaRacialLocale}.csv`;
      document.body.append(temporary);
      temporary.click();
      temporary.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  applyBookmark();
  for (const {control} of localized) control.hidden = false;
  window.addEventListener('popstate', applyBookmark);
})();
