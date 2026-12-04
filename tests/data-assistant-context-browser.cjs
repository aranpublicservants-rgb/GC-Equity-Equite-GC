const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end();}try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');const s=fs.statSync(file);res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','content-length':s.size});fs.createReadStream(file).pipe(res);}catch{res.writeHead(404);res.end();}});
const cases=[
 ['women-femmes/','experience','Woman_Femme','Result for Woman'],
 ['racialized-racises/','experience','Racialized_Racialisé','Result for Racialized'],
 ['pride-fierte/','experience','2SLGBTQIA+_2ELGBTQIA+','Result for 2SLGBTQIA+'],
 ['accessibility-inclusion/disability-data.html','pses','PwD_Situation de handicap','Result for Person with a disability'],
 ['communities/indigenous/','view-experience','Indigenous_Autochtone','Result for Indigenous'],
 ['communities/black/','first-experience','Black_Noir','Result for Black'],
 ['communities/black/','first-experience','Black_Noir','', 'ds-6946d84d8d25']
];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';const browser=await chromium.launch({...(process.env.GCE_CHROMIUM_EXECUTABLE?{executablePath:process.env.GCE_CHROMIUM_EXECUTABLE}:{}),headless:true});
try{for(const [lang,width] of [['en',1366],['fr',390]]){
 const ctx=await browser.newContext({viewport:{width,height:900}});const p=await ctx.newPage();p.setDefaultTimeout(18000);
 for(const [route,hash,sheet,result,dataset='ds-ac3f91d90de9'] of cases){
  const u=new URL(route+(route==='communities/indigenous/'&&lang==='fr'?'fr.html':''),base);u.searchParams.set('lang',lang);u.hash=hash;
  await p.goto(u.href,{waitUntil:'domcontentloaded'});
  const a=p.locator('a[data-gce-survey-source="'+dataset+'"]:visible');await a.waitFor();assert.equal(await a.count(),1);
  await a.click();await p.locator('#table tbody tr').first().waitFor();
  assert.equal(await p.locator('#sheet option:checked').innerText(),sheet);
  if(result)assert((await p.locator('#table tbody').innerText()).includes(result),sheet);
  assert.equal(await p.locator('html').getAttribute('lang'),lang);
  console.log('PASS',lang,width,route,dataset);
 }
 await ctx.close();
}}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
