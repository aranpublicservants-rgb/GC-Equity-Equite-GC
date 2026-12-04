// Visual change report: screenshots the main pages from two copies of the site (the main branch and a pull
// request) in English on desktop and French on a phone, and measures how much of each picture changed.
// It reports; it does not decide whether a change is right. Intended changes are expected.
// Usage: node tests/visual-changes-browser.cjs <base-root> <candidate-root> <output-dir>
const {chromium} = require('playwright'); const {PNG} = require('pngjs'); const pixelmatch = require('pixelmatch').default || require('pixelmatch');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const [baseRoot, headRoot, outDir] = process.argv.slice(2).map(p => p && path.resolve(p));
if (!baseRoot || !headRoot || !outDir) { console.error('usage: <base-root> <candidate-root> <output-dir>'); process.exit(2); }
const prefix = '/GC-Equity-Equite-GC/';
const mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.csv': 'text/csv', '.gz': 'application/gzip', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2'};
const serve = root => new Promise(resolve => { const s = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); if (!u.pathname.startsWith(prefix)) { res.writeHead(404); return res.end(); }
  let f = path.resolve(root, decodeURIComponent(u.pathname.slice(prefix.length))); if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'content-type': mime[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res);
}); s.listen(0, '127.0.0.1', () => resolve({s, url: 'http://127.0.0.1:' + s.address().port + prefix})); });
const PAGES = ['index.html', 'organizations.html', 'isc/', 'dfo/', 'women-femmes/', 'racialized-racises/', 'barrier-comparisons/',
  'duty-to-accommodate/', 'recourse/', 'staffing.html', 'explorer.html', 'equity-history/'];
const VIEWS = [['en', 1280, 900], ['fr', 390, 844]];
(async () => {
  fs.mkdirSync(outDir, {recursive: true});
  const a = await serve(baseRoot), b = await serve(headRoot); const browser = await chromium.launch(); const rows = [];
  async function shot(url, lang, w, h) {
    const ctx = await browser.newContext({viewport: {width: w, height: h}, reducedMotion: 'reduce'}); const p = await ctx.newPage();
    await p.goto(url + (url.includes('?') ? '&' : '?') + 'lang=' + lang, {waitUntil: 'load', timeout: 60000}).catch(() => {});
    await p.waitForTimeout(2500); await p.addStyleTag({content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'});
    const buf = await p.screenshot({fullPage: false}); await ctx.close(); return PNG.sync.read(buf);
  }
  for (const page of PAGES) for (const [lang, w, h] of VIEWS) {
    const name = (page.replace(/\/$/, '').replace(/[^a-z0-9]+/gi, '-') || 'home') + '-' + lang + '-' + w;
    const before = await shot(a.url + page, lang, w, h), after = await shot(b.url + page, lang, w, h);
    const diff = new PNG({width: w, height: h});
    const changed = pixelmatch(before.data, after.data, diff.data, w, h, {threshold: 0.12});
    const pct = Math.round(changed / (w * h) * 1000) / 10;
    if (changed) { fs.writeFileSync(path.join(outDir, name + '-before.png'), PNG.sync.write(before)); fs.writeFileSync(path.join(outDir, name + '-after.png'), PNG.sync.write(after)); fs.writeFileSync(path.join(outDir, name + '-diff.png'), PNG.sync.write(diff)); }
    rows.push({page, lang, width: w, pct}); console.log(`${pct.toFixed(1).padStart(5)}% changed  ${page} ${lang} ${w}px`);
  }
  const md = ['# Visual changes against the main branch', '', 'First screen of each page. English on desktop, French on a phone. Pictures of changed views are in the run artifact.', '',
    '| Page | View | Share of screen changed |', '|---|---|---|', ...rows.map(r => `| ${r.page} | ${r.lang} ${r.width}px | ${r.pct}% |`)].join('\n') + '\n';
  fs.writeFileSync(path.join(outDir, 'summary.md'), md);
  await browser.close(); a.s.close(); b.s.close();
})().catch(e => { console.error(e); process.exitCode = 1; });
