/* Read-only, accessible CSV viewer for supplemental official employer files.
 * No analytics, uploads, storage, merging across employers, or inferred values.
 */
(function () {
  'use strict';
  const PER_PAGE = 30;
  // Department profiles hold an English and a French block on one page, so the
  // block's own language wins over the page language.
  function language(node) {
    const host = node && node.closest && node.closest('.employer-files[lang]');
    if (host) return host.lang === 'fr' ? 'fr' : 'en';
    return document.documentElement.lang === 'fr' ||
      new URLSearchParams(location.search).get('lang') === 'fr' ? 'fr' : 'en';
  }
  const tr = (en, fr, node) => language(node) === 'fr' ? fr : en;
  function parseCSV(src) {
    const rows = []; let row = [], field = '', quoted = false;
    src = src.replace(/^\uFEFF/, '');
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (c === '"') {
        if (quoted && src[i + 1] === '"') { field += '"'; i++; }
        else quoted = !quoted;
      } else if (c === ',' && !quoted) {
        row.push(field); field = '';
      } else if ((c === '\n' || c === '\r') && !quoted) {
        if (c === '\r' && src[i + 1] === '\n') i++;
        row.push(field);
        if (row.some(v => v !== '')) rows.push(row);
        row = []; field = '';
      } else field += c;
    }
    if (field !== '' || row.length) {
      row.push(field); if (row.some(v => v !== '')) rows.push(row);
    }
    if (quoted) throw new Error('unclosed quote');
    return rows;
  }
  function label(node, en, fr, context) {
    node.dataset.en = en;
    node.dataset.fr = fr;
    node.textContent = tr(en, fr, context || node);
  }
  function makeViewer(link, card) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'csv-preview-toggle';
    label(button, 'View table', 'Afficher le tableau', card);
    button.setAttribute('aria-expanded', 'false');
    const panel = document.createElement('div');
    panel.className = 'csv-preview-panel'; panel.hidden = true;
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', link.textContent.trim());
    const status = document.createElement('p');
    status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    panel.appendChild(status);
    let dataset = null, shown = 0;
    function render() {
      panel.querySelectorAll('table,button.csv-preview-next').forEach(x => x.remove());
      const headers = dataset[0] || [], values = dataset.slice(1), total = values.length;
      const table = document.createElement('table');
      table.className = 'csv-preview-table';
      const caption = document.createElement('caption');
      caption.textContent = link.textContent.trim(); table.appendChild(caption);
      const thead = document.createElement('thead'), hr = document.createElement('tr');
      headers.forEach(h => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = h; hr.appendChild(th); });
      thead.appendChild(hr); table.appendChild(thead);
      const tbody = document.createElement('tbody');
      for (const row of values.slice(0, Math.min(total, shown))) {
        const trNode = document.createElement('tr');
        headers.forEach((_, i) => {
          const td = document.createElement('td');
          td.textContent = row[i] == null ? '' : row[i]; trNode.appendChild(td);
        });
        tbody.appendChild(trNode);
      }
      table.appendChild(tbody);
      // The preview is paginated, but eligible charts must use the complete published file.
      // Keep unrecognized schemas as tables and never infer missing or suppressed values.
      table._gceVisualData = {
        headers, rows: values.map(row => headers.map((_, i) => row[i] == null ? '' : row[i])),
        title: caption.textContent, lang: language(card), scope: 'filtered',
        sources: [{url: link.href, label: link.textContent.trim()}]
      };
      if (values.some(row => row.length !== headers.length)) {
        delete table._gceVisualData;
        table.setAttribute('data-no-visual', '');
      }
      panel.appendChild(table);
      window.GCEquityVisuals?.update?.(table);
      status.textContent = tr('Showing ' + Math.min(shown,total) + ' of ' + total + ' source rows.',
                              'Affichage de ' + Math.min(shown,total) + ' des ' + total + ' lignes sources.', card);
      if (shown < total) {
        const next = document.createElement('button'); next.type = 'button';
        next.className = 'csv-preview-next';
        label(next, 'Show next 30 rows', 'Afficher les 30 lignes suivantes', card);
        next.addEventListener('click', () => { shown += PER_PAGE; render(); });
        panel.appendChild(next);
      }
    }
    button.addEventListener('click', async () => {
      if (!panel.hidden) {
        panel.hidden = true; button.setAttribute('aria-expanded', 'false');
        label(button, 'View table', 'Afficher le tableau', card); return;
      }
      panel.hidden = false; button.setAttribute('aria-expanded', 'true');
      label(button, 'Hide table', 'Masquer le tableau', card);
      if (dataset) { render(); return; }
      status.textContent = tr('Loading published source…', 'Chargement de la source publiée…', card);
      try {
        const response = await fetch(link.href, { credentials: 'same-origin' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const content = await response.text();
        if (content.length > 150000) throw new Error('large source');
        dataset = parseCSV(content);
        if (!dataset.length) throw new Error('empty source');
        shown = PER_PAGE; render();
      } catch (_) {
        status.textContent = tr('Unable to show this table here. Open the CSV link to read the original.',
          'Impossible d’afficher ce tableau ici. Ouvrez le lien CSV pour consulter la source.', card);
      }
    });
    link.insertAdjacentElement('afterend', button);
    button.insertAdjacentElement('afterend', panel);
  }
  function init() {
    document.querySelectorAll('#dataset-links .dataset-card').forEach(card => {
      if (!card.id.endsWith('-original')) return;
      card.querySelectorAll('a[href$=".csv"]').forEach(link => makeViewer(link, card));
    });
    document.querySelectorAll('.employer-files .dataset-card').forEach(card => {
      card.querySelectorAll('a[href$=".csv"]').forEach(link => makeViewer(link, card));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
