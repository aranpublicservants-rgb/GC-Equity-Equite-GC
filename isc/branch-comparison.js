(() => {
  'use strict';
  // Scope: only the ISC equity group branch charts. Tables and exports remain authoritative.
  // A value that is text (for example Suppressed) is shown as that label with no bar.
  const create = (tag, parent, className, value) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (value !== undefined) el.textContent = value;
    parent.append(el);
    return el;
  };
  window.iscBranchComparison = (host, {fr, title, series, rows, percent = true}) => {
    const t = (en, french) => fr ? french : en;
    const number = new Intl.NumberFormat(fr ? 'fr-CA' : 'en-CA', {maximumFractionDigits: 3});
    const figure = create('figure', host, 'isc-branch-compare');
    create('figcaption', figure, 'isc-branch-title', title);
    create('p', figure, 'isc-branch-hint', (percent
      ? t('Compare branches on the same 0–100% scale.', 'Comparez les secteurs sur la même échelle, de 0 à 100 %.')
      : t('Compare scores on the same 0–100 scale.', 'Comparez les notes sur la même échelle, de 0 à 100.'))
      + ' ' + t('See the table below for rounded response counts.', 'Le tableau ci-dessous indique les nombres arrondis de réponses.'));
    const suffix = percent ? ' %' : '';
    const legend = create('ul', figure, 'isc-branch-legend');
    series.forEach((name, i) => {
      const item = create('li', legend);
      create('span', item, 'isc-branch-swatch isc-branch-tone-' + i).setAttribute('aria-hidden', 'true');
      create('span', item, '', name);
    });
    const axis = create('div', figure, 'isc-branch-axis');
    axis.setAttribute('aria-hidden', 'true');
    const ticks = create('div', axis, 'isc-branch-ticks');
    [0, 25, 50, 75, 100].forEach(v => create('span', ticks, '', number.format(v) + suffix));
    const list = create('ul', figure, 'isc-branch-rows');
    rows.forEach(([name, ...values]) => {
      const item = create('li', list);
      create('strong', item, 'isc-branch-name', name);
      series.forEach((seriesName, i) => {
        const value = values[i];
        const line = create('div', item, 'isc-branch-line');
        const valid = typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;
        const track = create('span', line, 'isc-branch-track' + (valid ? '' : ' isc-branch-no-track'));
        track.setAttribute('aria-hidden', 'true');
        if (valid) create('span', track, 'isc-branch-bar isc-branch-tone-' + i).style.width = value + '%';
        const label = create('span', line, 'isc-branch-number');
        if (series.length > 1) create('span', label, 'isc-branch-sr', seriesName + ': ');
        create('span', label, 'isc-branch-reading', valid ? number.format(value) + suffix : (typeof value === 'string' && value ? value : t('Not published', 'Non publié')));
      });
    });
  };
})();
