'use strict';
const A=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {chromium}=require('playwright');
const base=process.env.GCE_TEST_LIVE_BASE||'http://127.0.0.1:8394/';
const csvRel='racialized-racises/asian/staffing-barriers-organizations.csv';
const pilot=[
 ['esdc','Employment and Social Development Canada',7],
 ['immigration-refugees-and-citizenship-canada','Immigration, Refugees and Citizenship Canada',6],
 ['public-services-and-procurement-canada','Public Services and Procurement Canada',5],
 ['canada-border-services-agency','Canada Border Services Agency',6],
 ['environment-and-climate-change-canada','Environment and Climate Change Canada',5],
 ['global-affairs-canada','Global Affairs Canada',4],
 ['health-canada','Health Canada',4],
 ['shared-services-canada','Shared Services Canada',5],
 ['statistics-canada','Statistics Canada',3],
 ['agriculture-and-agri-food-canada','Agriculture and Agri-Food Canada',2],
 ['correctional-service-canada','Correctional Service Canada',3],
 ['department-of-justice-canada','Department of Justice Canada',2],
 ['immigration-and-refugee-board-of-canada','Immigration and Refugee Board of Canada',3],
 ['innovation-science-and-economic-development-canada','Innovation, Science and Economic Development Canada',2],
 ['natural-resources-canada','Natural Resources Canada',3],
 ['public-health-agency-of-canada','Public Health Agency of Canada',2],
 ['public-safety-canada','Public Safety Canada',1],
 ['transport-canada','Transport Canada',2],
 ['treasury-board-of-canada-secretariat','Treasury Board of Canada Secretariat',1],
 ['dfo','Fisheries and Oceans Canada',2],
 ['isc','Indigenous Services Canada',4],
 ['office-of-the-superintendent-of-financial-institutions-canada','Office of the Superintendent of Financial Institutions',2,'Office of the Superintendent of Financial Institutions Canada'],
 ['veterans-affairs-canada','Veteran Affairs Canada',1,'Veterans Affairs Canada']
];
const wave=process.env.GCE_ASIAN_STAFFING_WAVE;
const selected=wave==='2'?pilot.slice(3,9):wave==='3a'?pilot.slice(9,14):wave==='3b'?pilot.slice(14,19):wave==='4'?pilot.slice(19):pilot;
const parse=text=>text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/).map(line=>Array.from(line.matchAll(/"((?:""|[^"])*)"(?:,|$)|([^,]+)(?:,|$)/g),m=>(m[1]??m[2]).replaceAll('""','"')));
const rowCount=async section=>section.locator('table').evaluateAll(ts=>ts.filter(x=>!x.closest('[data-gce-asian-staffing-view]')).length);
(async()=>{
 const source=parse(await fs.readFile(path.join(__dirname,'..',csvRel),'utf8'));
 const b=await chromium.launch({executablePath:process.env.GCE_TEST_CHROMIUM||undefined});
 try{
  for(const [slug,org,count,profileName=org] of selected)for(const width of [390,1280]){
   const context=await b.newContext({viewport:{width,height:850},acceptDownloads:true});
   const page=await context.newPage();
   for(const lang of ['en','fr']){
    const fr=lang==='fr';
    const dest=new URL(slug+'/?lang='+lang+'#'+(fr?'embauche':'hiring'),base);
    const r=await page.goto(dest.href,{waitUntil:'load'});A.equal(r.status(),200);
    const group=page.locator('#lang-'+lang);
    const section=group.locator('section[aria-labelledby="'+(fr?'embauche':'hiring')+'"]');
    const view=section.locator('[data-gce-asian-staffing-view]');
    await view.locator('table').waitFor();
    A.equal(await page.locator('[data-gce-asian-staffing-view]').count(),2);
    const heading=await group.locator('h1').innerText();
    if(fr && profileName!==org) A.equal(heading,source.find(r=>r[0]===org)[1]);
    else A.match(heading,fr?/Canada/:new RegExp(profileName.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')));
    A.match(await view.locator('caption').innerText(),/2025.*STA_14A/);
    A.match(await view.locator('p').first().innerText(),fr?/processus de dotation annoncé du 1er avril 2024 au 31 mars 2025/:/advertised staffing process from April 1, 2024 to March 31, 2025/);
    A.ok(await rowCount(section)>0,'original staffing evidence stays with the new comparison');
    const data=source.filter(row=>row[0]===org);
    const actual=await view.locator('tbody tr').evaluateAll(rows=>rows.map(tr=>[...tr.cells].map(x=>x.textContent.trim())));
    A.equal(actual.length,count);
    if(profileName!==org) A.ok(await view.getByText(fr?'Nom de l’organisme dans la source : '+data[0][1]:'Organization name in the source: '+org,{exact:true}).isVisible());
    A.deepEqual(actual.map(row=>[row[0],...row.slice(1,4).map(v=>v.replace(',','.')),row[4].replace(/\D/g,'')]).sort(),
     data.map(row=>[row[fr?3:2],...row.slice(4)]).sort());
    const [download]=await Promise.all([page.waitForEvent('download'),view.getByRole('button',{name:fr?'Télécharger ces résultats (CSV)':'Download these rows (CSV)',exact:true}).click()]);
    A.equal(download.suggestedFilename(),slug+'-staffing-barriers-asian-subgroups-'+lang+'.csv');
    const rows=parse(await fs.readFile(await download.path(),'utf8'));
    A.deepEqual(rows.slice(1).sort(),data.map(row=>[row[fr?1:0],row[fr?3:2],...row.slice(4)]).sort());
    const publisher=new URL(await view.locator('a').first().getAttribute('href'));
    A.equal(publisher.hostname,fr?'ouvert.canada.ca':'open.canada.ca');
    A.match(publisher.pathname,/143635eb-63b9-4756-8831-d8a2b0585e78$/);
    const href=new URL(await view.locator('a').last().getAttribute('href'));
    A.equal(href.hash,'#department-results');
    A.equal(href.pathname.endsWith('fr.html'),fr);
    A.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    console.log('PASS published staffing subgroup source cells and download:',slug,lang,width,count);
   }
   await context.close();
  }
  for(const slug of ['rcmp','canada-energy-regulator','dnd']){
   const page=await b.newPage();const fetched=[];
   page.on('request',r=>{if(new URL(r.url()).pathname.endsWith(csvRel))fetched.push(r.url());});
   const res=await page.goto(new URL(slug+'/',base).href);A.equal(res.status(),200);
   A.equal(await page.locator('[data-gce-asian-staffing-view]').count(),0);
   A.deepEqual(fetched,[]);
   await page.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
