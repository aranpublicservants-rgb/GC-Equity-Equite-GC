'use strict';
const assert = require('node:assert/strict');
const {createHash}=require('node:crypto');
const route='barrier-comparisons/';
const js=route+'gc-0056-q64-occupations.js';
const csv='data/gc-0056-national-q64-by-occupation-2022-23.csv';
const anchor='#occupation-discrimination-2022-23';
const pins={html:'1e528f41695fa525fd930e1999a0918d436a4c62',js:'991540200d1c41ea015a59296143d118c02c0523',csv:'6060ef7f3b8dc62ba907df41e2d7c4f3c7f68dcc',sha:'83de2c76e85d188b6cf7e9ec4bbb1845565b34a1c5c054a08bf03ba99598d916'};
const assets=new Set([route,route+'barrier-aran-reader.css',route+'barrier-aran-reader.js',js,csv,'assets/aran-design.css','gc-shared-shell.css','gc-shared-shell.js']);
const git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const digest=b=>createHash('sha256').update(b).digest('hex');
const copy={
 en:{title:'Workplace discrimination by occupational group, 2022 to 2023',scope:'This table covers 113 occupational groups. Three groups from the source are not included. The table uses the publisher’s occupational codes.',old:'Do not treat these results as a single trend.',blank:'Not published',export:'Download the selected group (CSV)',label:'MGT (CNSC)'},
 fr:{title:'Discrimination au travail selon le groupe professionnel, 2022 à 2023',scope:'Ce tableau couvre 113 groupes professionnels. Trois groupes de la source ne sont pas inclus. Le tableau utilise les codes professionnels de l’éditeur.',old:'Ne présentez pas ces résultats comme une seule tendance.',blank:'Non publié',export:'Télécharger le groupe sélectionné (CSV)',label:'MGT (CCSN)'}
};
async function verifyGc0056Live({base,page,lang,width,touch,assertNoRateLimit}) {
 const root=new URL(base);
 assert.equal(root.username+root.password+root.search+root.hash,'');
 assert.ok(root.pathname.endsWith('/'));
 assert.ok(root.href==='https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/' ||
   (root.protocol==='http:' && ['127.0.0.1','[::1]'].includes(root.hostname)));
 assert.ok(Object.hasOwn(copy,lang));
 assert.ok([390,1280].includes(width));assert.equal(touch,width===390);
 const url=new URL(route,root);url.searchParams.set('lang',lang);url.hash=anchor;
 const wantedJS=new URL(js,root),wantedCSV=new URL(csv,root);
 const observed={js:[],csv:[]},downloads=[];
 const onDownload=d=>downloads.push(d.suggestedFilename());
 const onResponse=r=>{
   const found=new URL(r.url());
   const key=found.origin===url.origin&&(found.pathname===wantedJS.pathname?'js':found.pathname===wantedCSV.pathname?'csv':null);
   if(!key)return;
   const proof=(async()=>{
     assert.equal(found.href,(key==='js'?wantedJS:wantedCSV).href);
     assert.equal(r.request().method(),'GET');
     assert.equal(r.request().resourceType(),key==='js'?'script':'fetch');
     assert.equal(r.status(),200); assert.equal(r.fromServiceWorker(),false);
     const bytes=await r.body();
     if(key==='js'){
       assert.equal(git(bytes),pins.js);
       return {bytes,bodyBom:null};
     }
     // Chromium's decoded text response can omit the UTF-8 BOM. Accept only
     // the exact repository bytes or the exact same bytes minus that marker.
     const stripped=git(bytes)==='774d71234d13461dd19817774bad113a70b3f616';
     const canonical=stripped?Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),bytes]):bytes;
     assert.equal(canonical.length,7202);
     assert.equal(git(canonical),pins.csv);
     assert.equal(digest(canonical),pins.sha);
     return {bytes:canonical,bodyBom:stripped?'omitted-by-browser-response':'retained'};
   })();
   proof.catch(()=>{}); observed[key].push(proof);
 };
 page.on('response',onResponse);page.on('download',onDownload);
 try {
   assertNoRateLimit();
   const response=await page.goto(url.href,{waitUntil:'load'});
   assertNoRateLimit();assert.equal(response.status(),200);assert.equal(git(await response.body()),pins.html);
   const box=page.locator(anchor),select=box.locator('#gc0056-occupation');
   await select.waitFor({state:'visible'});
   assert.equal(await box.count(),1);
   assert.equal(await box.locator('h2').innerText(),copy[lang].title);
   assert.ok((await box.locator('p[data-gc0056-copy="'+lang+'"]:visible').allTextContents()).includes(copy[lang].scope));
   assert.equal(await box.locator('table:visible').count(),1);
   assert.equal((await box.locator('caption').innerText()).includes('64'),true);
   assert.equal(await page.locator('#'+lang+'-occupational-barriers:visible').count(),1);
   const old=page.locator('#wave6-hist + #wave6-period-note[role="note"]');
   assert.equal(await old.count(),1);assert.equal(await old.locator('p:visible').count(),1);
   assert.ok((await old.locator('p:visible').innerText()).endsWith(copy[lang].old));
   const full=box.locator('a[download]:visible');assert.equal(await full.count(),1);
   assert.equal(await full.evaluate(a=>a.href),wantedCSV.href);
   assert.equal(observed.js.length,1);assert.equal(observed.csv.length,1);
   const [,csvProof]=await Promise.all([observed.js[0],observed.csv[0]]);
   const body=csvProof.bytes;
   const sourceRows=body.toString('utf8').replace(/^\uFEFF/,'').trimEnd().split('\r\n').slice(1);
   const sourceValues=sourceRows.map(row=>{
     const start=/^GC-0056,2022-23,Q64,Q105A = (\d{3}),\d+,/.exec(row);
     const tail=/,(\d*),(\d*),(published|not published)$/.exec(row);
     assert.ok(start&&tail);
     if(tail[3]==='not published'){
       assert.deepEqual(tail.slice(1,3),['','']);
       return [start[1],copy[lang].blank,copy[lang].blank];
     }
     assert.match(tail[1],/^\d+$/);assert.match(tail[2],/^\d+$/);
     return [start[1],tail[1]+'%',tail[2]];
   });
   const sourceCodes=sourceValues.map(row=>row[0]);
   assert.equal(sourceCodes.length,113);assert.equal(new Set(sourceCodes).size,113);
   const rendered=await box.locator('tbody tr').evaluateAll(rows=>rows.map(row=>[row.dataset.groupCode,row.cells[1].innerText.trim(),row.cells[2].innerText.trim()]));
   const blanks=rendered.filter(r=>r[1]===copy[lang].blank);
   assert.equal(blanks.length,29);assert.ok(blanks.every(r=>r[2]===copy[lang].blank));
   assert.equal(rendered.filter(r=>/^\d+\s*%$/.test(r[1])).length,84);
   assert.equal(rendered.filter(r=>/^0\s*%$/.test(r[1])).length,6);
   assert.deepEqual(rendered.map(r=>r[1]===copy[lang].blank?r:[r[0],r[1].replace(/\s/g,''),r[2].replace(/[,\s]/g,'')]),sourceValues);
   assert.equal(await select.inputValue(),'all');
   const options=await select.locator('option').evaluateAll(nodes=>nodes.map(option=>option.value));
   assert.deepEqual(options.slice().sort(),['all',...sourceCodes].sort());
   for(const omitted of ['094','096','102'])assert.ok(!options.includes(omitted));
   const filtered=box.locator('button[data-gc0056-selected]');
   assert.equal(await filtered.isVisible(),false);
   if(!touch){await select.focus();await select.press('ArrowDown');assert.notEqual(await select.inputValue(),'all');}
   await select.selectOption('002');
   assert.deepEqual(await box.locator('tbody td').allTextContents(),Array(2).fill(copy[lang].blank));
   await select.selectOption('071');
   assert.equal(await box.locator('tbody tr').count(),1);
   assert.equal(await box.locator('tbody th').innerText(),copy[lang].label);
   assert.match(await box.locator('tbody td').first().innerText(),/^0\s*%$/);
   await filtered.waitFor({state:'visible'});assert.equal(await filtered.innerText(),copy[lang].export);
   assert.equal(await filtered.isEnabled(),true);
   const selectedUrl=new URL(page.url());
   assert.equal(selectedUrl.origin,url.origin);assert.equal(selectedUrl.pathname,url.pathname);
   assert.equal(selectedUrl.searchParams.get('lang'),lang);assert.equal(selectedUrl.hash,anchor);
   assert.equal(selectedUrl.searchParams.get('gc0056occupation'),'071');
   const layout=await page.evaluate(()=>[innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,document.documentElement.lang]);
   assert.equal(layout[0],width);assert.ok(layout[2]<=layout[1]+4);assert.match(layout[3],new RegExp('^'+lang+'(?:-CA)?$'));
   await select.selectOption('all'); assert.equal(await box.locator('tbody tr').count(),113);
   assert.equal(new URL(page.url()).searchParams.has('gc0056occupation'),false);
   assertNoRateLimit();assert.equal(downloads.length,0);assert.equal(observed.csv.length,1);
   return {htmlBlob:pins.html,readerBlob:pins.js,canonicalCsvSha256:pins.sha,canonicalCsvBytes:7202,browserResponseBom:csvProof.bodyBom,readerCsvRequests:1,rows:113,published:84,notPublished:29,publishedZeros:6,scope:'GC-0056/Q64/Q105A federal 2022-23 only',earlier2024HeadingPresent:true,wave6NotePresent:true,filteredExportControlPresent:true,nativeDownloadScope:'not-activated',layout};
 } finally {page.off('response',onResponse);page.off('download',onDownload);}
}
module.exports={assets,verifyGc0056Live};
