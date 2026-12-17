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
    // One archived publisher file starts with a title row, then its actual headings.
    const isCsisCard = card.dataset.csisAgePreview === '2018-2019' &&
      /^csis-age-2018-2019-original(?:-fr)?$/.test(card.id);
    const path = isCsisCard ? new URL(link.href) : null;
    const isCsisAge = path && path.origin === location.origin &&
      path.pathname.endsWith('/data/employer-equity-sources-2026-11/csis/csis-designated-group-members-by-age-range-2018-2019.csv');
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
    let dataset = null, shown = 0, publishedTitle = null;
    function render() {
      panel.querySelectorAll('table,button.csv-preview-next').forEach(x => x.remove());
      const headers = dataset[0] || [], values = dataset.slice(1), total = values.length;
      const table = document.createElement('table');
      table.className = 'csv-preview-table';
      const caption = document.createElement('caption');
      caption.textContent = publishedTitle ?? link.textContent.trim(); table.appendChild(caption);
      const thead = document.createElement('thead'), hr = document.createElement('tr');
      headers.forEach(h => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = h; hr.appendChild(th); });
      thead.appendChild(hr); table.appendChild(thead);
      const tbody = document.createElement('tbody');
      for (const row of values.slice(0, Math.min(total, shown))) {
        const trNode = document.createElement('tr');
        headers.forEach((_, i) => {
          const td = document.createElement(isCsisAge && i === 0 ? 'th' : 'td');
          if (isCsisAge && i === 0) td.scope = 'row';
          const heldCell = isCsisAge && i === 2 && row[0] === '55 and over';
          if (heldCell) {
            td.classList.add('flagged');
            td.setAttribute('aria-describedby', card.id + '-note');
            label(td, 'Not published (held)', 'Non publié (retenu)', card);
          } else {
            td.textContent = row[i] == null ? '' : row[i];
          }
          trNode.appendChild(td);
        });
        tbody.appendChild(trNode);
      }
      table.appendChild(tbody);
      // The preview is paginated; charts must use the complete published file.
      // A malformed row shape is not safe for chart interpretation.
      // Do not send a table containing a held publisher cell to chart/export
      // visualization code until missing-cell semantics are verified end to end.
      // The unaffected source cells remain available in the accessible preview;
      // the archived original CSV is retained unchanged and clearly labelled.
      if (!isCsisAge && values.every(row => row.length === headers.length)) {
        table._gceVisualData = {
          headers, rows: values, title: caption.textContent,
          lang: language(card), scope: 'table',
          sources: [{url: link.href, label: link.textContent.trim()}]
        };
      } else {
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
        const parsed = parseCSV(content);
        if (!parsed.length) throw new Error('empty source');
        if (isCsisAge) {
          const [title, headers, ...rows] = parsed;
          if (!title?.[0]?.startsWith('Distribution of Designated Group Members and Age Range (2018 - 2019)') ||
              !title.slice(1).every(v => v === '') || headers?.length !== 5 ||
              headers[0] !== "Age Range - Groupe d'âges" || headers[2] !== 'Aboriginal Peoples - Autochtones' ||
              !rows.length || !rows.every(row => row.length === headers.length)) {
            throw new Error('unexpected CSIS age source schema');
          }
          publishedTitle = title[0];
          dataset = [headers, ...rows];
        } else dataset = parsed;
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
