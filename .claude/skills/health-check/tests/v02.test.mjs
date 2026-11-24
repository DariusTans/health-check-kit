// v0.2: readiness stages + verdict, comparison with the previous run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RUBRIC } from '../scripts/lib/rubric.mjs';
import { STAGES, computeReadiness, computeChanges } from '../scripts/lib/readiness.mjs';
import { tmpCopy } from './helpers.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'scan.mjs');
const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const items = (over = {}) => RUBRIC.map((r) => ({ id: r.id, status: over[r.id] ?? 'pass' }));

test('stages cover every scored item exactly once, in the agreed order', () => {
  assert.deepEqual(STAGES.map((s) => s.id), [1, 2, 3, 4]);
  assert.deepEqual(STAGES[0].items, [1, 2, 9]);
  const all = STAGES.flatMap((s) => s.items).sort((a, b) => a - b);
  assert.deepEqual(all, RUBRIC.map((r) => r.id));
});

test('all pass: every stage ✅ and the verdict says ready', () => {
  const r = computeReadiness(items());
  assert.deepEqual(r.stages.map((s) => s.status), ['pass', 'pass', 'pass', 'pass']);
  assert.match(r.verdict_th, /พร้อมเปิดให้ผู้ใช้จริง/);
  assert.match(r.verdict_en, /ready/i);
});

test('a leaked key blocks stage 1 and the verdict says nobody should use it yet', () => {
  const r = computeReadiness(items({ 1: 'fail', 3: 'fail' }));
  assert.equal(r.stages[0].status, 'fail');
  assert.deepEqual(r.stages[0].fail_ids, [1]);
  assert.match(r.verdict_th, /ยังไม่ควรให้ใครใช้/);
});

test('stage 2 fail: friends ok but not public; warn-only stage is ⚠️ with ids', () => {
  const r = computeReadiness(items({ 3: 'fail', 17: 'warn', 15: 'review' }));
  assert.deepEqual(r.stages.map((s) => s.status), ['pass', 'fail', 'warn', 'warn']);
  assert.deepEqual(r.stages[2].warn_ids, [17]);
  assert.deepEqual(r.stages[3].warn_ids, [15]);
  assert.equal(r.verdict_th, 'ทดลองกับคนรู้จักได้ แต่ยังไม่ควรเปิดให้คนทั่วไปสมัคร');
  assert.equal(r.verdict_en, 'Fine to try with people you know, but not ready to open sign-ups to the public');
});

test('only warnings: open but fix the 🟡 items; all-na stage is na and skipped', () => {
  const over = { 13: 'warn' };
  for (const id of [16, 17, 18]) over[id] = 'na';
  const r = computeReadiness(items(over));
  assert.equal(r.stages[2].status, 'na');
  assert.match(r.verdict_th, /เปิดให้ผู้ใช้จริงได้ แต่ควรแก้/);
});

test('later fail after an na stage names the last applicable stage', () => {
  const over = { 14: 'fail' };
  for (const id of [16, 17, 18]) over[id] = 'na';
  const r = computeReadiness(items(over));
  assert.equal(r.verdict_th, 'เปิดให้คนทั่วไปสมัครได้ แต่ยังไม่พร้อมรองรับผู้ใช้จำนวนมาก');
});

test('changes: fixed, new and score before', () => {
  const prev = { score: 27, statuses: { 1: 'fail', 3: 'fail', 13: 'warn', 16: 'pass' } };
  const c = computeChanges(prev, items({ 3: 'fail', 16: 'warn' }));
  assert.deepEqual(c, { score_before: 27, fixed: [1, 13], new: [16] });
  assert.equal(computeChanges(undefined, items()), null);
});

test('cli: second scan keeps the previous score; score writes readiness and changes', () => {
  const dir = tmpCopy('vuln-app');
  const file = path.join(dir, 'health-check-findings.json');
  run('scan', dir);
  let j = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(j.previous, undefined);
  run('score', file);
  j = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(j.readiness.stages.length, 4);
  assert.equal(j.readiness.stages[0].status, 'fail');
  assert.equal(j.changes, null);
  const first = j.score;

  fs.rmSync(path.join(dir, 'lib', 'admin.ts'));
  run('scan', dir);
  j = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(j.previous.score, first);
  assert.equal(typeof j.previous.statuses['1'], 'string');
  run('score', file);
  j = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(j.changes.score_before, first);
  assert.ok(Array.isArray(j.changes.fixed));
});

test('cli: a corrupt previous findings file is ignored', () => {
  const dir = tmpCopy('clean-app');
  const file = path.join(dir, 'health-check-findings.json');
  fs.writeFileSync(file, '{not json');
  run('scan', dir);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).previous, undefined);
});
