// Department profile download and print controls name the table, source or section they act on.
// The page is served with the static ARAN presentation contract so quick-link
// wrapping is also proved when department-page.js must not reload ARAN assets.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.gz':'application/gzip','.b64':'text/plain','.csv':'text/csv; charset=utf-8'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://x').pathname));if(!f.startsWith(root)){res.writeHead(403);return res.end();}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');fs.readFile(f,(e,b)=>{if(e){res.writeHead(404);return res.end();}res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});res.end(b);});});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';const browser=await chromium.launch({headless:true});
try{for(const [l,width] of [['en',320],['fr',390],['en',1280]]){
 const ctx=await browser.newContext({acceptDownloads:true,viewport:{width,height:900}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/agriculture-and-agri-food-canada/**',async route=>{
  if(route.request().resourceType()!=='document')return route.continue();
  const response=await route.fetch();let body=await response.text();
  body=body.replace(/<body\b([^>]*)>/i,(match,attrs)=>{
   const classes='gce-aran gce-aran-shell gce-aran-dept';
   if(/\sclass=(["'])(.*?)\1/i.test(attrs))return '<body'+attrs.replace(/\sclass=(["'])(.*?)\1/i,(m,q,old)=>' class='+q+(old+' '+classes).trim()+q)+'>';
   return '<body'+attrs+' class="'+classes+'">';
  });
  const assets=['aran-design.css','aran-shell.css','aran-department.css'].map(name=>'<link rel="stylesheet" href="../assets/'+name+'?v=20261216-polish1" data-gce-aran="'+name+'">').join('')
   +'<script src="../assets/aran-shell.js?v=20261216-polish1" defer data-gce-aran-shell="js"></script>';
  body=body.replace(/<\/head\s*>/i,assets+'</head>');
  await route.fulfill({response,body});
 });
 await page.goto(base+'agriculture-and-agri-food-canada/?lang='+l,{waitUntil:'domcontentloaded'});
 const profile=page.locator('#lang-'+l);
 const exports=profile.locator('button.dp-static-export');
 await exports.first().waitFor({state:'visible',timeout:60000});
 await page.locator('#main > .gce-aran-quicklinks').waitFor({state:'attached',timeout:60000});
 const presentation=await page.evaluate(()=>({
  classes:['gce-aran','gce-aran-shell','gce-aran-dept'].filter(name=>document.body.classList.contains(name)),
  css:[...document.querySelectorAll('link[data-gce-aran]')].map(link=>link.dataset.gceAran),
  scripts:document.querySelectorAll('script[data-gce-aran-shell]').length,
  wrappers:document.querySelectorAll('#main > .gce-aran-quicklinks').length,
  wrappedDatasets:document.querySelectorAll('#main > .gce-aran-quicklinks #gce-department-datasets').length,
  wrappedActions:document.querySelectorAll('#main > .gce-aran-quicklinks .gce-profile-actions').length
 }));
 assert.deepEqual(presentation.classes,['gce-aran','gce-aran-shell','gce-aran-dept'],'static ARAN body classes remain');
 assert.deepEqual(presentation.css.sort(),['aran-department.css','aran-design.css','aran-shell.css'],'static ARAN styles are not reloaded');
 assert.equal(presentation.scripts,1,'static ARAN shell script is not reloaded');
 assert.equal(presentation.wrappers,1,'static ARAN profile still gets one quick-links wrapper');
 assert.equal(presentation.wrappedDatasets,1,'dataset link is wrapped once');
 assert.ok(presentation.wrappedActions<=1,'profile actions are wrapped at most once');
 const actions=await profile.evaluate(root=>{
  const pairs=[];
  for(const button of root.querySelectorAll('button.dp-static-export')){
   const wrap=button.previousElementSibling?.classList.contains('table-scroll')?button.previousElementSibling:button.previousElementSibling?.previousElementSibling;
   pairs.push({label:button.getAttribute('aria-label')||'',caption:wrap?.querySelector('caption')?.textContent.trim()||''});
  }
  const print=[...root.querySelectorAll('button.print-section')].map(b=>({label:b.getAttribute('aria-label')||'',heading:b.closest('section')?.querySelector(':scope > h2')?.textContent.trim()||''}));
  return {pairs,print};
 });
 assert.ok(actions.pairs.length>=4,'static table and source-note controls are present');
 for(const action of actions.pairs){
  assert.ok(action.caption,'table caption is present');
  assert.ok(action.label.endsWith(action.caption),'accessible name includes caption: '+action.label);
  assert.match(action.label,l==='fr'?/Télécharger (ce tableau|les notes sur la source) \(CSV\) : /:/Download (this table|source notes) \(CSV\): /);
 }
 assert.ok(new Set(actions.pairs.map(x=>x.label)).size>2,'table action names distinguish tables');
 assert.ok(actions.print.length>0,'print controls are present');
 for(const action of actions.print)assert.ok(action.label.endsWith(action.heading),'print name includes section: '+action.label);
 const [download]=await Promise.all([page.waitForEvent('download'),exports.first().click()]);
 assert.match(download.suggestedFilename(),new RegExp('^[a-z0-9-]+-'+l+'\\.csv$'));
 const csv=fs.readFileSync(await download.path(),'utf8');
 assert.ok(csv.charCodeAt(0)===0xfeff,'CSV keeps UTF-8 BOM');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true,'page fits width '+width);
 assert.equal(errors.length,0,errors.join('; '));
 console.log('PASS department profile action names and static ARAN quick links',l,width,actions.pairs.length,'table actions',actions.print.length,'print actions');
 await ctx.close();
}
for(const l of ['en','fr']){
 const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:390,height:900}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'agriculture-and-agri-food-canada/?lang='+l,{waitUntil:'domcontentloaded'});
 const library=page.locator('#lang-'+l+' .dp-library').first();
 await library.scrollIntoViewIfNeeded();
 const filtered=library.locator('button.dp-rows-download');
 await filtered.waitFor({state:'visible',timeout:60000});
 const sourceTitle=(await library.locator('.dp-data-view h3').innerText()).trim();
 const label=await filtered.getAttribute('aria-label');
 assert.ok(label.endsWith(sourceTitle),'filtered download name includes source: '+label);
 assert.match(label,l==='fr'?/Télécharger les lignes filtrées \(CSV\) : /:/Download filtered records \(CSV\): /);
 const [download]=await Promise.all([page.waitForEvent('download'),filtered.click()]);
 assert.match(download.suggestedFilename(),new RegExp('^agriculture-and-agri-food-canada-.+-'+l+'\\.csv$'));
 assert.equal(errors.length,0,errors.join('; '));
 console.log('PASS department filtered-record action name',l,sourceTitle);
 await ctx.close();
}
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exit(1);});
