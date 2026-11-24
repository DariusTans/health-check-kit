import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../scripts/lib/checks/project.mjs';
import { fixture, ctxFor, tmpCopy, tmpProject, item } from './helpers.mjs';

const vulnNoGit = run(ctxFor(tmpCopy('vuln-app')));
const vuln = run(fixture('vuln-app'));
const clean = run(fixture('clean-app'));

test('#7 fails when .env.local exists and is not ignored (non-git copy)', () => {
  const r = item(vulnNoGit, 7);
  assert.equal(r.status, 'fail');
  assert.ok(r.findings.some((f) => f.file === '.env.local'));
});

test('#7 fails inside a git repo when the env file is tracked', () => {
  assert.equal(item(vuln, 7).status, 'fail');
});

test('#7 passes in clean-app and warns when .gitignore lacks .env without env files', () => {
  assert.equal(item(clean, 7).status, 'pass');
  assert.equal(item(run(ctxFor(tmpProject({ '.gitignore': 'node_modules\n', 'a.ts': 'x' }))), 7).status, 'warn');
});

test('#16 fails without a privacy page and passes with one', () => {
  assert.equal(item(vuln, 16).status, 'fail');
  assert.equal(item(clean, 16).status, 'pass');
});

test('#19 warns without a backup workflow', () => {
  assert.equal(item(vuln, 19).status, 'warn');
  assert.equal(item(clean, 19).status, 'pass');
});

test('#20 warns on two lockfiles and no node version', () => {
  const r = item(vuln, 20);
  assert.equal(r.status, 'warn');
  assert.equal(r.findings.length, 2);
  assert.equal(item(clean, 20).status, 'pass');
});

test('#21 fails on hardcoded supabase url in client.ts', () => {
  const r = item(vuln, 21);
  assert.equal(r.status, 'fail');
  assert.ok(r.findings.some((f) => f.file === 'src/integrations/supabase/client.ts'));
  assert.equal(item(clean, 21).status, 'pass');
});

test('#22 warns without error page or headers', () => {
  const r = item(vuln, 22);
  assert.equal(r.status, 'warn');
  assert.equal(item(clean, 22).status, 'pass');
});

test('#24 warns without error tracking', () => {
  assert.equal(item(vuln, 24).status, 'warn');
  assert.equal(item(clean, 24).status, 'pass');
});
