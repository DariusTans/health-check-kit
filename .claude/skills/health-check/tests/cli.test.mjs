import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpCopy } from './helpers.mjs';

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'scan.mjs');
const cli = (...args) => execFileSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
const readJson = (root) => JSON.parse(fs.readFileSync(path.join(root, 'health-check-findings.json'), 'utf8'));
const listing = (dir) => fs.readdirSync(dir, { recursive: true }).map(String).sort();

test('scan writes 24 items with cap items failing on vuln-app, score <= 49', () => {
  const root = tmpCopy('vuln-app');
  const out = cli('scan', root);
  assert.match(out, /health-check-findings\.json/);
  const j = readJson(root);
  assert.equal(j.items.length, 24);
  assert.equal(j.profile.framework, 'next-app');
  for (const id of [1, 2, 3, 9]) assert.equal(j.items.find((i) => i.id === id).status, 'fail', `item ${id}`);
  const s = cli('score', path.join(root, 'health-check-findings.json'));
  const n = Number(s.match(/SCORE (\d+)\/100/)[1]);
  assert.ok(n <= 49, `score ${n}`);
  assert.equal(readJson(root).capped, true);
});

test('clean-app scores >= 80 once review items are passed', () => {
  const root = tmpCopy('clean-app');
  cli('scan', root);
  const file = path.join(root, 'health-check-findings.json');
  const j = readJson(root);
  for (const it of j.items) if (it.status === 'review') it.status = 'pass';
  fs.writeFileSync(file, JSON.stringify(j));
  const n = Number(cli('score', file).match(/SCORE (\d+)\/100/)[1]);
  assert.ok(n >= 80, `score ${n}`);
});

test('scan is repeatable and writes nothing but the findings file', () => {
  const root = tmpCopy('vuln-app');
  const before = listing(root);
  cli('scan', root);
  const first = readJson(root).items;
  cli('scan', root);
  assert.deepEqual(readJson(root).items, first);
  assert.deepEqual(listing(root), [...before, 'health-check-findings.json'].sort());
});

test('score warns about leftover review items', () => {
  const root = tmpCopy('vuln-app');
  cli('scan', root);
  assert.match(cli('score', path.join(root, 'health-check-findings.json')), /WARN review left: .*15/);
});

test('na does not override a real failure when no AI SDK is declared', () => {
  const root = tmpCopy('vuln-app');
  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  delete pkg.dependencies.openai;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg));
  cli('scan', root);
  const items = readJson(root).items;
  assert.equal(items.find((i) => i.id === 9).status, 'fail');
  assert.equal(items.find((i) => i.id === 12).status, 'na');
});

test('missing path exits non-zero', () => {
  assert.throws(() => execFileSync(process.execPath, [CLI, 'scan', path.join(fs.realpathSync('.'), 'no-such-dir-xyz')], { stdio: 'pipe' }));
});
