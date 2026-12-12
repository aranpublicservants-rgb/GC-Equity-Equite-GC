(() => {
  'use strict';
  const section = document.getElementById('matched-workplace-comparisons');
  const host = section?.querySelector('[data-mwc-output]');
  const lang = document.documentElement.lang.toLowerCase();
  if (!host || !/^(en|fr)(?:-ca)?$/.test(lang) || section.querySelector('[data-mwc-copy]')) return;
  const fr = lang.startsWith('fr');
  const t = (en, french) => fr ? french : en;
  const basePath = /^(?:\/GC-Equity-Equite-GC)?\/isc\/black-employees\//i;
  const leaf = location.pathname.replace(basePath, '');
  if (!basePath.test(location.pathname) || !['http:', 'https:'].includes(location.protocol) ||
      !(fr ? leaf === 'fr.html' : leaf === '' || leaf === 'index.html')) return;

  function activeLink() {
    // The comparison adapter creates these options only for validated, rendered results.
    const topic = host.querySelector('#mwc-theme');
    const year = host.querySelector('#mwc-year');
    const result = host.querySelector('.mwc-result');
    const selection = (select, pattern) =>
      !!select && select.options[select.selectedIndex]?.value === select.value && pattern.test(select.value);
    const question = result?.querySelector('.mwc-question');
    if (!question || !/^Q\d+ · /.test(question.textContent) || !result.querySelector('tbody tr') ||
        !selection(topic, /^[a-z]+(?:-[a-z]+)*$/) ||
        !selection(year, /^20\d\d(?:–\d\d)?$/)) return '';
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('mwctopic', topic.value);
    url.searchParams.set('mwcyear', year.value.replace('–', '-'));
    url.hash = '#matched-workplace-comparisons';
    return url.href;
  }

  const ui = document.createElement('div');
  ui.setAttribute('data-mwc-copy', '');
  ui.hidden = true;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = t('Copy link to this comparison', 'Copier le lien vers cette comparaison');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const fallback = document.createElement('div');
  fallback.hidden = true;
  const label = document.createElement('label');
  label.htmlFor = 'mwc-copy-address';
  label.textContent = t('Link to this comparison', 'Lien vers cette comparaison');
  const instructions = document.createElement('p');
  instructions.id = 'mwc-copy-help';
  instructions.textContent = t('Select and copy the link.', 'Sélectionnez et copiez le lien.');
  const input = document.createElement('input');
  input.id = label.htmlFor;
  input.type = 'url';
  input.size = 24;
  input.readOnly = true;
  input.setAttribute('aria-describedby', instructions.id);
  fallback.append(instructions, label, document.createElement('br'), input);
  ui.append(button, status, fallback);
  host.after(ui);

  let shown = '';
  let operation = 0;
  function sync() {
    const next = activeLink();
    ui.hidden = !next;
    if (next !== shown) {
      ++operation;
      shown = next;
      status.textContent = '';
      fallback.hidden = true;
      input.value = '';
    }
  }
  button.addEventListener('click', async () => {
    const link = activeLink();
    if (!link) { sync(); return; }
    const id = ++operation;
    status.textContent = '';
    fallback.hidden = true;
    const current = () => id === operation && activeLink() === link;
    try {
      if (!window.isSecureContext || !navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(link);
      if (current()) status.textContent = t('Comparison link copied.', 'Le lien vers la comparaison a été copié.');
    } catch {
      if (!current()) return;
      input.value = link;
      fallback.hidden = false;
      if (document.activeElement === button) {
        input.focus();
        input.select();
      } else {
        status.textContent = t('Copy the link from the field below.', 'Copiez le lien dans le champ ci-dessous.');
      }
    }
  });
  // The adapter replaces its result after each completed selection.
  new MutationObserver(sync).observe(host, {childList: true, subtree: true});
  sync();
})();
