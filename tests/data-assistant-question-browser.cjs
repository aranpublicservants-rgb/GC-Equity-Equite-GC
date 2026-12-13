const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json'};
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!f.startsWith(root+path.sep)&&f!==root){res.writeHead(403);return res.end();}try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');const s=fs.statSync(f);res.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream','content-length':s.size});fs.createReadStream(f).pipe(res);}catch{res.writeHead(404);res.end();}});
const queries={
 en:[['Employees with disabilities at Indigenous Services Canada','isc/employees-with-disabilities/'],['How common is harassment at CRA?','survey','Canada Revenue Agency','experience'],['Are Black employees getting promoted?','survey','','staffing','b'],['My manager denied my workplace accommodation','duty-to-accommodate/'],['My boss will not let me work from home','duty-to-accommodate/'],['How do I file a grievance over discrimination?','recourse/'],['Harassment in my branch','organizations.html']],
 fr:[['Personnel en situation de handicap à Services aux Autochtones Canada','isc/employees-with-disabilities/'],['Quel est le taux de harcèlement à l’ARC?','survey','Canada Revenue Agency','experience'],['Les employés noirs obtiennent-ils des promotions?','survey','','staffing','b'],['Mon gestionnaire a refusé ma demande d’adaptation','duty-to-accommodate/'],['Mon gestionnaire refuse le télétravail','duty-to-accommodate/'],['Comment déposer un grief pour discrimination?','recourse/fr/'],['Harcèlement dans ma direction','organizations.html']]
};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
const b=await chromium.launch({...(process.env.GCE_CHROMIUM_EXECUTABLE?{executablePath:process.env.GCE_CHROMIUM_EXECUTABLE}:{}),headless:true});
try{for(const [lang,width] of [['en',1280],['en',390],['fr',1280],['fr',390]]){
 const p=await b.newPage({viewport:{width,height:900}});p.setDefaultTimeout(12000);
 let attemptedModel=0;await p.route('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1',r=>{attemptedModel++;return r.abort();});
 await p.goto(base+'?lang='+lang);
 await p.locator('#gce-home-ai-guide').click();
 await p.locator('#gce-assistant-question > summary').click();
 const panel=p.locator('#gce-local-search'),input=panel.locator('input[type=search]'),submit=panel.locator('button[type=submit]'),guided=p.locator('#gce-guided-finder');
 await input.waitFor();assert.equal(await guided.evaluate(el=>el.open),false);
 for(const [q,route,org,topic,group] of queries[lang]){
  await input.fill(q);await submit.click();const first=panel.locator('ol[data-gce-assistant-best] a').first();
  const to=new URL(await first.getAttribute('href',{timeout:12000}));
  if(route==='survey'){assert.equal(to.searchParams.get('org')||'',org);assert.equal(to.searchParams.get('topic'),topic);assert.equal(to.searchParams.get('group')||'',group||'');}
  else assert.equal(to.pathname,'/'+route,q);
  assert.equal(to.searchParams.get('lang'),lang);
  if(org){const card=first.locator('..');assert.match(await card.locator('.gce-source-answer').innerText(),/Q58.*8\s*%/);assert.equal(new URL(await card.getByRole('link',{name:lang==='fr'?'Source publiée du sondage':'Published survey source'}).getAttribute('href')).hostname,'open.canada.ca');}
 }
 for(const older of [lang==='fr'?'Quel est le taux de harcèlement à l’ARC en 2022?':'How common was harassment at CRA in 2022?',lang==='fr'?'Quel est le taux de harcèlement dans mon ministère?':'How common is harassment in my department?']){
  await input.fill(older);await submit.click();await panel.locator('[role=status]').filter({hasText:lang==='fr'?'Commencez ici':'Start here'}).waitFor();assert.equal(await panel.locator('.gce-source-answer').count(),0);
 }
 assert.equal(attemptedModel,0);
 await guided.locator(':scope > summary').click();await guided.locator('#gca-choices [data-answer="org"]').waitFor();
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await p.close();console.log('PASS',lang,width);
}}finally{await b.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
