import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../scripts/lib/checks/code.mjs';
import { fixture, ctxFor, tmpProject, item } from './helpers.mjs';

const vuln = run(fixture('vuln-app'));
const clean = run(fixture('clean-app'));

test('#8 warns on dynamic dangerouslySetInnerHTML', () => {
  assert.equal(item(vuln, 8).status, 'warn');
  assert.equal(item(clean, 8).status, 'pass');
});

test('#11 fails on rehype-raw in a file that imports an LLM SDK', () => {
  const r = item(vuln, 11);
  assert.equal(r.status, 'fail');
  assert.ok(r.findings.some((f) => f.file === 'components/Answer.tsx'));
  assert.equal(item(clean, 11).status, 'pass');
});

test('#13 warns on completions.create without max tokens, passes with maxOutputTokens + stopWhen', () => {
  const r = item(vuln, 13);
  assert.equal(r.status, 'warn');
  assert.ok(r.findings.some((f) => f.file === 'app/api/chat/route.ts'));
  assert.equal(item(clean, 13).status, 'pass');
});

test('#13 warns on tools without a step limit', () => {
  const root = tmpProject({ 'a.ts': "import { generateText } from 'ai';\ngenerateText({ model, maxOutputTokens: 100, tools: { x } });" });
  assert.equal(item(run(ctxFor(root)), 13).status, 'warn');
});

test('#23 warns on select without range/limit, ignores insert().select()', () => {
  assert.equal(item(vuln, 23).status, 'warn');
  assert.equal(item(clean, 23).status, 'pass');
  const root = tmpProject({ 'a.ts': "await supabase.from('t').insert({a:1}).select();\nawait supabase.from('t').select('id').eq('id', 1).single();" });
  assert.equal(item(run(ctxFor(root)), 23).status, 'pass');
});

test('review items carry review_files', () => {
  assert.equal(item(vuln, 5).status, 'review');
  assert.ok(item(vuln, 5).review_files.includes('app/actions.ts'));
  assert.ok(item(vuln, 10).review_files.includes('app/api/chat/route.ts'));
  assert.ok(item(vuln, 12).review_files.includes('app/api/chat/route.ts'));
  assert.ok(item(vuln, 14).review_files.includes('app/page.tsx'));
  assert.ok(item(vuln, 17).review_files.includes('app/layout.tsx'));
  const r15 = item(vuln, 15);
  assert.equal(r15.status, 'review');
  assert.deepEqual(r15.review_files, []);
  assert.ok(r15.findings[0].note_th.includes('ยืนยันจากโค้ดไม่ได้'));
});

test('review items with nothing to look at become na', () => {
  const r = run(ctxFor(tmpProject({ 'a.ts': 'export const a = 1;' })));
  for (const id of [5, 10, 12, 14]) assert.equal(item(r, id).status, 'na', `item ${id}`);
});
