'use strict';
const assert=require('node:assert/strict');
const API='https://api.github.com/repos/aranpublicservants-rgb/GC-Equity-Equite-GC/';
const scalar=(h,k)=>{
  const x=h.get(k);
  return typeof x==='string'&&/^[0-9]{1,18}$/.test(x)?x:null;
};
async function metadata({sha,previous,token,attempt,fetcher=fetch}){
  assert.equal(attempt,'1');
  assert.match(sha,/^[a-f0-9]{40}$/);
  assert.match(previous,/^[1-9][0-9]{0,17}$/);
  if(typeof token!=='string'||token.length<10)throw Error('Workflow metadata token unavailable');
  async function get(path){
    let response;
    try{
      response=await fetcher(API+path,{method:'GET',redirect:'error',signal:AbortSignal.timeout(15000),
        headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token}});
    }catch{
      throw Error('GitHub metadata request failed; stopped without retries');
    }
    if(response.status!==200){
      const headers=response.headers;
      throw Error('GitHub metadata HTTP '+response.status+'; stopped without retries: '+JSON.stringify({
        retryAfter:scalar(headers,'retry-after'),rateLimitReset:scalar(headers,'x-ratelimit-reset'),
        rateLimitRemaining:scalar(headers,'x-ratelimit-remaining')
      }));
    }
    try{return await response.json();}catch{throw Error('Invalid GitHub metadata; stopped');}
  }
  const result=await get('actions/runs?head_sha='+sha+'&per_page=100');
  const valid=x=>x.head_sha===sha&&x.run_attempt===1&&x.status==='completed'&&x.conclusion==='success';
  const pages=result.workflow_runs.filter(x=>x.head_sha===sha&&x.path==='dynamic/pages/pages-build-deployment');
  assert.equal(pages.length,1);
  assert.ok(valid(pages[0]));
  const generic=result.workflow_runs.filter(x=>x.head_sha===sha&&x.path==='.github/workflows/verify-public-deployment.yml'&&x.event==='deployment_status'&&valid(x));
  assert.equal(generic.length,1);
  assert.equal(String(generic[0].id),previous);
  const main=await get('commits/main');
  assert.equal(main.sha,sha);
  assert.equal(main.commit.verification.verified,true);
  return {main:sha,exactPagesRun:pages[0].id,checkedDeployRun:generic[0].id};
}
module.exports={metadata};
if(require.main===module)metadata({sha:process.env.GCE_DEPLOYED_SHA,previous:process.env.GCE_PRIOR_CHECK_ID,
  token:process.env.GCE_METADATA_TOKEN,attempt:process.env.GITHUB_RUN_ATTEMPT
}).then(x=>console.log(JSON.stringify(x))).catch(err=>{console.error(err.message);process.exitCode=1;});
