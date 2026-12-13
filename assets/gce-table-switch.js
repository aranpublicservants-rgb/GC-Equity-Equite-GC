/* Shows one table at a time from a group of tables that share a structure.
   Every table stays in the page; this only adds a selector and hides the others.
   Groups are written by scripts/apply-table-switches.py from data/table-switches.json. */
(function () {
  'use strict';
  var n = 0;
  function span(lang, text) {
    var s = document.createElement('span');
    s.className = lang; s.lang = lang + '-CA'; s.textContent = text;
    return s;
  }
  // On pages that hold each language in its own container (department pages use
  // #lang-en and #lang-fr), a group shows its selector in that container's language only.
  function own(box) {
    var host = box.parentElement && box.parentElement.closest('[lang]');
    if (!host || host === document.documentElement) return '';
    var l = (host.getAttribute('lang') || '').slice(0, 2).toLowerCase();
    return l === 'en' || l === 'fr' ? l : '';
  }
  function words(box, el, attrEn, attrFr, fallbackEn, fallbackFr) {
    var l = own(box);
    var en = el.getAttribute(attrEn) || fallbackEn, fr = el.getAttribute(attrFr) || fallbackFr;
    if (l) return [document.createTextNode(l === 'fr' ? fr : en)];
    return [span('en', en), span('fr', fr)];
  }
  function init(box) {
    if (box.getAttribute('data-ready')) return;
    var items = Array.prototype.filter.call(box.children, function (c) { return c.classList.contains('gce-switch-item'); });
    if (items.length < 2) return;
    box.setAttribute('data-ready', '1');
    var name = 'gce-switch-' + (++n);
    var fs = document.createElement('fieldset');
    fs.className = 'gce-switch-ctl';
    var lg = document.createElement('legend');
    words(box, box, 'data-legend-en', 'data-legend-fr', 'Show', 'Afficher').forEach(function (x) { lg.appendChild(x); });
    fs.appendChild(lg);
    var opts = document.createElement('div');
    opts.className = 'gce-switch-opts';
    var inputs = items.map(function (item, i) {
      var label = document.createElement('label');
      var input = document.createElement('input');
      input.type = 'radio'; input.name = name; input.value = String(i);
      label.appendChild(input);
      words(box, item, 'data-label-en', 'data-label-fr', '', '').forEach(function (x) { label.appendChild(x); });
      opts.appendChild(label);
      input.addEventListener('change', function () { if (input.checked) show(i); });
      return input;
    });
    fs.appendChild(opts);
    box.insertBefore(fs, box.firstChild);
    box.classList.add('is-switching');
    function show(i) {
      items.forEach(function (item, j) { if (j === i) item.removeAttribute('hidden'); else item.setAttribute('hidden', ''); });
      inputs[i].checked = true;
    }
    box.gceShow = show;
    box.gceItems = items;
    show(0);
  }
  function followHash() {
    var id = decodeURIComponent((location.hash || '').slice(1));
    var el = id && document.getElementById(id);
    if (!el) return;
    var item = el.closest && el.closest('.gce-switch-item');
    var box = item && item.parentNode;
    if (box && box.gceShow) {
      box.gceShow(box.gceItems.indexOf(item));
      el.scrollIntoView();
    }
  }
  function start() {
    Array.prototype.forEach.call(document.querySelectorAll('.gce-switch[data-gce-switch]'), init);
    followHash();
  }
  window.addEventListener('hashchange', followHash);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
