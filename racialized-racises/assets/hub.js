/* Group data hub (GC Equity): language, display settings, sortable tables, organization profile,
   branch results and the survey question explorer. Settings come from the page's hub-config block.
   No tracking and no outside requests: only this site's own data files are loaded. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  var CFG = {};
  try { CFG = JSON.parse(document.getElementById('hub-config').textContent); } catch (e) { CFG = {}; }
  var PREFIX = CFG.prefix || 'hub-';

  function getPref(k) { try { return localStorage.getItem(PREFIX + k); } catch (e) { return null; } }
  function setPref(k, v) { try { localStorage.setItem(PREFIX + k, v); } catch (e) { /* storage unavailable */ } }

  // ------------------------------------------------------------ language
  function initialLang() {
    var p = null;
    try { p = new URLSearchParams(location.search).get('lang'); } catch (e) { p = null; }
    if (p === 'fr' || p === 'en') return p;
    var s; try { s = localStorage.getItem('gcEquityLang'); } catch (e) { s = null; }
    if (s !== 'fr' && s !== 'en') s = getPref('lang');
    if (s === 'fr' || s === 'en') return s;
    return (navigator.language || 'en').toLowerCase().indexOf('fr') === 0 ? 'fr' : 'en';
  }
  var LANG = initialLang();
  function isFr() { return LANG === 'fr'; }
  function tr(en, fr) { return isFr() ? fr : en; }
  function L(o) { return o ? (isFr() ? o.fr : o.en) : ''; }
  var live = document.getElementById('live');
  function say(msg) { if (!live) return; live.textContent = ''; setTimeout(function () { live.textContent = msg; }, 60); }
  function applyLang(lang, announce) {
    LANG = lang;
    root.setAttribute('lang', lang === 'fr' ? 'fr-CA' : 'en-CA');
    if (CFG.title) document.title = L(CFG.title);
    document.querySelectorAll('[data-lang-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang-btn') === lang)); });
    document.querySelectorAll('option[data-en]').forEach(function (o) { o.textContent = lang === 'fr' ? o.getAttribute('data-fr') : o.getAttribute('data-en'); });
    document.querySelectorAll('[data-aria-en]').forEach(function (el) { el.setAttribute('aria-label', lang === 'fr' ? el.getAttribute('data-aria-fr') : el.getAttribute('data-aria-en')); });
    document.querySelectorAll('[data-ph-en]').forEach(function (el) { el.setAttribute('placeholder', lang === 'fr' ? el.getAttribute('data-ph-fr') : el.getAttribute('data-ph-en')); });
    setPref('lang', lang);
    try { localStorage.setItem('gcEquityLang', lang); } catch (e) { /* storage unavailable */ }
    try {
      var u = new URL(location.href);
      u.searchParams.set('lang', lang);
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) { /* ignore */ }
    if (announce) say(lang === 'fr' ? 'Page affichée en français.' : 'Page shown in English.');
    document.dispatchEvent(new CustomEvent('langchange'));
  }

  // Stable selections remain in the current browser URL; no external service is used.
  function readParam(k) { try { return new URL(location.href).searchParams.get(k) || ''; } catch (e) { return ''; } }
  function saveParams(values) {
    try {
      var u = new URL(location.href);
      Object.keys(values).forEach(function(k) { var v = values[k]; if(v === '' || v === null || v === undefined) u.searchParams.delete(k); else u.searchParams.set(k, String(v)); });
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch(e) { /* no URL API */ }
  }
  function choose(sel, value) {
    if (Array.prototype.some.call(sel.options, function(o) { return o.value === String(value); })) { sel.value = String(value); return true; }
    return false;
  }
  function chooseRadio(name, value) {
    Array.prototype.forEach.call(document.getElementsByName(name), function(r) { if(r.value === value) r.checked = true; });
  }

  // ------------------------------------------------------------ number formats
  var NB = ' ';
  function fdec(v, d) {
    var s = Math.abs(v).toFixed(d);
    if (isFr()) s = s.replace('.', ',');
    return (v < 0 && Number(Math.abs(v).toFixed(d)) !== 0 ? '−' : '') + s;
  }
  function fpct(v, d) {
    if (v === null || v === undefined) return tr('Not published', 'Non publié');
    return fdec(v, d === undefined ? 0 : d) + (isFr() ? NB + '%' : '%');
  }
  function fnum(n) {
    if (n === null || n === undefined) return tr('Not published', 'Non publié');
    var s = Math.round(n).toLocaleString('en-CA');
    return isFr() ? s.replace(/,/g, NB) : s;
  }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function favour(a, b, dir) {
    if (a === null || a === undefined || b === null || b === undefined) return '<span>' + tr('Not available', 'Non disponible') + '</span>';
    var diff = Math.round((a - b) * 10) / 10;
    if (Math.abs(diff) < 0.05) return '<span>' + tr('Same', 'Identique') + '</span>';
    var mag = fdec(Math.abs(diff), Number.isInteger(diff) ? 0 : 1);
    var pe = Math.abs(diff) === 1 ? 'point' : 'points';
    if (dir === 'neutral') return '<span>' + (diff > 0 ? tr(mag + ' ' + pe + ' higher', 'Plus élevé de ' + mag + ' ' + pe) : tr(mag + ' ' + pe + ' lower', 'Moins élevé de ' + mag + ' ' + pe)) + '</span>';
    var better = dir === 'higher' ? diff > 0 : diff < 0;
    return better ? '<span class="fav">' + tr(mag + ' ' + pe + ' more favourable', 'Plus favorable de ' + mag + ' ' + pe) + '</span>'
                  : '<span class="unfav">' + tr(mag + ' ' + pe + ' less favourable', 'Moins favorable de ' + mag + ' ' + pe) + '</span>';
  }
  function bar(v, s) {
    if (v === null || v === undefined) return '';
    var w = Math.max(0, Math.min(100, v));
    return '<span class="bar" aria-hidden="true"><span class="fill s' + s + '" style="width:' + w.toFixed(1) + '%"></span></span>';
  }
  function pctCell(v, s, n) {
    if (v === null || v === undefined) return '<td class="num np">' + tr('Not published', 'Non publié') + '</td>';
    return '<td class="num">' + fpct(v, 0) + (s ? bar(v, s) : '') + (n ? '<span class="calc"> n=' + fnum(n) + '</span>' : '') + '</td>';
  }
  function dirNote(dir) {
    if (dir === 'lower') return ' <span class="dir">' + tr('(lower is better)', '(un résultat plus bas est préférable)') + '</span>';
    if (dir === 'neutral') return ' <span class="dir">' + tr('(share who selected this answer)', '(part ayant choisi cette réponse)') + '</span>';
    return '';
  }

  // ------------------------------------------------------------ display settings
  function setTheme(t) {
    root.setAttribute('data-theme', t);
    document.querySelectorAll('[data-theme-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-theme-btn') === t)); });
    setPref('theme', t);
  }
  function setSize(n) {
    root.classList.remove('fs-1', 'fs-2', 'fs-3');
    n = [0,1,2,3].indexOf(n)===-1 ? 0 : n;
    if (n > 0) root.classList.add('fs-' + n);
    document.querySelectorAll('[data-size-btn]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-size-btn') === String(n))); });
    setPref('size', String(n));
  }
  function setToggle(cls, on) {
    root.classList.toggle(cls, on);
    var b = document.querySelector('[data-toggle="' + cls + '"]');
    if (b) b.setAttribute('aria-pressed', String(on));
    setPref(cls, on ? '1' : '0');
  }

  // ------------------------------------------------------------ sortable tables
  function cellValue(cell) {
    var v = cell.getAttribute('data-sort');
    if (v === null || v === '') return null;
    var n = Number(v);
    return isNaN(n) ? v : n;
  }
  function initSort(table) {
    var ths = table.querySelectorAll('thead th');
    ths.forEach(function (th, idx) {
      var btn = th.querySelector('.sortbtn');
      if (!btn) return;
      btn.addEventListener('click', function () {
        var cur = th.getAttribute('aria-sort');
        var dirn = cur === 'ascending' ? 'descending' : 'ascending';
        ths.forEach(function (o) { o.removeAttribute('aria-sort'); });
        th.setAttribute('aria-sort', dirn);
        var body = table.tBodies[0];
        var rows = Array.prototype.slice.call(body.rows);
        rows.sort(function (a, b) {
          var x = cellValue(a.cells[idx]), y = cellValue(b.cells[idx]);
          if (x === null && y === null) return 0;
          if (x === null) return 1;
          if (y === null) return -1;
          var r = (typeof x === 'number' && typeof y === 'number') ? x - y : String(x).localeCompare(String(y), isFr() ? 'fr' : 'en');
          return dirn === 'ascending' ? r : -r;
        });
        rows.forEach(function (r) { body.appendChild(r); });
        var label = Array.prototype.filter.call(th.querySelectorAll('[lang]'),function(el){return el.lang.slice(0,2)===LANG;}).map(function(el){return el.textContent;}).join(' ').trim() || th.textContent.replace(/[↕▲▼]/g, '').trim();
        say(tr('Table sorted by ' + label + ', ' + (dirn === 'ascending' ? 'ascending' : 'descending') + '.',
               'Tableau trié par ' + label + ', ordre ' + (dirn === 'ascending' ? 'croissant' : 'décroissant') + '.'));
      });
    });
  }

  // ------------------------------------------------------------ table filters (search box and checkboxes)
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'\u2010-\u2015-]/g,' ').replace(/\s+/g,' ').trim(); }
  function initFilters() {
    document.querySelectorAll('[data-filter-for]').forEach(function (wrap) {
      var table = document.getElementById(wrap.getAttribute('data-filter-for'));
      var input = wrap.querySelector('input[type="search"]');
      var checks = wrap.querySelectorAll('input[type="checkbox"][data-flag]');
      var out = document.getElementById(wrap.getAttribute('data-count'));
      if (!table) return;
      function run() {
        var q = input ? norm(input.value.trim()) : '', shown = 0, total = 0;
        Array.prototype.forEach.call(table.tBodies[0].rows, function (r) {
          total++;
          var ok = !q || norm(r.getAttribute('data-name')).indexOf(q) !== -1;
          checks.forEach(function (c) { if (c.checked && r.getAttribute('data-' + c.getAttribute('data-flag')) !== '1') ok = false; });
          r.hidden = !ok;
          if (ok) shown++;
        });
        if (out) out.textContent = shown === 0 ? tr('No matching organizations. Change or clear the filters.', 'Aucune organisation correspondante. Modifiez ou effacez les filtres.') : tr('Showing ' + shown + ' of ' + total + ' organizations.', shown + ' organisations affichées sur ' + total + '.');
      }
      if (input) input.addEventListener('input', run);
      checks.forEach(function (c) { c.addEventListener('change', run); });
      document.addEventListener('langchange', run);
      run();
    });
  }

  // ------------------------------------------------------------ data loading
  var cache = {};
  function getJSON(url) {
    if (cache[url]) return cache[url];
    cache[url] = fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
    cache[url].catch(function () { delete cache[url]; });
    return cache[url];
  }
  function fillSelect(sel, items, keep, placeholderKept) {
    var first = placeholderKept ? sel.options[0] : null;
    sel.replaceChildren(); if (first) sel.appendChild(first);
    items.forEach(function (it) {
      if (it.group) {
        var g = document.createElement('optgroup'); g.label = it.group;
        it.items.forEach(function (x) { var o = document.createElement('option'); o.value = x.value; o.textContent = x.text; g.appendChild(o); });
        sel.appendChild(g);
      } else { var o = document.createElement('option'); o.value = it.value; o.textContent = it.text; sel.appendChild(o); }
    });
    if (keep !== undefined && !choose(sel, keep) && sel.options.length) sel.selectedIndex = 0;
  }

  // Download only the rendered results, separately from the complete source CSVs.
  // The shared helper owns filename, CSV quoting/formula guard, Blob download,
  // clipboard plumbing and bilingual status; this module keeps the displayed
  // rows, captions, filters, suppression and source scope exactly as rendered.
  function mountResultActions(out, slug, section) {
    if(!out || !out.parentNode) return;
    var bar=document.createElement('div'); bar.className='hub-result-actions';
    var download=document.createElement('button'), share=document.createElement('button'), status=document.createElement('p');
    download.type=share.type='button'; download.className=share.className='btn';
    download.dataset.hubDownload=slug; share.dataset.hubShare=slug;
    status.setAttribute('role','status'); status.setAttribute('aria-live','polite'); status.className='status';
    bar.append(download,share,status); out.after(bar);
    function helper(){ return window.GCEDownloads; }
    function clean(value){ return String(value == null ? '' : value).replace(/[ \t\r\n\f\v]+/g,' ').trim(); }
    function tables(){ return Array.prototype.slice.call(out.querySelectorAll('table')).filter(function(t){return t.getClientRects().length;}); }
    function captions(){
      return tables().map(function(t){ return t.caption ? clean(t.caption.innerText) : ''; }).filter(Boolean);
    }
    function labels(){
      var downloadLabel=tr('Download displayed results (CSV)','Télécharger les résultats affichés (CSV)');
      var shareLabel=tr('Copy link to this view','Copier le lien vers cette vue');
      var names=captions();
      var suffix=names.length ? ': ' + names.join('; ') : ': ' + slug;
      download.textContent=downloadLabel;
      share.textContent=shareLabel;
      download.setAttribute('aria-label',downloadLabel+suffix);
      share.setAttribute('aria-label',shareLabel+suffix);
    }
    function availability(){download.disabled=!tables().length; share.disabled=!tables().length; labels();}
    download.addEventListener('click',function(){
      var downloads=helper();
      if(!downloads){ status.textContent=tr('The download could not start. Try copy or print instead.','Le téléchargement n’a pas pu commencer. Essayez plutôt de copier ou d’imprimer.'); return; }
      var rows=[]; tables().forEach(function(t){
        if(rows.length)rows.push([]);
        if(t.caption) rows.push([clean(t.caption.innerText)]);
        Array.prototype.forEach.call(t.rows,function(r){
          if(r.hidden || !r.getClientRects().length)return;
          rows.push(Array.prototype.map.call(r.cells,function(c){return clean(c.innerText);}));
        });
      });
      if(!rows.length)return;
      var names=captions();
      var name=downloads.filename({
        title:names[0] || (CFG.title ? L(CFG.title) : slug),
        scope:tr('displayed results','résultats affichés') + ' ' + slug,
        lang:LANG
      });
      var started=downloads.downloadText(name,downloads.csvText(rows),'text/csv;charset=utf-8');
      status.textContent=started
        ? downloads.statusText('downloadStarted',LANG) + ' ' + tr('Displayed results exported. See Sources and methods for definitions.','Résultats affichés exportés. Consultez les sources et la méthode pour les définitions.')
        : downloads.statusText('downloadFailed',LANG);
    });
    share.addEventListener('click',function(){
      var u=new URL(location.href);u.hash=section;
      function fallback(){var field=document.createElement('input');field.type='text';field.readOnly=true;field.value=u.href;field.setAttribute('aria-label',tr('Link to this view','Lien vers cette vue'));status.replaceChildren(field);field.focus();field.select();}
      var downloads=helper();
      if(!downloads){ fallback(); return; }
      downloads.copyText(u.href).then(function(copied){
        if(copied) status.textContent=tr('Link copied.','Lien copié.');
        else fallback();
      },fallback);
    });
    document.addEventListener('langchange',function(){labels();status.textContent='';});
    new MutationObserver(availability).observe(out,{childList:true,subtree:true});
    labels();availability();
  }

  // ------------------------------------------------------------ question explorer
  function initExplorer() {
    var wrap = document.getElementById('qxTool');
    if (!wrap) return;
    var qsel = document.getElementById('qxQuestion'), gsel = document.getElementById('qxGroup'), tsel = document.getElementById('qxTheme');
    var out = document.getElementById('qxOut'), st = document.getElementById('qxStatus');
    var qwrap = document.getElementById('qxQuestionWrap'), gwrap = document.getElementById('qxGroupWrap');
    var D = null, QI = {};
    mountResultActions(out,'survey','explorer');
    function view() { var r = document.querySelector('input[name="qxView"]:checked'); return r ? r.value : 'question'; }
    function qtext(q) { return isFr() ? q.full_fr : q.full_en; }
    function ind(q) { return isFr() ? q.ind_fr + ' : ' + q.sub_fr : q.ind_en + ': ' + q.sub_en; }
    function fill() {
      var keepQ = qsel.value, keepG = gsel.value, keepT = tsel.value;
      var groups = {}, order = [], topics = {};
      D.q.forEach(function (q) { var k = q.ind_en; if (!groups[k]) { groups[k] = []; order.push(k); topics[k] = isFr() ? q.ind_fr : q.ind_en; } groups[k].push({ value: q.id, text: qtext(q) }); });
      fillSelect(qsel, order.map(function (k) { return { group: topics[k], items: groups[k] }; }), keepQ || CFG.explorerDefaultQ, false);
      fillSelect(gsel, D.groups.map(function (g) { return { value: g.id, text: L(g) }; }), keepG || D.groups[0].id, false);
      fillSelect(tsel, [{ value: '', text: tr('All topics', 'Tous les sujets') }].concat(order.map(function (k) { return { value: k, text: topics[k] }; })), keepT, false);
    }
    function render() {
      if (!D) return;
      saveParams({qxView:view(),qxQuestion:qsel.value,qxGroup:gsel.value,qxTopic:tsel.value});
      qwrap.hidden = view() !== 'question';
      gwrap.hidden = view() !== 'group';
      var h = [];
      if (view() === 'question') {
        var q = QI[qsel.value] || D.q[0];
        var r = D.r[q.id] || {};
        var cap = esc(qtext(q)) + tr(' (public service, 2024 survey)', ' (fonction publique, sondage de 2024)');
        h.push('<p class="qmeta">' + esc(ind(q)) + dirNote(q.dir) + '</p>');
        h.push('<div class="tblwrap" role="region" tabindex="0" aria-label="' + cap + '"><table class="data"><caption>' + cap + '</caption><thead><tr><th scope="col">' + tr('Respondent group', 'Groupe de répondants') + '</th><th scope="col"><span class="sw s1" aria-hidden="true"></span>' + tr('Result', 'Résultat') + '</th><th scope="col">' + tr('Compared with all respondents', 'Comparativement à l’ensemble des répondants') + '</th></tr></thead><tbody>');
        var pub = 0;
        D.groups.forEach(function (g) {
          var v = r[g.id] || [null, null];
          if (v[0] !== null) pub++;
          h.push('<tr><th scope="row">' + esc(L(g)) + '</th>' + pctCell(v[0], 1, v[1]) + '<td>' + favour(v[0], q.ps[0], q.dir) + '</td></tr>');
        });
        h.push('<tr class="grp"><th scope="row">' + tr('All respondents', 'Ensemble des répondants') + '</th>' + pctCell(q.ps[0], 3, q.ps[1]) + '<td></td></tr>');
        h.push('</tbody></table></div>');
        out.innerHTML = h.join('');
        st.textContent = tr(pub + ' of ' + D.groups.length + ' groups have a published result for this question.', pub + ' groupes sur ' + D.groups.length + ' ont un résultat publié pour cette question.');
      } else {
        var g = D.groups.filter(function (x) { return x.id === gsel.value; })[0] || D.groups[0];
        var cmp = CFG.explorerComparator || D.groups[1].id;
        var cg = D.groups.filter(function (x) { return x.id === cmp; })[0];
        var theme = tsel.value;
        var cap2 = esc(L(g)) + tr(', public service, 2024 survey', ', fonction publique, sondage de 2024');
        h.push('<div class="tblwrap" role="region" tabindex="0" aria-label="' + cap2 + '"><table class="data wide"><caption>' + cap2 + '</caption><thead><tr><th scope="col">' + tr('Question', 'Question') + '</th><th scope="col"><span class="sw s1" aria-hidden="true"></span>' + esc(L(g)) + '</th><th scope="col"><span class="sw s2" aria-hidden="true"></span>' + esc(L(cg)) + '</th><th scope="col"><span class="sw s3" aria-hidden="true"></span>' + tr('All respondents', 'Ensemble des répondants') + '</th><th scope="col">' + esc(L(g)) + tr(' compared with ', ' comparativement aux ') + esc(L(cg)) + '</th></tr></thead><tbody>');
        var shown = 0, last = null;
        D.q.forEach(function (q) {
          var k = isFr() ? q.ind_fr : q.ind_en;
          if (theme && q.ind_en !== theme) return;
          if (k !== last) { h.push('<tr class="grp"><th colspan="5" scope="colgroup">' + esc(k) + '</th></tr>'); last = k; }
          var r2 = D.r[q.id] || {}, a = (r2[g.id] || [null, null]), b = (r2[cg.id] || [null, null]);
          shown++;
          h.push('<tr><th scope="row">' + esc(qtext(q)) + dirNote(q.dir) + '</th>' + pctCell(a[0], 1, a[1]) + pctCell(b[0], 2, b[1]) + pctCell(q.ps[0], 3, null) + '<td>' + (g.id === cg.id ? '' : favour(a[0], b[0], q.dir)) + '</td></tr>');
        });
        h.push('</tbody></table></div>');
        out.innerHTML = h.join('');
        st.textContent = tr('Showing ' + shown + ' questions for ' + L(g) + '.', shown + ' questions affichées pour : ' + L(g) + '.');
      }
    }
    [qsel, gsel, tsel].forEach(function (s) { s.addEventListener('change', render); });
    document.querySelectorAll('input[name="qxView"]').forEach(function (r) { r.addEventListener('change', render); });
    document.addEventListener('langchange', function () { if (D) { fill(); render(); } });
    st.textContent = tr('Loading survey results…', 'Chargement des résultats du sondage…');
    getJSON(CFG.surveyFile).then(function (d) { D = d; d.q.forEach(function (q) { QI[q.id] = q; }); fill(); chooseRadio('qxView',readParam('qxView')); choose(qsel,readParam('qxQuestion')); choose(gsel,readParam('qxGroup')); choose(tsel,readParam('qxTopic')); st.textContent = ''; render(); })
      .catch(function () { st.textContent = tr('The survey results could not be loaded. Try reloading the page.', 'Les résultats du sondage n’ont pas pu être chargés. Essayez de recharger la page.'); });
  }

  // ------------------------------------------------------------ organization profile
  function initProfile() {
    var sel = document.getElementById('profileOrg'), out = document.getElementById('profileOut'), st = document.getElementById('profileStatus');
    if (!sel || !out) return;
    var P = null, TBS = null, SNPS = null, tbsFailed = false, snpsFailed = false;
    mountResultActions(out,'organization','departments');
    function name(o) { return isFr() ? o.fr : o.en; }
    function fill() {
      var opts = P.orgs.map(function (o, i) { return { value: String(i), text: name(o) }; });
      opts.sort(function (a, b) { return a.text.localeCompare(b.text, isFr() ? 'fr' : 'en'); });
      fillSelect(sel, opts, sel.value, true);
    }
    function findBy(list, o) {
      if (!list) return null;
      var k = norm(o.en).replace(/[^a-z]/g, '');
      for (var i = 0; i < list.length; i++) { if (norm(list[i].en).replace(/[^a-z]/g, '') === k) return list[i]; }
      return null;
    }
    function render() {
      if (!P) return;
      var i = sel.value;
      if (i === '' || !P.orgs[Number(i)]) { out.innerHTML = ''; st.textContent = tr('Choose an organization to see its published results.', 'Choisissez une organisation pour consulter ses résultats publiés.'); saveParams({profileOrg:''}); return; }
      var o = P.orgs[Number(i)], h = [];
      saveParams({profileOrg:o.id || o.en});
      var G = CFG.groupLabel, O = CFG.otherLabel;
      h.push('<div class="card"><h4>' + esc(name(o)) + '</h4>');
      var t = findBy(TBS, o);
      if (TBS) {
        if (t) {
          var diff = (t.vm === null || t.wfa === null) ? null : Math.round((t.vm - t.wfa) * 10) / 10;
          h.push('<p>' + tr('Core public administration, as of March 31, 2025 (TBS).', 'Administration publique centrale, au 31 mars 2025 (SCT).') + '</p><div class="kv">');
          h.push('<div><span class="k">' + tr('Employees', 'Employés') + '</span><span class="v">' + fnum(t.n) + '</span></div>');
          h.push('<div><span class="k">' + tr('Members of visible minorities', 'Membres des minorités visibles') + '</span><span class="v">' + fpct(t.vm, 1) + '</span></div>');
          h.push('<div><span class="k">' + tr('Departmental workforce availability', 'Disponibilité ministérielle') + '</span><span class="v">' + fpct(t.wfa, 1) + '</span></div>');
          h.push('<div><span class="k">' + tr('Difference (points, calculated)', 'Écart (points, calculé)') + '</span><span class="v">' + (diff === null ? tr('Not published', 'Non publié') : (diff > 0 ? '+' : '') + fdec(diff, 1)) + (diff !== null && diff < 0 ? ' <span class="flag">' + tr('Below', 'Inférieure') + '</span>' : '') + '</span></div>');
          h.push('<div><span class="k">' + tr('Black employees', 'Employés noirs') + '</span><span class="v">' + fpct(t.black, 1) + '</span></div>');
          h.push('</div>');
        } else {
          h.push('<p>' + tr('This organization is not in the TBS representation table used here, so no workforce figures are shown.', 'Cette organisation ne figure pas dans le tableau de représentation du SCT utilisé ici; aucun chiffre sur l’effectif n’est donc présenté.') + '</p>');
        }
      }
      if(tbsFailed) h.push('<p role="status">'+tr('Representation data could not be loaded. Survey results remain available.', 'Les données de représentation n’ont pas pu être chargées. Les résultats du sondage restent disponibles.')+'</p>');
      h.push('</div>');
      var g = o.pses.g || {}, oth = o.pses.o || {};
      var cap = tr('2024 survey results in this organization: ', 'Résultats du sondage de 2024 dans cette organisation : ') + L(G) + tr(' and ', ' et ') + L(O);
      h.push('<div class="tblwrap" role="region" tabindex="0" aria-label="' + esc(cap) + '"><table class="data wide"><caption>' + esc(cap) + '</caption><thead><tr><th scope="col">' + tr('Measure', 'Mesure') + '</th><th scope="col"><span class="sw s1" aria-hidden="true"></span>' + esc(L(G)) + '</th><th scope="col"><span class="sw s2" aria-hidden="true"></span>' + esc(L(O)) + '</th><th scope="col">' + esc(L(G)) + tr(' compared with ', ' comparativement aux ') + esc(L(O)) + '</th><th scope="col">' + tr('Public service, ', 'Fonction publique, ') + esc(L(G)) + '</th></tr></thead><tbody>');
      var last = null, pub = 0;
      P.q.forEach(function (q) {
        if (q.t !== last) { h.push('<tr class="grp"><th colspan="5" scope="colgroup">' + esc(L(P.themes[q.t])) + '</th></tr>'); last = q.t; }
        var a = g[q.id] || [null, null], b = oth[q.id] || [null, null];
        if (a[0] !== null) pub++;
        var ps = (CFG.ps && CFG.ps[q.id]) || [null, null];
        h.push('<tr><th scope="row">' + esc(L(q)) + dirNote(q.dir) + ' <span class="qid">' + q.id + '</span></th>' + pctCell(a[0], 1, a[1]) + pctCell(b[0], 2, b[1]) + '<td>' + favour(a[0], b[0], q.dir) + '</td>' + pctCell(ps[0], null, null) + '</tr>');
      });
      h.push('</tbody></table></div>');
      h.push('<p class="tnote">' + tr('“Not published” means the survey suppressed the result, usually because too few people answered. It never means zero. n is the number of respondents who answered.', '« Non publié » signifie que le sondage a supprimé le résultat, en général parce que trop peu de personnes ont répondu. Cela ne veut jamais dire zéro. n est le nombre de répondants qui ont répondu.') + '</p>');
      var sub = CFG.subgroups || [];
      if (sub.length) {
        var cap3 = tr('2024 survey results in this organization, by racial group', 'Résultats du sondage de 2024 dans cette organisation, selon le groupe racial');
        h.push('<div class="tblwrap" role="region" tabindex="0" aria-label="' + esc(cap3) + '"><table class="data wide"><caption>' + esc(cap3) + '</caption><thead><tr><th scope="col">' + tr('Measure', 'Mesure') + '</th>' + sub.map(function (s) { return '<th scope="col">' + esc(L(s)) + '</th>'; }).join('') + '</tr></thead><tbody>');
        (CFG.subgroupQs || []).forEach(function (qid) {
          var q = P.q.filter(function (x) { return x.id === qid; })[0];
          if (!q) return;
          h.push('<tr><th scope="row">' + esc(L(q)) + dirNote(q.dir) + '</th>' + sub.map(function (s) { var v = ((o.pses[s.id] || {})[qid]) || [null, null]; return pctCell(v[0], null, v[1]); }).join('') + '</tr>');
        });
        h.push('</tbody></table></div>');
      }
      var s = findBy(SNPS, o);
      if (SNPS && s && CFG.snpsSets) {
        CFG.snpsSets.forEach(function (set) {
          var data = (s.sets || {})[set.key];
          if (!data) return;
          // Show only the groups with at least one published result in this organization.
          var groups = set.groups.filter(function (x) { return data[x.id] && Object.keys(data[x.id]).length; });
          if (!groups.length) return;
          var capS = L(set.caption);
          h.push('<div class="tblwrap" role="region" tabindex="0" aria-label="' + esc(capS) + '"><table class="data wide"><caption>' + esc(capS) + '</caption><thead><tr><th scope="col">' + tr('Measure', 'Mesure') + '</th>' + groups.map(function (x) { return '<th scope="col">' + esc(L(x)) + '</th>'; }).join('') + '</tr></thead><tbody>');
          Object.keys(set.qs).forEach(function (k) {
            var q = set.qs[k];
            h.push('<tr><th scope="row">' + esc(L(q)) + (q.dir === 'neg' ? ' <span class="dir">' + tr('(lower is better)', '(un résultat plus bas est préférable)') + '</span>' : '') + '</th>' + groups.map(function (x) { var v = (data[x.id] || {})[k]; return pctCell(v === undefined ? null : v, null, null); }).join('') + '</tr>');
          });
          h.push('</tbody></table></div><p class="tnote">' + esc(L(set.note)) + '</p>');
        });
      } else if (SNPS && s) {
        var cap4 = tr('2025 Staffing and Non-Partisanship Survey in this organization', 'Sondage sur la dotation et l’impartialité politique de 2025 dans cette organisation');
        h.push('<div class="tblwrap" role="region" tabindex="0" aria-label="' + esc(cap4) + '"><table class="data wide"><caption>' + esc(cap4) + '</caption><thead><tr><th scope="col">' + tr('Measure', 'Mesure') + '</th>' + CFG.snpsGroups.map(function (x) { return '<th scope="col">' + esc(L(x)) + '</th>'; }).join('') + '</tr></thead><tbody>');
        Object.keys(CFG.snpsQs).forEach(function (k) {
          var q = CFG.snpsQs[k];
          h.push('<tr><th scope="row">' + esc(L(q)) + (q.dir === 'neg' ? ' <span class="dir">' + tr('(lower is better)', '(un résultat plus bas est préférable)') + '</span>' : '') + '</th>' + CFG.snpsGroups.map(function (x) { var v = (s.r[x.id] || {})[k]; return pctCell(v === undefined ? null : v, null, null); }).join('') + '</tr>');
        });
        h.push('</tbody></table></div><p class="tnote">' + esc(L(CFG.snpsNote)) + '</p>');
      }
      if(snpsFailed) h.push('<p role="status">'+tr('Staffing data could not be loaded. Survey results remain available.', 'Les données de dotation n’ont pas pu être chargées. Les résultats du sondage restent disponibles.')+'</p>');
      if (o.branch) h.push('<p><a href="#branches" data-branch-dept="' + esc(o.id) + '">' + tr('See results by branch for this organization', 'Voir les résultats par direction générale pour cette organisation') + '</a></p>');
      out.innerHTML = h.join('');
      st.textContent = tr('Showing results for ', 'Résultats affichés pour ') + name(o) + '. ' + tr(pub + ' of ' + P.q.length + ' measures published for this group.', pub + ' mesures publiées sur ' + P.q.length + ' pour ce groupe.');
    }
    sel.addEventListener('change', render);
    document.addEventListener('langchange', function () { if (P) { fill(); render(); } });
    st.textContent = tr('Loading organizations…', 'Chargement des organisations…');
    var jobs = [getJSON(CFG.orgFile)];
    if (CFG.tbsFile) jobs.push(getJSON(CFG.tbsFile).then(function (d) { TBS = d.orgs; }).catch(function(){tbsFailed=true;}));
    if (CFG.snpsFile) jobs.push(getJSON(CFG.snpsFile).then(function (d) { SNPS = d.orgs; }).catch(function(){snpsFailed=true;}));
    Promise.all(jobs).then(function (r) { P = r[0]; fill(); var saved = readParam('profileOrg'); var at = P.orgs.findIndex(function(o){return String(o.id || o.en) === saved;}); if(at >= 0) choose(sel,String(at)); st.textContent = ''; render(); })
      .catch(function () { st.textContent = tr('The organization data could not be loaded. Try reloading the page.', 'Les données des organisations n’ont pas pu être chargées. Essayez de recharger la page.'); });
  }

  // ------------------------------------------------------------ branch tool
  function initBranches() {
    var dsel = document.getElementById('brDept'), bsel = document.getElementById('brBranch'), msel = document.getElementById('brMeasure');
    var out = document.getElementById('brOut'), st = document.getElementById('brStatus');
    var bwrap = document.getElementById('brBranchWrap'), mwrap = document.getElementById('brMeasureWrap');
    if (!dsel || !out) return;
    var IDX = null, DEPT = null, META = null, requestVersion = 0;
    mountResultActions(out,'branch','branches');
    var G = CFG.groupLabel, O = CFG.otherLabel;
    function view() { var r = document.querySelector('input[name="brView"]:checked'); return r ? r.value : 'branch'; }
    function nm(o) { return isFr() ? o.fr : o.en; }
    function fillDepts() {
      var list = IDX.depts.slice().sort(function (a, b) { return nm(a).localeCompare(nm(b), isFr() ? 'fr' : 'en'); });
      fillSelect(dsel, list.map(function (d) { return { value: d.id, text: nm(d) }; }), dsel.value, true);
    }
    function fillMeasures() {
      var keep = msel.value, groups = {}, order = [];
      IDX.q.forEach(function (q) { if (!groups[q.t]) { groups[q.t] = []; order.push(q.t); } groups[q.t].push({ value: q.id, text: L(q) + ' (' + q.id + ')' }); });
      fillSelect(msel, order.map(function (t) { return { group: L(IDX.themes[t]), items: groups[t] }; }), keep || IDX.q[0].id, false);
    }
    function fillBranches() {
      if (!META) { while (bsel.options.length > 1) bsel.remove(1); bsel.disabled = true; return; }
      var list = META.branches.slice().sort(function (a, b) { return nm(a).localeCompare(nm(b), isFr() ? 'fr' : 'en'); });
      fillSelect(bsel, list.map(function (b) { return { value: b.id, text: nm(b) }; }), bsel.value, true);
      bsel.disabled = false;
    }
    function qLabel(q) {
      return esc(L(q)) + ' <span class="qid">' + q.id + '</span>' + dirNote(q.dir) +
        '<details class="q"><summary>' + tr('Question wording', 'Libellé de la question') + '</summary>' + esc(isFr() ? q.full_fr : q.full_en) + '</details>';
    }
    function headRow(first) {
      return '<thead><tr><th scope="col">' + first + '</th><th scope="col"><span class="sw s1" aria-hidden="true"></span>' + esc(L(G)) + '</th><th scope="col"><span class="sw s2" aria-hidden="true"></span>' + esc(L(O)) + '</th><th scope="col">' + esc(L(G)) + tr(' compared with ', ' comparativement aux ') + esc(L(O)) + '</th></tr></thead>';
    }
    function render() {
      out.innerHTML = '';
      var v = view();
      bwrap.hidden = v !== 'branch';
      mwrap.hidden = v !== 'measure';
      if (!DEPT || !META) { if(!dsel.value) st.textContent = tr('Choose an organization to see published branch results.', 'Choisissez une organisation pour consulter les résultats publiés par direction générale.'); return; }
      saveParams({brDept:dsel.value,brView:v,brBranch:bsel.value,brMeasure:msel.value});
      var h = [];
      if (v === 'branch') {
        var bid = bsel.value;
        if (!bid) { st.textContent = tr('Choose a branch to see its results.', 'Choisissez une direction générale pour voir ses résultats.'); return; }
        var b = META.branches.filter(function (x) { return String(x.id) === bid; })[0];
        if(!b) { st.textContent = tr('Choose a published branch.', 'Choisissez une direction générale publiée.'); return; }
        var rows = DEPT.rows[bid] || {};
        var cap = L(G) + tr(' and ', ' et ') + L(O) + ', ' + nm(b) + tr(', 2024 survey', ', sondage de 2024');
        h.push('<div class="tblwrap" role="region" tabindex="0" aria-label="' + esc(cap) + '"><table class="data wide"><caption>' + esc(cap) + '</caption>' + headRow(tr('Measure', 'Mesure')) + '<tbody>');
        var lastT = null, published = 0;
        IDX.q.forEach(function (q) {
          if (q.t !== lastT) { h.push('<tr class="grp"><th colspan="4" scope="colgroup">' + esc(L(IDX.themes[q.t])) + '</th></tr>'); lastT = q.t; }
          var r = rows[q.id] || [null, null, null, null];
          if (r[0] !== null) published++;
          h.push('<tr><th scope="row">' + qLabel(q) + '</th>' + pctCell(r[0], 1, r[1]) + pctCell(r[2], 2, r[3]) + '<td>' + favour(r[0], r[2], q.dir) + '</td></tr>');
        });
        h.push('</tbody></table></div>');
        out.innerHTML = h.join('');
        st.textContent = tr(nm(b) + ': ' + published + ' of ' + IDX.q.length + ' measures published for this group.', nm(b) + ' : ' + published + ' mesures publiées sur ' + IDX.q.length + ' pour ce groupe.');
      } else {
        var qid = msel.value || IDX.q[0].id;
        var q = IDX.q.filter(function (x) { return x.id === qid; })[0] || IDX.q[0];
        var list = META.branches.slice().sort(function (a, b) { return nm(a).localeCompare(nm(b), isFr() ? 'fr' : 'en'); });
        var cap2 = L(q) + ' (' + q.id + '), ' + nm(META) + tr(', 2024 survey', ', sondage de 2024');
        h.push('<p>' + qLabel(q) + '</p>');
        h.push('<div class="tblwrap" role="region" tabindex="0" aria-label="' + esc(cap2) + '"><table class="data wide"><caption>' + esc(cap2) + '</caption>' + headRow(tr('Branch', 'Direction générale')) + '<tbody>');
        var pub = 0;
        list.forEach(function (b) {
          var r = (DEPT.rows[b.id] || {})[qid] || [null, null, null, null];
          if (r[0] !== null) pub++;
          h.push('<tr><th scope="row">' + esc(nm(b)) + '</th>' + pctCell(r[0], 1, r[1]) + pctCell(r[2], 2, r[3]) + '<td>' + favour(r[0], r[2], q.dir) + '</td></tr>');
        });
        h.push('</tbody></table></div>');
        out.innerHTML = h.join('');
        st.textContent = tr(pub + ' of ' + list.length + ' branches have a published result for this group on this measure.', pub + ' directions générales sur ' + list.length + ' ont un résultat publié pour ce groupe pour cette mesure.');
      }
    }
    function loadDept(id, savedBranch) {
      var version = ++requestVersion;
      DEPT = null; META = null; out.innerHTML = ''; bsel.value = ''; fillBranches();
      saveParams({brDept:id,brBranch:savedBranch || '',brView:view(),brMeasure:msel.value});
      if (!id) { st.textContent = tr('Choose an organization to see published branch results.', 'Choisissez une organisation pour consulter les résultats publiés par direction générale.'); return; }
      META = IDX.depts.filter(function (d) { return String(d.id) === String(id); })[0];
      if (!META) { st.textContent = tr('No branch results are published for this group in this organization.', 'Aucun résultat par direction générale n’est publié pour ce groupe dans cette organisation.'); return; }
      st.textContent = tr('Loading branch results…', 'Chargement des résultats par direction générale…');
      bsel.disabled = true;
      getJSON(CFG.branchDir + id + '.json').then(function (d) { if(version!==requestVersion)return; DEPT = d; fillBranches(); if(savedBranch) choose(bsel,savedBranch); render(); })
        .catch(function () { if(version!==requestVersion)return; st.textContent = tr('The branch data could not be loaded. Choose the organization again or reload the page.', 'Les données par direction générale n’ont pas pu être chargées. Choisissez de nouveau l’organisation ou rechargez la page.'); });
    }
    dsel.addEventListener('change', function () { loadDept(dsel.value); });
    bsel.addEventListener('change', render);
    msel.addEventListener('change', render);
    document.querySelectorAll('input[name="brView"]').forEach(function (r) { r.addEventListener('change', render); });
    document.addEventListener('langchange', function () { if (IDX) { fillDepts(); fillMeasures(); fillBranches(); render(); } });
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('[data-branch-dept]') : null;
      if (!a || !IDX) return;
      var id = a.getAttribute('data-branch-dept');
      if(!choose(dsel,id)) return; loadDept(id);
      setTimeout(function () { dsel.focus(); }, 0);
    });
    getJSON(CFG.branchDir + 'index.json').then(function (d) { IDX = d; fillDepts(); fillMeasures(); chooseRadio('brView',readParam('brView')); choose(msel,readParam('brMeasure')); var savedDept=readParam('brDept'), savedBranch=readParam('brBranch'); if(savedDept && choose(dsel,savedDept)) loadDept(savedDept,savedBranch); else {saveParams({brDept:'',brBranch:''}); render();} })
      .catch(function () { st.textContent = tr('The branch list could not be loaded. Try reloading the page.', 'La liste des directions générales n’a pas pu être chargée. Essayez de recharger la page.'); });
  }

  // ------------------------------------------------------------ AI box
  function initAI() {
    var box = document.getElementById('aiBox');
    if (!box || !window.GCAI) return;
    window.GCAI.render(box, { question: function () { return L(CFG.aiQuestion); }, about: function () { return L(CFG.aiAbout); } });
  }

  // ------------------------------------------------------------ start
  function start() {
    document.querySelectorAll('[data-lang-btn]').forEach(function (b) { b.addEventListener('click', function () { applyLang(b.getAttribute('data-lang-btn'), true); }); });
    document.querySelectorAll('[data-theme-btn]').forEach(function (b) { b.addEventListener('click', function () { setTheme(b.getAttribute('data-theme-btn')); }); });
    document.querySelectorAll('[data-size-btn]').forEach(function (b) { b.addEventListener('click', function () { setSize(Number(b.getAttribute('data-size-btn'))); }); });
    document.querySelectorAll('[data-toggle]').forEach(function (b) { b.addEventListener('click', function () { var c = b.getAttribute('data-toggle'); setToggle(c, !root.classList.contains(c)); }); });
    var th = getPref('theme');
    if (['light','dark','contrast'].indexOf(th)===-1) th=null;
    if (!th) th = (window.matchMedia && window.matchMedia('(prefers-contrast: more)').matches) ? 'contrast' : ((window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light');
    setTheme(th);
    setSize(Number(getPref('size') || 0));
    setToggle('easy', getPref('easy') === '1');
    setToggle('altfont', getPref('altfont') === '1');
    applyLang(LANG, false);
    document.querySelectorAll('table[data-sortable="true"]').forEach(initSort);
    initFilters();
    initExplorer();
    initProfile();
    initBranches();
    initAI();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
