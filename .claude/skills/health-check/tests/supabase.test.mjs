import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../scripts/lib/checks/supabase.mjs';
import { fixture, ctxFor, tmpProject, item } from './helpers.mjs';

const vuln = run(fixture('vuln-app'));
const clean = run(fixture('clean-app'));
const proj = (sql, extra = {}) =>
  run(ctxFor(tmpProject({ 'package.json': '{"dependencies":{"@supabase/supabase-js":"2"}}', 'supabase/migrations/001.sql': sql, ...extra })));

test('#3 fails and names the table without RLS', () => {
  const r = item(vuln, 3);
  assert.equal(r.status, 'fail');
  assert.ok(r.findings.some((f) => f.evidence_redacted.includes('notes')));
  assert.ok(!r.findings.some((f) => f.evidence_redacted.includes('profiles')));
});

test('#3 passes when RLS is enabled in a later migration', () => {
  assert.equal(item(clean, 3).status, 'pass');
});

test('#4 fails on anon write policy with true', () => {
  assert.equal(item(vuln, 4).status, 'fail');
});

test('#4 warns on a policy using user_metadata only', () => {
  const r = proj("create table t (id int);\nalter table t enable row level security;\ncreate policy p on t for select using ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');");
  assert.equal(item(r, 4).status, 'warn');
  assert.equal(item(r, 3).status, 'pass');
});

test('#18 warns on FK to auth.users without cascade and no deleteUser', () => {
  const r = item(vuln, 18);
  assert.equal(r.status, 'warn');
  assert.equal(r.findings.length, 2);
});

test('clean-app passes 4 and 18', () => {
  assert.equal(item(clean, 4).status, 'pass');
  assert.equal(item(clean, 18).status, 'pass');
});

test('supabase without migrations gives review on 3 and 4', () => {
  const r = run(ctxFor(tmpProject({ 'package.json': '{"dependencies":{"@supabase/supabase-js":"2"}}', 'a.ts': 'x' })));
  assert.equal(item(r, 3).status, 'review');
  assert.equal(item(r, 4).status, 'review');
  assert.ok(item(r, 3).findings[0].note_th.includes('supabase db advisors'));
});

test('comments and quoted case variations are handled', () => {
  const r = proj('-- create table public.ghost (id int);\nCREATE TABLE IF NOT EXISTS "public"."Items" (id int);\nALTER TABLE "public"."Items" ENABLE ROW LEVEL SECURITY;');
  assert.equal(item(r, 3).status, 'pass');
});
