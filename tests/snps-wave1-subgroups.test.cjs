'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const summaryRaw = read('data/snps-wave1-2026-12/snps-wave1-summary.json');
assert.ok(!summaryRaw.includes('\u2014'), 'Wave 1 JSON must contain no em dashes');
assert.ok(!summaryRaw.includes('\ufffd'), 'Wave 1 JSON must contain no replacement chars');

const summary = JSON.parse(summaryRaw);
const existingSnps = JSON.parse(read('data/snps-2025-by-organization.json'));
const FPS = 'Federal Public Service';

for (const q of summary.measureOrder) {
  assert.equal(summary.all2025[FPS][q][0], existingSnps.orgs[FPS].all[q], 'FPS all mismatch ' + q);
  assert.equal(summary.dimensions.vmsub.orgs[FPS].Black[q][0], existingSnps.orgs[FPS].black[q], 'FPS Black mismatch ' + q);
}

for (const [k, dim] of Object.entries(summary.dimensions)) {
  assert.ok(fs.existsSync(path.join(root, dim.csv)), 'Missing Wave 1 CSV: ' + dim.csv);
  assert.ok(Object.keys(dim.orgs).length >= 35, 'Expected >=35 organizations in ' + k);
}

for (const [k, tr] of Object.entries(summary.trends)) {
  assert.ok(fs.existsSync(path.join(root, tr.csv)), 'Missing Wave 1 trend CSV: ' + tr.csv);
  assert.ok(Object.keys(tr.orgs).length >= 75, 'Expected >=75 organizations in ' + k);
}

const widget = read('assets/snps-wave1-subgroups.js');
assert.ok(widget.includes('data/snps-wave1-2026-12/snps-wave1-summary.json'), 'Widget must load Wave 1 summary');
assert.ok(!widget.includes('\u2014'), 'Widget must contain no em dashes');

const depth = read('assets/department-depth.js');
assert.ok(depth.includes('data/snps-wave1-2026-12/snps-wave1-summary.json'), 'department-depth.js must wire Wave 1 summary');

const wiredPages = [
  'staffing.html',
  'racialized-racises/index.html',
  'women-femmes/index.html',
  'accessibility-inclusion/disability-data.html',
  'duty-to-accommodate/index.html',
  'communities/black/index.html',
  'communities/filipino/index.html',
  'communities/indigenous/index.html',
  'communities/indigenous/fr.html',
];
for (const page of wiredPages) {
  const html = read(page);
  assert.ok(html.includes('assets/snps-wave1-subgroups.js'), 'Missing Wave 1 script in ' + page);
  assert.ok(html.includes('data-gce-w1-views='), 'Missing Wave 1 mount in ' + page);
}

console.log('PASS: Wave 1 SNPS 2023-2025 summary, 7 CSVs, department-depth integration, and 9 mounted pages verified');
