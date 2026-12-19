'use strict';
const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),live=process.env.GCE_TEST_LIVE_BASE;
const server=http.createServer((req,res)=>{
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
 if(!f.startsWith(root+path.sep)&&f!==root){res.writeHead(403);return res.end();}
 try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);}
 catch{res.writeHead(404);res.end();}
});
(async()=>{
 if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base=live||'http://127.0.0.1:'+server.address().port+'/',url=new URL('dfo/',base).href;
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM,...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})});
 const labels={en:[['Indigenous peoples','Indigenous','Indigenous'],['Racialized employees','Racialized','Racialized'],['Persons with disabilities','Person with a disability','Persons with disabilities'],['Women','Woman','Women'],[null,'Black','Black']],fr:[['Peuples autochtones','Autochtone','Autochtones'],['Personnes racisées','Racialisé','Personnes racisées'],['Personnes en situation de handicap','Personne en situation de handicap','Personnes en situation de handicap'],['Femmes','Femme','Femmes'],[null,'Noir','Personnes noires']]};
 const cap={en:['Representation and workforce availability','PSES 2024 · employee groups at DFO','Staffing survey 2023 · DFO · employee groups'],fr:['Représentation et disponibilité dans la population active','SAFF 2024 · groupes au MPO','Sondage sur la dotation 2023 · MPO · groupes d’employés']};
 try{
  await Promise.all([390,1280].flatMap(width=>['en','fr'].map(async l=>{
   const p=await b.newPage({ignoreHTTPSErrors:!!live,viewport:{width,height:844}});
   try{
    if(process.env.GCE_TEST_OVERLAY)await p.route(u=>u.pathname===new URL(url).pathname,r=>r.fulfill({contentType:'text/html; charset=utf-8',path:path.join(root,'dfo/index.html')}));
    await p.goto(url+'?lang='+l,{waitUntil:'domcontentloaded',timeout:45000});
    const x=p.locator('#dfo-evidence-snapshot-'+l), group=x.locator('select');
    await p.locator('#lang-'+l+' [data-dfo-result] > table').waitFor();
    const master=p.locator('#lang-'+l+' [data-dfo-master]');
    A.equal(await master.getAttribute('aria-expanded'),'false');
    A.equal(await group.isVisible(),false);
    await master.click();
    A.equal(await master.getAttribute('aria-expanded'),'true');
    await group.waitFor();
    A.equal(await group.inputValue(),'racialized');
    const measures=x.locator('[data-dfo-snapshot-value]');
    const norm=value=>value.replace(/[\s%]/g,'').replace(',', '.');
    for(const [i,key] of ['indigenous','racialized','disability','women','black'].entries()){
     await group.selectOption(key);
     for(const [j,row] of labels[l][i].entries()){
      const got=await measures.nth(j).textContent();
      if(row===null){
       A.match(got,l==='fr'?/Non présenté/:/Not shown/);
       A.equal(await x.locator('.dfo-snapshot-track').nth(j).isVisible(),false);
       continue;
      }
      const caption=p.locator('#lang-'+l+' caption').filter({hasText:cap[l][j]});
      const tbl=caption.locator('..'), tr=tbl.locator('tbody tr').filter({has: p.getByText(row,{exact:true})}).first();
      const published=await tr.locator('td').nth(j===0?0:1).textContent();
      A.equal(norm(got),norm(published));
     }
    }
    const [csv]=await Promise.all([p.waitForEvent('download'),x.locator('.dfo-snapshot-export').click()]);
    const content=fs.readFileSync(await csv.path(),'utf8');
    A.match(content,l==='fr'?/Non présenté[\s\S]*13 %[\s\S]*16,2 %/:/Not shown[\s\S]*13%[\s\S]*16\.2%/);
    A.equal(await x.locator('a').count(),3);
    for(const href of await x.locator('a').evaluateAll(xx=>xx.map(e=>e.getAttribute('href')))) A.equal(await p.locator(href).count(),1);
    A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    console.log('PASS DFO three source chart',l,width);
   }finally{await p.close()}
  })));
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
