const {chromium}=require('playwright');
const {readFile}=require('node:fs/promises');
const assert=require('node:assert/strict');
const base=process.env.GCE_TEST_BASE;
assert(base && /^(http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/)/.test(base), 'Set GCE_TEST_BASE to a detached local site root, with a trailing slash');
(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    for (const [lang,width] of [['en',390],['fr',390],['en',1280],['fr',1280]]) {
      const ctx=await browser.newContext({viewport:{width,height:844},acceptDownloads:true});
      try {
        const page=await ctx.newPage();
        await page.goto(new URL('communities/black/index.html?lang='+lang,base).href,{waitUntil:'domcontentloaded'});
        const scope=page.locator('#pses-2022-23-black-by-organization');
        await scope.locator('table').waitFor();
        const select=scope.locator('select[id$="-f1"]');
        const optionValues=await select.locator('option').evaluateAll(xs=>xs.map(x=>x.value));
        assert.equal(optionValues.length,56);
        assert(!optionValues.includes('Canadian Grain Commission'));
        assert.equal(await select.inputValue(),'Canada Revenue Agency');
        assert.equal(await scope.locator('select[id$="-f2"]').count(),0);
        await select.selectOption('Indigenous Services Canada');
        const expected=lang==='en'?'Black employees':'Fonctionnaires noirs';
        const rows=await scope.locator('tbody tr').evaluateAll(xs=>xs.map(x=>[...x.cells].map(c=>c.textContent)));
        assert.equal(rows.length,8);
        assert(rows.every(r=>r[1]===expected));
        assert(rows[0][4].includes('46') && rows[0][5].includes('95'));
        assert.equal(await page.locator('#pses-2022-23-equity').count(),1);
        assert.equal(await page.locator('#pses-2022-23-organization-link').count(),1);
        assert.equal(await scope.locator('a[href*="pses-2022-23-ee-subgroups-by-department.csv"]').count(),1);
        const source = scope.getByRole('link',{name:lang==='en'?'Open data':'Données ouvertes',exact:true});
        assert.ok((await source.getAttribute('href')).startsWith('https://open.canada.ca/data/'+lang+'/dataset/9f9501f3-8188-4386-87ba-50730a979044'));

        const [file]=await Promise.all([page.waitForEvent('download'),scope.locator('button[id$="-dl"]').click()]);
        const csv=(await readFile(await file.path(),'utf8')).replace(/^\uFEFF/,'');
        const lines=csv.trim().split(/\r?\n/);
        assert.equal(lines.length,9);
        assert(lines.slice(1).every(l=> l.includes(expected) && (lang==='en' ? l.includes('Indigenous Services Canada') : /Services aux autochtones Canada/i.test(l))));
        assert(lines[0].includes(lang==='en'?'Employee group':"Groupe d'employés"));
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});

