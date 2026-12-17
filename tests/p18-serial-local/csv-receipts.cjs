'use strict';

const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');

// Verify a rendered link's published bytes without activating a native
// Chromium download, which can bypass Playwright route handlers.
// The caller supplies exact source paths and passes receipt hrefs in series.
function csvReceipts({base, manifest, fetchImpl = globalThis.fetch}) {
  const root = new URL(base);
  assert.ok(root.pathname.endsWith('/') && !root.search && !root.hash);
  assert.ok(manifest && Object.getPrototypeOf(manifest) === Object.prototype);
  const allowed = new Map();
  for (const [relative, expected] of Object.entries(manifest)) {
    assert.match(relative, /^[A-Za-z0-9_-][A-Za-z0-9_.\/-]*\.csv$/);
    assert.ok(relative.split('/').every(x => x && x !== '.' && x !== '..'));
    assert.match(expected.sha256, /^[0-9a-f]{64}$/);
    assert.ok(Number.isSafeInteger(expected.bytes) && expected.bytes > 0 && expected.bytes <= 8 * 1024 * 1024);
    allowed.set(new URL(relative, root).href, {relative, ...expected});
  }
  assert.ok(allowed.size > 0);

  const recorded = new Map();
  let stopped = null;
  let tail = Promise.resolve();
  const check = href => {
    const job = tail.then(async () => {
      if (stopped) throw stopped;
      try {
        if (typeof href !== 'string' || !allowed.has(href)) throw Error('CSV URL is outside the reviewed scope');
        if (recorded.has(href)) return recorded.get(href);
        const expected = allowed.get(href);
        const res = await fetchImpl(href, {
          method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(15000)
        });
        if (res.status !== 200 || res.redirected) {
          if (res.body) await res.body.cancel().catch(() => {});
          if (res.status === 429) {
            const wait = res.headers.get('retry-after') || 'not supplied';
            throw Error('HTTP 429; stopped without retry; Retry-After: ' + wait);
          }
          throw Error('Unexpected CSV response ' + res.status + '; no redirect or retry');
        }
        assert.ok(res.body, 'missing CSV response body');
        const reader = res.body.getReader();
        const sha = createHash('sha256');
        let size = 0;
        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          size += value.length;
          if (size > expected.bytes) {
            await reader.cancel().catch(() => {});
            throw Error('CSV response is longer than the signed source');
          }
          sha.update(value);
        }
        assert.equal(size, expected.bytes);
        const sha256 = sha.digest('hex');
        assert.equal(sha256, expected.sha256);
        const receipt = Object.freeze({mode: 'live-endpoint-not-native-download', path: expected.relative, bytes: size, sha256});
        recorded.set(href, receipt);
        return receipt;
      } catch (err) {
        stopped = err;
        throw err;
      }
    });
    tail = job.catch(() => {});
    return job;
  };
  return {check};
}
module.exports = {csvReceipts};
