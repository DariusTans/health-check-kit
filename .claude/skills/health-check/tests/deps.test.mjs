import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run, nextVulns } from '../scripts/lib/checks/deps.mjs';
import { ctxFor, tmpProject, item } from './helpers.mjs';

const withNext = (v) => run(ctxFor(tmpProject({ 'package.json': JSON.stringify({ dependencies: { next: v } }) })));

test('next 15.2.3 fails (React2Shell)', () => {
  const r = item(withNext('15.2.3'), 6);
  assert.equal(r.status, 'fail');
  assert.ok(r.findings[0].note_th.includes('CVE-2025-55182'));
});

test('patched versions pass', () => {
  for (const v of ['15.5.7', '^15.2.6', '16.0.7', '14.2.25']) assert.equal(item(withNext(v), 6).status, 'pass', v);
});

test('14.2.24 and ^15.1.9 fail on the middleware bypass', () => {
  assert.ok(nextVulns('14.2.24').includes('CVE-2025-29927'));
  assert.deepEqual(nextVulns('15.1.9'), ['CVE-2025-29927']);
  assert.equal(item(withNext('^15.1.9'), 6).status, 'fail');
});

test('16.0.6 is vulnerable, 12.3.4 is vulnerable', () => {
  assert.deepEqual(nextVulns('16.0.6'), ['CVE-2025-55182']);
  assert.deepEqual(nextVulns('12.3.4'), ['CVE-2025-29927']);
});

test('no next dependency gives na', () => {
  assert.equal(item(run(ctxFor(tmpProject({ 'package.json': '{}' }))), 6).status, 'na');
});
