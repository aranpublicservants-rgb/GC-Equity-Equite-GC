'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const pathPrefix='/GC-Equity-Equite-GC/';
const localData=process.env.GCE_ISC_DATA_FILE || path.join(root,'isc/racialized-employees/data.json');
const localShared=process.env.GCE_ISC_SHARED_ROOT || root;
const current='isc/black-employees/';
const ext={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.csv':'text/csv; charset=utf-8'};
(async()=>{
const server=http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    const name=decodeURIComponent(url.pathname.slice(pathPrefix.length));let f;
    if(url.pathname.startsWith(pathPrefix+current)){
      const tail=name.slice(current.length);
      if(!['','index.html','fr.html','page.css','barrier-finder.css','page.js','reader-layout.css','matched-comparisons.js','barrier-synthesis.js','copy-comparison-link.js','isc-black-pses-2022-23-en.csv','isc-black-pses-2022-23-fr.csv'].includes(tail))throw Error('Unknown');
      f=path.join(root,current,tail||'index.html');
    }else if(name==='isc/racialized-employees/data.json')f=localData;
    else if(['isc/data/isc-black-matched-comparisons.json','isc/data/isc-q24-other-published-groups.json','isc/data/isc-black-toolkit.json'].includes(name))f=path.join(root,name);
    else if(['isc/branch-comparison.css','isc/branch-comparison.js','isc/group-toolkit/group-toolkit.js','isc/group-toolkit/group-toolkit.css'].includes(name))f=path.join(root,name);
    else if(['gc-shared-shell.js','gc-shared-shell.css','gc-option-descriptions.css','gc-option-descriptions.js'].includes(name))f=path.join(localShared,name);
    else if(['assets/data-visuals.js','assets/data-visuals.css','assets/pses-explorer.js','gc-staffing-explorer.js'].includes(name))f=path.join(root,name);
    else throw Error('Unknown');
    res.writeHead(200,{'Content-Type':ext[path.extname(f)]});
    res.end(await fs.readFile(f));
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
const serve=!process.env.GCE_ISC_BLACK_TEST_BASE;
if(serve)await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=process.env.GCE_ISC_BLACK_TEST_BASE || `http://127.0.0.1:${server.address().port}${pathPrefix}`;
let b;
try{
 b=await chromium.launch({headless:true,executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 for(const lang of ['en','fr'])for(const width of [390,1280]){
  const ctx=await b.newContext({viewport:{width,height:840},acceptDownloads:true});
  try{
   await ctx.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
   const p=await ctx.newPage();
   const fr=lang==='fr';
   const url=new URL(current+(fr?'?lang=fr':''),base).href;
   await p.goto(url);
   await p.waitForURL(u=>u.pathname.endsWith(current+(fr?'fr.html':'')));
   await p.locator('#appointments [data-content="appointments"] table').waitFor();
   assert.equal(await p.locator('html').getAttribute('lang'),lang+'-CA');
   assert.equal(await p.locator('main h1').count(),1);
   const headline=p.locator('.page-heading .isc-overview-stat');
   assert.equal(await headline.count(),2);
   assert.match(await headline.first().innerText(),fr?/4,5\s*%.*équité/:/4\.5%.*employment equity/);
   assert.match(await headline.last().innerText(),fr?/15\s*%.*discrimination/:/15%.*discrimination/);
   const headlineBounds=await headline.last().boundingBox();
   const menu=p.locator('.gce-section-menu');
   assert.equal(await menu.count(),1,'one section menu');
   const menuAfterOverview=await menu.evaluate(n=>n.previousElementSibling?.matches('.page-heading')===true);
   assert.equal(menuAfterOverview,width===390,'phone reads evidence before menu; desktop keeps sidebar');
   const bottom=headlineBounds&&headlineBounds.y+headlineBounds.height;
   assert.ok(headlineBounds&&bottom<=840,`headline evidence fits in the standard first screen (${lang} ${width}: ${bottom})`);
   const borders=p.locator('#isc-black-barrier-finder');
   assert.equal(await borders.locator('.ibf-card').count(),3);
   assert.deepEqual(await borders.locator('meter').evaluateAll(ms=>ms.map(m=>[m.value,m.min,m.max])),[[25.7,0,100],[16.6,0,100]]);
   assert.match(await borders.locator('.ibf-grid').innerText(),/2[ ,\u00a0\u202f]*111/);
   const pick=borders.locator('select');
   await pick.focus();
   await p.keyboard.press('End');
   assert.equal(await pick.inputValue(),'experience');
   assert.deepEqual(await borders.locator('meter').evaluateAll(ms=>ms.map(m=>m.value)),[15,9]);
   assert.equal(await borders.locator('.ibf-card').count(),2);
   const helper=new URL(await borders.locator('.ibf-questions a').evaluate(a=>a.href));
   assert.equal(helper.hash,'#data-assistant');
   assert.equal(helper.searchParams.get('lang'),lang);
   assert.equal(helper.searchParams.get('gcaOrg'),'Indigenous Services Canada');
   assert.equal(helper.searchParams.get('gcaGroup'),'b');
   await p.keyboard.press('Home');
   assert.equal(await pick.inputValue(),'staffing');
   const coverage=p.locator('#branches p').filter({hasText:fr?'3 des 11 unités':'3 of the 11 units'});
   assert.ok(await coverage.isVisible(),'published branch coverage is stated beside the branch chart');
   assert.equal(await p.locator('#gce-global-shell [data-gce-site-guide]').count(),1);
   assert.equal(await p.locator('#representation tbody tr').count(),5);
   assert.match(await p.locator('#representation tbody tr').last().innerText(),/2025\s+380\s+8[\s,\u202F]*389\s+4[.,]5/);
   assert.equal(await p.locator('#pses-question option').count(),207);
   assert.equal(await p.locator('#branch-question option').count(),207);
   const pses=p.locator('#experience [data-content="experience"] table');
   assert.equal(await pses.count(),1,'one interactive 2024 survey table');
   const historical=p.locator('#pses-2022-23-isc');
   {
    assert.equal(await historical.count(),1,'one historical snapshot');
    assert.ok(await historical.locator('table').isVisible());
    const historyRows=await historical.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.innerText.replace(/\s/g,''))));
    assert.deepEqual(historyRows.map(row=>row.slice(1)),[['19%','95'],['11%','95']]);
    assert.match(historyRows[0][0],/Q57/);
    assert.match(historyRows[1][0],/Q64/);
    const historicFile='isc-black-pses-2022-23-'+lang+'.csv';
    const historicalLink=historical.locator('a[download]');
    assert.equal(await historicalLink.getAttribute('href'),'./'+historicFile);
    const [histDownload]=await Promise.all([p.waitForEvent('download'),historicalLink.click()]);
    assert.equal(histDownload.suggestedFilename(),historicFile);
    assert.equal(await fs.readFile(await histDownload.path(),'utf8'),await fs.readFile(path.join(root,current,historicFile),'utf8'));
   }
   assert.match(await pses.locator('caption').innerText(),/Question 65/);
   assert.match(await pses.locator('tbody tr').first().innerText(),/(Yes|Oui)\s+15\s+9\s+10\s+155\s+3[ ,\u00a0\u202f]?325\s+4[ ,\u00a0\u202f]?410/);
   assert.ok(!(await pses.innerText()).includes('9,475'),'different federal scope never appears');
   const sections=await p.locator('#main > section[id]').evaluateAll(x=>x.map(e=>e.id));
   // The owner-approved themed flow keeps the same 17 top-level evidence sections.
   assert.deepEqual(sections,["key-findings","experience","matched-workplace-comparisons","survey-gaps","question-view","branches","branch-gaps","representation","representation-compare","appointments","staffing-pipeline","staffing-survey","staffing-compare","trends","isc-black-barrier-finder","evidence-gaps","sources"]);
   assert.equal(await p.locator('#experience #pses-2022-23-isc').count(),1,'historical PSES evidence remains within workplace experience');
   assert.equal(await p.locator('#appointments #historical-mobility').count(),1,'historical mobility remains within appointments');
   const trendFigures=p.locator('#trends figure.isc-trend-figure');
   await trendFigures.first().locator('svg').first().waitFor();
   assert.equal(await trendFigures.count(),2,'one figure per staffing and survey pairing');
   assert.equal(await p.locator('#trends .isc-trend-panel svg').count(),4,'two panels per figure');
   for(const fig of await trendFigures.all()){
    const panels=fig.locator('.isc-trend-panel');
    assert.equal(await panels.nth(0).locator('svg path').count(),2,'staffing series remain connected');
    assert.equal(await panels.nth(1).locator('svg path').count(),0,'survey cycles stay unconnected');
    assert.equal(await panels.nth(1).locator('svg circle').count(),4,'four published survey cycles stay visible');
    assert.equal(await panels.nth(1).locator('.isc-trend-title').evaluate(node=>getComputedStyle(node).display),'block','title uses the full panel instead of the generic bar grid');
    assert.equal(await panels.nth(1).locator('.isc-trend-note').evaluate(node=>getComputedStyle(node).display),'block','note uses the full panel instead of the generic bar grid');
    assert.equal(await panels.nth(1).locator('.isc-trend-legend').evaluate(node=>getComputedStyle(node).display),'flex','legend wraps across the panel');
    assert.equal(await panels.nth(1).evaluate(node=>getComputedStyle(node).borderBlockStartWidth),width===390?'2px':'1px','mobile plots have a red separation');
   }
   assert.equal(await p.locator('#trends h2').innerText(),fr?'Dotation et résultats des sondages au fil du temps':'Staffing and survey results over time');
   const surveys=await p.locator('#trends [data-content] a[href*="/resource/"]').evaluateAll(es=>es.map(a=>a.href).filter(h=>h.includes('open.canada.ca')||h.includes('ouvert.canada.ca')));
   assert.equal(surveys.length,4,'four directly linked survey cycles');
   assert.ok(surveys.every(h=>h.includes(fr?'/data/fr/':'/data/en/')),'survey sources keep the selected language');
   const trendLabels=await p.locator('#trends .isc-trend-panel svg').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')||''));
   assert.equal(trendLabels.length,4);
   for(const label of trendLabels){
    assert.match(label,/2022-2023/);
    assert.match(label,/2024-2025/);
   }
   const notPublished=fr?'Nonpublié':'Notpublished';
   const trendRows=await p.locator('#trends [data-content] table tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].map(cell=>cell.innerText.replace(/\s/g,'').replace(/,/g,'.'))));
   assert.deepEqual(trendRows,[
    ['2019-2020',notPublished,notPublished,notPublished,notPublished,'24','24'],
    ['2020-2021',notPublished,notPublished,notPublished,notPublished,'19','22'],
    ['2021-2022','9.5','4.4','3.9','3.5',notPublished,notPublished],
    ['2022-2023','10.4','4.5','4.2','3.8','11','19'],
    ['2023-2024','11.9','4.3','4.2','4.4',notPublished,notPublished],
    ['2024-2025','14.8','7.3','5.3','2.7','15','15']
   ]);
   assert.equal(await p.locator('#trends table caption').innerText(),fr?'Valeurs publiées derrière les deux figures':'Published values behind both figures');
   assert.equal(await p.locator('#experience figure.isc-black-plot').count(),0,'the survey chart that repeated the table is gone');
   assert.equal(await p.locator('#staffing-survey figure.isc-black-plot').count(),0,'the staffing chart that repeated the table is gone');
   assert.equal(await p.locator('.isc-reader-paths a[href="#start"]').count(),1);
   assert.equal(await p.locator('.isc-reader-paths a[href="#matched-workplace-comparisons"]').count(),1);
   assert.equal(await p.locator('#isc-black-barrier-finder [data-isc-black-synthesis] .iss-card').count(),3);
   assert.match(await p.locator('#evidence-availability a[href*="duty-to-accommodate"]').getAttribute('href'),/[?&]view=isc-black-q88#group-evidence$/);
   const matched=p.locator('#matched-workplace-comparisons');
   assert.equal(await matched.count(),1);
   await matched.locator('tbody tr').first().waitFor();
   assert.equal(await matched.locator('tbody tr').count(),3);
   assert.match(await matched.locator('.mwc-question').innerText(),/^Q58/);
   const matchedRows=await matched.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[row.cells[1].innerText,row.cells[2].innerText].map(v=>v.replace(/[\s,\u202f]/g,''))));
   assert.deepEqual(matchedRows,[['15%','155'],['14%','3325'],['12%','9490']]);
   const [matchedCsv]=await Promise.all([p.waitForEvent('download'),matched.locator('.mwc-result > button').click()]);
   assert.equal(matchedCsv.suggestedFilename(),'isc-black-harassment-2024-'+lang+'.csv');
   assert.match(await fs.readFile(await matchedCsv.path(),'utf8'),/,"15","155",/);
   const share=matched.locator('[data-mwc-copy] button');
   await share.focus();await share.press('Enter');
   const manual=matched.locator('[data-mwc-copy] input[readonly]');
   assert.ok(await manual.isVisible());
   assert.ok(await manual.evaluate(e=>document.activeElement===e));
   const address=new URL(await manual.inputValue());
   assert.deepEqual([...address.searchParams.keys()],['mwctopic','mwcyear']);
   assert.equal(address.searchParams.get('mwctopic'),'harassment');
   assert.equal(address.searchParams.get('mwcyear'),'2024');
   assert.equal(address.hash,'#matched-workplace-comparisons');

   await matched.locator('#mwc-theme').selectOption('formal-recourse-without-fear');
   assert.deepEqual(await matched.locator('#mwc-year option').evaluateAll(options=>options.map(option=>option.value)),['2024']);
   assert.match(await matched.locator('.mwc-question').innerText(),/^Q42/);
   const recourseRows=await matched.locator('.mwc-result > .mwc-scroll tbody tr').evaluateAll(rows=>rows.map(row=>[row.cells[1].innerText,row.cells[2].innerText].map(v=>v.replace(/[\s,\u202f]/g,''))));
   assert.deepEqual(recourseRows,[['39%','155'],['48%','3320'],['51%','9490']]);
   assert.equal(await matched.locator('details.mwc-other-groups-context').count(),0);
   const [recourseCsv]=await Promise.all([p.waitForEvent('download'),matched.locator('.mwc-result > button').press('Enter')]);
   assert.equal(recourseCsv.suggestedFilename(),'isc-black-formal-recourse-without-fear-2024-'+lang+'.csv');
   assert.match(await fs.readFile(await recourseCsv.path(),'utf8'),/,"39","155","GC-0077",/);
   await matched.locator('#mwc-theme').selectOption('accommodation-requested');
   assert.deepEqual(await matched.locator('#mwc-year option').evaluateAll(options=>options.map(option=>option.value)),['2024']);
   assert.match(await matched.locator('.mwc-question').innerText(),/^Q84/);
   assert.match(await matched.locator('.mwc-result').innerText(),fr?/deux dernières années/:/past two years/);
   const accommodationRows=await matched.locator('.mwc-result > .mwc-scroll tbody tr').evaluateAll(rows=>rows.map(row=>[row.cells[1].innerText,row.cells[2].innerText].map(v=>v.replace(/[\s,\u202f]/g,''))));
   assert.deepEqual(accommodationRows,[['19%','155'],['20%','3325'],['19%','9485']]);
   const [accommodationCsv]=await Promise.all([p.waitForEvent('download'),matched.locator('.mwc-result > button').press('Enter')]);
   assert.equal(accommodationCsv.suggestedFilename(),'isc-black-accommodation-requested-2024-'+lang+'.csv');
   assert.match(await fs.readFile(await accommodationCsv.path(),'utf8'),/,"19","9485","GC-0077",/);
   const nextCheck=matched.locator('p > a[href="#isc-black-barrier-finder"]');
   assert.equal(await nextCheck.count(),1);
   await nextCheck.press('Enter');
   assert.equal(new URL(p.url()).hash,'#isc-black-barrier-finder');
   assert.match(await p.locator('#isc-bf-topic option[value="experience"]').innerText(),fr?/harcèlement et prise de parole/:/harassment and speaking up/);

   const synthesis=p.locator('#isc-black-barrier-finder [data-isc-black-synthesis]');
   for(const [topic,question] of [['harassment','Q58'],['discrimination','Q65'],['formal-recourse-without-fear','Q42']]){
    await matched.locator('#mwc-theme').selectOption('discrimination');
    await matched.locator('#mwc-year').selectOption('2019');
    await p.locator('#isc-bf-topic').selectOption('experience');
    const jump=synthesis.locator('a[href="?mwctopic='+topic+'&mwcyear=2024#matched-workplace-comparisons"]');
    assert.equal(await jump.count(),1);
    assert.equal(await synthesis.locator('a[href="#pses-2022-23-isc"]').count(),1);
    assert.equal(await synthesis.locator('a[href="../../recourse/?lang='+lang+'#finder"]').count(),1);
    await jump.press('Enter');
    await p.waitForURL(u=>u.pathname.endsWith(current+(fr?'fr.html':''))&&
      u.searchParams.get('mwctopic')===topic&&u.searchParams.get('mwcyear')==='2024'&&u.hash==='#matched-workplace-comparisons');
    await matched.locator('.mwc-question').waitFor();
    assert.equal(await matched.locator('#mwc-year').inputValue(),'2024');
    assert.equal(await matched.locator('#mwc-theme').inputValue(),topic);
    assert.match(await matched.locator('.mwc-question').innerText(),new RegExp('^'+question));
   }


   const psel=p.locator('#pses-question');
   const mobility=await psel.locator('option').evaluateAll(opts=>opts.find(o=>o.textContent.startsWith('Question 57_1.'))?.value);
   assert.ok(mobility);
   await psel.selectOption(mobility);
   assert.match(await pses.locator('caption').innerText(),/Question 57_1/);
   assert.match(await pses.locator('tbody tr').first().innerText(),/(Yes|Oui)\s+48/);
   assert.equal(await p.locator('#branches tbody tr').count(),11,'all ISC branch labels');
   assert.match(await p.locator('#branches tbody tr').filter({hasText:fr?'Secrétariat du ministère':'Corporate Secretariat'}).innerText(),/Not published|Non publié/);
   assert.equal(await p.locator('#branches figure .isc-branch-bar').count(),3,'suppressed branch cells are not plotted as values');
   const comparisonLink=p.locator('#branches [data-content="branches"] + p > a');
   assert.equal(await comparisonLink.count(),1,'one contextual comparison link after the branch results');
   assert.ok(await comparisonLink.isVisible());
   assert.equal(await comparisonLink.innerText(),fr?'Comparer la discrimination déclarée par secteur : répondants noirs et non noirs':'Compare reported discrimination by branch: Black and non-Black respondents');
   assert.equal(await comparisonLink.evaluate(a=>a.href),new URL(`branch-equity.html?lang=${lang}&q65org=isc&q65group=Black#q65-comparisons`,base).href);
   await p.locator('#branches [data-content="branches"] a:visible').last().focus();
   await p.keyboard.press('Tab');
   assert.ok(await comparisonLink.evaluate(a=>a===document.activeElement),'tab reaches the adjacent comparison link');
   assert.equal(await p.locator('#snps-year').inputValue(),'2025');
   assert.equal(await p.locator('#snps-question').inputValue(),'STA_14A');
   const primaryStaffing=p.locator('#staffing-survey [data-content] table').first();
   const staffHeaders=await primaryStaffing.locator('thead th').allTextContents();
   assert.equal(staffHeaders.length,5,'the same staffing table carries three identified respondent groups');
   assert.match(staffHeaders[1],fr?/Répondants noirs à SAC.*174/:/Black respondents at ISC.*174/);
   assert.match(staffHeaders[3],fr?/fonction publique fédérale.*6[ ,\u00a0\u202f]?115/:/federal public service.*6[ ,\u00a0\u202f]?115/);
   assert.match(staffHeaders[4],fr?/Ne font pas partie de minorités visibles.*2[ ,\u00a0\u202f]?361/:/Not members of visible minorities.*2[ ,\u00a0\u202f]?361/);
   const localStaffing=await primaryStaffing.locator('tbody td:last-child').allTextContents();
   assert.deepEqual(localStaffing.map(v=>v.replace(',', '.')),['12.8','63.9','23.3']);
   const localStaffingSource=p.locator('#staffing-survey [data-content] a[href*="0aa3b961-db7b-492e-a692-01af431ad854"]');
   assert.equal(await localStaffingSource.count(),1);
   assert.match(await localStaffingSource.getAttribute('href'),fr?/ouvert\.canada\.ca\/data\/fr\/dataset\//:/open\.canada\.ca\/data\/en\/dataset\//);
   assert.match(await localStaffingSource.locator('..').innerText(),fr?/ne désigne pas toutes/:/does not mean all respondents/);
   const [localStaffingCsv]=await Promise.all([p.waitForEvent('download'),p.locator('#staffing-survey [data-content]').getByRole('button',{name:fr?'Télécharger ce tableau (CSV)':'Download this table (CSV)',exact:true}).press('Enter')]);
   assert.equal(localStaffingCsv.suggestedFilename(),'isc-black-staffing-survey-2025-STA_14A-'+lang+'.csv');
   const localStaffingLines=(await fs.readFile(await localStaffingCsv.path(),'utf8')).trim().split(/\r?\n/);
   assert.equal(localStaffingLines.length,4);
   assert.match(localStaffingLines[1],fr?/"Oui","25,7","45","16,6","12,8"$/:/"Yes","25\.7","45","16\.6","12\.8"$/);
   const stage=p.locator('#staffing-survey [data-staffing-stage-comparison]');
   assert.equal(await stage.count(),1,'optional comparison lives under the matching question');
   assert.equal(await stage.locator('table').count(),0,'stage values only render on open');
   await stage.locator('summary').press('Enter');
   await stage.locator('tbody tr').last().waitFor();
   const stagePairs=await stage.locator('tbody tr').evaluateAll(es=>es.map(r=>[...r.cells].slice(1).map(c=>String(c.textContent).replace(/,/g,'.').replace(/\.0$/,''))));
   assert.deepEqual(stagePairs,[['6.9','27.9'],['13.7','20.2'],['46.5','44.3'],['37.7','13.7'],['54.5','40.3'],['0','8.6'],['7','33'],['6.9','12.6'],['0','2.3']]);
   const [stageDownload]=await Promise.all([p.waitForEvent('download'),stage.getByRole('button',{name:fr?'Télécharger ce tableau (CSV)':'Download this table (CSV)',exact:true}).press('Enter')]);
   assert.equal(stageDownload.suggestedFilename(),'isc-black-staffing-survey-2025-STA_14C-stages-'+lang+'.csv');
   assert.equal((await fs.readFile(await stageDownload.path(),'utf8')).trim().split(/\r?\n/).length,10);
   await stage.locator('summary').press('Enter');
   assert.match(await p.locator('#staffing-survey tbody tr').first().innerText(),/(Yes|Oui)\s+25[.,]7\s+45/);
   assert.match(await p.locator('#staffing-survey [data-content] p').allTextContents().then(x=>x.join(' ')),/174/);
   await p.locator('#snps-year').selectOption('2023');
   assert.equal(await p.locator('#snps-question').inputValue(),'STA_57');
   assert.match(await p.locator('#staffing-survey tbody tr').first().innerText(),/(Yes|Oui)\s+30[.,]3\s+40/);
   assert.equal(await stage.count(),1,'the earlier cycle uses the same single optional location');
   assert.equal(await stage.locator('table').count(),0,'earlier cycle is not rendered until open');
   await stage.locator('summary').press('Enter');
   await stage.locator('tbody tr').last().waitFor();
   assert.match(await stage.locator('caption').innerText(),/2023.*STA_58/);
   const earlierPairs=await stage.locator('tbody tr').evaluateAll(es=>es.map(r=>[...r.cells].slice(1).map(c=>String(c.textContent).replace(/,/g,'.').replace(/\.0$/,''))));
   assert.deepEqual(earlierPairs,[['22.9','22.3'],['7.9','27.4'],['22.5','37.9'],['23','18.2'],['38.4','36.2'],['0','11.1'],['23','34.6'],['7.5','14.7']]);
   assert.match(await stage.locator('tbody tr').last().innerText(),fr?/Autre/:/Other/);
   assert.match(await stage.locator('thead').innerText(),/40.*1[ ,\u00a0\u202f]?460/s);
   assert.match(await stage.locator('p').nth(1).innerText(),fr?/choix différents/:/offered different choices/);
   const stageSource=await stage.locator('a').first().getAttribute('href');
   assert.match(stageSource,fr?/ouvert\.canada\.ca\/data\/fr\/dataset\//:/open\.canada\.ca\/data\/en\/dataset\//);
   assert.ok(stageSource.endsWith('/resource/1c3e883f-b5c4-4ac8-96f0-f9757139bd13'));
   const [stage23Download]=await Promise.all([p.waitForEvent('download'),stage.getByRole('button',{name:fr?'Télécharger ce tableau (CSV)':'Download this table (CSV)',exact:true}).press('Enter')]);
   assert.equal(stage23Download.suggestedFilename(),'isc-black-staffing-survey-2023-STA_58-stages-'+lang+'.csv');
   const stage23Csv=(await fs.readFile(await stage23Download.path(),'utf8')).trim().split(/\r?\n/);
   assert.equal(stage23Csv.length,9);
   assert.match(stage23Csv[8],fr?/"Autre.*","7,5","14,7"/:/"Other.*","7\.5","14\.7"/);
   await p.locator('#snps-question').selectOption('STA_56');
   assert.equal(await stage.count(),0,'earlier cycle only shows the appropriate follow-up');
   await p.locator('#snps-question').selectOption('STA_57');

   assert.match(await p.locator('#appointments [data-content="appointments"] tbody tr').last().innerText(),/2025-2026\s+1[\s,\u202F]*194\s+(Not published|Non publié)/);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'no horizontal viewport overflow');
   for(const fig of await p.locator('figure.isc-black-plot').all()){
    assert.ok(await fig.isVisible());
    assert.equal(await fig.evaluate(n=>getComputedStyle(n).borderTopWidth),'2px');
   }
   const [down]=await Promise.all([p.waitForEvent('download'),p.locator('#branches [data-content="branches"]').getByRole('button',{name:fr?'Télécharger ce tableau (CSV)':'Download this table (CSV)',exact:true}).click()]);
   assert.equal(down.suggestedFilename(),'isc-black-branches-Q65-1-'+lang+'.csv');
   const lines=(await fs.readFile(await down.path(),'utf8')).trim().split(/\r?\n/);
   assert.equal(lines.length,12);
   assert.ok(lines.some(line=>line.endsWith(',"21","25"')));
   if(width===390){
    await p.setViewportSize({width:1280,height:840});
    await p.locator('.gce-page-layout > .gce-section-menu').waitFor();
    await p.setViewportSize({width:390,height:840});
    await p.locator('.page-heading + .gce-section-menu').waitFor();
    assert.equal(await menu.count(),1,'the same single menu survives viewport changes');
   }
   await p.evaluate(()=>{location.hash='#branches';});
   const nativeSwitch=p.locator('[data-language-sibling]');
   assert.equal(await nativeSwitch.isVisible(),false,'no duplicate visible language switch once the shared one is available');
   await p.locator('.gce-global-language').focus();
   await p.locator('.gce-global-language').press('Enter');
   await p.waitForURL(u=>u.pathname.endsWith(current+(fr?'':'fr.html'))&&u.hash==='#branches');
  }finally{await ctx.close();}
  const off=await b.newContext({viewport:{width,height:840},javaScriptEnabled:false});
  try{
   const p=await off.newPage();
   assert.equal((await p.goto(new URL(current+(lang==='fr'?'fr.html':''),base).href)).status(),200);
   assert.equal(await p.locator('#sources a').count(),10,'source links plus three toolkit extracts');
   const historical=p.locator('#appointments #historical-mobility');
   assert.equal(await historical.locator('h3').count(),1,'historical table is separate from PSC heading');
   assert.equal(await historical.locator('tbody tr').count(),4);
   const historicalText=(await historical.innerText()).replace(/\u00a0|\u202f/g,' ');
   assert.match(historicalText,/(self-identification is voluntary|auto-identification est volontaire)/i);
   assert.match(historicalText,/0 (of|sur) 37/);
   assert.match(historicalText,/0 (of|sur) 29/);
   assert.equal(await historical.locator('a[download]').getAttribute('href'),`../data/isc-black-historical-mobility-${lang}.csv`);
   assert.equal(await p.locator('.page-heading .isc-overview-stat').count(),2);
   const nativeFallback=p.locator('[data-language-sibling]');
   assert.ok(await nativeFallback.isVisible(),'native language switch stays available without scripts');
   const siblingHref=await nativeFallback.getAttribute('href');
   assert.equal(new URL(siblingHref,p.url()).pathname,new URL(current+(lang==='fr'?'':'fr.html'),base).pathname);
   assert.match(await p.locator('#representation').innerText(),/380/);
  }finally{await off.close();}
  console.log('PASS ISC Black employees',lang,width,'scope, selectors, download, no-JS sources and alternate route');
 }
}finally{if(b)await b.close();if(serve)await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
