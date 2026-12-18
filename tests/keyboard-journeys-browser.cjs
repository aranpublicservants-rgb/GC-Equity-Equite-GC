// Keyboard-only visitor journeys in English and French, on desktop and phone: skip links, finding a department,
// the profile section menu, a staffing question, the language switch, the accommodation search and its spoken count,
// and table sorting. Complements keyboard-reflow-browser.cjs (per-page reach, focus and traps).
// Usage: node tests/keyboard-journeys-browser.cjs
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

const results = []; const log = (j, step, ok, info = '') => { results.push({j, step, ok, info}); console.log((ok ? 'PASS ' : 'FAIL ') + j + ' | ' + step + (info ? ' | ' + info : '')); };
async function tabTo(p, test, max = 120) {
  for (let i = 0; i < max; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(test)) return true; }
  return false;
}
const focusInfo = p => p.evaluate(() => { const e = document.activeElement; return e ? e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' "' + (e.getAttribute('aria-label') || e.innerText || e.value || '').trim().slice(0, 40).replace(/\s+/g, ' ') + '"' : 'none'; });
(async () => {
  const {server, base} = await serve(); const b = await chromium.launch();
  for (const [vw, vh] of [[1280, 900], [390, 844]]) for (const lang of ['en', 'fr']) {
    const tag = `${lang} ${vw}`; const ctx = await b.newContext({viewport: {width: vw, height: vh}}); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 100)));
    // J1: skip links on the homepage
    await p.goto(base + 'index.html?lang=' + lang); await p.waitForTimeout(1200);
    await p.keyboard.press('Tab'); const s1 = await focusInfo(p);
    await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const afterSkip = await p.evaluate(() => { const e = document.activeElement; return !!(e && e.closest('main')) || (e && e.id === 'main') || (e && e.tagName === 'MAIN'); });
    log('J1 skip ' + tag, 'first Tab stop is a skip link and Enter moves focus into main', /skip|passer/i.test(s1) && afterSkip, s1 + ' -> ' + await focusInfo(p));
    await p.goto(base + 'index.html?lang=' + lang); await p.waitForTimeout(1200);
    await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); const s2 = await focusInfo(p);
    const href2 = await p.evaluate(() => document.activeElement.getAttribute('href'));
    const target2 = href2 && href2.startsWith('#') ? await p.evaluate(h => { const t = document.querySelector(h); return t ? !!t.getClientRects().length : null; }, href2) : 'n/a';
    if (/skip|passer/i.test(s2)) { await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
    const vis2 = await p.evaluate(() => !!document.activeElement.getClientRects().length);
    log('J1 skip ' + tag, 'second skip link lands on a visible control', /skip|passer/i.test(s2) && vis2, s2 + ' href=' + href2 + ' hidden before=' + (target2 === false) + ' -> ' + await focusInfo(p) + ' visible=' + vis2);
    // J2: homepage -> A-Z directory -> find ISC -> profile
    await p.goto(base + 'organizations.html?lang=' + lang); await p.waitForTimeout(1500);
    // The desktop contents rail also has a search input. J2 must exercise the
    // organization finder, not the first search input in the page's tab order.
    const found = await tabTo(p, () => document.activeElement?.matches('#static-org-directory #q[role="combobox"]'));
    let opened = false, statusTxt = '';
    if (found) {
      await p.keyboard.type(lang === 'fr' ? 'Services aux Autochtones' : 'Indigenous Services'); await p.waitForTimeout(600);
      statusTxt = await p.evaluate(() => { const s = document.querySelector('#static-org-directory #count[role="status"]'); return s && !s.hidden ? s.textContent.trim() : ''; });
      opened = await tabTo(p, () => { const e = document.activeElement; return e && e.matches('#org-profile-groups a[href]') && /\/isc\/$/.test(new URL(e.href).pathname); }, 60);
      if (opened) { await Promise.all([p.waitForLoadState('load'), p.keyboard.press('Enter')]); await p.waitForTimeout(1500); }
    }
    const correctCount = statusTxt === (lang === 'fr' ? '1 profil trouvé.' : '1 profile found.');
    log('J2 find department ' + tag, 'type in the directory search, hear a result count, reach and open ISC by keyboard', found && correctCount && opened && /\/isc\//.test(p.url()), 'search=' + found + ' status="' + statusTxt + '" url=' + p.url().replace(base, ''));
    // J3: profile section menu and staffing question by keyboard
    if (!/\/isc\//.test(p.url())) { await p.goto(base + 'isc/?lang=' + lang); await p.waitForTimeout(2000); }
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
    // The section menu is a disclosure on phones: open it with Enter first when it is closed.
    const isLink = () => { const e = document.activeElement; return e && e.tagName === 'A' && /^#(hiring|embauche)$/.test(e.getAttribute('href')) && !e.closest('details:not([open])'); };
    const isMenu = () => { const e = document.activeElement; return e && e.tagName === 'SUMMARY' && !!e.parentElement.querySelector('a[href="#hiring"],a[href="#embauche"]') && !e.parentElement.open; };
    let navOk = false;
    for (let i = 0; i < 150 && !navOk; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(isMenu)) await p.keyboard.press('Enter'); navOk = await p.evaluate(isLink); }
    let landed = '';
    if (navOk) { await p.keyboard.press('Enter'); await p.waitForTimeout(700); landed = await p.evaluate(() => { const t = document.getElementById('hiring').getClientRects().length ? document.getElementById('hiring') : document.getElementById('embauche'); const r = t.getBoundingClientRect(); return location.hash + ' top=' + Math.round(r.top); }); }
    if (!navOk) { const ms = await p.evaluate(() => { const sel = [...document.querySelectorAll('select')].find(x => x.getClientRects().length && [...x.options].some(o => /#(hiring|embauche)$/.test(o.value))); if (!sel) return null; sel.id = sel.id || 'gce-test-section-select'; return '#' + sel.id; });
      if (ms) { await p.focus(ms); const v = await p.evaluate(m => [...document.querySelector(m).options].find(o => /#(hiring|embauche)$/.test(o.value)).value, ms); await p.selectOption(ms, v); await p.waitForTimeout(700); landed = await p.evaluate(() => { const t = document.getElementById('hiring').getClientRects().length ? document.getElementById('hiring') : document.getElementById('embauche'); return location.hash + ' top=' + Math.round(t.getBoundingClientRect().top); }); }
      log('J3 section menu (phone select) ' + tag, 'phone section selector moves to Hiring', !!ms && /top=-?\d{1,3}$/.test(landed), (ms || 'no section select') + ' ' + landed); }
    else log('J3 section menu ' + tag, 'section menu link reachable and moves to Hiring', navOk && /#(hiring|embauche) top=-?\d{1,3}$/.test(landed), landed || 'link not reached (phone may use a select)');
    const selOk = await tabTo(p, () => { const e = document.activeElement; return e && e.tagName === 'SELECT' && !!e.closest('#staff-explorer-' + document.documentElement.lang.slice(0, 2)); }, 80);
    let changed = false, before = '', after = '';
    if (selOk) {
      before = await p.evaluate(() => { const l = document.documentElement.lang.slice(0, 2); return (document.querySelector('#staff-explorer-' + l + ' .psx-output h3') || {}).textContent || ''; });
      await p.keyboard.press('ArrowDown'); await p.waitForTimeout(800);
      after = await p.evaluate(() => { const l = document.documentElement.lang.slice(0, 2); return (document.querySelector('#staff-explorer-' + l + ' .psx-output h3') || {}).textContent || ''; });
      changed = before !== after && !!after;
    }
    log('J3 staffing ' + tag, 'staffing question select operable with arrow keys and the result heading changes', selOk && changed, (before + ' -> ' + after).slice(0, 140));
    // J4: language switch by keyboard keeps focus on a control
    await p.goto(base + 'isc/?lang=' + lang); await p.waitForTimeout(1500);
    const sw = await tabTo(p, () => { const e = document.activeElement; return e && /^(Français|English)$/.test((e.textContent || '').trim()); }, 20);
    let sw2 = '';
    if (sw) { await p.keyboard.press('Enter'); await p.waitForTimeout(1200); sw2 = await p.evaluate(() => document.documentElement.lang + ' focus=' + (document.activeElement ? document.activeElement.tagName : 'none')); }
    log('J4 language ' + tag, 'language switch reachable early, changes page language, focus not lost to the page body', sw && !sw2.startsWith(lang) && !/focus=BODY|focus=none/.test(sw2), sw2 + ' url=' + p.url().replace(base, ''));
    // J5: accommodation comparison search announces its result count
    await p.goto(base + 'duty-to-accommodate/?lang=' + lang + '#compare'); await p.waitForTimeout(1500);
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); const h = document.getElementById('compare'); h && h.setAttribute('tabindex', '-1'); h && h.focus(); });
    const srch = await tabTo(p, () => { const e = document.activeElement; return e && e.type === 'search'; }, 30);
    let st = '';
    if (srch) { await p.keyboard.type('Statistics'); await p.waitForTimeout(700); st = await p.evaluate(() => { const s = document.getElementById('resultsCount'); return s ? s.textContent.trim() : 'no status region'; }); }
    log('J5 accommodation search ' + tag, 'search reachable and the live status reports the filtered count', srch && /^[1-9]\d?\D*(of|sur) 92\b/.test(st), 'reached=' + srch + ' status=' + st + ' focus=' + await focusInfo(p));
    // J6: barrier comparison table sorting by keyboard
    await p.goto(base + 'barrier-comparisons/?lang=' + lang + '#' + lang + '-q86'); await p.waitForTimeout(1500);
    await p.evaluate(l => { const s = document.getElementById(l + '-q86'); s.setAttribute('tabindex', '-1'); s.focus(); }, lang);
    const sortB = await tabTo(p, () => { const e = document.activeElement; return e && e.tagName === 'BUTTON' && !!e.closest('th'); }, 25);
    let sortInfo = '';
    if (sortB) { const b4 = await p.evaluate(() => document.activeElement.closest('th').getAttribute('aria-sort')); await p.keyboard.press('Enter'); await p.waitForTimeout(400); const af = await p.evaluate(() => { const th = document.activeElement && document.activeElement.closest('th'); return th ? th.getAttribute('aria-sort') : 'focus lost:' + (document.activeElement || {}).tagName; }); sortInfo = b4 + ' -> ' + af; }
    log('J6 table sort ' + tag, 'column sort button reachable, Enter sorts and aria-sort reports the order, focus stays', sortB && /(ascending|descending)$/.test(sortInfo), sortInfo);
    if (errs.length) log('errors ' + tag, 'no script errors during journeys', false, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  const fails = results.filter(r => !r.ok); console.log('\n' + (results.length - fails.length) + ' passed, ' + fails.length + ' failed');
  await b.close(); server.close();
  process.exitCode = fails.length ? 1 : 0;
})();
