/* Exact organization-level Q72 comparison from the retained 2024 PSES source cells. */
(() => {
  'use strict';
  const script = document.currentScript;
  if (!script?.src) return;
  const base = new URL('../', script.src);
  const source = new URL('barrier-comparisons/pses-2024-organization-source-cells.csv', base);
  const officialURL = 'https://www.canada.ca/content/dam/tbs-sct/documents/datasets/ses-2025/subset-1-sous-ensemble-1.csv';
  const labels = {
    en: {
      title: 'Racism complaint resolution (Q72)',
      intro: 'The 2024 Public Service Employee Survey asked respondents whether they were satisfied with how their organization resolves concerns or complaints about workplace racism.',
      note: 'The percentage is the favourable response among those asked this conditional question. The base is the published rounded number of responses to this question, not an employee headcount or a count of complaints. Compare small bases with care. Suppressed results are not shown or treated as zero.',
      search: 'Find an organization', clear: 'Clear organization search', sort: 'Sort by', name: 'Organization', favourable: 'Favourable response (%)', responses: 'Rounded question responses',
      asc: 'Lowest favourable response first', desc: 'Highest favourable response first', loading: 'Loading published results…',
      empty: 'No matching organization. Try a different name.', failed: 'The results could not be loaded here. The full source file is available below.',
      count: (n, total, suppressed) => `${n} of ${total} organizations with published results shown. ${suppressed} suppressed results are in the full source file.`,
      filtered: 'Download displayed results (CSV)', all: 'Download all published Q72 results (CSV)',
      complete: 'Download source cells for all 92 organizations, including suppressed results (CSV)', official: 'Original Treasury Board survey data (CSV)'
    },
    fr: {
      title: 'Règlement des plaintes de racisme (Q72)',
      intro: 'Le Sondage auprès des fonctionnaires fédéraux de 2024 a demandé aux répondants s’ils étaient satisfaits de la façon dont leur organisme règle les préoccupations ou les plaintes liées au racisme en milieu de travail.',
      note: 'Le pourcentage correspond aux réponses favorables parmi les personnes à qui cette question conditionnelle a été posée. La base correspond au nombre arrondi de réponses publié pour cette question, et non à un effectif ni à un nombre de plaintes. Interprétez avec prudence les résultats fondés sur de petites bases. Les résultats supprimés ne sont ni affichés ni traités comme des zéros.',
      search: 'Rechercher un organisme', clear: 'Effacer la recherche d’organisme', sort: 'Trier par', name: 'Organisme', favourable: 'Réponse favorable (%)', responses: 'Nombre arrondi de réponses à la question',
      asc: 'Réponse favorable la plus faible en premier', desc: 'Réponse favorable la plus élevée en premier', loading: 'Chargement des résultats publiés…',
      empty: 'Aucun organisme correspondant. Essayez un autre nom.', failed: 'Impossible de charger les résultats ici. Le fichier source complet est accessible ci-dessous.',
      count: (n, total, suppressed) => `${n} organismes affichés sur ${total} ayant un résultat publié. Les ${suppressed} résultats supprimés figurent dans le fichier source complet.`,
      filtered: 'Télécharger les résultats affichés (CSV)', all: 'Télécharger tous les résultats publiés de la Q72 (CSV)',
      complete: 'Télécharger les cellules sources des 92 organismes, y compris les résultats supprimés (CSV)', official: 'Données originales du sondage du Conseil du Trésor (CSV)'
    }
  };
  function readCsv(text) {
    const rows = []; let row = [], value = '', quoted = false;
    text = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { value += '"'; i++; }
        else if (ch === '"') quoted = false;
        else value += ch;
      } else if (ch === '"' && !value) quoted = true;
      else if (ch === ',') { row.push(value); value = ''; }
      else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(value);
        if (row.some(Boolean)) rows.push(row);
        row = []; value = '';
      } else value += ch;
    }
    if (quoted) throw new Error('Unclosed CSV field');
    if (value || row.length) rows.push([...row, value]);
    return rows;
  }
  function exactRows(text) {
    const [header, ...raw] = readCsv(text);
    if (!header || header.join(',') !== 'organization,organization_fr,period,Q72,Q72_n,Q86,Q86_n,Q87,Q87_n,Q88,Q88_n,profile_source'
        || raw.length !== 92) throw new Error('Unexpected Q72 source scope');
    const rows = [], seen = new Set(); let suppressed = 0;
    for (const row of raw) {
      const [en, fr, period, favourable, responses] = row;
      if (row.length !== header.length || !en || !fr || period !== '2024' || seen.has(en)) throw new Error('Unexpected organization row');
      seen.add(en);
      if (favourable === 'X' && responses === '') { suppressed++; continue; }
      if (!/^\d{1,3}$/.test(favourable) || Number(favourable) > 100 || !/^[1-9]\d*$/.test(responses)) throw new Error('Unexpected Q72 response or base');
      rows.push({ en, fr, period, favourable, responses });
    }
    if (rows.length !== 44 || suppressed !== 48) throw new Error('Unexpected Q72 publication status');
    return { rows, suppressed };
  }
  const norm = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, ' ');
  const csvHeader = ['Organization (EN)', 'Organisme (FR)', 'Survey year / Année du sondage', 'Question', 'Favourable response (%) / Réponse favorable (%)', 'Rounded question responses / Nombre arrondi de réponses à la question'];
  function download(rows, filename) {
    if (!rows.length) return;
    const quote = value => '"' + String(value).replace(/"/g, '""') + '"';
    const records = [csvHeader, ...rows.map(r => [r.en, r.fr, r.period, 'Q72', r.favourable, r.responses])];
    const href = URL.createObjectURL(new Blob(['\uFEFF' + records.map(r => r.map(quote).join(',')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = href; a.download = filename;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  let response;
  const getSource = () => response ||= fetch(source).then(res => {
    if (!res.ok || res.url !== source.href) throw new Error('Source unavailable');
    return res.text();
  }).then(exactRows);
  const el = (parent, tag, value) => {
    const child = document.createElement(tag);
    if (value != null) child.textContent = value;
    parent.append(child);
    return child;
  };
  function init() {
    const mounts = document.querySelectorAll('[data-gce-q72-comparison]');
    if (!mounts.length) return;
    const css = el(document.head, 'style', `
      [data-gce-q72-content] :focus-visible {outline: 2px solid currentColor; outline-offset: 2px}
      .q72-controls {display:flex;flex-wrap:wrap;align-items:end;gap:.65rem;min-inline-size:0}
      .q72-controls[hidden] {display:none}
      .q72-controls label {display:grid;grid-template-columns:minmax(0,1fr);gap:.2rem;max-inline-size:100%;min-inline-size:0}
      [data-gce-q72-content] :is(button,input,select) {box-sizing:border-box;max-inline-size:100%;min-block-size:44px;font:inherit}
      [data-gce-q72-content] button {padding:.3rem .65rem;white-space:normal}
      [data-gce-q72-content] .q72-downloads {display:flex;flex-wrap:wrap;gap:.5rem}
      [data-gce-q72-content] .q72-downloads[hidden] {display:none}
      [data-gce-q72-content] .q72-table {overflow-x:auto;max-inline-size:100%;min-inline-size:0}
      [data-gce-q72-content] .q72-table table {min-inline-size:26rem;width:100%;background:var(--gce-page-paper, Canvas)}
      [data-gce-q72-content] .q72-table thead th {background:var(--gce-page-soft, #eaf3fb);color:var(--gce-page-ink, #173044)}
      @media(forced-colors:active) {
        [data-gce-q72-content] :focus-visible {outline-color:Highlight}
      }
    `);
    css.dataset.gceQ72Styles = '1';
    mounts.forEach((host, index) => {
      if (host.dataset.gceQ72Ready) return;
      host.dataset.gceQ72Ready = '1';
      const fallback = host.querySelector('[data-gce-q72-fallback]');
      const content = el(host, 'div');
      content.dataset.gceQ72Content = '1';
      let filter = '', order = 'name', currentLang;
      const tableId = 'gce-q72-results-' + (index + 1);
      function render() {
        const pageLang = (host.getAttribute('lang') || document.documentElement.lang || 'en').toLowerCase().split('-')[0];
        const lang = pageLang === 'fr' ? 'fr' : 'en';
        if (lang === currentLang) return;
        currentLang = lang;
        const t = labels[lang];
        const focused = content.contains(document.activeElement) ? document.activeElement.dataset.q72Control : undefined;
        content.replaceChildren();
        if (fallback) fallback.hidden = true;
        el(content, 'h3', t.title);
        el(content, 'p', t.intro);
        el(content, 'p', t.note);
        const controls = el(content, 'div');
        controls.hidden = true;
        controls.className = 'q72-controls';
        const searchLabel = el(controls, 'label', t.search + ' ');
        const search = el(searchLabel, 'input');
        search.type = 'search'; search.value = filter;
        search.dataset.q72Control = 'search';
        search.setAttribute('aria-controls', tableId);
        const clear = el(controls, 'button', t.clear);
        clear.type = 'button';
        clear.dataset.q72Control = 'clear';
        clear.setAttribute('aria-controls', tableId);
        const sortLabel = el(controls, 'label', t.sort + ' ');
        const sort = el(sortLabel, 'select');
        sort.dataset.q72Control = 'sort';
        sort.setAttribute('aria-controls', tableId);
        for (const value of ['name', 'asc', 'desc']) el(sort, 'option', t[value]).value = value;
        sort.value = order;
        const status = el(content, 'p', t.loading);
        status.setAttribute('role', 'status');
        // Shared tools attach beside the scroll wrapper. Hide them with unavailable results.
        const results = el(content, 'div');
        results.hidden = true;
        const scroll = el(results, 'div');
        scroll.className = 'tblwrap table-scroll q72-table';
        scroll.id = tableId;
        scroll.dataset.q72Control = 'table';
        scroll.dataset.exportReady = 'true';
        scroll.tabIndex = 0;
        scroll.setAttribute('role', 'region');
        scroll.setAttribute('aria-label', t.title);
        scroll.hidden = true;
        const table = el(scroll, 'table');
        el(table, 'caption', '2024 · ' + t.title);
        const header = el(el(table, 'thead'), 'tr');
        for (const key of ['name', 'favourable', 'responses']) el(header, 'th', t[key]).scope = 'col';
        const tbody = el(table, 'tbody');
        const downloads = el(content, 'p');
        downloads.hidden = true;
        downloads.className = 'q72-downloads';
        const filtered = el(downloads, 'button', t.filtered);
        const full = el(downloads, 'button', t.all);
        filtered.type = full.type = 'button';
        filtered.dataset.q72Control = 'filtered';
        full.dataset.q72Control = 'full';
        const sources = el(content, 'ul');
        const complete = el(el(sources, 'li'), 'a', t.complete);
        complete.href = source.href; complete.download = '';
        complete.dataset.q72Control = 'source';
        const official = el(el(sources, 'li'), 'a', t.official);
        official.href = officialURL;
        official.dataset.q72Control = 'official';
        getSource().then(({rows,suppressed}) => {
          if (currentLang !== lang || !tbody.isConnected) return;
          const collator = new Intl.Collator(lang === 'fr' ? 'fr-CA' : 'en-CA');
          const fmt = new Intl.NumberFormat(lang === 'fr' ? 'fr-CA' : 'en-CA');
          const byName = (a,b) => collator.compare(a[lang],b[lang]);
          const sortRows = (a,b) => (order === 'asc' ? Number(a.favourable) - Number(b.favourable)
            : order === 'desc' ? Number(b.favourable) - Number(a.favourable) : 0) || byName(a,b);
          let visible;
          const draw = () => {
            const tokens = norm(filter).split(' ').filter(Boolean);
            visible = rows.filter(r => tokens.every(word => norm(r.en + ' ' + r.fr).includes(word))).sort(sortRows);
            tbody.replaceChildren();
            visible.forEach(r => {
              const tr = el(tbody, 'tr');
              el(tr, 'th', r[lang]).scope = 'row';
              el(tr, 'td', fmt.format(Number(r.favourable)));
              el(tr, 'td', fmt.format(Number(r.responses)));
            });
            status.textContent = t.count(visible.length, rows.length, suppressed) + (visible.length ? '' : ' ' + t.empty);
            results.hidden = scroll.hidden = filtered.disabled = !visible.length;
            clear.disabled = !filter;
          };
          const readSearch = () => { filter = search.value; draw(); };
          const clearSearch = () => { search.value = ''; search.focus(); readSearch(); };
          search.addEventListener('input', readSearch);
          search.addEventListener('search', readSearch);
          search.addEventListener('keydown', event => {
            if (event.key === 'Escape' && filter) { event.preventDefault(); clearSearch(); }
          });
          clear.addEventListener('click', clearSearch);
          sort.addEventListener('change', () => { order = sort.value; draw(); });
          filtered.addEventListener('click', () => download(visible, 'pses-2024-q72-displayed.csv'));
          full.addEventListener('click', () => download([...rows].sort(sortRows), 'pses-2024-q72-published.csv'));
          controls.hidden = downloads.hidden = false;
          draw();
          if (focused && document.activeElement === document.body) {
            const next = [search, clear, sort, scroll, filtered, full, complete, official].find(el => el.dataset.q72Control === focused);
            if (next && !next.disabled && !next.hidden) next.focus();
            else search.focus();
          }
        }).catch(() => {
          if (currentLang !== lang || !status.isConnected) return;
          status.textContent = t.failed;
        });
      }
      render();
      const observer = new MutationObserver(render);
      observer.observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
      observer.observe(host, {attributes:true,attributeFilter:['lang']});
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
