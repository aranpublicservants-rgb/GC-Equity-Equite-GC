'use strict';
/* H04: branch results must tell four states apart, in English and French, on a phone and a computer.
   genuine 0% (published count of 10 or more), suppressed (blank or 9999 count), no respondents
   (count of 0) and an ordinary result. A synthetic extract is served in place of the real file, so
   the test needs no network and never changes source data. */
const A=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),zlib=require('node:zlib'),{chromium}=require('playwright');
const root=path.resolve(path.join(__dirname,'..'));
const meta=JSON.parse(fs.readFileSync(path.join(root,'assets/department-branch-definitions.json'),'utf8'));
const index=JSON.parse(fs.readFileSync(path.join(root,'assets/department-branch-index.json'),'utf8'));
const Q65=meta.questions.findIndex(q=>q.id==='Q65');
const demo=code=>meta.demographics.findIndex(d=>d.code===code);
const RAC=demo('DRACE = 1'),NON=demo('DRACE = 2');
A.ok(Q65>=0&&RAC>=0&&NON>=0,'Q65 and racialized groups must exist');
A.deepEqual(meta.schema,['ANS1','ANS2','ANS3','ANS4','ANS5','ANS6','ANS7','MOSTPOS','NEUTRAL','MOSTNEG','AGREE','SCORE100','ANSCOUNT']);
const X=9999;
// Yes/no question: ANS1 and AGREE hold the yes share, ANS2 the no share.
const yes=(p,n)=>[p,100-p,X,X,X,X,X,X,X,X,p,X,n];
const fixture=(slug,ids)=>{
 const [genuine,suppressed,zero,ordinary,numericNoCount]=ids;
 const rows=[
  [genuine,RAC,Q65,...yes(0,25)],[genuine,NON,Q65,...yes(12,40)],
  [suppressed,RAC,Q65,null,null,X,X,X,X,X,X,X,X,null,X,null],[suppressed,NON,Q65,...yes(20,60)],
  [zero,RAC,Q65,0,0,0,0,0,0,0,0,0,0,0,0,0],[zero,NON,Q65,...yes(18,55)],
  [ordinary,RAC,Q65,...yes(15,30)],[ordinary,NON,Q65,...yes(10,70)],
  // A published-looking percentage with no published count is still suppressed.
  [numericNoCount,RAC,Q65,7,93,X,X,X,X,X,X,X,X,7,X,null],[numericNoCount,NON,Q65,...yes(9,80)]
 ];
 return {record:index[slug],rows,ids:{genuine,suppressed,zero,ordinary,numericNoCount}};
};
const cases=[
 {slug:'canadian-heritage',...fixture('canadian-heritage',['203','206','200','204','202'])},
 {slug:'isc',...fixture('isc',['200','201','202','203','204'])}
];
const L={
 en:{supp:'Suppressed',zero:'0 respondents • Not applicable',unavail:'Unavailable',pct:v=>v+'%'},
 fr:{supp:'Supprimé',zero:'0 répondant • Sans objet',unavail:'Indisponible',pct:v=>v+' %'}
};
const norm=s=>String(s).replace(/[  ]/g,' ').replace(/\s+/g,' ').trim();
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+decodeURIComponent(u.pathname));
 if(req.method!=='GET'||!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
 try{const target=fs.statSync(f).isDirectory()?path.join(f,'index.html'):f;fs.statSync(target);res.setHeader('content-type',types[path.extname(target)]||'application/octet-stream');fs.createReadStream(target).pipe(res)}
 catch{res.writeHead(404);res.end()}
});
const shots=process.env.GCE_H04_SHOTS||'';
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 let checks=0;
 try{
  for(const c of cases)for(const width of [390,1280])for(const lang of ['en','fr']){
   const l=L[lang],p=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});p.setDefaultTimeout(20000);
   const errors=[];p.on('pageerror',e=>errors.push(String(e)));
   await p.route('**/*',route=>{const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/data/pses-2024-branches/'+c.record.id+'.json.gz')return route.fulfill({status:200,contentType:'application/gzip',body:zlib.gzipSync(JSON.stringify(c.rows))});
    return route.continue();
   });
   await p.goto(origin+'/'+c.slug+'/?lang='+lang+'&brq=Q65&brpair=Racialized#branch-results',{waitUntil:'domcontentloaded'});
   await p.locator('#gce-branch-output table').first().waitFor({state:'attached'});
   const id=c.ids;
   // Make sure Q65 and the racialized pair are selected.
   await p.locator('#gce-branch-question').selectOption(String(Q65));
   await p.locator('#gce-branch-group').selectOption('Racialized');
   for(const view of ['comparison','table','heatmap']){
    await p.locator('#gce-branch-view').selectOption(view);
    const detail=p.locator('table.gce-branch-detail-table');
    // Detailed table: every row carries its state; results follow the gate; the count column keeps a published 0.
    const rowCells=async(branchId,member)=>{const name=c.record.branches.find(b=>String(b.id)===branchId)[lang];
     const body=detail.locator('tbody').filter({has:p.locator('th[scope="rowgroup"]',{hasText:name.trim()})});
     const tr=body.locator('tr').nth(member);return {state:await tr.getAttribute('data-state'),cells:(await tr.locator('td').allTextContents()).map(norm)};};
    const heads=(await detail.locator('thead th').allTextContents()).map(norm).slice(2);
    const col=k=>heads.indexOf(norm(lang==='fr'?{AGREE:'Affirmatives (%)',ANSCOUNT:'Nombre de réponses'}[k]:{AGREE:'Affirmative (%)',ANSCOUNT:'Answer count'}[k]));
    A.ok(col('AGREE')>=0&&col('ANSCOUNT')>=0,'Affirmative and count columns: '+heads.join('|'));
    A.deepEqual(heads.filter(h=>/Neutr|Note|score/i.test(h)),[],'Rows with no respondents must not add columns the source does not publish');
    let r=await rowCells(id.genuine,0);A.equal(r.state,'ok');A.equal(r.cells[col('AGREE')],'0','A genuine 0 stays a published 0');A.equal(r.cells[col('ANSCOUNT')],'25');
    r=await rowCells(id.suppressed,0);A.equal(r.state,'suppressed');A.equal(r.cells[col('AGREE')],l.supp);A.equal(r.cells[col('ANSCOUNT')],l.supp);
    r=await rowCells(id.zero,0);A.equal(r.state,'zero');A.equal(r.cells[col('AGREE')],l.zero);A.equal(r.cells[col('ANSCOUNT')],'0');
    r=await rowCells(id.ordinary,0);A.equal(r.state,'ok');A.equal(r.cells[col('AGREE')],'15');
    r=await rowCells(id.numericNoCount,0);A.equal(r.state,'suppressed');A.equal(r.cells[col('AGREE')],l.supp,'A percentage without a published count is suppressed');
    checks+=9;
    // Chart rows read by the shared chart tool: only genuine values are numbers.
    const visual=await detail.evaluate(t=>t._gceVisualData);
    const vrow=(branchId)=>{const name=c.record.branches.find(b=>String(b.id)===branchId)[lang];return visual.rows.find(x=>x[0]===name&&x[1]===meta.demographics[RAC][lang].trim())};
    const vi=2+col('AGREE');
    A.equal(vrow(id.genuine)[vi],0);A.equal(vrow(id.ordinary)[vi],15);
    A.equal(vrow(id.suppressed)[vi],l.supp);A.equal(vrow(id.zero)[vi],l.zero);A.equal(vrow(id.numericNoCount)[vi],l.supp);
    checks+=5;
    if(view==='comparison'){
     const cell=async(branchId,i)=>{const tr=p.locator('table.gce-branch-comparison-table tbody tr[data-branch-id="'+branchId+'"]');return {strong:norm(await tr.locator('td').nth(i).locator('strong').textContent()),state:await tr.locator('td').nth(i).getAttribute('data-state'),value:await tr.locator('td').nth(i).getAttribute('data-value'),gap:norm(await tr.locator('td').nth(2).textContent())}};
     let x=await cell(id.genuine,0);A.equal(x.strong,norm(l.pct(0)));A.equal(x.value,'0');A.match(x.gap,/12/);
     x=await cell(id.suppressed,0);A.equal(x.strong,l.supp);A.equal(x.value,'');A.equal(x.gap,l.unavail);
     x=await cell(id.zero,0);A.equal(x.strong,l.zero);A.equal(x.value,'');A.equal(x.state,'zero');A.equal(x.gap,l.unavail);
     x=await cell(id.numericNoCount,0);A.equal(x.strong,l.supp);A.equal(x.gap,l.unavail);
     checks+=11;
     // Findings: ranges and gaps leave out suppressed and no-respondent rows.
     const findings=norm(await p.locator('#gce-branch-output section').filter({has:p.locator('h4',{hasText:lang==='fr'?'Ce qui ressort':'What stands out'})}).textContent());
     // A branch can still appear through its other group's published value, so check the racialized range itself.
     const bname=b=>c.record.branches.find(x=>String(x.id)===b)[lang].trim();
     const racialized=(findings.split(norm(meta.demographics[RAC][lang])+(lang==='fr'?' : ':': '))[1]||'').split(norm(meta.demographics[NON][lang]))[0];
     A.ok(racialized.startsWith((lang==='fr'?'valeur la plus basse dans ':'lowest in ')+bname(id.genuine)),'Genuine 0% is the lowest racialized value: '+racialized.slice(0,120));
     A.ok(racialized.includes(bname(id.ordinary)),'Ordinary 15% is the highest racialized value');
     A.ok(!/(^|[^\d,.])7 ?%/.test(findings),'The suppressed 7% must not be used in any range or gap');
     checks+=2;
     // CSV export carries the labels, never a blank or 0 percentage for these rows.
     const [download]=await Promise.all([p.waitForEvent('download'),p.locator('.gce-branch-comparison button').filter({hasText:lang==='fr'?'Télécharger':'Download comparison'}).first().click()]);
     const csv=fs.readFileSync(await download.path(),'utf8');
     const line=branchId=>csv.split('\r\n').find(x=>x.includes('"'+branchId+'","AGREE"'));
     A.match(line(id.suppressed),new RegExp('"'+l.supp+'","'+l.supp+'","20","60"'));
     A.match(line(id.zero),new RegExp('"'+l.zero+'","0","18","55"'));
     A.match(line(id.genuine),/"0","25","12","40","-12"/);
     A.match(line(id.numericNoCount),new RegExp('"'+l.supp+'","'+l.supp+'","9","80"'));
     checks+=4;
    }
    if(view==='heatmap'){
     const hm=p.locator('#gce-branch-output section').filter({has:p.locator('h4',{hasText:lang==='fr'?'Carte thermique':'heatmap'})}).locator('tbody tr');
     const hcell=async branchId=>{const name=c.record.branches.find(b=>String(b.id)===branchId)[lang].trim();const td=hm.filter({has:p.locator('th',{hasText:name})}).locator('td').first();return {text:norm(await td.textContent()),bg:await td.evaluate(e=>e.style.backgroundColor),state:await td.getAttribute('data-state')}};
     let h=await hcell(id.genuine);A.ok(h.text.startsWith(norm(l.pct(0))));A.notEqual(h.bg,'');
     h=await hcell(id.suppressed);A.equal(h.text,l.supp);A.equal(h.bg,'');
     h=await hcell(id.zero);A.equal(h.text,l.zero);A.equal(h.bg,'');A.equal(h.state,'zero');
     checks+=7;
    }
    if(view==='table'&&c.slug==='isc'){
     const reading=async branchId=>{const name=c.record.branches.find(b=>String(b.id)===branchId)[lang].trim();const li=p.locator('.isc-branch-rows > li').filter({has:p.locator('.isc-branch-name',{hasText:name})});return {text:norm(await li.locator('.isc-branch-reading').first().textContent()),bars:await li.locator('.isc-branch-line').first().locator('.isc-branch-bar').count()}};
     let g=await reading(id.genuine);A.match(g.text,/^0 ?%$/,'The ISC chart writes its own percentages, with a space before %');A.equal(g.bars,1);
     g=await reading(id.suppressed);A.equal(g.text,l.supp);A.equal(g.bars,0);
     g=await reading(id.zero);A.equal(g.text,l.zero);A.equal(g.bars,0);
     g=await reading(id.numericNoCount);A.equal(g.text,l.supp);A.equal(g.bars,0);
     checks+=8;
    }
    if(shots){fs.mkdirSync(shots,{recursive:true});await p.locator('#branch-results').evaluate(e=>e.scrollIntoView({block:'start'}));await p.screenshot({path:path.join(shots,c.slug+'-'+view+'-'+lang+'-'+width+'.png'),animations:'disabled'})}
   }
   // The page itself must not scroll sideways on a phone.
   if(width===390){const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);A.ok(over<=1,'Horizontal page overflow '+over+'px at 390px')}
   A.deepEqual(errors,[]);
   await p.close();
  }
 }finally{await browser.close();server.close()}
 console.log('H04 branch states: '+checks+' checks passed across '+cases.length+' pages, English and French, 390px and 1280px');
})().catch(e=>{console.error(e);process.exit(1)});
