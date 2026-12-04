// Reads Chromium's accessibility tree, the information NVDA, JAWS and VoiceOver receive, for the main pages in
// English and French on desktop and phone. Fails on unnamed controls or images, tables without header cells, a
// missing or repeated main landmark, more than one site banner, h1 count other than one, or the wrong page language.
// It does not replace listening with a screen reader.
// Usage: node tests/screen-reader-tree-browser.cjs
// for each page in English and French, desktop and phone, and lists what a screen reader user would miss.
const {chromium} = require('playwright');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const root = path.resolve(__dirname, '..'), prefix = '/GC-Equity-Equite-GC/';
const mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.csv': 'text/csv', '.gz': 'application/gzip', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.b64': 'text/plain'};
const serve = () => new Promise(resolve => { const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (!u.pathname.startsWith(prefix)) { res.writeHead(404); return res.end(); }
  let f = path.resolve(root, decodeURIComponent(u.pathname.slice(prefix.length)));
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'content-type': mime[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res);
}); server.listen(0, '127.0.0.1', () => resolve({server, base: 'http://127.0.0.1:' + server.address().port + prefix})); });

const pages = ['index.html', 'organizations.html', 'isc/', 'dfo/', 'women-femmes/', 'communities/black/', 'barrier-comparisons/',
  'duty-to-accommodate/', 'recourse/', 'staffing.html', 'explorer.html', 'where-data-agree.html', 'equity-history/',
  'systemic-change/', 'accessibility-inclusion/disability-data.html', 'racism-hazard-prevention/', 'branch-equity.html'];
const interactive = new Set(['button', 'link', 'combobox', 'textbox', 'searchbox', 'checkbox', 'radio', 'slider', 'listbox', 'menuitem', 'tab', 'switch', 'spinbutton']);
(async () => {
  const {server, base} = await serve(); const b = await chromium.launch(); const out = [];
  for (const [w, h] of [[1280, 900], [390, 844]]) for (const lang of ['en', 'fr']) for (const pg of pages) {
    const ctx = await b.newContext({viewport: {width: w, height: h}}); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
    await p.goto(base + pg + (pg.includes('?') ? '&' : '?') + 'lang=' + lang, {waitUntil: 'load'}).catch(e => errs.push(String(e).slice(0, 120)));
    await p.waitForTimeout(1800);
    const cdp = await ctx.newCDPSession(p); await cdp.send('Accessibility.enable');
    const {nodes} = await cdp.send('Accessibility.getFullAXTree');
    const f = {page: pg, lang, w, unnamed: [], imgNoName: 0, tablesNoHeaders: 0, h1: 0, landmarks: {}, htmlLang: await p.evaluate(() => document.documentElement.lang), errs};
    const byId = new Map(nodes.map(n => [n.nodeId, n]));
    for (const n of nodes) {
      if (n.ignored) continue; const role = n.role && n.role.value; const name = (n.name && n.name.value || '').trim();
      if (interactive.has(role) && !name) { f.unnamed.push(role + (n.backendDOMNodeId ? '#' + n.backendDOMNodeId : '')); }
      if ((role === 'image' || role === 'img') && !name) f.imgNoName++;
      if (role === 'heading' && (n.properties || []).some(q => q.name === 'level' && q.value.value === 1)) f.h1++;
      if (['banner', 'navigation', 'main', 'contentinfo', 'complementary', 'search', 'region'].includes(role)) f.landmarks[role] = (f.landmarks[role] || 0) + 1;
      if (role === 'table') {
        const stack = [...(n.childIds || [])]; let hdr = false, seen = 0;
        while (stack.length && seen < 4000) { const c = byId.get(stack.pop()); seen++; if (!c) continue; const r = c.role && c.role.value; if (r === 'columnheader' || r === 'rowheader') { hdr = true; break; } stack.push(...(c.childIds || [])); }
        if (!hdr) f.tablesNoHeaders++;
      }
    }
    // Describe unnamed controls by their DOM so they can be fixed.
    f.unnamedDetail = await p.evaluate(() => [...document.querySelectorAll('button,a[href],select,input:not([type=hidden]),textarea,[role=button],[role=link],[role=combobox],[tabindex]:not([tabindex="-1"])')]
      .filter(e => e.offsetParent !== null || e.getClientRects().length)
      .filter(e => { const t = (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') && [...e.getAttribute('aria-labelledby').split(/\s+/)].map(i => (document.getElementById(i) || {}).textContent || '').join('') || e.innerText || e.title || e.value || e.alt || (e.labels && [...e.labels].map(l => l.textContent).join('')) || e.querySelector && (e.querySelector('img[alt]') || {}).alt || '').trim(); return !t; })
      .slice(0, 6).map(e => e.outerHTML.slice(0, 160)));
    out.push(f); await ctx.close();
  }
  let failed = 0;
  for (const f of out) {
    const issues = [];
    if (f.unnamed.length) issues.push('unnamed controls ' + f.unnamed.length + ' ' + JSON.stringify(f.unnamedDetail));
    if (f.imgNoName) issues.push('images without text ' + f.imgNoName);
    if (f.tablesNoHeaders) issues.push('tables without header cells ' + f.tablesNoHeaders);
    if (f.h1 !== 1) issues.push('h1 count ' + f.h1);
    if (!f.landmarks.main) issues.push('no main');
    if ((f.landmarks.main || 0) > 1) issues.push('main x' + f.landmarks.main);
    if ((f.landmarks.banner || 0) > 1) issues.push('banner x' + f.landmarks.banner);
    if (!f.htmlLang.startsWith(f.lang)) issues.push('html lang ' + f.htmlLang);
    if (f.errs.length) issues.push('errors ' + f.errs.join(' | '));
    if (issues.length) failed++;
    console.log(f.w, f.lang, f.page, issues.length ? '\n   ' + issues.join('\n   ') : 'OK');
  }
  await b.close(); server.close();
  process.exitCode = failed ? 1 : 0;
})();
