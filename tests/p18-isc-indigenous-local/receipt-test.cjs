'use strict';
const assert=require('node:assert/strict');
const {metadata}=require('./receipt.cjs');
const sha='a'.repeat(40),previous='77',token='placeholder-test-only';
const shared={head_sha:sha,run_attempt:1,status:'completed',conclusion:'success'};
const runs={workflow_runs:[{...shared,id:66,path:'dynamic/pages/pages-build-deployment'},
  {...shared,id:77,path:'.github/workflows/verify-public-deployment.yml',event:'deployment_status'}]};
const opts={sha,previous,token,attempt:'1'};
const response=(status,json,head={})=>({status,headers:new Headers(head),json:async()=>json});
async function main(){
  const paths=[];
  const ok=await metadata({...opts,fetcher:async(url,o)=>{
    const u=new URL(url);paths.push(u.pathname+u.search);
    assert.equal(u.origin,'https://api.github.com');
    assert.ok(u.pathname.startsWith('/repos/aranpublicservants-rgb/GC-Equity-Equite-GC/'));
    assert.equal(o.redirect,'error');assert.equal(o.method,'GET');
    assert.equal(o.headers.Authorization,'Bearer '+token);
    return response(200,paths.length===1?runs:{sha,commit:{verification:{verified:true}}});
  }});
  assert.deepEqual(ok,{main:sha,exactPagesRun:66,checkedDeployRun:77});
  assert.equal(paths.length,2);
  for(const status of [403,429]){
    let hits=0;
    await assert.rejects(metadata({...opts,fetcher:async()=>{
      hits++;
      return response(status,{}, {'retry-after':'17','x-ratelimit-reset':token});
    }}),e=>e.message.includes('HTTP '+status)&&e.message.includes('"retryAfter":"17"')&&!e.message.includes(token));
    assert.equal(hits,1);
  }
  let refused=0;
  await assert.rejects(metadata({...opts,fetcher:async()=>{refused++;throw Error(token);}}),
    e=>e.message.includes('without retries')&&!e.message.includes(token));
  assert.equal(refused,1);
  let old=0;
  await assert.rejects(metadata({...opts,attempt:'2',fetcher:async()=>{old++;}}));
  assert.equal(old,0);
  let extra=0;
  await assert.rejects(metadata({...opts,fetcher:async()=>{extra++;return response(200,
    {workflow_runs:[...runs.workflow_runs,runs.workflow_runs[0]]});}}));
  assert.equal(extra,1);
  console.log('PASS metadata scope, exact receipts, no retry or token logging');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
