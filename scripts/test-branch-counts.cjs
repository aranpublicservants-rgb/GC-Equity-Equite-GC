// Run from the repository root with node scripts/test-branch-counts.cjs.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {gunzipSync} = require("node:zlib");
const meta = JSON.parse(fs.readFileSync("assets/department-branch-definitions.json"));
const rows = JSON.parse(gunzipSync(fs.readFileSync("data/pses-2024-branches/10.json.gz")));
const source = fs.readFileSync("assets/department-branch-widget.js", "utf8");
assert.ok(source.includes("rows=data.map(branchResults)"));
const helpers = source.slice(source.indexOf("const valid="),source.indexOf("const rank="));
const {branchResults,missingResult,field,valid} = new Function("meta","t",helpers+
  "return {branchResults,missingResult,field,valid}")(meta,(en,fr)=>[en,fr]);
const count=field("ANSCOUNT"), agree=field("AGREE");
let empty=0, zeros=0, hidden=0;
for (const row of rows) {
  const result=branchResults(row);
  assert.equal(result[count],row[count]);
  if(row[count]===0) {
    empty++;
    assert.deepEqual(result.slice(0,3),row.slice(0,3));
    meta.schema.forEach(name=>{
      if(name!=="ANSCOUNT") assert.equal(result[field(name)],null);
    });
  } else if(valid(row[count],false)&&row[count]>0) {
    assert.equal(result,row);
    if(row[agree]===0) zeros++;
    if(row[agree]===9999) {
      hidden++;
      assert.equal(valid(result[agree],true),false);
    }
  }
}
for(const n of [0,"0",null,undefined,"",9999,-1]) {
  const sample=rows[0].slice();
  sample[count]=n;
  sample[agree]=70;
  assert.equal(branchResults(sample)[agree],null);
  assert.equal(sample[agree],70);
}
assert.match(missingResult(0)[0],/Not applicable/);
assert.match(missingResult("0")[1],/Sans objet/);
// H04: a row whose count is blank or 9999 is suppressed; only a missing row is unavailable.
for(const n of [null,"",9999,"9999"]) assert.deepEqual(missingResult(n),["Suppressed","Supprimé"]);
assert.deepEqual(missingResult(undefined),["Unavailable","Indisponible"]);
assert.ok(empty && zeros && hidden);
console.log({rows:rows.length,empty,zeros,hidden});
