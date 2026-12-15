/* Browser checks for the systemic change tools, in English and French, at desktop and phone widths.
   Run by the browser smoke workflow: npm install --no-save playwright axe-core, then node tests/systemic-change-browser.cjs
   CHROME_PATH may name a local Chrome or Chromium when the Playwright browser is not installed. */
const { chromium, devices } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.gz': 'application/gzip', '.csv': 'text/csv; charset=utf-8', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  fs.readFile(file, (err, bytes) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(bytes);
  });
});

const EM_DASH = String.fromCharCode(8212);
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
/* The four review tools share one page with a tab each; the commitments tracker is a section of the Call to Action page. */
const TOOLS = ['decision-tools/?tool=hr-process-toolkit', 'decision-tools/?tool=managers-equity-toolkit', 'decision-tools/?tool=decision-equity-check', 'decision-tools/?tool=equity-impact-simulator', '../call-to-action.html', 'invisible-work-project/', 'global-public-service-equity/'];
const withLang = (t, lang) => t + (t.includes('?') ? '&' : '?') + 'lang=' + lang;
/* Remaining old addresses open the tool that replaced them. Retired batch 1 shortcuts are covered by canonical destination checks below. */
const REDIRECTS = [
  ['hr-process-toolkit/', 'decision-tools/?tool=hr-process-toolkit', ''],
  ['managers-equity-toolkit/', 'decision-tools/?tool=managers-equity-toolkit', ''],
  ['decision-equity-check/', 'decision-tools/?tool=decision-equity-check', ''],
  ['equity-impact-simulator/', 'decision-tools/?tool=equity-impact-simulator', ''],
  ['commitments-tracker/', 'call-to-action.html', '']
];

