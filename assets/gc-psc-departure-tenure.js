/* Show the existing non-retirement departure tables by employment tenure. */
(() => {
  'use strict';
  const section = document.getElementById('psc-departures-by-group');
  if (!section) return;
  const copy = {
    en: ['Employment tenure', 'Term', 'Indeterminate', 'Both employment tenures'],
    fr: ['Durée d’emploi', 'Durée déterminée', 'Durée indéterminée', 'Les deux durées d’emploi'],
  };
  const views = ['term', 'indeterminate', 'both'];
  const panels = ['en', 'fr'].map(lang => {
    const locale = section.querySelector(':scope > [data-psc-dep-locale="' + lang + '"]');
    if (!locale) return null;
    const captions = ['t5', 't6'].map(id => locale.querySelector('#psc-departures-' + id + '-' + lang));
    const regions = captions.map(caption => caption?.closest('.psc-dep-table-wrap'));
    if (regions.some(region => !region || region.parentElement !== locale)) return null;
    const picker = document.createElement('div');
    picker.className = 'psc-dep-tenure-picker';
    const label = document.createElement('label');
    const select = document.createElement('select');
    select.id = 'psc-departure-tenure-' + lang;
    label.htmlFor = select.id;
    label.textContent = copy[lang][0];
    views.forEach((view, i) => select.add(new Option(copy[lang][i + 1], view)));
    picker.append(label, select);
    return { captions, regions, picker, select };
  });
  if (panels.some(panel => !panel)) return;

  let selected = 'term';
  let relocated = 0;
  function show() {
    for (const { regions, select } of panels) {
      select.value = selected;
      regions.forEach((region, i) => {
        region.toggleAttribute('data-psc-dep-tenure-off', selected !== 'both' && selected !== views[i]);
      });
    }
  }
  const bookmark = () => /^#psc-departures-(t5|t6)-(en|fr)$/.exec(location.hash);
  function reveal(match) {
    if (!match) return;
    const i = match[1] === 't5' ? 0 : 1;
    cancelAnimationFrame(relocated);
    relocated = requestAnimationFrame(() => {
      const french = document.documentElement.lang.toLowerCase().startsWith('fr');
      const panel = panels[french ? 1 : 0];
      if (selected === 'both' || selected === views[i]) {
        panel.captions[i].scrollIntoView({ block: 'start', inline: 'nearest' });
      }
    });
  }
  function navigate() {
    const match = bookmark();
    if (match) selected = match[1] === 't5' ? 'term' : 'indeterminate';
    else if (!location.hash || location.hash === '#psc-departures-by-group') selected = 'term';
    show();
    reveal(match);
  }

  for (const { regions, picker, select } of panels) {
    regions[0].before(picker);
    select.addEventListener('change', () => { selected = select.value; show(); });
  }
  window.addEventListener('hashchange', navigate);
  new MutationObserver(() => {
    show();
    reveal(bookmark());
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  navigate();
})();
