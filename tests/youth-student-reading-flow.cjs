const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const live=process.env.GCE_TEST_LIVE_BASE;
const root=process.env.GCE_TEST_REPO_ROOT||path.resolve(__dirname,'..');
const local=http.createServer((req,res)=>{
 const r=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local.test').pathname));
 if(r!==root&&!r.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
 try{
  const f=fs.statSync(r).isDirectory()?path.join(r,'index.html'):r,ext=path.extname(f);
  res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=UTF-8','.css':'text/css','.js':'application/javascript','.csv':'text/csv'})[ext]||'application/octet-stream'});
  fs.createReadStream(f).pipe(res);
 }catch{res.writeHead(404);res.end();}
});
const csvLines=file=>fs.readFileSync(file,'utf8').replace(/^\ufeff/,'').trimEnd().split(/\r?\n/);
const route='youth-and-students/';
(async()=>{
 if(!live)await new Promise(resolve=>local.listen(0,'127.0.0.1',resolve));
 const base=live||'http://127.0.0.1:'+local.address().port+'/';
 const browser=await chromium.launch({
  executablePath:process.env.GCE_TEST_CHROMIUM,
  ...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})
 });
 try{
  for(const lang of ['en','fr'])for(const width of [390,1280]){
   const fr=lang==='fr',p=await browser.newPage({viewport:{width,height:850},acceptDownloads:true,ignoreHTTPSErrors:!!live});
   if(live)p.on('response',r=>{if(r.status()===429&&new URL(r.url()).host===new URL(base).host){console.error('HTTP 429',r.url(),r.headers()['retry-after']);process.exit(29);}});
   const r=await p.goto(new URL(route+'?lang='+lang,base).href,{waitUntil:'load'}); A.equal(r.status(),200);
   const title=p.locator('main h1'),jump=p.locator('.youth-first-results a'),menu=p.locator('.gce-section-menu');
   const barriers=p.locator('#staffing-experiences'),student=p.locator('#fswep-snapshot-comparison'),staff=p.locator('#youth-staffing-indicators');
   await student.locator('table').waitFor();
   await menu.waitFor();
   A.equal(await menu.count(),1);
   A.equal(await title.innerText(),fr?'Jeunes et étudiants dans la fonction publique fédérale':'Youth and students in the federal public service');
   A.match(await jump.innerText(),fr?/obstacles à la dotation selon l’âge/:/staffing barriers by age/);
   A.equal(await barriers.locator(':scope > h2').innerText(),fr?'Quels obstacles les jeunes candidats signalent-ils?':'What barriers do younger applicants report?');
   A.match(await student.locator('h2').innerText(),fr?/Demandes de présentation d’étudiants/:/Student referral requests/);
   A.equal(await menu.evaluate(n=>n.parentElement.matches('main')),width===390);
   if(width===390){
    const t=await title.boundingBox(),j=await jump.boundingBox(),m=await menu.boundingBox();
    A.ok(t.y<j.y&&j.y<m.y&&t.y<850,'phone shows title then barriers jump before menu');
   }
   A.equal(await p.locator('main > section').first().getAttribute('id'),'staffing-experiences');
   A.equal(await student.locator('tbody tr').count(),5);
   const hires=p.locator('#student-hiring-activity');
   A.equal(await hires.locator(':scope > h2').innerText(),fr?'Activités d’embauche d’étudiants':'Student hiring activity');
   A.match(await hires.innerText(),fr?/PFETE.*Coop.*PAR.*autre programme étudiant/s:/FSWEP.*COOP.*RAP.*Other student program/s);
   A.match(await hires.innerText(),fr?/résultat non disponible, et non un zéro/:/result is unavailable, not zero/);
   A.equal(await p.locator('main > section').nth(1).getAttribute('id'),'student-hiring-activity');
   A.equal(await hires.locator(':scope > #fswep-snapshot-comparison').count(),1);
   A.equal(await menu.locator('a[href="#student-hiring-activity"]').count(),1);
   const hiringLink=hires.locator(':scope > ul a[download]');
   A.equal(await hiringLink.count(),1);
   A.equal(new URL(await hiringLink.getAttribute('href'),p.url()).pathname,new URL('../data/psc/ar1ff.csv',p.url()).pathname);
   A.equal(await hires.locator(':scope > ul a:not([download])').getAttribute('href'),'https://open.canada.ca/data/dataset/2fe6b7f1-fbfe-4aaf-808f-b977d40d44db/resource/4ae8e18c-3bfe-4386-ac13-c270a1067513/download/ar1ff.csv');
   const hiringDownload=p.waitForEvent('download');
   await hiringLink.click();
   const hiringFile=await hiringDownload;
   A.equal(hiringFile.suggestedFilename(),'ar1ff.csv');
   A.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(await hiringFile.path())).digest('hex'),'cb41e49032cdec90d5899f4fbe4b0b64443d13a88ed7f99ac2de491bd1a666c2');

   const appointments=hires.locator('#fswep-external-appointments [data-lang="'+lang+'"]');
   A.equal(await hires.locator('#fswep-external-appointments [data-lang]:visible').count(),1);
   A.equal(await appointments.locator('tbody tr').count(),5);
   A.equal(await hires.locator('#fswep-external-appointments + #fswep-snapshot-comparison').count(),1);
   const values=await appointments.locator('tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.querySelectorAll('td'),t=>t.innerText.replace(/[\s,](?=\d{3})/g,'').replace(',', '.').replace(/\s+/g,''))));
   A.deepEqual(values,[['8946(100%)','7124(100%)'],['527(5.9%)','364(5.1%)'],['929(10.4%)','637(8.9%)'],['2984(33.4%)','2289(32.1%)'],['5463(61.1%)','4237(59.5%)']]);
   A.equal(await appointments.locator('a[href$="#annex2"]').count(),1);
   A.equal(await appointments.locator('a[href$="'+(fr?'#recrutement':'#public')+'"]').count(),1);
   const rawAppointments=p.waitForEvent('download');
   await appointments.locator('a[download]').click();
   const appointmentsFile=await rawAppointments;
   A.equal(appointmentsFile.suggestedFilename(),'fswep-external-appointments-equity-2024-2026-'+lang+'.csv');
   A.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(await appointmentsFile.path())).digest('hex'),fr?'d0d9755917befb997ca389ab24bebec0e21c07858839b00e2c180163c67ae5e1':'7a7d6dffa86e5d032359d58e86e601fc17e19a4e37dc3c236d3ab99b98aed39f');
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Youth table does not produce body overflow');

   const sourceHrefs=await student.locator('a[href*=".csv.gz"]').evaluateAll(as=>as.map(a=>new URL(a.href).pathname));
   A.equal(sourceHrefs.length,2);
   A.ok(sourceHrefs[0].endsWith('october-2-2026-single-tab.csv.gz')&&sourceHrefs[1].endsWith('november-5-2026-single-tab.csv.gz'));
   await jump.click();await p.waitForURL(u=>u.hash==='#staffing-experiences');
   A.equal(await barriers.locator('table:visible').count(),1);
   await p.goto(new URL(route+'?lang='+lang+'#fswep-snapshot-comparison',base).href);
   A.equal(await student.isVisible(),true);
   const dl=p.waitForEvent('download');await student.getByRole('button',{name:fr?'Télécharger le sommaire (CSV)':'Download summary (CSV)'}).click();
   const d=await dl;A.equal(d.suggestedFilename(),'fswep-referrals-snapshot-comparison-2026-'+lang+'.csv');
   const csv=csvLines(await d.path());A.equal(csv.length,6);A.match(csv[1],/68628.*GC-0253/);A.match(csv[2],/72822.*GC-0254/);
   A.ok(await staff.locator('table').first().isVisible());
   A.equal(await staff.locator(':scope > article[data-source] > details').count(),1);
   A.equal(await p.locator('main [data-lang="'+lang+'"] a[href*="youth-age-profile-2010-2026.csv"]').isVisible(),true);
   A.equal(await p.locator('#staffing-experiences [data-lang="'+lang+'"] tbody tr').count(),4);
   A.equal(await p.locator('#staffing-experiences a[href*="restored=GC-"]').count(),2);
   await p.setViewportSize({width:width===390?1280:390,height:850});
   await p.waitForFunction(w=>{
    const n=document.querySelector('.gce-section-menu');
    return n?.parentElement.matches('main')===(w!==390);
   },width);
   A.equal(await menu.count(),1);
   await p.close();
   console.log('PASS Youth and Students barriers-first flow',lang,width);
  }
  const p=await browser.newPage({javaScriptEnabled:false,ignoreHTTPSErrors:!!live});
  A.equal((await p.goto(new URL(route,base).href)).status(),200);
  await p.locator('.youth-first-results a').click();
  await p.waitForURL(u=>u.hash==='#staffing-experiences');
  A.equal(await p.locator('#staffing-experiences table:visible').count(),1);
  await p.goto(new URL(route+'#fswep-snapshot-comparison',base).href);
  A.equal(await p.locator('#fswep-snapshot-comparison a[href$=".csv.gz"]').count(),2);
  A.equal(await p.locator('#student-hiring-activity > ul a[download]').getAttribute('href'),'../data/psc/ar1ff.csv');
  A.ok(await p.locator('main [data-lang="en"] table').first().isVisible());
  await p.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{if(local.listening)local.close();});
