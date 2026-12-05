/* Independent fixture: Python csv parses the retained publisher cells, not the component. */
'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '..');
const source = process.env.GCE_Q72_SOURCE_CSV || path.join(root,'barrier-comparisons/pses-2024-organization-source-cells.csv');
const asset = path.join(root,'assets/q72-organization-comparison.js');
const shellRoot = process.env.GCE_Q72_SHELL_ROOT || (fs.existsSync(path.join(root,'gc-shared-shell.js')) ? root : null);
const shellNames = new Set(['gc-shared-shell.css','gc-shared-shell.js']);
function parse(text) {
  return JSON.parse(execFileSync('python3',['-c','import csv,json,sys;print(json.dumps(list(csv.reader(sys.stdin))))'],{input:text.replace(/^\uFEFF/,'')}));
}
const data = fs.readFileSync(source,'utf8');
const [header,...all] = parse(data);
assert.equal(all.length,92);
assert.deepEqual(header.slice(0,5),['organization','organization_fr','period','Q72','Q72_n']);
const named = all.filter(r=>/^\d+$/.test(r[3]));
const suppressed = all.filter(r=>r[3]==='X');
assert.equal(named.length,44);
assert.equal(suppressed.length,48);
assert.ok(suppressed.every(r=>r[4]===''));
assert.deepEqual(named.filter(r=>r[3]==='0').map(r=>[r[0],r[4]]),[
 ['Department of Finance Canada','10'],['Office of the Auditor General of Canada','20']
]);
// Read-only audit fixture from the frozen pre-integration Explorer snapshot. No dependency
// on the current or eventual Explorer representation join for component behavior.
if (process.env.GCE_Q72_AUDIT_EXPLORER) {
 const old=fs.readFileSync(process.env.GCE_Q72_AUDIT_EXPLORER,'utf8');
 const extract = name => {
  const line=old.split('\n').find(q=>q.startsWith('const '+name+'=JSON.parse('));
  assert.ok(line,name+' must be present in the legacy Explorer fixture');
  return JSON.parse(JSON.parse(line.slice(line.indexOf('JSON.parse(')+11,-2)));
 };
 const norm=name=>name.toLowerCase().split('(')[0].replace(/[^a-z0-9]+/g,' ').trim();
 const pses=extract('PSES_DEPT'), rep=new Set(extract('DEPTS').map(r=>norm(r[0])));
 const omissions=named.filter(r=>!rep.has(norm(r[0]))).map(r=>r[0]).sort();
 assert.ok(named.every(r=>pses[r[0]].Q72===Number(r[3])));
 assert.deepEqual(omissions,[
  'Canada Energy Regulator','Canada Revenue Agency','Canadian Food Inspection Agency',
  'Canadian Institutes of Health Research','Communications Security Establishment Canada',
  'National Research Council Canada','Office of the Auditor General of Canada',
  'Office of the Chief Electoral Officer','Parks Canada'
 ]);
 assert.equal(named.length-omissions.length,35);
 console.log('PASS legacy Explorer has all 44 raw percentages but its representation join includes 35');
}
const payload = '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Q72 fixture</title><style>body{font:1rem system-ui;margin:1rem}table{width:100%}th,td{padding:.3rem}input,select,button{max-width:100%;font:inherit}h1{overflow-wrap:anywhere}@media(max-width:320px){html{font-size:125%}}</style><script defer src="/assets/q72-organization-comparison.js"></script></head><body><main><h1>Organization comparison</h1><section aria-label="Survey comparison"><h2>Survey data</h2><div id="q72" data-gce-q72-comparison><p data-gce-q72-fallback><a href="/barrier-comparisons/pses-2024-organization-source-cells.csv">Full source CSV / Fichier source complet</a></p></div></section></main></body></html>';
const shellHead = '<link rel="stylesheet" href="/gc-shared-shell.css" data-gce-shared-shell="css"><script defer src="/gc-shared-shell.js" data-gce-shared-shell="js"></script>';
const nativeLangFixture = '<button id="gcw-lang" type="button">Language</button><script>document.getElementById("gcw-lang").addEventListener("click",()=>{document.documentElement.lang=document.documentElement.lang==="en"?"fr":"en"});</script>';
const server = http.createServer((req,res)=>{
 const u = new URL(req.url,'http://localhost');
 if(shellRoot&&shellNames.has(u.pathname.slice(1))){
  const file=u.pathname.slice(1);
  res.setHeader('Content-Type',file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8');
  res.end(fs.readFileSync(path.join(shellRoot,file)));
 } else if(u.pathname==='/assets/q72-organization-comparison.js'){
  res.setHeader('Content-Type','text/javascript; charset=utf-8'); res.end(fs.readFileSync(asset));
 } else if(u.pathname==='/barrier-comparisons/pses-2024-organization-source-cells.csv'){
  if(req.headers.referer?.includes('broken=1')){res.statusCode=404;res.end();return;}
  if(req.headers.referer?.includes('broken=corrupt')){res.setHeader('Content-Type','text/html');res.end('<p>Not the retained CSV.</p>');return;}
  res.setHeader('Content-Type','text/csv; charset=utf-8');res.end(data);
 } else if(u.pathname==='/fixture.html'){
  res.setHeader('Content-Type','text/html; charset=utf-8');
  let html=payload.replace('lang="en"',u.searchParams.get('lang')==='fr'?'lang="fr"':'lang="en"');
  if(shellRoot&&u.searchParams.get('shell')==='1')html=html.replace('</head>',shellHead+'</head>').replace('<main>',nativeLangFixture+'<main>');
  res.end(html);
 } else {res.statusCode=404;res.end();}
});
const exported = r=>[r[0],r[1],r[2],'Q72',r[3],r[4]];
const count = e=>e.locator('tbody tr').count();
async function download(p,button){
 const [event]=await Promise.all([p.waitForEvent('download'),button.click()]);
 return [event.suggestedFilename(),parse(fs.readFileSync(await event.path(),'utf8'))];
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/fixture.html';
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  for(const lang of ['en','fr'])for(const width of [320,390,1280]){
   const p=await b.newPage({acceptDownloads:true,viewport:{width,height:850}});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url+'?lang='+lang);
   const region=p.locator('#q72');
   const table=region.getByRole('table');
   await table.waitFor();
   assert.equal(await count(table),44);
   const actual=await table.locator('tbody tr').evaluateAll(rows=>rows.map(r=>[...r.cells].map(td=>td.textContent)));
   const digits=s=>s.replace(/[\s,]/g,'');
   const mapped=actual.map(r=>[r[0],digits(r[1]),digits(r[2])]);
   const expected=named.map(r=>[r[lang==='fr'?1:0],r[3],r[4]]);
   assert.deepEqual(mapped.sort(),expected.sort());
   const sort=region.getByRole('combobox',{name:lang==='en'?'Sort by':'Trier par'});
   await sort.selectOption('asc');
   assert.deepEqual(await table.locator('tbody tr').locator('td:first-of-type').allTextContents().then(xs=>xs.slice(0,2)),['0','0']);
   await sort.selectOption('desc');
   const top=await table.locator('tbody tr').first().locator('td').first().textContent();
   assert.equal(Number(top),Math.max(...named.map(r=>Number(r[3]))));
   await sort.selectOption('name');
   const search=region.getByRole('searchbox',{name:lang==='en'?'Find an organization':'Rechercher un organisme'});
   await search.fill('verificateur general');
   assert.equal(await count(table),1);
   assert.deepEqual(await table.locator('tbody td').allTextContents(),['0','20']);
   const button=region.getByRole('button',{name:lang==='en'?'Download displayed results (CSV)':'Télécharger les résultats affichés (CSV)'});
   const [filename,[columns,...visible]]=await download(p,button);
   assert.equal(filename,'pses-2024-q72-displayed.csv');
   assert.equal(columns.length,6);
   assert.deepEqual(visible,[exported(named.find(r=>r[0]==='Office of the Auditor General of Canada'))]);
   await search.fill('No match anywhere 9999');
   assert.equal(await count(table),0);
   assert.equal(await button.isDisabled(),true);
   assert.match(await region.getByRole('status').innerText(),lang==='en'?/0 of 44.*48 suppressed/:/0 organismes affichés sur 44.*48 résultats supprimés/);
   const [allname,[, ...fullRows]]=await download(p,region.getByRole('button',{name:lang==='en'?'Download all published Q72 results (CSV)':'Télécharger tous les résultats publiés de la Q72 (CSV)'}));
   assert.equal(allname,'pses-2024-q72-published.csv');
   assert.deepEqual(fullRows.sort(),named.map(exported).sort());
   const complete=region.locator('a[download]');
   assert.match(await complete.getAttribute('href'),/pses-2024-organization-source-cells\.csv$/);
   const sourceResponse=await p.request.get(await complete.getAttribute('href'));
   assert.equal(sourceResponse.status(),200);
   assert.equal((await sourceResponse.body()).equals(Buffer.from(data)),true);
   assert.equal(await region.locator('a[href^="https://www.canada.ca/"]').count(),1);
   await search.fill('finance canada');
   await p.evaluate(l=>document.documentElement.lang=l==='en'?'fr':'en',lang);
   assert.equal(await count(table),1);
   assert.match(await region.getByRole('heading').innerText(),lang==='en'?/Règlement/:/Racism complaint/);
   assert.deepEqual(await table.locator('tbody td').allTextContents(),['0','10']);
   const sizes=await p.evaluate(()=>({document:document.documentElement.scrollWidth, viewport:innerWidth}));
   assert.ok(sizes.document<=sizes.viewport+2, `Language switch must not widen the page (${lang}, ${width}px): ${JSON.stringify(sizes)}`);
   if (width===320){
    const fits=await region.getByRole('combobox').evaluate(e=>e.getBoundingClientRect().right<=e.parentElement.getBoundingClientRect().right+1);
    assert.ok(fits,'The sort control must fit its label at 125% text size');
    const localScroll=await table.evaluate(e=>e.parentElement.scrollWidth>e.parentElement.clientWidth);
    assert.ok(localScroll,'A wide table remains locally scrollable');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS Q72 exact 44/92, two zeros, conditional counts, bilingual CSV and controls',lang,width);
   await p.close();
  }
  if(shellRoot){
   // Real shell files, fixture content. No Explorer HTML, network, or other worker overlay.
   const p=await b.newPage({acceptDownloads:true,viewport:{width:320,height:780},hasTouch:true,isMobile:true});
   await p.goto(url+'?shell=1');
   const global=p.locator('.gce-global-shell');
   await global.waitFor();
   const region=p.locator('#q72');
   const table=region.getByRole('table');
   await table.waitFor();
   const search=region.getByRole('searchbox',{name:'Find an organization'});
   let reached=false;
   for(let i=0;i<35;i++){
    await p.keyboard.press('Tab');
    if(await search.evaluate(e=>document.activeElement===e)){reached=true;break;}
   }
   assert.equal(reached,true,'keyboard reaches the comparison from the real site shell');
   const focusTreatment=el=>el.evaluate(e=>{const css=getComputedStyle(e);return e.matches(':focus-visible')&&css.outlineStyle!=='none'&&parseFloat(css.outlineWidth)>=2;});
   assert.equal(await focusTreatment(search),true);
   await p.keyboard.type('finance canada');
   assert.equal(await count(table),1);
   await p.keyboard.press('Escape');
   assert.equal(await search.inputValue(),'');
   assert.equal(await count(table),44);
   assert.equal(await search.evaluate(e=>e===document.activeElement),true);
   await p.keyboard.type('finance canada');
   await p.keyboard.press('Tab');
   const clear=region.getByRole('button',{name:'Clear organization search'});
   assert.equal(await clear.evaluate(e=>e===document.activeElement),true);
   assert.equal(await focusTreatment(clear),true);
   await p.keyboard.press('Enter');
   assert.equal(await search.inputValue(),'');
   assert.equal(await search.evaluate(e=>e===document.activeElement),true);
   await p.keyboard.press('Tab');
   const sort=region.getByRole('combobox',{name:'Sort by'});
   assert.equal(await sort.evaluate(e=>e===document.activeElement),true);
   await p.keyboard.press('Tab');
   const scroller=region.getByRole('region',{name:'Racism complaint resolution (Q72)'});
   assert.equal(await scroller.evaluate(e=>e===document.activeElement),true);
   assert.equal(await focusTreatment(scroller),true);
   assert.equal(await scroller.evaluate(e=>e.scrollWidth>e.clientWidth),true,'column width produces only local horizontal scroll at 320');
   await p.keyboard.press('ArrowRight');
   await p.waitForFunction(()=>document.querySelector('.q72-table').scrollLeft>0);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
   await search.focus();
   await p.keyboard.type('verificateur general');
   const switchLanguage=global.getByRole('button',{name:'Lire cette page en français'});
   await switchLanguage.focus();
   await p.keyboard.press('Enter');
   const frenchSearch=region.getByRole('searchbox',{name:'Rechercher un organisme'});
   await frenchSearch.waitFor();
   assert.equal(await frenchSearch.inputValue(),'verificateur general');
   assert.deepEqual(await table.locator('tbody td').allTextContents(),['0','20']);
   const frenchDownload=region.getByRole('button',{name:'Télécharger les résultats affichés (CSV)'});
   await frenchDownload.focus();
   const [event]=await Promise.all([p.waitForEvent('download'),p.keyboard.press('Enter')]);
   const [, ...afterLanguage]=parse(fs.readFileSync(await event.path(),'utf8'));
   assert.deepEqual(afterLanguage,[exported(named.find(r=>r[0]==='Office of the Auditor General of Canada'))]);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
   await p.close();
   console.log('PASS actual GC Equity shell: keyboard, clear, 320px scroll/focus, language switch and exact filtered CSV');
  }
  const no=await b.newPage({javaScriptEnabled:false});
  await no.goto(url);
  assert.equal(await no.locator('[data-gce-q72-fallback] a').isVisible(),true);
  await no.close();
  for(const [failure,lang] of [['1','en'],['corrupt','fr']]){
   const broken=await b.newPage();
   await broken.goto(url+'?broken='+failure+'&lang='+lang+(shellRoot?'&shell=1':''));
   const component=broken.locator('#q72');
   await component.getByText(lang==='en'?'The results could not be loaded here. The full source file is available below.':'Impossible de charger les résultats ici. Le fichier source complet est accessible ci-dessous.').waitFor();
   assert.equal(await component.locator('a[download]').isVisible(),true);
   assert.equal(await component.getByRole('searchbox').count(),0);
   assert.equal(await component.getByRole('table').count(),0);
   assert.equal(await component.getByRole('button').count(),0);
   await broken.close();
  }
  console.log('PASS no-JS source path and fallback for HTTP failure and malformed source');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
