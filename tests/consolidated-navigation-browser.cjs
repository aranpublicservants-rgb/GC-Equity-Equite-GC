'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const index=read('assets/department-branch-index.json'),meta=read('assets/department-branch-definitions.json');
const rowsFor=slug=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,'data/pses-2024-branches',index[slug].id+'.json.gz'))));
assert.equal(Object.keys(index).length,66);
for(const [slug,rec] of Object.entries(index)){
 assert.ok(fs.existsSync(path.join(root,slug,'index.html')),slug);
 const data=rowsFor(slug);
 assert.equal(data.length,rec.count,slug);
 assert.ok(data.every(r=>r.length>=3+meta.schema.length),slug);
}
const F=name=>3+meta.schema.indexOf(name);
const ok=(v,percent=true)=>v!==null&&v!==undefined&&v!==''&&String(v)!=='9999'&&Number.isFinite(Number(v))&&Number(v)>=0&&(!percent||Number(v)<=100);
const summary=['MOSTPOS','NEUTRAL','MOSTNEG','AGREE','SCORE100'];
const published=r=>!!r&&summary.some(f=>ok(r[F(f)],f!=='SCORE100'));
const members=key=>meta.demographics.map((d,i)=>[d,i]).filter(([d])=>d.category===key).sort((a,b)=>Number(a[0].code.split('=')[1])-Number(b[0].code.split('=')[1])).map(([,i])=>i);
const order=['Racialized','Indigenous','Black','Persons with disability','2SLBGTQIA+','Woman','Executives','Middle Managers','First official language'];
const q65=String(meta.questions.findIndex(q=>q.id==='Q65'));
/* The same default rule as the widget: racialized and non-racialized employees, else the first pair with a published comparison. */
function expectedPair(rows){
 for(const key of order){const m=members(key),seen=new Map();for(const r of rows){if(String(r[2])!==q65||!m.includes(r[1])||!published(r))continue;const s=(seen.get(r[0])||new Set()).add(r[1]);seen.set(r[0],s);if(s.size===m.length)return key}}
 return 'Racialized';
}
const fmt=(v,lang)=>Number(v).toLocaleString(lang==='fr'?'fr-CA':'en-CA',{maximumFractionDigits:1});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
const server=http.createServer((req,res)=>{try{let p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');if(!p.startsWith(root+path.sep)){res.writeHead(403);res.end();return}fs.readFile(p,(e,b)=>{if(e){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});res.end(b)})}catch{res.writeHead(400);res.end()}});
async function cellText(box,rowLocator,label){
 const headers=await box.locator('thead th').allInnerTexts();const col=headers.indexOf(label);assert.ok(col>1,'missing column '+label);
 const cells=await rowLocator.locator('th,td').allInnerTexts();
 /* The first row of each branch starts with the branch header (rowspan), the second row does not. */
 return cells.length===headers.length?cells[col]:cells[col-1];
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 // W-008: verify first/second keyboard stops, skip landing and the collapsed table action group.
 for(const [route,lang,width,target,extra] of [['','en',1366,'gcw-home','org-search'],['','fr',390,'gcw-home','org-search'],['dfo/','en',1366,'main',null],['equity-history/employee-networks/support-tracker/','en',1366,'gce-global-main','trk-search'],['equity-history/employee-networks/support-tracker/','fr',390,'gce-global-main','trk-search']]){
  const context=await browser.newContext({viewport:{width,height:850}}),page=await context.newPage();
  await page.goto(base+route+'?lang='+lang,{waitUntil:'domcontentloaded'});
  await page.locator('a[data-gce-primary-skip]').waitFor({state:'attached'});
  assert.equal(await page.locator('a[data-gce-primary-skip]').count(),1,route+' one main skip');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-gce-primary-skip')),'1',route+' first tab');
  if(extra){await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('href')),'#'+extra);await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement?.id),extra);}
  await page.locator('a[data-gce-primary-skip]').focus();await page.keyboard.press('Enter');
  await page.waitForFunction(id=>document.activeElement?.id===id,target,{timeout:10000});
  if(route==='dfo/')await checkDfoOwnAndLegacyControls(page,lang,assert);
  if(extra==='trk-search'){
   const labels=await page.locator('main a[aria-label^="Source:"],main a[aria-label^="Sources:"]').evaluateAll(a=>a.map(x=>x.getAttribute('aria-label')));
   assert.ok(labels.length>0);assert.equal(new Set(labels).size,labels.length);
   assert.equal(await page.locator('#trk-count').getAttribute('role'),'status');
   await page.locator('#trk-search').fill('gc-equity-no-matching-organization-492783');
   assert.equal(await page.locator('#trk-count').innerText(),'0 organizations shown / 0 organisation affichée');
   const two=await page.evaluate(()=>{const texts=[...document.querySelectorAll('.org')].map(x=>x.textContent.toLowerCase());const terms=[...new Set([...document.querySelectorAll('.org h2')].flatMap(h=>h.textContent.toLowerCase().match(/[a-z]{4,}/g)||[]))];return terms.find(q=>texts.filter(t=>t.includes(q)).length===2)});
   assert.ok(two,'two-result test query');await page.locator('#trk-search').fill(two);
   assert.equal(await page.locator('#trk-count').innerText(),'2 organizations shown / 2 organisations affichées');
   await page.locator('#trk-search').fill('Fisheries');
   assert.equal(await page.locator('#trk-count').innerText(),'1 organization shown / 1 organisation affichée');
   await page.locator('#trk-search').fill('');
   assert.match(await page.locator('#trk-count').innerText(),/100 organizations shown \/ 100 organisations affichées/);
   const mismatches=await page.locator('main a[aria-label^="Source:"]').evaluateAll(links=>links.filter(a=>a.innerText.replace(/\s+/g,' ').trim()!=='Source'||!a.getAttribute('aria-label').startsWith('Source: ')).length);
   assert.equal(mismatches,0,'shared bilingual visible source label matches accessible name');
   const generic=await page.locator('main a[href]').evaluateAll(aa=>aa.filter(a=>/^(source|sources)$/i.test(a.textContent.trim())).filter(a=>!a.getAttribute('aria-label')?.startsWith(a.textContent.trim()+': ')).length);assert.equal(generic,0,'all singular/plural generic source links named');
  }
  if(route===''&&lang==='fr'){
   const foot=page.locator('footer a[href]').filter({hasText:/D’où viennent les données/}).first();await foot.waitFor();assert.equal(new URL(await foot.getAttribute('href'),page.url()).searchParams.get('lang'),'fr');
   const aran=page.locator('footer a[href*="/aran-raar/"]').first();if(await aran.count())assert.match(await aran.getAttribute('href'),/\/aran-raar\/fr\.html/);
  }
  await context.close();
 }
 // Reviewed legacy paths: preserve language, query and anchor without creating a second profile.
 for(const [alias,target] of [['dfo','dfo'],['fisheries-and-oceans-canada','dfo'],['dnd','dnd'],['national-defence','dnd']]){
  const page=await browser.newPage();await page.goto(base+'departments/'+alias+'/?lang=fr&group=b#'+(target==='dfo'?'harcelement':'harcelement'),{waitUntil:'domcontentloaded'});await page.waitForURL(u=>u.pathname==='/'+target+'/');
  const actual=new URL(page.url());assert.equal(actual.searchParams.get('lang'),'fr',alias);assert.equal(actual.searchParams.get('group'),'b',alias);assert.equal(actual.hash,'#harcelement',alias);await page.close();
 }
 // Selecting a topic before a department must open the requested section in the current language.
 for(const [name,slug,language,topic,anchor,width] of [
  ['Indigenous Services Canada','isc','en','branches','branches',1366],
  ['National Defence','dnd','fr','branches','secteurs',390],
  ['Fisheries and Oceans Canada','dfo','fr','commitments','promesses',390],
  ['Accessibility Standards Canada','accessibility-standards-canada','en','branches','branches',1366],
  ['Health Canada','health-canada','en','staffing','hiring',1366]
 ]){
  const context=await browser.newContext({viewport:{width,height:850}}),page=await context.newPage();
  await page.goto(base+'?lang='+language,{waitUntil:'domcontentloaded'});
  const legacy=page.locator('#gce-legacy-home-links');
  if(!await legacy.evaluate(d=>d.open))await legacy.locator(':scope > summary').click();
  await legacy.locator('.gce-hub-departments .gce-sidebar-theme > summary').click();
  await page.locator('#gce-home-hub .gce-hub-card[href="#department-data"]').click();
  await page.locator('#org-topic-picker').waitFor({state:'visible'});
  await page.waitForFunction(name=>Array.from(document.querySelector('#org-picker').options).some(o=>o.value===name),name,{timeout:60000});
  await page.locator('#org-topic-picker').selectOption(topic);
  if(slug==='isc')await page.locator('#org-group-picker').selectOption('b');
  await Promise.all([page.waitForURL(u=>u.pathname==='/'+slug+'/'&&u.hash==='#'+anchor,{timeout:30000}),page.locator('#org-picker').selectOption(name)]);
  await page.locator('#'+anchor).waitFor({state:'visible',timeout:30000});
  assert.equal(new URL(page.url()).searchParams.get('lang'),language,slug+' topic navigation language');
  if(slug==='isc'){
   assert.equal(new URL(page.url()).searchParams.get('brpair'),'Black');
   await page.locator('#branch-results').scrollIntoViewIfNeeded();
   await page.locator('#gce-branch-output tbody tr').first().waitFor({timeout:60000});
   assert.equal(await page.locator('#gce-branch-group').inputValue(),'Black','homepage employee group retained in branch widget');
  }
  await context.close();
 }
 for(const [slug,lang,width] of [['isc','en',1366],['cra','fr',390],['agriculture-and-agri-food-canada','en',390]]){
  const context=await browser.newContext({viewport:{width,height:850}}),page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  // ISC keeps branch details collapsed until the published section is opened.
  await page.goto(base+slug+'/?lang='+lang+(slug==='isc'?'#branches':''),{waitUntil:'domcontentloaded'});const box=page.locator('#branch-results');
  await box.waitFor({timeout:30000});await box.scrollIntoViewIfNeeded();
  /* Opening the section loads the results and shows the default comparison without any selection. */
  await box.locator('#gce-branch-output tbody tr').first().waitFor({timeout:60000});
  const rec=index[slug],rows=rowsFor(slug),pair=expectedPair(rows),m=members(pair);
  assert.equal(await box.locator('#gce-branch-question').inputValue(),q65,slug+' default question');
  assert.equal(await box.locator('#gce-branch-group').inputValue(),pair,slug+' default group');
  assert.equal(await box.locator('#gce-branch-unit').inputValue(),'',slug+' default branch');
  assert.equal(await box.locator('#gce-branch-view').inputValue(),slug==='isc'?'table':'comparison',slug+' default display');
  if(slug!=='isc'){
   const comparison=box.locator('.gce-branch-comparison-table');
   assert.equal(await comparison.isVisible(),true,slug+' comparison opens inline');
   assert.equal(await comparison.locator('tbody tr').count(),rec.branches.length,slug+' one comparison row per branch');
   await box.locator('#gce-branch-view').selectOption('table');
  }
  assert.equal(await box.locator('#gce-branch-output tbody').count(),rec.branches.length,slug+' one row group per branch');
  assert.equal(await box.locator('#gce-branch-output tbody tr').count(),rec.branches.length*m.length,slug+' two rows per branch');
  /* The shared Chart view opens as a heatmap of branches by employee group, with no filtering first. */
  await box.locator('#gce-branch-output table').first().scrollIntoViewIfNeeded();
  const local=box.locator('.dv-local-options').first();await local.waitFor({timeout:30000});if(!await local.evaluate(el=>el.open))await local.locator('summary').click();
  const chartButton=box.getByRole('button',{name:lang==='fr'?'Graphique':'Chart',exact:true}).first();
  await chartButton.waitFor({timeout:30000});await chartButton.click();
  assert.equal(await box.getByLabel(lang==='fr'?'Type de graphique':'Chart type',{exact:true}).first().inputValue(),'heatmap',slug+' chart opens as a heatmap');
  assert.equal(await box.getByLabel(lang==='fr'?'Colonnes de la carte thermique':'Heatmap columns',{exact:true}).first().inputValue(),'1',slug+' heatmap columns are employee groups');
  assert.equal(await box.locator('svg [data-point]').count(),rec.branches.length*m.length,slug+' one heatmap cell per branch and group');
  const blank=rows.find(r=>String(r[2])===q65&&m.includes(r[1])&&!ok(r[F('MOSTNEG')]));
  if(blank){const name=rec.branches.find(b=>String(b.id)===String(blank[0]))[lang==='fr'?'fr':'en'].trim();const marks=await box.locator('svg [data-point]').evaluateAll(n=>n.map(x=>x.getAttribute('aria-label')));
   assert.ok(marks.some(t=>t.startsWith(name)&&/(Unavailable|Indisponible|Suppressed|Supprimé)/.test(t.split(' · ')[1]||'')),slug+' unavailable heatmap cell is labelled, not zero');}
  await box.getByRole('button',{name:lang==='fr'?'Tableau':'Table',exact:true}).first().click();
  const label=lang==='fr'?'Les plus négatives (%)':'Most negative (%)';
  const cell=rows.find(r=>String(r[2])===q65&&r[1]===m[0]&&ok(r[F('MOSTNEG')]));assert.ok(cell,slug);
  await box.locator('#gce-branch-unit').selectOption(String(cell[0]));
  assert.equal(await box.locator('#gce-branch-output tbody tr').count(),m.length,slug+' selected branch');
  assert.equal(await cellText(box,box.locator('#gce-branch-output tbody tr').first(),label),fmt(cell[F('MOSTNEG')],lang),slug+' exact default cell');
  /* An exact Black cell for another question. */
  const g=meta.demographics.findIndex(x=>x.en==='Black'),f=F('MOSTPOS');
  const row=rows.find(r=>r[1]===g&&ok(r[f]));assert.ok(row,slug);
  await box.locator('#gce-branch-group').selectOption('Black');await box.locator('#gce-branch-question').selectOption(String(row[2]));await box.locator('#gce-branch-unit').selectOption(String(row[0]));
  const blackRow=box.locator('#gce-branch-output tbody tr').nth(members('Black').indexOf(g));
  assert.equal(await cellText(box,blackRow,lang==='fr'?'Les plus positives (%)':'Most positive (%)'),fmt(row[f],lang),slug+' exact Black cell');
  /* A suppressed source row is not a missing row or a 0-response row. */
  const hidden=rows.find(r=>{
   const count=r[F('ANSCOUNT')];
   return (count===null||count===''||String(count)==='9999')&&!published(r)
    &&rows.some(o=>o[2]===r[2]&&published(o)&&ok(o[F('ANSCOUNT')],false)&&Number(o[F('ANSCOUNT')])>0);
  });
  if(slug==='isc') assert.ok(hidden,'ISC has an exact suppressed source fixture');
  if(hidden){
   await box.locator('#gce-branch-view').selectOption('table');
   const key=meta.demographics[hidden[1]].category;
   await box.locator('#gce-branch-group').selectOption(key);await box.locator('#gce-branch-question').selectOption(String(hidden[2]));await box.locator('#gce-branch-unit').selectOption(String(hidden[0]));
   const target=box.locator('#gce-branch-output tbody tr').nth(members(key).indexOf(hidden[1]));
   const values=(await target.locator('td').allInnerTexts()).slice(0,-1);
   const suppressed=lang==='fr'?'Supprimé':'Suppressed';
   assert.ok(values.length&&values.every(v=>v===suppressed),slug+' exact label for a suppressed source row: '+values.join('|'));
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),slug+' no page-width overflow');
  assert.deepEqual(errors,[],slug+' page errors');
  await context.close();
 }
 /* A link to an exact branch view brings the loaded results into view on long department pages. */
 for(const [slug,width] of [['isc',1366],['cra',390]]){
  const context=await browser.newContext({viewport:{width,height:850}}),page=await context.newPage(),unit=index[slug].branches[0].id;
  await page.goto(base+slug+'/?lang=en&brorg='+slug+'&brq=Q65&brpair=Black&brunit='+unit+'&brview=table#branch-results',{waitUntil:'domcontentloaded'});
  await page.locator('#gce-branch-output tbody tr').first().waitFor({timeout:60000});
  await page.waitForFunction(()=>{const r=document.getElementById('branch-results').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0},null,{timeout:10000});
  assert.equal(await page.locator('#gce-branch-unit').inputValue(),unit,slug+' exact view branch');
  await context.close();
 }
 /* Q65 comparisons across organizations: minimum responses in each group and which group is higher. */
 {
  const manifest=read('assets/branch-q65-gaps.json'),all=[];for(const file of manifest.shards)for(const [slug,o] of Object.entries(read(file).organizations))for(const [branch,group,a,b,na,nb,gap] of o.rows)all.push({slug,branch,group,na,nb,gap});
  for(const [lang,width] of [['en',1366],['fr',390]]){
   const context=await browser.newContext({viewport:{width,height:850},acceptDownloads:true}),page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(base+'branch-equity.html?lang='+lang+'#q65-comparisons',{waitUntil:'domcontentloaded'});const section=page.locator('#q65-comparisons');
   const more=section.locator('details').filter({has:page.locator('#q65-gap-min')});
   const summary=more.locator('summary');
   await summary.waitFor({state:'visible',timeout:30000});
   assert.equal(await summary.innerText(),lang==='fr'?'Filtres et options de tri':'More filters and sorting',lang+' expandable advanced filters label');
   assert.equal(await section.locator('#q65-gap-min').isVisible(),false,lang+' minimum filter is initially collapsed');
   if(width<600)await summary.click();else await summary.press('Enter');
   await section.locator('#q65-gap-min').waitFor({state:'visible',timeout:30000});
   const n=v=>Number(v).toLocaleString(lang==='fr'?'fr-CA':'en-CA'),statusHas=async count=>assert.ok((await section.locator('#q65-gap-status').innerText()).endsWith(lang==='fr'?' sur '+n(count)+'.':' of '+n(count)+' matches.'),lang+' status shows '+count);
   await section.locator('#q65-gap-group').selectOption('Black');await section.locator('#q65-gap-min').selectOption('50');
   const black=all.filter(x=>x.group==='Black'&&x.na>=50&&x.nb>=50);await statusHas(black.length);
   assert.equal(await section.locator('tbody tr').count(),Math.min(25,black.length),lang+' rows with 50 or more responses in each group');
   await section.locator('#q65-gap-higher').selectOption('2');const second=black.filter(x=>x.gap<0);await statusHas(second.length);
   const secondLabel=(await section.locator('#q65-gap-higher option[value="2"]').innerText()).trim();
   const winners=await section.locator('tbody .branch-q65-difference div').allInnerTexts();
   assert.equal(winners.length,Math.min(25,second.length),lang+' winner count');
   assert.ok(winners.length&&winners.every(w=>w.trim()===secondLabel),lang+' each shown gap names the second group');
   const download=page.waitForEvent('download');await section.getByRole('button',{name:lang==='fr'?'Télécharger les résultats correspondants (CSV)':'Download matching results (CSV)'}).click();
   const csv=fs.readFileSync(await (await download).path(),'utf8');assert.equal(csv.trim().split(/\r\n/).length,second.length+1,lang+' filtered CSV rows');
   const signedGaps=csv.trim().split(/\r\n/).slice(1).map(line=>Number([...line.matchAll(/"(?:[^"]|"")*"/g)][8]?.[0].slice(1,-1)));
   assert.ok(signedGaps.length&&signedGaps.every(g=>Number.isFinite(g)&&g<0),lang+' exported gaps remain negative for the second group');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),lang+' Q65 table has no page-width overflow');
   assert.deepEqual(errors,[],lang+' Q65 page errors');await context.close();
  }
 }
 const context=await browser.newContext(),page=await context.newPage();await page.goto(base+'accessibility-standards-canada/?lang=en',{waitUntil:'domcontentloaded'});await page.locator('#branch-results').getByText(/No separate branch-level extract/).waitFor({timeout:30000});
 const directoryRows=read('website-directory/routes.json');
 assert.ok(directoryRows.length>0,'nonempty generated directory');
 await page.goto(base+'website-directory/',{waitUntil:'domcontentloaded'});await page.waitForFunction(expected=>Number(document.getElementById('route-count').textContent.split(' ')[0])===expected,directoryRows.length);await page.locator('#route-query').fill('duty to accommodate');assert.ok(await page.locator('#route-list a').count()>0);
 assert.ok(!(await page.locator('main').innerText()).includes('—'),'no em dash in the directory');
 // The master directory exposes all categories, retains French on internal links and opens the chosen topic.
 assert.ok(directoryRows.every(r=>r.fr&&r.en),'every directory route has both language labels');
 assert.ok(!directoryRows.some(r=>['youth/','equity-history/employee-networks/historical-research/'].includes(r.path)),'retired addresses excluded from directory');
 assert.equal(new Set(directoryRows.map(r=>r.path)).size,directoryRows.length,'unique directory paths');
 assert.ok(!directoryRows.some(r=>['equity.html','communities/indigenous/fr.html','career-development/index-fr.html','racism-hazard-prevention/index-fr.html'].includes(r.path)),'legacy and language-specific aliases are not counted separately');
 assert.ok(directoryRows.some(r=>r.path==='sources.html#source-navigation'),'canonical source navigation entry');
 // Use straight apostrophe against a label containing a curly apostrophe.
 await page.locator('#route-query').fill("appel a l'action");
 assert.ok(await page.locator('#route-list a[href*="call-to-action.html"]').count()>0,'normalized French apostrophe and accents');
 await page.locator('#route-query').fill('');
 await page.locator('#route-query').fill('');
 await page.locator('#route-group').selectOption('comparisons');
 assert.ok(await page.locator('#route-list a').count()>0,'comparison category');
 await page.locator('#gce-global-shell .gce-global-language').click();
 assert.equal(await page.locator('html').getAttribute('lang'),'fr');
 // French links open the actual French files, not merely an English URL with lang=fr.
 await page.locator('#route-group').selectOption('');
 for(const target of ['communities/indigenous/fr.html','career-development/index-fr.html','racism-hazard-prevention/index-fr.html']){
   const link=page.locator('#route-list a[href*="'+target+'"]').first();
   assert.ok(await link.count()>0,target+' directory French route');
   assert.equal(new URL(await link.getAttribute('href')).searchParams.get('lang'),'fr');
 }
 await page.locator('#route-group').selectOption('views');
 const directoryBranch=page.locator('#route-list a[href*="branch-equity.html"][href$="#q65-comparisons"]').first();
 assert.equal(new URL(await directoryBranch.getAttribute('href')).searchParams.get('lang'),'fr');
 await directoryBranch.click();
 await page.waitForURL(u=>u.pathname.endsWith('/branch-equity.html')&&u.hash==='#q65-comparisons');
 await page.goto(base+'?lang=fr',{waitUntil:'domcontentloaded'});
 await page.locator('#gce-home-launch .gce-launch-entry[href$="#data"]').click();
 await page.waitForURL(u=>u.pathname.endsWith('/website-directory/')&&u.hash==='#data'&&u.searchParams.get('lang')==='fr');
 const branchEntry=page.locator('#data a[href*="orgTopic=branches"][href$="#department-data"]');
 await branchEntry.waitFor({state:'visible'});
 assert.equal(await branchEntry.count(),1);
 assert.equal(new URL(await branchEntry.getAttribute('href'),page.url()).searchParams.get('lang'),'fr');
 await branchEntry.click();
 await page.waitForURL(u=>u.searchParams.get('orgTopic')==='branches');
 await page.waitForFunction(()=>document.querySelector('#org-picker').options.length>1);
 assert.equal(await page.locator('#org-topic-picker').inputValue(),'branches');
 await Promise.all([page.waitForURL(u=>u.pathname==='/isc/'&&u.hash==='#unites'),page.locator('#org-picker').selectOption('Indigenous Services Canada')]);
 await page.goto(base+'youth-and-students/?lang=fr',{waitUntil:'domcontentloaded'});const studentLink=page.locator('main a[href*="#fswep-referral-requests"]');assert.equal(await studentLink.count(),1);assert.equal(new URL(await studentLink.getAttribute('href'),page.url()).searchParams.get('lang'),'fr','student browser retains French');await page.locator('#gce-global-shell .gce-global-language').click();assert.equal(new URL(await studentLink.getAttribute('href'),page.url()).searchParams.get('lang'),'en','student browser retains English');
 await page.goto(base+'sources.html?lang=fr#source-navigation',{waitUntil:'domcontentloaded'});
 const sourceNav=page.locator('#source-navigation');await sourceNav.waitFor({state:'visible'});
 for(const target of ['data-catalogue.html','source-access.html','survey-file-browser.html','source-table.html','workbook-browser.html','reports.html','official-employer-publications/','data-coverage.html','register-copies.html','#evidence-review','#community-resources']){const a=sourceNav.locator('a[href*="'+target+'"]').first();assert.ok(await a.count(),target+' retained in source navigation');assert.equal(new URL(await a.getAttribute('href'),page.url()).searchParams.get('lang'),'fr',target+' French route');}
 const editions=await sourceNav.locator('details li a[href]').evaluateAll(links=>links.map(link=>{const url=new URL(link.href);return [url.pathname,url.hash,url.searchParams.get('lang')];}));
 assert.deepEqual(editions,[
  ['/reports.html','#psc-five-year-update-2024','fr'],['/reports.html','#psc-three-year-update-2022','fr'],['/reports.html','#psc-original','fr'],
  ['/cra/','#cra-2024-2025','fr'],['/national-research-council-of-canada/','#data-library','fr'],['/parks-canada/','#data-library','fr']
 ],'all six specific report editions or collections remain linked in French');
 // The former seventh link (private-sector Employment Equity Act reports, reports.html#external-context) was removed on
 // 2026-12-03 (W-023): the target did not exist and federally regulated private-sector sources are outside the site's scope.
 await page.goto(base+'resource-library/?lang=fr',{waitUntil:'domcontentloaded'});
 await page.waitForURL(u=>u.pathname==='/website-directory/'&&u.hash==='#community-resources'&&u.searchParams.get('lang')==='fr');
 assert.equal(await page.locator('.library-section article').count(),5,'all five community resources and commitments moved to the directory');
 assert.equal((await page.locator('#community-resources-title').textContent()).trim(),'Réseaux d’employés et ressources communautaires','community resources heading in French');
 await context.close();console.log('PASS: 66 source partitions, default comparison on open, heatmap chart on open, exact views brought into view, Q65 minimum-response and higher-group filters, exact and suppressed branch cells in three departments, English/French, desktop/mobile, missing coverage, directory and youth links');
 }finally{await browser.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exit(1)});

