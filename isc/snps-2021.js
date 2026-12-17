(() => {
  'use strict';
  const hosts = [...document.querySelectorAll('[data-isc-snps-2021]')];
  if (!hosts.length) return;
  const cache = new Map();
  const parse = text => {
    const rows = []; let row = [], cell = '', quoted = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
      else if (c === '"') quoted = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.slice(1).filter(r => r.length > 8);
  };
  const quote = v => { const s = String(v); return '"' + (/^[\s﻿]*[=+@-]/u.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; };
  const el = (tag, parent, text) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (parent) parent.append(n); return n; };
  async function load(url) {
    if (!cache.has(url)) cache.set(url, fetch(url).then(r => { if (!r.ok) throw Error('load'); return r.text(); }).then(parse));
    return cache.get(url);
  }
  async function draw(host) {
    const fr = document.documentElement.lang.startsWith('fr'), t = (a, b) => fr ? b : a, L = fr ? 1 : 0;
    const keep = host.querySelector('select')?.value, token = (host._draw = (host._draw || 0) + 1);
    host.replaceChildren();
    host.style.minWidth = '0'; host.style.maxWidth = '100%'; let rows;
    try { rows = await load(host.dataset.csv); } catch { el('p', host, t('This table could not be loaded. Use the CSV download below.', 'Impossible de charger ce tableau. Utilisez le téléchargement CSV ci-dessous.')); rows = []; }
    if (token !== host._draw) return;
    el('h3', host, t(host.dataset.titleEn, host.dataset.titleFr));
    el('p', host, t(host.dataset.noteEn, host.dataset.noteFr));
    if (rows.length) {
      const questions = [...new Set(rows.map(r => r[0]))];
      const label = el('label', host, t('Survey question', 'Question du sondage'));
      const select = el('select', label); label.style.cssText = 'display:block;max-width:100%;margin:12px 0'; select.style.cssText = 'display:block;max-width:100%;min-height:44px'; select.id = 'snps21-' + host.id;
      for (const code of questions) { const r = rows.find(x => x[0] === code); const o = el('option', select, code + ' ' + r[1 + L].slice(0, 110)); o.value = code; }
      if (keep && questions.includes(keep)) select.value = keep;
      const out = el('div', host);
      const show = () => {
        out.replaceChildren();
        const set = rows.filter(r => r[0] === select.value);
        const groups = [...new Set(set.map(r => r[3]))];
        const responses = [...new Set(set.map(r => r[5]))];
        el('p', out, set[0][1 + L]);
        const wrap = el('div', out); wrap.className = 'scroll-table'; wrap.style.cssText = 'overflow-x:auto;max-width:100%;width:100%;min-width:0'; wrap.tabIndex = 0; wrap.setAttribute('role', 'region'); wrap.setAttribute('aria-label', select.value);
        const table = el('table', wrap);
        const captionText = t('2021 Staffing and Non-Partisanship Survey, ISC, ', 'Sondage sur la dotation et l’impartialité politique de 2021, SAC, ') + select.value;
        el('caption', table, captionText);
        const hr = el('tr', el('thead', table));
        const headers = [t('Response', 'Réponse')];
        for (const g of groups) { const r = set.find(x => x[3] === g); headers.push(r[3 + L] + ' (%)', r[3 + L] + ' ' + t('(weighted number)', '(nombre pondéré)')); }
        headers.forEach(h => { el('th', hr, h).scope = 'col'; });
        const body = el('tbody', table), data = [];
        for (const resp of responses) {
          const vals = [set.find(x => x[5] === resp)[5 + L]];
          for (const g of groups) {
            const r = set.find(x => x[3] === g && x[5] === resp);
            vals.push(r && r[7] !== '' ? (Math.round(parseFloat(r[7]) * 1000) / 10).toLocaleString(fr ? 'fr-CA' : 'en-CA') : t('Not published', 'Non publié'));
            vals.push(r && r[8] !== '' ? Number(r[8]).toLocaleString(fr ? 'fr-CA' : 'en-CA') : t('Not published', 'Non publié'));
          }
          data.push(vals);
          const tr = el('tr', body); el('th', tr, vals[0]).scope = 'row'; vals.slice(1).forEach(v => el('td', tr, v));
        }
        const b = el('button', out, t('Download this table (CSV)', 'Télécharger ce tableau (CSV)')); b.type = 'button';
        b.setAttribute('aria-label', b.textContent + ': ' + captionText);
        const dlStatus = el('span', out); dlStatus.setAttribute('role', 'status'); dlStatus.className = 'gce-download-status';
        b.onclick = () => {
          const csv = '﻿' + [headers, ...data].map(r => r.map(quote).join(',')).join('\r\n') + '\r\n';
          const name = 'isc-snps-2021-' + host.dataset.slug + '-' + select.value.toLowerCase() + '-' + (fr ? 'fr' : 'en') + '.csv';
          let ok = window.GCEDownloads ? window.GCEDownloads.downloadText(name, csv, 'text/csv;charset=utf-8') : undefined;
          if (ok === undefined) { const a = el('a', document.body); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); ok = true; }
          dlStatus.textContent = window.GCEDownloads ? window.GCEDownloads.statusText(ok ? 'downloadStarted' : 'downloadFailed', fr ? 'fr' : 'en') : t(ok ? 'Download started.' : 'The download could not start.', ok ? 'Téléchargement commencé.' : 'Le téléchargement n’a pas pu commencer.');
        };
      };
      select.onchange = show; show();
    }
    const p = el('p', host, t('Source: ', 'Source : '));
    const s = el('a', p, t('Public Service Commission, 2021 Staffing and Non-Partisanship Survey open data', 'Commission de la fonction publique, données ouvertes du Sondage sur la dotation et l’impartialité politique de 2021')); s.href = host.dataset.source;
    p.append(' · '); const d = el('a', p, t('Full ISC extract (CSV, all questions and groups)', 'Extrait complet de SAC (CSV, toutes les questions et tous les groupes)')); d.href = host.dataset.csv; d.setAttribute('download', '');
  }
  const run = () => hosts.forEach(draw);
  run();
  new MutationObserver(m => { if (m.some(x => x.attributeName === 'lang')) run(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
