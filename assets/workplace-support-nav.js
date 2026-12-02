/* Related-page links for the workplace rights and support pages of GC Equity.
   Navigation only: no data, storage or network requests. */
(function () {
  'use strict';
  var script = document.currentScript;
  if (!script) return;
  var root = new URL('../', script.src);
  var pages = [
    {path: 'duty-to-accommodate/', en: 'Accessibility and accommodation', fr: 'Accessibilité et mesures d’adaptation', query: true},
    {path: 'recourse/', en: 'Recourse, complaints and deadlines', fr: 'Recours, plaintes et délais', query: true},
    {path: 'racism-hazard-prevention/', en: 'Racism and discrimination as workplace hazards', fr: 'Le racisme et la discrimination comme risques au travail', frFile: 'index-fr.html'},
    {path: 'career-development/', en: 'Career development', fr: 'Perfectionnement professionnel', frFile: 'index-fr.html?lang=fr'},
    {path: 'youth-and-students/', en: 'Youth and students', fr: 'Jeunes et étudiants', query: true},
    {path: 'systemic-change/', en: 'Systemic change tools', fr: 'Outils de changement systémique', query: true}
  ];
  var label = {en: 'Workplace rights and support', fr: 'Droits et soutien au travail'};
  var nav;

  function lang() {
    return (document.documentElement.lang || 'en').slice(0, 2) === 'fr' ? 'fr' : 'en';
  }
  function href(page, l) {
    var u = new URL(page.path, root);
    if (l === 'fr' && page.frFile) return new URL(page.frFile, u).href;
    if (page.query) u.searchParams.set('lang', l);
    return u.href;
  }
  function current(page) {
    return location.pathname.indexOf(new URL(page.path, root).pathname) === 0;
  }
  function render() {
    var l = lang();
    if (!nav) {
      nav = document.createElement('nav');
      nav.id = 'gce-workplace-support';
      nav.className = 'gce-workplace-support';
    }
    nav.setAttribute('aria-label', label[l]);
    nav.setAttribute('lang', l);
    nav.textContent = '';
    var title = document.createElement('p');
    title.className = 'gce-workplace-support-title';
    title.textContent = label[l];
    nav.appendChild(title);
    var list = document.createElement('ul');
    pages.forEach(function (page) {
      var item = document.createElement('li');
      var a = document.createElement('a');
      a.href = href(page, l);
      a.textContent = page[l];
      if (current(page)) a.setAttribute('aria-current', 'page');
      item.appendChild(a);
      list.appendChild(item);
    });
    nav.appendChild(list);
    place();
  }
  function place() {
    if (nav.isConnected) return;
    var footers = Array.prototype.filter.call(document.querySelectorAll('footer'), function (f) {
      return !f.closest('main') && !f.closest('#gce-global-shell');
    });
    var target = footers[footers.length - 1];
    if (target && target.parentNode) target.parentNode.insertBefore(nav, target);
    else document.body.appendChild(nav);
  }
  function style() {
    if (document.getElementById('gce-workplace-support-style')) return;
    var s = document.createElement('style');
    s.id = 'gce-workplace-support-style';
    s.textContent = '.gce-workplace-support{box-sizing:border-box;max-width:1120px;margin:2rem auto 1rem;padding:1rem 1.25rem;border-top:3px solid #2D6099;font:1rem/1.5 system-ui,-apple-system,"Segoe UI",Arial,sans-serif}' +
      '.gce-workplace-support-title{font-weight:700;margin:0 0 .5rem}' +
      '.gce-workplace-support ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:.5rem .75rem}' +
      '.gce-workplace-support li{margin:0}' +
      '.gce-workplace-support a{display:inline-flex;align-items:center;min-height:44px;padding:.35rem .75rem;border:1px solid currentColor;border-radius:.4rem;text-decoration:underline;overflow-wrap:anywhere}' +
      '.gce-workplace-support a[aria-current="page"]{font-weight:700;text-decoration:none;border-width:2px}' +
      '.gce-workplace-support a:focus-visible{outline:3px solid currentColor;outline-offset:3px}' +
      '@media print{.gce-workplace-support{display:none}}';
    document.head.appendChild(s);
  }
  function start() {
    style();
    render();
    new MutationObserver(render).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
    var pending = false;
    new MutationObserver(function () {
      if (pending || nav.isConnected) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; place(); });
    }).observe(document.body, {childList: true, subtree: true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
})();
