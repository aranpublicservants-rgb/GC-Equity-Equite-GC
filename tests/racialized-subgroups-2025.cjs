'use strict';
// Run on an exact scoped worktree: GCE_TEST_CHROMIUM=/path/to/chromium node tests/racialized-subgroups-2025.cjs
const A=require('node:assert/strict'),H=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),{chromium}=require('playwright');
const root=path.resolve(process.env.GCE_TEST_ROOT||path.join(__dirname,'..'));
const digest=x=>createHash('sha256').update(x).digest('hex');
const route='racialized-racises/', csv=route+'data/csv/visible-minority-subgroups-by-department-2025.csv';
const pin='898e56b833fd3b84c0a75b318ed2e909b45bb3c03fc0ce114ca6dfa087f7f259';
const source=fs.readFileSync(path.join(root,csv));
A.equal(digest(source),pin);
const server=H.createServer((req,res)=>{
  const p=decodeURI(new URL(req.url,'http://127.0.0.1').pathname).slice(1);
  let file=p===route?route+'index.html':p;
  const local=path.resolve(root,file), allowed=p===route || p===csv ||
    (/^(?:racialized-racises\/|assets\/)/.test(p) && /\.(js|css|woff2|png|svg)$/.test(p)) ||
    /^(?:gc-[a-z-]+\.js|gc-[a-z-]+\.css)$/.test(p);
  if(req.method!=='GET'||!allowed||!local.startsWith(root+path.sep)||!fs.existsSync(local)||!fs.statSync(local).isFile()){res.writeHead(404).end();return;}
  const ext=path.extname(file);
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.csv':'text/csv; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'})[ext]||'application/octet-stream');
  fs.createReadStream(local).pipe(res);
});
(async()=>{
  await new Promise((ok,bad)=>server.listen(0,'127.0.0.1',ok).on('error',bad));
  const origin='http://127.0.0.1:'+server.address().port;
  const opts=process.env.GCE_TEST_CHROMIUM?{executablePath:process.env.GCE_TEST_CHROMIUM}:{};
  const browser=await chromium.launch(opts);
  const panel='[data-rac-subgroups-2025]';
  async function protect(p) {
    await p.context().route('**/*',r=>new URL(r.request().url()).origin===origin ? r.continue():r.abort());
  }
  try {
    for(const width of [390,1280])for(const lang of ['en','fr']) {
      const fr=lang==='fr';
      const p=await browser.newPage({viewport:{width,height:844},acceptDownloads:true});
      try {
        await protect(p);
        A.equal((await p.goto(origin+'/'+route+'?lang='+lang)).status(),200);
        const region=p.locator(panel), select=region.getByRole('combobox');
        await select.waitFor({state:'visible'});
        A.equal(await p.locator(panel).count(),1);
        A.equal(await select.locator('option').count(),72);
        A.equal(await region.locator('tbody tr').count(),11);
        const field=key=>region.locator('[data-racsd-25="'+key+'-'+lang+'"]');
        A.equal(await field('base').textContent(),fr?'266\u00a0935':'266,935');
        A.equal(await field('overall').textContent(),fr?'23,9\u00a0%':'23.9%');
        A.equal(await field('scope').textContent(),fr?'Administration publique centrale, total publié':'Core public administration, published total');
        A.equal(await p.locator('#departments').count(),1);
        A.equal(await p.locator('a[href="data/csv/visible-minority-subgroups-by-department-2025.csv"]').count(),1);
        await select.selectOption({label:fr?'Agence des services frontaliers du Canada':'Canada Border Services Agency'});
        A.equal(await field('share-8').textContent(),fr?'Non publié':'Not published');
        A.equal(await field('share-9').textContent(),fr?'Non publié':'Not published');
        await select.selectOption({label:fr?'Secrétariat du Comité des parlementaires sur la sécurité nationale et le renseignement':'Secretariat of the National Security and Intelligence Committee of Parliamentarians'});
        A.equal(await field('share-8').textContent(),fr?'0,0\u00a0%':'0.0%');
        A.equal(await field('overall').textContent(),fr?'0,0\u00a0%':'0.0%');
        const isc=fr?'Services aux Autochtones Canada':'Indigenous Services Canada';
        await select.selectOption({label:isc});
        A.equal(await field('scope').textContent(),isc);
        const before=await select.inputValue();
        const next=fr?'en':'fr';
        await p.locator('[data-lang-btn="'+next+'"]').first().evaluate(button=>button.click());
        await p.waitForFunction(l=>document.documentElement.lang.startsWith(l),next);
        A.equal(await select.inputValue(),before);
        A.equal(await region.locator('[data-racsd-25="scope-'+next+'"]').textContent(),fr?'Indigenous Services Canada':'Services aux Autochtones Canada');
        const [d]=await Promise.all([p.waitForEvent('download'),region.locator('a[download]').click()]);
        A.equal(digest(fs.readFileSync(await d.path())),pin);
        console.log('PASS localized subgroup table, raw download, selection, zero and suppression:',lang,width);
      } finally {await p.close();}
    }
    for (const mode of ['disabled','changed','unavailable']) {
      const p=await browser.newPage({javaScriptEnabled:mode!=='disabled'});
      try {
        await protect(p);
        if(mode!=='disabled')await p.route(origin+'/'+csv,r=>r.fulfill(mode==='changed'?{status:200,body:'corrupt,file\n'}:{status:404,body:'missing'}));
        A.equal((await p.goto(origin+'/'+route+'?lang=en')).status(),200);
        const region=p.locator(panel);
        if(mode!=='disabled')await p.waitForFunction(()=>document.querySelector('[data-racsd-status]').textContent.length>0);
        A.equal(await region.locator('tbody tr').count(),11);
        A.equal(await region.getByRole('combobox').count(),0);
        A.equal(await region.locator('[data-racsd-25="overall-en"]').textContent(),'23.9%');
        A.equal(await region.locator('a[download]').isVisible(),true);
        A.equal(await region.locator('a[download]').getAttribute('href'),csv.slice(route.length));
        console.log('PASS native fallback:',mode);
      } finally {await p.close();}
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
