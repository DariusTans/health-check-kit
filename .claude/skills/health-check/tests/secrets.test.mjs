import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../scripts/lib/checks/secrets.mjs';
import { fixture, ctxFor, tmpProject, item, ANON } from './helpers.mjs';

const vuln = run(fixture('vuln-app'));
const clean = run(fixture('clean-app'));

test('#1 fails on service_role JWT and sb_secret_ in vuln-app', () => {
  const r = item(vuln, 1);
  assert.equal(r.status, 'fail');
  assert.ok(r.findings.some((f) => f.file === 'lib/admin.ts' && f.note_th.includes('service_role')));
  assert.ok(r.findings.some((f) => f.evidence_redacted.startsWith('sb_s')));
});

test('#1 passes when only an anon JWT is present', () => {
  const root = tmpProject({ 'package.json': '{}', 'lib/c.ts': `export const k = "${ANON}";` });
  assert.equal(item(run(ctxFor(root)), 1).status, 'pass');
});

test('#1 ignores secrets in a gitignored .env.local', () => {
  const root = tmpProject({ '.gitignore': '.env*\n', '.env.local': 'OPENAI_API_KEY=sk-proj-FAKEFAKEFAKEFAKEFAKEFAKE99\n' });
  assert.equal(item(run(ctxFor(root)), 1).status, 'pass');
});

test('#2 fails on NEXT_PUBLIC_OPENAI_API_KEY and on a key inside the bundle', () => {
  const r = item(vuln, 2);
  assert.equal(r.status, 'fail');
  assert.ok(r.findings.some((f) => f.evidence_redacted.startsWith('NEXT')));
  assert.ok(r.findings.some((f) => f.file === '.next/static/chunks/main.js'));
});

test('#2 does not flag NEXT_PUBLIC_SUPABASE_ANON_KEY', () => {
  const root = tmpProject({ 'a.ts': 'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY; import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY' });
  assert.equal(item(run(ctxFor(root)), 2).status, 'pass');
});

test('#9 fails on dangerouslyAllowBrowser and LLM SDK in a use client file', () => {
  const r = item(vuln, 9);
  assert.equal(r.status, 'fail');
  assert.ok(r.findings.some((f) => f.file === 'app/page.tsx'));
});

test('clean-app passes 1, 2 and 9', () => {
  for (const id of [1, 2, 9]) assert.equal(item(clean, id).status, 'pass', `item ${id}`);
});

test('evidence never contains a full secret', () => {
  const s = JSON.stringify(vuln);
  assert.ok(!s.includes('sb_secret_FAKEfake'));
  assert.ok(!s.includes('sk-proj-FAKE'));
  assert.ok(!s.includes('c2lnbmF0dXJl'));
});
