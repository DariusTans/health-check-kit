import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { walk, walkBundles } from '../scripts/lib/walk.mjs';
import { redact } from '../scripts/lib/redact.mjs';
import { buildProfile } from '../scripts/lib/profile.mjs';

const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
const prof = (name) => {
  const root = path.join(FIX, name);
  return buildProfile(root, walk(root));
};

test('vuln-app profile detects next app router, supabase, migrations, openai', () => {
  const p = prof('vuln-app');
  assert.equal(p.framework, 'next-app');
  assert.equal(p.nextVersion, '15.2.3');
  assert.equal(p.supabase, true);
  assert.equal(p.hasMigrations, true);
  assert.ok(p.aiSdks.includes('openai'));
  assert.ok(p.analytics.includes('gtag'));
  assert.equal(p.partial, false);
});

test('clean-app profile detects ai sdk and sentry-free fields', () => {
  const p = prof('clean-app');
  assert.ok(p.aiSdks.includes('ai'));
  assert.ok(p.auth.includes('supabase'));
});

test('project without package.json is unknown and partial', () => {
  const p = prof('no-pkg');
  assert.equal(p.framework, 'unknown');
  assert.equal(p.partial, true);
});

test('rel paths use forward slashes under a Thai/space directory', () => {
  const files = walk(path.join(FIX, 'สเปซ dir'));
  assert.ok(files.some((f) => f.rel === 'app/page.tsx'));
  assert.ok(files.every((f) => !f.rel.includes('\\')));
});

test('walk skips bundles, node_modules, big and binary files; walkBundles finds bundles', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-walk-'));
  fs.writeFileSync(path.join(dir, 'ok.ts'), 'export const a = 1;');
  fs.writeFileSync(path.join(dir, 'big.js'), 'a'.repeat(1024 * 1024 + 10));
  fs.writeFileSync(path.join(dir, 'bin.dat'), Buffer.from([0, 1, 2, 0, 3]));
  fs.mkdirSync(path.join(dir, 'node_modules/x'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'node_modules/x/i.js'), 'x');
  fs.mkdirSync(path.join(dir, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'dist/app.js'), 'bundle');
  fs.writeFileSync(path.join(dir, 'health-check-report.md'), 'old report');
  const rels = walk(dir).map((f) => f.rel);
  assert.deepEqual(rels, ['ok.ts']);
  assert.deepEqual(walkBundles(dir).map((f) => f.rel), ['dist/app.js']);
});

test('redact keeps first 4 chars only', () => {
  assert.equal(redact('sk-abcdef'), 'sk-a****');
  assert.equal(redact('ab'), 'ab****');
});
