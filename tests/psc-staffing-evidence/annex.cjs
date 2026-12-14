'use strict';
const assert=require('node:assert/strict');
const {readFile}=require('node:fs/promises');
const {createHash}=require('node:crypto');
const {assets:ageAssets,route}=require('../p18-staffing-age/case.cjs');
const anchor='#psc-annual-internal-mobility';
const allowed={
 en:{title:'Internal mobility within and between organizations',file:'data/psc-annual-report-2025-26/psc-annual-report-2025-26-annex5-internal-mobility-en.csv',source:'https://www.canada.ca/en/public-service-commission/services/publications/annual-reports/annual-report-2025-2026.html#annex5',hash:'385c77b4d83a1f773509d577d47c111529c5d4960e9af1f0bf23bb8c889a7cd0'},
 fr:{title:'Mobilité interne au sein des organismes et entre eux',file:'data/psc-annual-report-2025-26/psc-annual-report-2025-26-annex5-internal-mobility-fr.csv',source:'https://www.canada.ca/fr/commission-fonction-publique/services/publications/rapports-annuels/rapport-annuel-2025-2026.html',hash:'bd786530ffd9936754b59f0915a7a54b2916d6f2f255bad84d321019e0e19776'}
};
const assets=new Set([...ageAssets,...Object.values(allowed).map(s=>s.file)]);
const reference=[
 ['2021-2022',24763,3610,21548,5530],
 ['2022-2023',27886,4340,23192,6581],
 ['2023-2024',25780,4118,20290,5710],
 ['2024-2025',20919,3616,18951,5566],
 ['2025-2026',10395,1390,12606,3200]
];
const sha=b=>createHash('sha256').update(b).digest('hex');
const section=b=>b.toString('utf8').match(/<section id="psc-annual-internal-mobility"[\s\S]*?<\/section>/)?.[0];
async function readExactCsv(page, link, expected, config){
 const result=await link.evaluate(async a=>{
   const res=await fetch(a.href,{redirect:'error',cache:'no-store'});
   return {status:res.status,contents:[...new Uint8Array(await res.arrayBuffer())]};
 });
 assert.equal(result.status,200);
 const got=Buffer.from(result.contents);
 const marker=Buffer.from([0xef,0xbb,0xbf]);
 const hadBom=got.subarray(0,3).equals(marker);
 assert.ok(expected.subarray(0,3).equals(marker));
 assert.ok(got.equals(expected)||(!hadBom&&got.equals(expected.subarray(3))));
 assert.equal(sha(hadBom?got:Buffer.concat([marker,got])),config.hash);
 return {canonicalSha256:config.hash,browserResponseBom:hadBom};
}
async function verifyAnnex({page,base,lang,width,native=false,publicCsv=false,navigate=false}){
 const config=allowed[lang];
 const block=page.locator(anchor);
 const canonical=await readFile(route);
 assert.ok(section(canonical));
 if(navigate){
  const res=await page.goto(String(new URL(route+'?lang='+lang+anchor,base)),{waitUntil:'domcontentloaded'});
  assert.equal(res?.status(),200);
  assert.equal(section(await res.body()),section(canonical));
 }
 const heading=block.locator('h2 span:visible');
 assert.equal(await heading.count(),1);
 assert.equal(await heading.textContent(),config.title);
 assert.equal(await page.locator('a[href="'+anchor+'"]:visible').count()>=1,true);
 const region=block.getByRole('region',{name:config.title});
 assert.equal(await region.count(),1);
 assert.equal(await region.getAttribute('tabindex'),'0');
 assert.equal(await block.locator('thead th[scope=col]').count(),5);
 assert.equal(await block.locator('tbody th[scope=row]').count(),5);
 const rows=await block.locator('tbody tr').evaluateAll(rr=>rr.map(r=>[r.cells[0].innerText.trim(),
  ...[...r.cells].slice(1).map(c=>Number(c.innerText.trim().replace(/[,\s]/g,'')))]));
 assert.deepEqual(rows,reference);
 const widthProof=await region.evaluate(x=>({region:x.getBoundingClientRect().width,view:innerWidth}));
 assert.ok(widthProof.region<=widthProof.view+1,JSON.stringify(widthProof));
 assert.equal(await page.locator('#snps-2023-barriers-by-age').count(),1);
 assert.equal(await page.locator('#psc-outflow-quarter').count(),1);
 const full=await readFile(config.file);
 assert.equal(sha(full),config.hash);
 assert.equal(full.toString('utf8').trimEnd().split('\r\n').length,21);
 const link=block.locator('a[download]:visible');
 assert.equal(await link.count(),1);
 assert.equal(await link.getAttribute('href'),config.file);
 assert.equal(await block.locator('a[href="'+config.source+'"]:visible').count(),1);
 if(native){
  const waiting=page.waitForEvent('download');
  await link.focus();
  await link.press('Enter');
  const result=await waiting;
  assert.equal(result.suggestedFilename(),config.file.split('/').at(-1));
  assert.deepEqual(await readFile(await result.path()),full);
  await result.delete();
 }
 const evidence=publicCsv?await readExactCsv(page,link,full,config):null;
 return {annexRows:5,annexCounts:20,nativeAnnexDownload:native,annexSourceVerified:true,csv:evidence};
}
module.exports={route,assets,verifyAnnex};
