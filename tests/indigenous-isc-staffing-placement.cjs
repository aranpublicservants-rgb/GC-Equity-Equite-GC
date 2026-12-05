'use strict';
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), http=require('node:http'), {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const git=process.env.GCE_ISC_FIXTURE_GIT, pin='e3d28c4b9122757cd721f9fe43ca21b49c8e1b29';
const source='data/register-gaps-2026-11/u-041b1683aef966ce/cfppsc_snps23.csv.gz';
const questions='data/restored/5878befe-05bd-42f0-b8cc-1b081a5d5ea7.csv';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const cache=new Map();
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1));
  if(!/^[a-zA-Z0-9._\/-]*$/.test(rel)||rel.split('/').includes('..')||/pbo-personnel-expenditure-db/i.test(rel))throw Error('disallowed fixture path');
  if(!rel||rel.endsWith('/'))rel+='index.html';
  const local=path.join(root,rel);
  let value=cache.get(rel);
  if(!value){
   value=fs.existsSync(local)?fs.readFileSync(local):
    git?execFileSync('git',['-C',git,'show',pin+':'+rel],{env:{...process.env,GIT_NO_LAZY_FETCH:'1'},stdio:['ignore','pipe','ignore'],maxBuffer:32*1024*1024}):null;
   if(!value)throw Error('missing fixture');
   cache.set(rel,value);
  }
  res.writeHead(200,{'content-type':(mime[path.extname(rel)]||'application/octet-stream')+'; charset=utf-8'});res.end(value);
 }catch{res.writeHead(404);res.end();}
});
const uid='Indigenous Services Canada', anchor='#snps-2025-staffing-barriers', field=k=>'[data-snps-control="'+k+'"]';
const initial='Federal Public Service', frfile=fr=>fr?'fr.html':'';
const go=(page,url)=>page.goto(url,{waitUntil:'domcontentloaded'});
const options={executablePath:process.env.GCE_TEST_CHROMIUM};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/';
 let browser;
 try{
  browser=await chromium.launch(options);
  for(const lang of ['en','fr'])for(const width of [390,1280]){
   const fr=lang==='fr', route=base+'communities/indigenous/'+frfile(fr), scope=fr?'embauche':'hiring';
   const ctx=await browser.newContext({acceptDownloads:true,viewport:{width,height:844}});
   await ctx.route('**/*',x=>x.request().url().startsWith(base)?x.continue():x.abort());
   const p=await ctx.newPage();
   try{
    await go(p,base+'isc/?lang='+lang+'#'+scope);
    const link=p.locator('[data-isc-indigenous-staff]:visible');
    await link.waitFor();
    assert.equal(await link.count(),1);
    await link.click();
    await p.waitForURL(u=>u.pathname===new URL(route).pathname&&u.hash===anchor&&u.searchParams.getAll('org').length===1&&u.searchParams.get('org')===uid);
    const card=p.locator(anchor), panel=card.locator('details[data-snps-context="indigenous"]');
    await panel.locator(field('org')).waitFor();
    assert.equal(await panel.locator(field('org')).inputValue(),uid);
    assert.equal(await panel.locator(field('question')).inputValue(),'STA_14A');
    await panel.locator(field('group')).selectOption('First Nations');
    const rows=await panel.locator('table tr').evaluateAll(nodes=>nodes.map(n=>[...n.cells].map(x=>x.textContent.trim())));
    assert.deepEqual(rows.slice(1).map(r=>r.slice(2)),[['0.178','59'],['0.532','177'],['0.29','96'],['1','332']]);
    assert.match(rows[1][0],fr?/Premières Nations/:/First Nations/);
    const button=panel.locator('#isc-staffing-current-csv');
    const [dl]=await Promise.all([p.waitForEvent('download'),button.click()]);
    assert.equal(dl.suggestedFilename(),fr?'sac-dotations-resultats-affiches.csv':'isc-staffing-current-results.csv');
    const expected='\uFEFF'+rows.map(r=>r.map(v=>'"'+v.replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
    assert.equal(fs.readFileSync(await dl.path(),'utf8'),expected);
    for(const q of ['STA_12B','STA_12D']){
     await panel.locator(field('question')).selectOption(q);
     assert.equal(await panel.locator('table tbody tr').count(),0);
     assert.equal(await button.isDisabled(),true);
     assert.match(await panel.getByRole('status').innerText(),fr?/aucune ligne/:/no rows/);
    }
    await panel.locator(field('org')).selectOption(initial);
    assert.equal(await panel.locator(field('org')).inputValue(),initial);
    assert.equal(await button.isVisible(),false);
    await card.locator('[data-isc-staffing-return]').click();
    await p.waitForURL(u=>u.pathname==='/isc/'&&u.hash==='#'+scope&&u.searchParams.get('lang')===lang);
    for(const suffix of [anchor,'?org=unknown'+anchor,'?org='+encodeURIComponent(uid)+'&org='+encodeURIComponent(uid)+anchor,'?org='+encodeURIComponent(uid)+(fr?'#staff':'#view-staffing')]){
     await go(p,route+suffix);
     const targeted=p.locator(anchor+' details[data-snps-context="indigenous"]');
     if(!await targeted.evaluate(n=>n.open))await targeted.locator('summary').click();
     await targeted.locator(field('org')).waitFor();
     assert.equal(await targeted.locator(field('org')).inputValue(),initial);
    }
   }finally{await ctx.close()}
   const off=await browser.newContext({javaScriptEnabled:false,viewport:{width,height:844}});
   await off.route('**/*',x=>x.request().url().startsWith(base)?x.continue():x.abort());
   try{
    const p=await off.newPage();
    await go(p,route+'?org='+encodeURIComponent(uid)+anchor);
    assert.equal(await p.locator(anchor+' a[href$="'+source+'"]').count(),1);
    assert.equal(await p.locator(anchor+' a[href$="'+questions+'"]').count(),1);
    assert.equal(await p.locator('#isc-staffing-current-csv').count(),0);
   }finally{await off.close()}
   console.log('PASS ISC Indigenous staffing routes, values, localized download, no-rows and sources',lang,width);
  }
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
