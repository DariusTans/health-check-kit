// Regression tests for findings from the final branch review.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as secrets from '../scripts/lib/checks/secrets.mjs';
import * as supabase from '../scripts/lib/checks/supabase.mjs';
import * as code from '../scripts/lib/checks/code.mjs';
import { walk } from '../scripts/lib/walk.mjs';
import { isIgnored } from '../scripts/lib/util.mjs';
import { ctxFor, tmpProject, item } from './helpers.mjs';

const sec = (files) => secrets.run(ctxFor(tmpProject({ 'package.json': '{}', ...files })));
const AIZA = 'AIza' + 'Sy0123456789abcdefghijklmnopqrstuvw';

test('C1: kebab-case words containing "sk-" do not fail #1', () => {
  assert.equal(item(sec({ 'a.ts': 'const slug = "risk-assessment-questionnaire-form-long";' }), 1).status, 'pass');
  assert.equal(item(sec({ 'a.ts': 'const k = "sk-proj-Ab12Cd34Ef56Gh78Ij90Kl12";' }), 1).status, 'fail');
});

test('C2: client-side useChat from @ai-sdk/react does not fail #9', () => {
  const r = sec({ 'app/chat.tsx': "'use client';\nimport { useChat } from '@ai-sdk/react';\nimport type { UIMessage } from 'ai';" });
  assert.equal(item(r, 9).status, 'pass');
});

test('C3: docs and .env.example mentioning NEXT_PUBLIC_OPENAI_API_KEY do not fail #2/#9', () => {
  const r = sec({ 'README.md': 'Never put keys in NEXT_PUBLIC_OPENAI_API_KEY', '.env.example': 'NEXT_PUBLIC_OPENAI_API_KEY=\n' });
  assert.equal(item(r, 2).status, 'pass');
  assert.equal(item(r, 9).status, 'pass');
});

test('C4: public browser keys (Maps/Firebase/Mapbox) do not fail #1/#2', () => {
  const r = sec({ 'a.ts': `process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY; process.env.NEXT_PUBLIC_FIREBASE_API_KEY; process.env.NEXT_PUBLIC_MAPBOX_TOKEN;\nconst k = "${AIZA}";` });
  assert.equal(item(r, 1).status, 'pass');
  assert.equal(item(r, 2).status, 'pass');
  const g = sec({ 'gemini.ts': `import { GoogleGenAI } from '@google/genai';\nconst k = "${AIZA}";` });
  assert.equal(item(g, 1).status, 'fail');
});

test('I1: a dropped table does not fail #3', () => {
  const root = tmpProject({
    'package.json': '{"dependencies":{"@supabase/supabase-js":"2"}}',
    'supabase/migrations/001.sql': 'create table public.tmp (id int);\n',
    'supabase/migrations/002.sql': 'drop table if exists public.tmp;\n',
  });
  assert.equal(item(supabase.run(ctxFor(root)), 3).status, 'pass');
});

test('I2: a ~900KB file with many matches scans in under 5 seconds', () => {
  const root = tmpProject({ 'big.ts': "supabase.from('t').select(1)\n".repeat(30000) });
  const ctx = ctxFor(root);
  const t0 = Date.now();
  code.run(ctx);
  secrets.run(ctx);
  assert.ok(Date.now() - t0 < 5000, `took ${Date.now() - t0}ms`);
});

test('I3: files under .claude are not scanned', () => {
  const root = tmpProject({ 'a.ts': 'x', '.claude/skills/health-check/tests/fixtures/x.ts': 'const k = "sb_secret_FAKEfakeFAKEfake1234567890";' });
  assert.deepEqual(walk(root).map((f) => f.rel), ['a.ts']);
});

test('I4: .gitignore fallback understands **/.env', () => {
  const root = tmpProject({ '.gitignore': '**/.env\n**/.env.local\n' });
  assert.equal(isIgnored(root, '.env', false), true);
  assert.equal(isIgnored(root, 'apps/web/.env.local', false), true);
});