/* Isolated proposed replacement for the DFO branch in consolidated-navigation-browser.cjs.
 * Use this only on loopback. In integration keep the original global skip-link checks.
 * page must be in an acceptDownloads:true context.
 */
async function checkDfoOwnAndLegacyControls(page, lang, assert) {
 const reader=page.locator('[data-dfo-reader="'+lang+'"]');
 const group=reader.locator('[data-dfo-group]');
 await group.locator('option').first().waitFor({state:'attached'});
 assert.ok(await group.isEnabled());
 const keys=await group.locator('option').evaluateAll(es=>es.map(e=>e.value));
 const k=keys.find(k=>k==='Black')??keys.find(k=>k&&k!=='all');
 assert.ok(k,'published comparison group');
 await group.selectOption(k);
 const result=reader.locator('[data-dfo-result] table');
 await result.waitFor({state:'visible'});
 assert.equal(await result.count(),1);
 assert.equal(await result.getAttribute('data-gce-local'),'1');
 assert.equal(await reader.locator('.gce-local-table-tools').count(),0,'the native result does not use the generic toolbar');
 const rows=await result.locator('tbody tr').count();
 assert.ok(rows>0);
 const response=page.waitForEvent('download');
 await reader.locator('[data-dfo-download]').press('Enter');
 const f=await response, parts=[];
 for await(const block of await f.createReadStream())parts.push(block);
 assert.equal(f.suggestedFilename(),'dfo-equity-results-'+lang+'.csv');
 assert.equal(Buffer.concat(parts).toString('utf8').trim().split(/\r?\n/).length,rows+1);
 // Preserve generic-toolbar coverage on the same DFO route, but only for legacy source tables.
 const source=page.locator('[data-dfo-master="'+lang+'"]');
 await source.waitFor({state:'visible'});
 if(await source.getAttribute('aria-expanded')==='false')await source.press('Enter');
 const details=page.locator('#lang-'+lang+' .gce-local-table-tools:visible').first();
 await details.waitFor({state:'visible'});
 assert.equal(await details.locator('button[data-local-label]').count(),4);
 assert.equal(await details.locator('button[data-local-label]:visible').count(),0);
 await details.locator('.gce-local-table-toggle').press('Enter');
 assert.equal(await details.locator('button[data-local-label]:visible').count(),4);
 assert.ok((await details.locator('button[data-local-label]').first().getAttribute('aria-label')).includes(':'));
}
