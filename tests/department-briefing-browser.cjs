// Briefing notes on organization pages repeat the guide's published figures and sources.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.gz':'application/gzip','.b64':'text/plain'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://x').pathname));if(!f.startsWith(root)){res.writeHead(403);return res.end();}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');fs.readFile(f,(e,b)=>{if(e){res.writeHead(404);return res.end();}res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});res.end(b);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';const browser=await chromium.launch({headless:true});
try{for(const [l,topicLabel,kind,width] of [['en','experience','txt',320],['fr','experience','html',390],['en','workforce','txt',1280]]){
 const ctx=await browser.newContext({acceptDownloads:true,viewport:{width,height:900}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'agriculture-and-agri-food-canada/?lang='+l+'&group=Woman');
 const section=page.locator('#lang-'+l+' section[aria-labelledby="'+(l==='fr'?'guide-donnees':'data-guide')+'"]');
 await section.waitFor({state:'visible'});
 await page.waitForFunction(l=>{const a=document.querySelector('#gce-global-shell .gce-global-ai-guide');if(!a)return false;const u=new URL(a.href);return u.hash==='#data-assistant'&&u.searchParams.get('gcaScope')==='org'&&u.searchParams.get('gcaOrg')==='Agriculture and Agri-Food Canada'&&u.searchParams.get('lang')===l;},l,{timeout:30000});
 assert.equal(await page.locator('#gce-global-shell .gce-global-ai-guide').count(),1,'one contextual Site Assistant');
 const details=section.locator('details.gce-department-topic-finder');
 if(await details.count()){
  if(await details.getAttribute('open')===null)await details.locator(':scope > summary').click();
  assert.notEqual(await details.getAttribute('open'),null,'reader can open the data guide');
 }
 const guide=section.locator('.dp-guide');
 await guide.waitFor({state:'visible'});
 await guide.locator('[data-guide-topic="'+topicLabel+'"]').click();
 await guide.locator('[data-guide-brief="'+kind+'"]').waitFor({timeout:60000});
 const shown=await guide.locator('.dp-guide-answer tbody tr').allTextContents();
 const [dl]=await Promise.all([page.waitForEvent('download'),guide.locator('[data-guide-brief="'+kind+'"]').click()]);
 const text=fs.readFileSync(await dl.path(),'utf8');
 assert.match(dl.suggestedFilename(),new RegExp('^agriculture-and-agri-food-canada-'+(l==='fr'?'note-breffage':'briefing-note')+'-'+topicLabel+'-'+l+'-\\d{4}-\\d{2}-\\d{2}\\.'+kind+'$'));
 assert.match(text,l==='fr'?/NOTE DE BREFFAGE/:/BRIEFING NOTE/);
 assert.match(text,l==='fr'?/Agriculture et Agroalimentaire Canada/:/Agriculture and Agri-Food Canada/);
 assert.match(text,l==='fr'?/SOURCES/:/SOURCES/);assert.match(text,l==='fr'?/Langue : français/:/Language: English/);assert.match(text,l==='fr'?/Période et population/:/Period and population/);if(kind==='html'){assert.match(text,/HTML/);assert.doesNotMatch(text,/Word/);}assert.match(await guide.locator('.dp-brief-status').innerText(),l==='fr'?/Téléchargement commencé/:/Download started/);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true,'page fits');
 assert.ok(shown.length>0,'guide shows figures');
 const plain=text.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&');
 for(const row of await guide.locator('.dp-guide-answer tbody tr th').allTextContents())assert.ok(plain.includes(row.trim()),'measure repeated: '+row);
 assert.ok(await page.locator('.dp-trend:visible').count()>0,'results over time shown');
 assert.ok(await page.locator('.dp-group-trend:visible').count()>0,'results over time by employee group shown');
 if(topicLabel==='workforce')assert.ok(await guide.locator('.gce-source-date').count()>0,'source date shown under the table');
 assert.equal(errors.length,0,errors.join('; '));
 console.log('PASS briefing note',l,topicLabel,kind,shown.length,'rows');await ctx.close();}

for(const l of ['en','fr']){
 const ctx=await browser.newContext({acceptDownloads:true}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'agriculture-and-agri-food-canada/?lang='+l);
 const buttons=page.locator('#lang-'+l+' button.dp-static-export');
 await buttons.first().waitFor({state:'visible',timeout:60000});
 await buttons.first().evaluate(b=>{const cell=b.previousElementSibling.querySelector('tbody td');if(cell)cell.textContent='=2+2';});
 const [dl]=await Promise.all([page.waitForEvent('download'),buttons.first().click()]);
 const csvText=fs.readFileSync(await dl.path(),'utf8');
 assert.match(dl.suggestedFilename(),new RegExp('^[a-z0-9-]+-'+l+'\\.csv$'));
 assert.ok(csvText.charCodeAt(0)===0xfeff,'CSV keeps UTF-8 BOM');
 assert.ok(csvText.includes('"\'=2+2"'),'formula-like cell is guarded');
 assert.match(await page.locator('#lang-'+l+' .dp-download-status').first().innerText(),l==='fr'?/Téléchargement commencé/:/Download started/);
 const [notesDl]=await Promise.all([page.waitForEvent('download'),buttons.nth(1).click()]);
 const notes=fs.readFileSync(await notesDl.path(),'utf8');
 assert.match(notes,l==='fr'?/Téléchargé le/:/Downloaded/);
 assert.match(notes,l==='fr'?/Cellules du tableau affiché seulement/:/Displayed table cells only/);
 assert.equal(errors.length,0,errors.join('; '));
 console.log('PASS department table download',l);await ctx.close();
}
for (const l of ['en','fr']) {
 const ctx=await browser.newContext();
 try {
  const page=await ctx.newPage();
  await ctx.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  await page.route('**/assets/department-pages.json*',route=>route.fulfill({status:503,contentType:'application/json',body:'{}'}));
  const registry=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/assets/department-pages.json')&&r.status()===503);
  const incoming=new URL('agriculture-and-agri-food-canada/',base);
  incoming.search=new URLSearchParams({lang:l,gcaScope:'org',gcaOrg:'Fisheries and Oceans Canada',gcaGroup:'b'}).toString();
  await page.goto(incoming.href,{waitUntil:'domcontentloaded'});
  await (await registry).finished();
  const guide=page.locator('#gce-global-shell .gce-global-ai-guide');
  await guide.waitFor({state:'visible'});
  assert.equal(await guide.count(),1,'one fallback Site Assistant when the registry cannot load');
  assert.equal(await guide.innerText(),l==='fr'?'Assistant du site':'Site Assistant');
  const dest=new URL(await guide.getAttribute('href'));
  assert.equal(dest.origin,incoming.origin);
  assert.equal(dest.pathname,new URL('index.html',base).pathname);
  assert.equal(dest.hash,'#gce-supporting-tools');
  assert.deepEqual([...dest.searchParams],[['lang',l]],'fallback preserves only language, never guesses employer or group');
  assert.equal(await page.locator('#gce-department-datasets').count(),0);
  console.log('PASS department assistant with unavailable registry',l);
 } finally {await ctx.close();}
}
for(const l of ['en','fr']){
 const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:390,height:900}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'agriculture-and-agri-food-canada/?lang='+l);
 const request=page.locator('#lang-'+l+' .dp-request').first();await request.waitFor({state:'visible',timeout:60000});
 await request.locator('.dp-request-topic').fill(l==='fr'?'Promotion':'Promotions');
 const [dl]=await Promise.all([page.waitForEvent('download'),request.locator('.dp-request-download').click()]);
 const text=fs.readFileSync(await dl.path(),'utf8');
 assert.match(dl.suggestedFilename(),new RegExp('^agriculture-and-agri-food-canada-'+(l==='fr'?'demande-de-donnees-promotion':'data-request-promotions')+'-'+l+'-\\d{4}-\\d{2}-\\d{2}\\.txt$'));
 assert.match(text,l==='fr'?/Veuillez fournir/:/Please provide/);
 assert.match(await request.locator('.dp-request-status').innerText(),l==='fr'?/Téléchargement commencé/:/Download started/);
 assert.equal(errors.length,0,errors.join('; '));console.log('PASS department data request',l);await ctx.close();
}
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exit(1);});
