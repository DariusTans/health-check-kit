import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUBRIC } from '../scripts/lib/rubric.mjs';
import { computeScore } from '../scripts/lib/score.mjs';

const all = (status) => RUBRIC.map((r) => ({ id: r.id, status }));
const withStatus = (overrides) =>
  RUBRIC.map((r) => ({ id: r.id, status: overrides[r.id] ?? 'pass' }));

test('rubric has 29 items and weights sum to 114', () => {
  assert.equal(RUBRIC.length, 29);
  assert.equal(RUBRIC.reduce((s, r) => s + r.weight, 0), 114);
  assert.deepEqual(RUBRIC.filter((r) => r.cap).map((r) => r.id), [1, 2, 3, 9]);
});

test('all pass gives 100', () => {
  const r = computeScore(all('pass'));
  assert.equal(r.score, 100);
  assert.equal(r.capped, false);
  assert.equal(r.counts.pass, 29);
});

test('one cap item failing caps score at 49', () => {
  const r = computeScore(withStatus({ 3: 'fail' }));
  assert.equal(r.score, 49);
  assert.equal(r.capped, true);
});

test('non-cap fail on item 8 gives 98', () => {
  const r = computeScore(withStatus({ 8: 'fail' }));
  assert.equal(r.score, 98);
  assert.equal(r.capped, false);
});

test('na items are excluded from the denominator', () => {
  const r = computeScore(withStatus({ 9: 'na', 10: 'na', 11: 'na', 12: 'na', 13: 'na', 14: 'na' }));
  assert.equal(r.score, 100);
  assert.equal(r.counts.na, 6);
});

test('review counts as half', () => {
  // item 1 weight 10 -> 5 of 114 lost -> round(109/114*100) = 96
  const r = computeScore(withStatus({ 1: 'review' }));
  assert.equal(r.score, 96);
  assert.equal(r.counts.review, 1);
});
