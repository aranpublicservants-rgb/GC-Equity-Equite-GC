'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/equity-reports.json'), 'utf8'));
const html = fs.readFileSync(path.join(ROOT, 'reports.html'), 'utf8');
const prefix = 'data/employer-equity-sources-2026-11/';
// Owner rule (2026-12-01): files from one employer are listed in that organization's profile.
const placement = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/department-employer-files.json'), 'utf8')).fromReportsCatalogue;
const profiles = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/department-pages.json'), 'utf8')).organizations.map(o => [o.id, o]));
const profileHtml = id => fs.readFileSync(path.join(ROOT, profiles[placement[id]].path, 'index.html'), 'utf8');
const supplemental = catalog.datasets.filter(d => d.links.some(l => l.path.startsWith(prefix) && l.path.endsWith('.csv')));
test('every restored employer CSV has a publisher, an explicit population and a linked published card', () => {
  assert.equal(supplemental.length, 13);
  let count = 0;
  for (const record of supplemental) {
    assert.match(record.source, /^https:\/\/open\.canada\.ca\/data\/en\/dataset\/[a-f0-9-]{36}$/);
    assert.ok(record.title.en && record.title.fr && record.population.en && record.population.fr);
    assert.ok(html.includes('id="' + record.id + '"'), 'missing pointer on the reports page: ' + record.id);
    assert.ok(placement[record.id], 'employer record not assigned to a department profile: ' + record.id);
    const page = profileHtml(record.id);
    assert.ok(page.includes('class="employer-files"') && page.includes('employer-equity-csv-viewer.js'), 'profile lacks employer files block: ' + record.id);
    for (const link of record.links.filter(l => l.path.endsWith('.csv'))) {
      assert.ok(link.path.startsWith(prefix), 'unexpected unrelated source');
      assert.ok(fs.existsSync(path.join(ROOT, link.path)), 'missing original source: ' + link.path);
      assert.ok(page.includes('href="../' + link.path + '"'), 'not linked on the department profile: ' + link.path);
      assert.ok(!html.includes('href="' + link.path + '"'), 'single-employer file still listed on the reports page: ' + link.path);
      const bytes = fs.readFileSync(path.join(ROOT, link.path));
      assert.ok(bytes.length > 0 && bytes.length < 150000, 'preview size limit not respected: ' + link.path);
      assert.ok(!bytes.includes(0), 'a binary source was incorrectly saved as CSV: ' + link.path);
      count++;
    }
  }
  assert.equal(count, 30);
});
test('hosted employer figures are not silently labelled public-service-wide', () => {
  const expectation = new Map([
    ['dnd-', 'dnd/'], ['cse-', 'cse/'], ['csis-', 'csis/'],
    ['vac-', 'vac/'], ['csps-', 'csps/']
  ]);
  for (const record of supplemental) {
    const folder = Array.from(expectation).find(([prefix]) => record.id.startsWith(prefix))?.[1];
    assert.ok(folder, 'unrecognized employer grouping: ' + record.id);
    assert.ok(record.links.filter(l => l.path.endsWith('.csv')).every(x => x.path.includes('/' + folder)), 'mismatched employer: ' + record.id);
    assert.ok(!/public[- ]service[- ]wide|national workforce totals/i.test(record.population.en),
      'employer records may not replace national figures');
  }
});
test('read-only viewer can be loaded and generated reports preserve readable file names', () => {
  const viewer = fs.readFileSync(path.join(ROOT, 'assets/employer-equity-csv-viewer.js'), 'utf8');
  const builder = fs.readFileSync(path.join(ROOT, 'scripts/build-equity-reports.py'), 'utf8');
  assert.ok(html.includes('assets/employer-equity-csv-viewer.js'));
  assert.ok(builder.includes('assets/employer-equity-csv-viewer.js'));
  assert.ok(builder.includes('data/employer-equity-sources-2026-11/'));
  assert.ok(viewer.includes('textContent') && !viewer.includes('localStorage'));
});

test('all 38 archived original TBS source workbooks have distinct downloadable links', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT,'data/open-canada-2026-11/tbs-ee-annual-report-2013-2014/manifest.json'),'utf8'));
  assert.equal(manifest.files.length,38);
  assert.equal(manifest.files.filter(x=>x.language==='en').length,19);
  assert.equal(manifest.files.filter(x=>x.language==='fr').length,19);
  for(const entry of manifest.files) {
    assert.ok(entry.path.endsWith('.xls'));
    assert.equal(fs.statSync(path.join(ROOT,entry.path)).size,entry.bytes);
    assert.ok(html.includes('href="'+entry.path+'"'), 'missing historical download: '+entry.path);
  }
});
test('new original employer workbooks are linked and not offered as CSV previews', () => {
  const records=catalog.datasets.filter(d=>d.links.some(l=>l.path.startsWith(prefix)&&l.path.endsWith('.xlsx')));
  assert.ok(records.length>=5);
  let count=0;
  for(const d of records){
    assert.ok(html.includes('id="'+d.id+'"'));
    const page=profileHtml(d.id);
    for(const l of d.links.filter(l=>l.path.endsWith('.xlsx'))){
      assert.ok(fs.statSync(path.join(ROOT,l.path)).size>0);
      assert.ok(page.includes('href="../'+l.path+'" download'));
      count++;
    }
  }
  assert.equal(count,14);
});
test('PSES aggregate results and supporting documents are linked separately from raw full extracts', () => {
  for(const d of catalog.datasets.filter(d=>/^pses-(?:2019|2022-2023|2024)-ee-results$/.test(d.id))){
    assert.ok(d.population.en.includes('not raw employee records'));
    for(const l of d.links){assert.ok(fs.existsSync(path.join(ROOT,l.path)));assert.ok(html.includes('href="'+l.path+'"'));}
  }
});

test('2018 departmental SNPS chunks match source row count and appear in public catalogue', () => {
  const folder='data/open-canada-2026-11/snps-2018-by-department-parts/';
  const m=JSON.parse(fs.readFileSync(path.join(ROOT,folder,'manifest.json'),'utf8'));
  assert.equal(m.parts.length,16);
  assert.equal(m.originalDataRows,27316);
  let total=0;
  for(const part of m.parts){
    const file=path.join(ROOT,folder,part.filename);
    const lines=fs.readFileSync(file,'utf8').split(/\r?\n/).filter(Boolean);
    assert.equal(lines.length-1,part.rows);
    assert.ok(html.includes('href="'+folder+part.filename+'"'));
    total+=part.rows;
  }
  assert.equal(total,m.originalDataRows);
});
