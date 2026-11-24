// v0.1: report language, token usage, OWASP tags and items #25–#29.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RUBRIC } from '../scripts/lib/rubric.mjs';
import { owaspCoverage, OWASP } from '../scripts/lib/owasp.mjs';
import { sumUsage } from '../scripts/lib/tokens.mjs';
import * as injection from '../scripts/lib/checks/injection.mjs';
import * as ai from '../scripts/lib/checks/ai.mjs';
import * as supabase from '../scripts/lib/checks/supabase.mjs';
import { parseAudit, auditStatus, auditCommand } from '../scripts/lib/checks/audit.mjs';
import { ctxFor, tmpProject, tmpCopy, item } from './helpers.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'scan.mjs');
const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
const AI_PKG = '{"dependencies":{"ai":"5","@ai-sdk/openai":"2"}}';
const SB_PKG = '{"dependencies":{"@supabase/supabase-js":"2"}}';

test('rubric: 29 items, weights 114, every item has title_en and owasp tags', () => {
  assert.equal(RUBRIC.length, 29);
  assert.equal(RUBRIC.reduce((s, r) => s + r.weight, 0), 114);
  for (const r of RUBRIC) {
    assert.ok(r.title_en && r.title_en.length > 5, `#${r.id} title_en`);
    assert.ok(Array.isArray(r.owasp), `#${r.id} owasp`);
    for (const t of r.owasp) assert.ok(OWASP.some((o) => o.code === t), `#${r.id} unknown tag ${t}`);
  }
  const tags = (id) => RUBRIC.find((r) => r.id === id).owasp;
  assert.deepEqual(tags(25), ['A03']);
  assert.deepEqual(tags(26), ['A05']);
  assert.deepEqual(tags(27), ['LLM06']);
  assert.deepEqual(tags(28), ['LLM07']);
  assert.deepEqual(tags(29), ['A01', 'LLM08']);
  assert.deepEqual(RUBRIC.filter((r) => r.cap).map((r) => r.id), [1, 2, 3, 9]);
});

test('owasp coverage: worst status per category, unchecked categories are not_checked', () => {
  const items = RUBRIC.map((r) => ({ id: r.id, status: 'pass' }));
  items.find((i) => i.id === 3).status = 'fail';
  items.find((i) => i.id === 26).status = 'na';
  const cov = owaspCoverage(items);
  assert.equal(cov.length, 20);
  const by = (c) => cov.find((x) => x.code === c);
  assert.equal(by('A01').status, 'fail');
  assert.deepEqual(by('A01').items, [3, 4, 5, 10, 29]);
  assert.equal(by('A06').status, 'not_checked');
  assert.equal(by('LLM09').status, 'not_checked');
  assert.equal(by('A05').status, 'pass'); // #8 and #11 pass, #26 na is ignored
});

const inj = (files) => item(injection.run(ctxFor(tmpProject({ 'package.json': SB_PKG, ...files }))), 26);

test('#26 warns on filters/SQL built from template strings or unsafe raw SQL', () => {
  assert.equal(inj({ 'a.ts': 'supabase.from("t").select().or(`name.ilike.%${q}%`)' }).status, 'warn');
  assert.equal(inj({ 'a.ts': 'await sql.unsafe(query)' }).status, 'warn');
  assert.equal(inj({ 'a.ts': 'await prisma.$queryRawUnsafe(q)' }).status, 'warn');
  assert.equal(inj({ 'a.ts': 'await db.query(`select * from t where id = ${id}`)' }).status, 'warn');
  assert.equal(inj({ 'supabase/migrations/1.sql': "create function f(x text) returns void as $$ begin execute 'select ' || x; end $$ language plpgsql;" }).status, 'warn');
  const ok = inj({ 'a.ts': 'supabase.from("t").select().eq("name", q); await db.query("select 1 where id = $1", [id])' });
  assert.equal(ok.status, 'pass');
  assert.equal(inj({ 'README.md': 'never use sql.unsafe(x)' }).status, 'pass');
});

const aiRun = (files) => ai.run(ctxFor(tmpProject({ 'package.json': AI_PKG, ...files })));

test('#28 warns when a system prompt lives in a client component', () => {
  const client = aiRun({ 'app/chat.tsx': "'use client';\nconst messages = [{ role: 'system', content: 'You are a helper' }];" });
  assert.equal(item(client, 28).status, 'warn');
  assert.equal(item(client, 28).findings[0].file, 'app/chat.tsx');
  const pub = aiRun({ 'lib/p.ts': 'const p = process.env.NEXT_PUBLIC_SYSTEM_PROMPT;' });
  assert.equal(item(pub, 28).status, 'warn');
  const server = aiRun({ 'app/api/chat/route.ts': "import { streamText } from 'ai';\nstreamText({ system: 'You are a helper', maxOutputTokens: 500 })" });
  assert.equal(item(server, 28).status, 'pass');
});

test('#27 is review with the files that define agent tools, na without tools', () => {
  const r = aiRun({ 'app/api/agent/route.ts': "import { streamText, tool } from 'ai';\nstreamText({ tools: { deleteRow: tool({}) } })" });
  assert.equal(item(r, 27).status, 'review');
  assert.deepEqual(item(r, 27).review_files, ['app/api/agent/route.ts']);
  assert.equal(item(aiRun({ 'a.ts': 'x' }), 27).status, 'na');
});

const sb = (sql) => item(supabase.run(ctxFor(tmpProject({ 'package.json': SB_PKG, 'supabase/migrations/1.sql': sql }))), 29);

