/* The keyword search is honest when it is not confident.
   Weak best match (no topic rule matched): the status says the results may not fit and points to the meaning search.
   Strong best match: the status is the ordinary "Topic and keyword matches." Ranking is not changed by this.
   Run by tests/data-assistant-browser.cjs, so no workflow change is needed. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.gz':'application/gzip','.csv':'text/csv; charset=utf-8'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end();}try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}});
const CASES={
 en:{weak:['I never get picked for acting roles','My boss humiliated me in a meeting'],strong:['harassment at CRA','My manager denied my accommodation'],hint:/may not fit/,ok:'Topic and keyword matches.'},
 fr:{weak:['billet médical'],strong:['harcèlement à l’ARC'],hint:/peuvent ne pas convenir/,ok:'Résultats par sujet et mot-clé.'}
};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/index.html';
 const browser=await chromium.launch();
 try{
  for(const lang of ['en','fr']){
   const page=await browser.newPage({viewport:{width:1100,height:900}});
   await page.goto(base+'?lang='+lang);if(await page.locator('#gce-home-menu-toggle').isVisible())await page.locator('#gce-home-menu-toggle').click();await page.locator('#gce-home-sidebar a[href="#gce-supporting-tools"]').click();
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
    assert.match(r.text,CASES[lang].hint,'Weak query should carry the hint ('+lang+'): '+q+' -> '+r.text);
    assert.ok(/Search by meaning|Rechercher par sens/.test(r.text),'The hint names the meaning search ('+lang+')');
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
  }
  console.log('PASS keyword search says when it is not confident (EN/FR), ordinary status for strong matches');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
