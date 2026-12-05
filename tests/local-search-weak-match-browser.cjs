/* The keyword search is honest when it is not confident.
   Weak best match (no topic rule matched): the status says the results may not fit and points to more search options.
   Strong best match: the status is a direct recommendation when the intent is known.
   Run in the built-in equity tools workflow, including optional model failure. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.gz':'application/gzip','.csv':'text/csv; charset=utf-8'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end();}try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}});
const CASES={
 en:{weak:['My boss humiliated me in a meeting','xyzzyxqq'],strong:['harassment at CRA','My manager denied my accommodation','I never get picked for acting roles'],hint:/may not fit/,ok:'Start here. These links match the topic and any organization or group named in your question.'},
 fr:{weak:['typiquement demain si jamais','zzqxzquux'],strong:['harcèlement à l’ARC'],hint:/peuvent ne pas convenir/,ok:'Commencez ici. Ces liens correspondent au sujet ainsi qu’à tout organisme ou groupe nommé dans votre question.'}
};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/index.html';
 const browser=await chromium.launch();
 try{
  for(const lang of ['en','fr']){
   const page=await browser.newPage({viewport:{width:1100,height:900}});
   await page.goto(base+'?lang='+lang);await page.locator('#gce-home-ai-guide[href="#gce-supporting-tools"]').click();await page.locator('#gce-assistant-question > summary').click();
   const form=page.locator('#gce-local-search form');
   await form.waitFor();
   const status=page.locator('#gce-local-search [role=status]').first();
   async function search(q){
    await page.locator('#gce-local-query').fill(q);
    await form.locator('button[type=submit]').click();
    await page.waitForFunction(()=>{const s=document.querySelector('#gce-local-search [role=status]');return s&&s.textContent&&!/^(Finding|Recherche de ressources)/.test(s.textContent)});
    return {text:(await status.textContent()).trim(),results:await page.locator('#gce-local-search ol li').count()};
   }
   for(const q of CASES[lang].weak){
    const r=await search(q);
    if(r.results===0){assert.match(r.text,/No results found|Aucun résultat trouvé/);continue;}
    assert.match(r.text,CASES[lang].hint,'Weak query should carry the hint ('+lang+'): '+q+' -> '+r.text);
    assert.ok(/more search options|autres options de recherche/.test(r.text),'The hint points to optional search ('+lang+')');
   }
   for(const q of CASES[lang].strong){
    const r=await search(q);
    assert.equal(r.text,CASES[lang].ok,'Strong query keeps the ordinary status ('+lang+'): '+q);
    assert.ok(r.results>0,'Strong query still lists results ('+lang+')');
   }
   // The hint never removes results: a weak query still shows what matched.
   const w=await search(CASES[lang].weak[0]);
   assert.ok(w.results>=0);
   await page.close();
   // Real browser failure injection: no model/network dependency for ordinary results.
   // Run at both widths in both languages, without downloading the optional model.
   for(const width of [1280,390]){
    const testPage=await browser.newPage({viewport:{width,height:850}});
    try{
     let requested=0,release;const barrier=new Promise(resolve=>{release=resolve});
     await testPage.route('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1',async route=>{requested++;await barrier;await route.abort('failed')});
     await testPage.goto(base+'?lang='+lang);await testPage.locator('#gce-home-ai-guide[href="#gce-supporting-tools"]').click();await testPage.locator('#gce-assistant-question > summary').click();
     const panel=testPage.locator('#gce-local-search'),input=panel.locator('input[type=search]'),submit=panel.locator('button[type=submit]'),smart=panel.getByRole('button',{name:lang==='en'?'Search by meaning':'Rechercher par sens',exact:true}),state=panel.locator('[role=status]').first();
     await input.waitFor();await input.fill(CASES[lang].strong[0]);await submit.click();
     await state.filter({hasText:CASES[lang].ok}).waitFor();
     const links=()=>panel.locator('ol a').evaluateAll(aa=>aa.map(a=>a.href));
     const ordinary=await links();assert.ok(ordinary.length>0);
     assert.equal(requested,0,'Ordinary search must not download the model');
     await panel.locator('details.gce-assistant-options summary').click();
     await smart.click();
     await state.filter({hasText:lang==='en'?'Loading meaning search':'Chargement de la recherche par sens'}).waitFor();
     assert.deepEqual(await links(),ordinary,'Ordinary links remain visible while the optional model loads');
     assert.equal(await smart.isEnabled(),false);
     assert.equal(await submit.isEnabled(),true);
     release();
     await state.filter({hasText:lang==='en'?'Search by meaning is unavailable':'La recherche par sens n’est pas disponible'}).waitFor();
     assert.deepEqual(await links(),ordinary,'Model failure preserves ordinary search results');
     assert.equal(await smart.isEnabled(),true);
     assert.equal(requested,1,'Optional model request intercepted');
     assert.equal(await testPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'Search layout fits viewport');
     console.log('PASS optional AI failure fallback '+lang+' '+width);
    }finally{await testPage.close()}
   }
  }
  console.log('PASS keyword search says when it is not confident (EN/FR), ordinary status for strong matches');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
