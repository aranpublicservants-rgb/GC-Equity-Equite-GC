// Checks the "What else to check" helper rules: bilingual text, sources, no em dashes, no invented figures.
const assert = require('assert');
const { RULES, suggest, SOURCE_LINKS, SOURCE_NAMES, BREAKDOWN_NAMES } = require('../gc-next-checks.js');

const EM_DASH = /—/;
const NUMBER = /\d/;
let count = 0;
for (const rule of RULES) {
  assert.ok(rule.topic && rule.label.en && rule.label.fr, 'topic needs English and French labels');
  for (const c of rule.checks) {
    count++;
    for (const field of ['title', 'why', 'question', 'gap']) {
      assert.ok(c[field].en && c[field].fr, `${c.id}.${field} needs English and French`);
      assert.ok(!EM_DASH.test(c[field].en + c[field].fr), `${c.id}.${field} has an em dash`);
      // Suggestions must not carry figures: the helper points to checks, it does not state results.
      assert.ok(!NUMBER.test(c[field].en) && !NUMBER.test(c[field].fr), `${c.id}.${field} contains a number`);
    }
    assert.ok(c.sources.length > 0, `${c.id} needs at least one source`);
    for (const src of c.sources) {
      assert.ok(src in SOURCE_LINKS, `${c.id}: source "${src}" has no entry in SOURCE_LINKS`);
    }
    assert.ok(c.breakdowns.length > 0, `${c.id} needs at least one breakdown`);
  }
}
assert.ok(count >= 7, "expected at least seven checks");
const en = suggest('hiring', 'en'), fr = suggest('hiring', 'fr');
assert.strictEqual(en.length, fr.length);
assert.ok(en[0].title !== fr[0].title, 'French output should differ from English');
assert.deepStrictEqual(suggest('unknown-topic', 'en'), []);
console.log(`next-checks: ${count} checks passed`);

// Every source must have an official open.canada.ca dataset link.
for (const c of RULES.flatMap(r => r.checks)) {
  for (const src of c.sources) {
    const url = SOURCE_LINKS[src];
    assert.ok(url && url.startsWith('https://open.canada.ca/'), `source "${src}" needs an official link`);
  }
}

// Every source and breakdown shown to visitors needs a French display name, not the English one.
for (const c of RULES.flatMap(r => r.checks)) {
  for (const src of c.sources) {
    assert.ok(SOURCE_NAMES[src] && SOURCE_NAMES[src].fr, `source "${src}" needs a French name`);
    assert.notStrictEqual(SOURCE_NAMES[src].fr, src, `source "${src}" French name is still English`);
  }
  for (const b of c.breakdowns) {
    assert.ok(BREAKDOWN_NAMES[b] && BREAKDOWN_NAMES[b].fr, `breakdown "${b}" needs a French name`);
  }
}