async function audit(page, label) {
  if (!await page.evaluate(() => typeof window.axe === 'object')) await page.addScriptTag({ path: require.resolve('axe-core') });
  const found = await page.evaluate(async tags => (await axe.run(document, { runOnly: { type: 'tag', values: tags } })).violations
    .map(v => v.id + ' (' + v.nodes.length + '): ' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')), AXE_TAGS);
  assert.deepEqual(found, [], 'Accessibility problems on ' + label + ': ' + found.join(' / '));
}

async function common(page, label, lang, errors) {
  assert.equal(await page.locator('html').getAttribute('lang'), lang, 'Page language not set on ' + label);
  const text = await page.locator('body').innerText();
  assert.ok(!text.includes(EM_DASH), 'Em dash in visitor text on ' + label);
  assert.ok(!/\bundefined\b|\bNaN\b|\[object Object\]/.test(text), 'Unformatted value on ' + label);
  assert.ok(!/your instructions|as requested|\bTODO\b/i.test(text), 'Internal wording on ' + label);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2), false, label + ' must reflow without horizontal scrolling');
  assert.deepEqual(errors, [], 'Script errors on ' + label);
  await audit(page, label);
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/systemic-change/';
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  try {
    for (const mode of [{ name: 'desktop', opts: { viewport: { width: 1366, height: 850 } } }, { name: 'phone', opts: { ...devices['Pixel 5'] } }]) {
      const ctx = await browser.newContext({ ...mode.opts, acceptDownloads: true });
      for (const lang of ['en', 'fr']) {
        const page = await ctx.newPage(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        const where = name => name + ' (' + mode.name + ', ' + lang + ')';

        /* Hub: one link to each tool, in the page language. */
        await page.goto(base + '?lang=' + lang);
        await page.locator('#app h1').waitFor();
        for (const t of ['department-evidence-explorer/', 'equity-under-austerity/', ...TOOLS]) assert.ok(await page.locator('#app a[href*="' + t.replace(/^\.\.\//, '') + '"]').count() >= 1, 'Hub link missing: ' + t);
        await common(page, where('hub'), lang, errors);

        /* Department evidence explorer: findings for one department, three topics and a brief. */
        await page.goto(base + 'department-evidence-explorer/?lang=' + lang);
        await page.locator('#dew-org option[value="isc"]').waitFor({ state: 'attached', timeout: 60000 });
        await page.selectOption('#dew-org', 'isc');
        const findings = page.locator('.dew-findings');
        await findings.waitFor({ timeout: 120000 });
        assert.match(await findings.innerText(), lang === 'fr' ? /Services aux Autochtones Canada/ : /Indigenous Services Canada/);
        assert.ok(await findings.locator('li').count() >= 4, 'Main findings are too few');
        assert.ok(await findings.locator('li a').count() >= 4, 'Each finding needs a source link');
        await common(page, where('explorer, ISC findings'), lang, errors);
        for (const lens of ['workforce', 'regions', 'pay']) {
          await page.click('[data-lens="' + lens + '"]');
          await page.locator('#dew-result table caption').first().waitFor({ timeout: 60000 });
          assert.equal(await page.locator('[data-lens="' + lens + '"]').getAttribute('aria-pressed'), 'true', 'Chosen topic must be announced: ' + lens);
        }
        await common(page, where('explorer, pay'), lang, errors);
        await page.click('[data-lens="overview"]');
        await findings.waitFor({ timeout: 60000 });
        await page.click('#dew-build');
        assert.match(await page.locator('#dew-report').textContent(), lang === 'fr' ? /Principaux constats/ : /Main findings/);
        await page.locator('#gce-global-shell .gce-global-language').click();
        await page.waitForFunction(l => document.documentElement.lang === l, lang === 'fr' ? 'en' : 'fr');
        assert.match(page.url(), new RegExp('lang=' + (lang === 'fr' ? 'en' : 'fr')), 'Language switch must update the address');

        /* Change over time: the same survey questions across the years in the 2024 file. */
        await page.goto(base + 'department-evidence-explorer/?lang=' + lang + '&org=isc&lens=trend');
        await page.locator('#dew-result .dew-lead').waitFor({ timeout: 120000 });
        assert.ok(await page.locator('#dew-result table tbody tr').count() >= 10, 'Change over time table is too short');
        assert.match(await page.locator('#dew-result .dew-lead').innerText(), /5/, 'Change over time summary missing');
        assert.ok((await page.locator('#dew-result table thead').innerText()).includes('2019'), 'Change over time table should list 2019');
        await common(page, where('change over time'), lang, errors);
        await page.goto(base + 'department-evidence-explorer/?lang=' + lang + '&org=isc');
        await page.locator('.dew-findings').waitFor({ timeout: 120000 });
        assert.match(await page.locator('.dew-findings').innerText(), lang === 'fr' ? /depuis la première année/ : /since the first year/, 'Main findings should include the change over time finding');

        /* Results by group: split survey subsets read from the pses-data branch (GCE_PSES_FROM_GIT=1 reads the local origin/pses-data ref). */
        if (process.env.GCE_PSES_FROM_GIT) {
          await page.route(/cdn\.jsdelivr\.net|raw\.githubusercontent\.com/, route => {
            try {
              const body = require('child_process').execFileSync('git', ['show', 'origin/pses-data:' + route.request().url().split('pses-data/')[1]], { maxBuffer: 1 << 28 });
              route.fulfill({ status: 200, body, headers: { 'access-control-allow-origin': '*' } });
            } catch (x) { route.fulfill({ status: 404, body: '' }); }
          });
        }
        await page.goto(base + 'department-evidence-explorer/?lang=' + lang + '&org=isc&lens=groups');
        await page.locator('#dew-gp-out table').waitFor({ timeout: 120000 });
        assert.ok(await page.locator('#dew-gp-out tbody tr').count() >= 3, 'Results by group table is too short');
        assert.match(await page.locator('#dew-gp-out .dew-lead').innerText(), /2024/, 'Results by group summary missing');
        await page.locator('#dew-indicator').waitFor({ timeout: 30000 });
        assert.ok(await page.locator('#dew-gp-out details').count() === 1, 'Worked example is missing');
        await page.selectOption('#dew-gp-fam', 'gender');
        await page.waitForFunction(() => /2SLGBTQIA|2ELGBTQIA/.test(document.querySelector('#dew-gp-out')?.innerText || ''), null, { timeout: 120000 });
        await page.selectOption('#dew-gp-fam', 'units');
        await page.waitForFunction(() => /Service Canada|Services? ?Canada|Secteur|Region|Région/.test(document.querySelector('#dew-gp-out')?.innerText || ''), null, { timeout: 120000 });
        await common(page, where('results by group'), lang, errors);
        await page.goto(base + 'department-evidence-explorer/?lang=' + lang + '&org=isc');
        await page.locator('#dew-gp-find section').waitFor({ timeout: 120000 });
        assert.match(await page.locator('#dew-gp-find').innerText(), /2024/, 'Group differences should appear in the main findings');

        /* Equity under austerity: published headcounts for two years and an explicitly hypothetical reduction. */
        await page.goto(base + 'equity-under-austerity/?lang=' + lang + '&org=isc');
        await page.locator('#dew-reduction').waitFor({ timeout: 120000 });
        await page.fill('#dew-reduction', '10');
        await page.locator('#dew-reduction').press('Enter');
        await page.locator('#dew-reduction').dispatchEvent('change');
        await page.waitForFunction(() => /10/.test(new URL(location.href).searchParams.get('cut') || ''), null, { timeout: 30000 });
        assert.match(await page.locator('#dew-result').innerText(), lang === 'fr' ? /explicitement|hypoth/ : /hypothetical/);
        assert.ok(await page.locator('#dew-result table caption').count() >= 2, 'Austerity tables missing');
        /* The reduction can apply to one employment type only. */
        const typeValues = await page.locator('#dew-type option').evaluateAll(o => o.map(x => x.value));
        assert.ok(typeValues.includes('all') && typeValues.length >= 2, 'Employment type choices missing');
        const oneType = typeValues.find(v => v !== 'all');
        await page.selectOption('#dew-type', oneType);
        await page.waitForFunction(v => new URL(location.href).searchParams.get('type') === v, oneType, { timeout: 30000 });
        assert.match(await page.locator('#dew-result').innerText(), lang === 'fr' ? /des employés/ : /headcount of/);
        /* Group, region and comparison views apply one percentage to all employees, so a single employment type hides them. */
        await page.locator('#dew-austerity-extra').waitFor({ timeout: 60000 });
        await page.waitForFunction(() => /one employment type|un type d’emploi/.test(document.querySelector('#dew-austerity-extra')?.innerText || ''), null, { timeout: 60000 });
        assert.equal(await page.locator('#dew-austerity-extra table').count(), 1, 'Only the PBO table should remain for one employment type');
        await page.selectOption('#dew-type', 'all');
        await page.waitForFunction(() => document.querySelectorAll('#dew-austerity-extra table').length >= 3, null, { timeout: 60000 });
        assert.match(await page.locator('#dew-austerity-extra').innerText(), lang === 'fr' ? /Formule/ : /Formula/);
        await common(page, where('equity under austerity'), lang, errors);

        /* The process tools, the hours tool and the global observatory. */
        for (const t of TOOLS) {
          await page.goto(base + withLang(t, lang));
          if (t === '../call-to-action.html') await page.locator('#tool-embed #rec-build').waitFor({ timeout: 60000 });
          else await page.locator('#app h1').waitFor();
          if (t.startsWith('decision-tools/')) {
            const tool = t.split('tool=')[1];
            assert.equal(await page.locator('[role="tab"][aria-selected="true"]').getAttribute('data-tool-tab'), tool, 'Tab not selected: ' + tool);
            assert.equal(await page.locator('[role="tab"]').count(), 4, 'The review tools page should have four tabs');
          }
          if (t === 'decision-tools/?tool=hr-process-toolkit') {
            await page.fill('#scan-text', lang === 'fr'
              ? 'Le candidat doit posséder un permis de conduire valide. Disponibilité pour faire des heures supplémentaires à court préavis.'
              : 'The candidate must have a valid driver’s licence. Must be available for overtime on short notice.');
            await page.click('#scan-run');
            await page.locator('#scan-out .flag').first().waitFor();
            assert.ok(await page.locator('#scan-out .flag').count() >= 2, 'Posting check found too few wordings');
          }
          if (t === 'global-public-service-equity/') {
            await page.selectOption('#gl-country', 'uk');
            await page.selectOption('#gl-topic', 'disability');
            await page.locator('#compare article.item').first().waitFor();
            assert.equal(await page.locator('#compare article.item').count(), 1, 'Global observatory should show one United Kingdom disability figure');
            await page.selectOption('#gl-country', 'ca');
            await page.selectOption('#gl-topic', 'women');
            assert.equal(await page.locator('#compare article.item').count(), 2, 'Women dimension should show the country figure and the OECD average');
            assert.match(await page.locator('#compare').innerText(), lang === 'fr' ? /41,1/ : /41\.1%/);
          }
          if (t === 'decision-tools/?tool=equity-impact-simulator') {
            assert.equal(await page.locator('#scenarios select').count(), 8, 'Simulator should rate two options for four scenarios');
            assert.ok(await page.locator('#scenarios a[href*="department-evidence-explorer/?lens="]').count() >= 3, 'Simulator scenarios should link to the explorer');
            await page.fill('#opt-a', 'Option A test');
            await page.selectOption('#sa-sim-workforce-reductions-or-restructuring', '3');
            await page.selectOption('#sb-sim-workforce-reductions-or-restructuring', '1');
            await page.click('#rec-build');
            const text = await page.locator('#rec-out').innerText();
            assert.ok(text.includes('Option A test') && text.includes('Option B'), 'Record should name both options');
          }
          if (t === '../call-to-action.html') {
            /* What each organization committed to is in the organization record; the tracker adds the local checks, practices and responses. */
            for (const id of ['areas', 'practices', 'responses', 'tool-record']) assert.equal(await page.locator('#tool-embed #' + id).count(), 1, 'Tracker section missing: ' + id);
            assert.equal(await page.locator('#tool-embed h2').count(), 0, 'Tracker headings sit under the section heading');
            await page.fill('#log-rec', 'Test recommendation');
            await page.click('#log-add');
            await page.locator('#tool-embed table.log tbody tr').first().waitFor();
          }
          await page.click('#rec-build');
          assert.ok(await page.locator('#rec-out').isVisible(), 'Record missing on ' + t);
          const [file] = await Promise.all([page.waitForEvent('download'), page.click('#rec-download')]);
          assert.ok(fs.readFileSync(await file.path(), 'utf8').length > 40, 'Downloaded record is empty: ' + t);
          await common(page, where(t), lang, errors);
        }

        /* Direct canonical destinations replacing retired shortcuts: actual selected tab/lens and visible target.
           Build query before fragment, so language is not accidentally appended inside the hash. */
        for (const [tool, anchor] of [['hr-process-toolkit','barriers'],['hr-process-toolkit','posting'],['hr-process-toolkit','stages'],['decision-equity-check','system']]) {
          const target = new URL('decision-tools/',base);
          target.searchParams.set('tool',tool); target.searchParams.set('lang',lang); target.hash=anchor;
          const response=await page.goto(target.href);
          assert.equal(response.status(),200,where(tool));
          await page.locator('#'+anchor).waitFor({state:'visible',timeout:60000});
          assert.equal(await page.locator('[role="tab"][aria-selected="true"]').getAttribute('data-tool-tab'),tool);
          assert.equal(await page.locator('html').getAttribute('lang'),lang);
          assert.equal(new URL(page.url()).hash,'#'+anchor);
        }
        for(const lens of ['accom','career','safety','pay','regions','workforce']){
          const target=new URL('department-evidence-explorer/',base);
          target.searchParams.set('lens',lens);target.searchParams.set('org','isc');target.searchParams.set('lang',lang);
          const response=await page.goto(target.href);
          assert.equal(response.status(),200,where(lens));
          await page.locator('[data-lens="'+lens+'"][aria-pressed="true"]').waitFor({timeout:60000});
          assert.equal(await page.locator('#dew-org').inputValue(),'isc');
          assert.equal(await page.locator('html').getAttribute('lang'),lang);
          assert.equal(new URL(page.url()).searchParams.get('lens'),lens);
        }
        for(const anchor of ['record','practices','responses']){
          const target=new URL('../call-to-action.html',base);
          target.searchParams.set('lang',lang);target.hash=anchor;
          const response=await page.goto(target.href);
          assert.equal(response.status(),200,where(anchor));
          await page.locator('#'+anchor).waitFor({state:'visible',timeout:60000});
          assert.equal(await page.locator('html').getAttribute('lang'),lang);
          assert.equal(new URL(page.url()).hash,'#'+anchor);
        }

        /* Old addresses. */
        for (const [from, to, keep] of REDIRECTS) {
          await page.goto(base + from + '?lang=' + lang + '&org=isc');
          await page.waitForURL(u => u.href.includes(to) && !u.href.includes(from), { timeout: 15000 });
          assert.ok(page.url().includes('lang=' + lang) && page.url().includes('org=isc'), 'Redirect lost the language or department: ' + from);
          if (keep) assert.ok(page.url().includes(keep), 'Redirect lost its section: ' + from);
        }
        assert.deepEqual(errors, [], 'Script errors');
        await page.close();
        console.log('PASS: systemic change tools, ' + mode.name + ', ' + lang);
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); server.close(); process.exit(1); });
