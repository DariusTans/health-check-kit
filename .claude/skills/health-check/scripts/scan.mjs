#!/usr/bin/env node
// Health Check v0 CLI.
//   node scan.mjs scan <project-path>    -> writes <project>/health-check-findings.json
//   node scan.mjs score <findings.json>  -> computes score (N/A excluded, cap 49) and writes it back
import fs from 'node:fs';
import path from 'node:path';
import { RUBRIC } from './lib/rubric.mjs';
import { computeScore } from './lib/score.mjs';
import { walk, walkBundles } from './lib/walk.mjs';
import { buildProfile } from './lib/profile.mjs';
import * as secrets from './lib/checks/secrets.mjs';
import * as supabase from './lib/checks/supabase.mjs';
import * as deps from './lib/checks/deps.mjs';
import * as code from './lib/checks/code.mjs';
import * as project from './lib/checks/project.mjs';

const CHECKS = [secrets, supabase, deps, code, project];
const OUT_NAME = 'health-check-findings.json';

function die(msg) {
  process.stderr.write(msg + '\n');
  process.exit(2);
}

/** Mark items that do not apply as na — but never hide a real fail/warn. */
function applyNa(items, profile) {
  const na = new Set();
  if (profile.aiSdks.length === 0) [9, 10, 11, 12, 13, 14].forEach((id) => na.add(id));
  if (!profile.supabase) [3, 4, 18].forEach((id) => na.add(id));
  if (!profile.nextVersion) na.add(6);
  for (const it of items) {
    if (na.has(it.id) && (it.status === 'pass' || it.status === 'review')) it.status = 'na';
  }
}

export function scan(root) {
  const files = walk(root);
  const ctx = { root, files, bundleFiles: walkBundles(root), profile: buildProfile(root, files) };
  const results = new Map();
  for (const check of CHECKS) for (const r of check.run(ctx)) results.set(r.id, r);

  const items = RUBRIC.map((rule) => {
    const r = results.get(rule.id) ?? { status: 'review', findings: [] };
    return {
      id: rule.id, category: rule.category, weight: rule.weight, cap: rule.cap, by: rule.by, title_th: rule.title_th,
      status: r.status, findings: r.findings ?? [], review_files: r.review_files ?? [],
    };
  });
  applyNa(items, ctx.profile);
  return { version: '0.1', scanned_at: new Date().toISOString(), root_name: path.basename(root), profile: ctx.profile, items, score: null };
}

function cmdScan(target) {
  const root = path.resolve(target ?? '.');
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) die(`ไม่พบโฟลเดอร์โปรเจกต์: ${root}`);
  const report = scan(root);
  const out = path.join(root, OUT_NAME);
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  const c = { pass: 0, warn: 0, fail: 0, na: 0, review: 0 };
  for (const it of report.items) c[it.status]++;
  const reviewIds = report.items.filter((i) => i.status === 'review').map((i) => i.id);
  console.log(`SCAN OK framework=${report.profile.framework} fail=${c.fail} warn=${c.warn} pass=${c.pass} review=${c.review} na=${c.na}${report.profile.partial ? ' PARTIAL' : ''}`);
  console.log(`REVIEW ${reviewIds.join(',') || '-'}`);
  console.log(`FINDINGS ${out}`);
}

function cmdScore(file) {
  if (!file || !fs.existsSync(file)) die(`ไม่พบไฟล์ findings: ${file}`);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  const { score, capped, counts } = computeScore(j.items);
  Object.assign(j, { score, capped, counts });
  fs.writeFileSync(file, JSON.stringify(j, null, 2));
  const left = j.items.filter((i) => i.status === 'review').map((i) => i.id);
  if (left.length) console.log(`WARN review left: ${left.join(',')} (นับเป็นครึ่งคะแนน)`);
  console.log(`SCORE ${score}/100${capped ? ' CAPPED (มีข้อร้ายแรง คะแนนไม่เกิน 49)' : ''}`);
}

const [mode, arg] = process.argv.slice(2);
if (mode === 'scan') cmdScan(arg);
else if (mode === 'score') cmdScore(arg);
else die('usage: node scan.mjs scan <project-path> | node scan.mjs score <health-check-findings.json>');
