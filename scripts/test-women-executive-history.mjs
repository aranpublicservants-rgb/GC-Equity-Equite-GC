import { womenExecutiveHistory, selectedCsv } from "../women-femmes/women-executive-history.js";
import fs from "node:fs";import assert from "node:assert/strict";import {gunzipSync} from "node:zlib";
const p="data/register-gaps-2026-11/u-a6c880dd4b05d0eb/population-of-the-federal-public-service-by-sex-and-executive-level-march-2026.csv.gz";
const src=fs.readFileSync(p),r1=await womenExecutiveHistory(src),r2=await womenExecutiveHistory(gunzipSync(src));
let count=0;
for(const year of r1.years())for(const scope of r1.universes()){
 const x=r1.select(year,scope);assert.deepEqual(x,r2.select(year,scope));assert.equal(x.length,6);count+=x.length;
}
assert.equal(count,306);
assert.deepEqual(r1.select("2026","Federal public service").map(x=>x.headcount),[2639,1264,820,186,103,5012]);
assert.deepEqual(r1.select("2026","Core public administration").slice(-1),[{level:"Subtotal",headcount:4037}]);
assert.deepEqual(r1.select("2026","Separate agencies").slice(-1),[{level:"Subtotal",headcount:975}]);
assert.equal(r1.select("2010","Federal public service").at(-1).headcount,2966);
assert.equal(r1.select("2018","Federal public service").at(-1).headcount,3212);
assert.equal(r1.select("2010","Unknown organizations"),null);
assert.equal(r1.select("2009","Federal public service"),null);
const bad=Buffer.from(src);bad[211]^=1;await assert.rejects(()=>womenExecutiveHistory(bad),/Unexpected/);
console.log("306 exact women executive cells, separate named universes, 2026 default byte values, trusted gzip/plain transport, wrong hash and scope rejected");

for(const [lang,scope,label] of [
 ["en","Separate agencies","Separate agencies"],["fr","Core public administration","Administration publique centrale"]
]){
 const rows=r1.select("2026",scope);
 const csv=selectedCsv("2026",scope,rows,lang);
 const lines=csv.trimEnd().split("\r\n");
 assert.equal(lines.length,7);assert.ok(csv.startsWith("\ufeff"));
 assert.ok(lines.slice(1).every(line=>line.startsWith('"2026","'+label+'",')));
 assert.ok(lines[6].endsWith(',"'+rows[5].headcount+'"'));
 assert.ok(!csv.includes("2025"));
}
console.log("EN/fr selected CSV: exactly six published rows with year, scope, levels, and no other scope");