test('#29 warns on security definer functions without search_path or auth.uid()', () => {
  const bad = sb('create or replace function public.match_documents(q vector) returns setof documents language sql security definer as $$ select * from documents $$;');
  assert.equal(bad.status, 'warn');
  assert.equal(bad.findings.length, 2);
  assert.match(bad.findings[0].evidence_redacted, /match_documents/);
  const good = sb("create function public.mine() returns setof notes language sql security definer set search_path = '' as $$ select * from public.notes where user_id = auth.uid() $$;");
  assert.equal(good.status, 'pass');
  assert.equal(sb('create function public.f() returns int language sql as $$ select 1 $$;').status, 'pass');
  const none = supabase.run(ctxFor(tmpProject({ 'package.json': '{}' })));
  assert.equal(item(none, 29).status, 'na');
});

test('#25 audit: command by lockfile, parse npm/pnpm json, severity to status', () => {
  assert.deepEqual(auditCommand(tmpProject({ 'package-lock.json': '{}' })).args, ['audit', '--json', '--omit=dev']);
  assert.equal(auditCommand(tmpProject({ 'pnpm-lock.yaml': '' })).cmd, 'pnpm');
  assert.equal(auditCommand(tmpProject({ 'package.json': '{}' })), null);
  const npm = parseAudit(JSON.stringify({
    vulnerabilities: { next: { severity: 'critical' }, lodash: { severity: 'high' }, ms: { severity: 'low' } },
    metadata: { vulnerabilities: { info: 0, low: 1, moderate: 0, high: 1, critical: 1, total: 3 } },
  }));
  assert.deepEqual(npm.counts, { critical: 1, high: 1, moderate: 0, low: 1 });
  assert.deepEqual(npm.packages, [['next', 'critical'], ['lodash', 'high']]);
  assert.equal(auditStatus(npm.counts), 'fail');
  assert.equal(auditStatus({ critical: 0, high: 2, moderate: 0, low: 0 }), 'warn');
  assert.equal(auditStatus({ critical: 0, high: 0, moderate: 4, low: 1 }), 'pass');
  assert.equal(parseAudit('not json'), null);
});

const T0 = '2026-11-24T10:00:00.000Z';
const T1 = '2026-11-24T10:05:00.000Z';
const msg = (ts, id, u) => JSON.stringify({ type: 'assistant', timestamp: ts, message: { id, usage: u } });

test('sumUsage splits explore/report, dedupes message ids, ignores earlier turns', () => {
  const u = { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000 };
  const lines = [
    msg('2026-11-24T09:00:00.000Z', 'old', u),
    msg('2026-11-24T10:01:00.000Z', 'a', u),
    msg('2026-11-24T10:01:01.000Z', 'a', u),
    msg('2026-11-24T10:02:00.000Z', 'b', u),
    JSON.stringify({ type: 'user', timestamp: '2026-11-24T10:03:00.000Z' }),
    'garbage line',
    msg('2026-11-24T10:06:00.000Z', 'c', u),
  ];
  const r = sumUsage(lines, T0, T1);
  assert.deepEqual(r.explore, { input: 20, output: 10, cache_write: 200, cache_read: 2000, total: 2230 });
  assert.equal(r.report.total, 1115);
  assert.equal(r.total, 3345);
});

test('cli: --lang en, scored_at, owasp in score, tokens fills the report placeholder', () => {
  const dir = tmpCopy('vuln-app');
  run('scan', dir, '--lang', 'en');
  const file = path.join(dir, 'health-check-findings.json');
  let j = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(j.lang, 'en');
  assert.equal(j.items.length, 29);
  assert.ok(j.items.every((i) => i.title_en && Array.isArray(i.owasp)));
  assert.equal(j.items.find((i) => i.id === 25).status, 'review');
  run('score', file);
  j = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.ok(j.scored_at >= j.scanned_at);
  assert.equal(j.owasp.length, 20);

  const report = path.join(dir, 'health-check-report.md');
  fs.writeFileSync(report, '# Report\n\n<!-- HEALTH_CHECK_TOKENS -->\n\nend\n');
  const tr = path.join(dir, 'transcript.jsonl');
  const u = { input_tokens: 1, output_tokens: 2, cache_creation_input_tokens: 3, cache_read_input_tokens: 4 };
  const later = new Date(Date.parse(j.scored_at) + 1000).toISOString();
  fs.writeFileSync(tr, [msg(j.scanned_at, 'x', u), msg(later, 'y', u)].join('\n'));
  const out = run('tokens', file, '--transcript', tr);
  assert.match(out, /TOKENS explore=10 report=10 total=20/);
  const md = fs.readFileSync(report, 'utf8');
  assert.ok(!md.includes('HEALTH_CHECK_TOKENS'));
  assert.match(md, /Tokens used/);
  assert.match(md, /end\n$/);
});

test('cli: default lang is th, tokens without transcript says it cannot read', () => {
  const dir = tmpCopy('clean-app');
  run('scan', dir);
  const file = path.join(dir, 'health-check-findings.json');
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).lang, 'th');
  run('score', file);
  fs.writeFileSync(path.join(dir, 'health-check-report.md'), 'x\n<!-- HEALTH_CHECK_TOKENS -->\n');
  const out = run('tokens', file, '--transcript', path.join(dir, 'missing.jsonl'));
  assert.match(out, /TOKENS unavailable/);
  assert.match(fs.readFileSync(path.join(dir, 'health-check-report.md'), 'utf8'), /อ่านจำนวน token ไม่ได้/);
});
