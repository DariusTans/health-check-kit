#!/usr/bin/env node
// Health Check CLI.
//   node scan.mjs scan <project-path> [--lang th|en]  -> writes <project>/health-check-findings.json
//   node scan.mjs audit <findings.json>               -> runs npm/pnpm audit (ask the user first) and updates item #25
//   node scan.mjs score <findings.json>               -> computes score (N/A excluded, cap 49) + OWASP coverage
//   node scan.mjs tokens <findings.json> [--transcript <file.jsonl>] -> fills token usage into the report
import fs from 'node:fs';
import path from 'node:path';
import { RUBRIC } from './lib/rubric.mjs';
import { computeScore } from './lib/score.mjs';
import { owaspCoverage } from './lib/owasp.mjs';
import { computeReadiness, computeChanges } from './lib/readiness.mjs';
import { sumUsage, findTranscript, tokensMarkdown } from './lib/tokens.mjs';
import { walk, walkBundles } from './lib/walk.mjs';
import { buildProfile } from './lib/profile.mjs';
import * as secrets from './lib/checks/secrets.mjs';
import * as supabase from './lib/checks/supabase.mjs';
import * as deps from './lib/checks/deps.mjs';
import * as code from './lib/checks/code.mjs';
import * as project from './lib/checks/project.mjs';
import * as injection from './lib/checks/injection.mjs';
import * as ai from './lib/checks/ai.mjs';
import * as audit from './lib/checks/audit.mjs';

const CHECKS = [secrets, supabase, deps, code, project, injection, ai, { run: (ctx) => [audit.scanItem(ctx.root)] }];
const OUT_NAME = 'health-check-findings.json';
const REPORT_NAME = 'health-check-report.md';
const TOKENS_MARK = '<!-- HEALTH_CHECK_TOKENS -->';

function die(msg) {
  process.stderr.write(msg + '\n');
  process.exit(2);
}

/** Mark items that do not apply as na — but never hide a real fail/warn. */
function applyNa(items, profile) {
  const na = new Set();
  if (profile.aiSdks.length === 0) [9, 10, 11, 12, 13, 14, 27, 28].forEach((id) => na.add(id));
  if (!profile.supabase) [3, 4, 18, 29].forEach((id) => na.add(id));
  if (!profile.nextVersion) na.add(6);
  for (const it of items) {
    if (na.has(it.id) && (it.status === 'pass' || it.status === 'review')) it.status = 'na';
  }
}

export function scan(root, lang = 'th') {
  const files = walk(root);
  const ctx = { root, files, bundleFiles: walkBundles(root), profile: buildProfile(root, files) };
  const results = new Map();
  for (const check of CHECKS) for (const r of check.run(ctx)) results.set(r.id, r);

  const items = RUBRIC.map((rule) => {
    const r = results.get(rule.id) ?? { status: 'review', findings: [] };
    const { status, findings = [], review_files = [], ...extra } = r;
    delete extra.id;
    return {
      id: rule.id, category: rule.category, weight: rule.weight, cap: rule.cap, by: rule.by, owasp: rule.owasp,
      title_th: rule.title_th, title_en: rule.title_en, status, findings, review_files, ...extra,
    };
  });
  applyNa(items, ctx.profile);
  return { version: '0.2', lang, scanned_at: new Date().toISOString(), root_name: path.basename(root), profile: ctx.profile, items, score: null };
}

/** Value after `--name`, or undefined. */
function flag(args, name) {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
}

function readFindings(file) {
  if (!file || !fs.existsSync(file)) die(`ไม่พบไฟล์ findings: ${file}`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const writeJson = (file, j) => fs.writeFileSync(file, JSON.stringify(j, null, 2));

/** Score and statuses of the last scored run, if its findings file is readable. */
function readPrevious(file) {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (typeof j.score !== 'number' || !Array.isArray(j.items)) return null;
    return { scanned_at: j.scanned_at, score: j.score, statuses: Object.fromEntries(j.items.map((i) => [i.id, i.status])) };
  } catch { return null; }
}

function cmdScan(target, args) {
  const root = path.resolve(target ?? '.');
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) die(`ไม่พบโฟลเดอร์โปรเจกต์: ${root}`);
  const lang = flag(args, 'lang') === 'en' ? 'en' : 'th';
  const out = path.join(root, OUT_NAME);
  const previous = readPrevious(out);
  const report = scan(root, lang);
  if (previous) report.previous = previous;
  writeJson(out, report);
  const c = { pass: 0, warn: 0, fail: 0, na: 0, review: 0 };
  for (const it of report.items) c[it.status]++;
  const reviewIds = report.items.filter((i) => i.status === 'review').map((i) => i.id);
  const auditOk = report.items.find((i) => i.id === 25)?.audit_available;
  console.log(`SCAN OK lang=${lang} framework=${report.profile.framework} fail=${c.fail} warn=${c.warn} pass=${c.pass} review=${c.review} na=${c.na}${report.profile.partial ? ' PARTIAL' : ''}`);
  console.log(`REVIEW ${reviewIds.join(',') || '-'}`);
  console.log(`AUDIT ${auditOk ? 'available (ask the user before running: scan.mjs audit)' : 'unavailable'}`);
  console.log(`FINDINGS ${out}`);
}

function cmdAudit(file) {
  const j = readFindings(file);
  const root = path.dirname(path.resolve(file));
  const r = audit.runAudit(root);
  const it = j.items.find((i) => i.id === 25);
  Object.assign(it, { status: r.status, findings: r.findings, review_files: [] }, r.audit_counts ? { audit_counts: r.audit_counts } : {});
  writeJson(file, j);
  const c = r.audit_counts;
  console.log(`AUDIT ${r.status}${c ? ` critical=${c.critical} high=${c.high} moderate=${c.moderate} low=${c.low}` : ' (could not run)'}`);
}

function cmdScore(file) {
  const j = readFindings(file);
  const { score, capped, counts } = computeScore(j.items);
  Object.assign(j, {
    score, capped, counts, scored_at: new Date().toISOString(),
    readiness: computeReadiness(j.items), changes: computeChanges(j.previous, j.items), owasp: owaspCoverage(j.items),
  });
  writeJson(file, j);
  const left = j.items.filter((i) => i.status === 'review').map((i) => i.id);
  if (left.length) console.log(`WARN review left: ${left.join(',')} (นับเป็นครึ่งคะแนน)`);
  console.log(`SCORE ${score}/100${capped ? ' CAPPED (มีข้อร้ายแรง คะแนนไม่เกิน 49)' : ''}${j.changes ? ` (before ${j.changes.score_before})` : ''}`);
  const verdict = j.lang === 'en' ? j.readiness.verdict_en : j.readiness.verdict_th;
  console.log(`READINESS ${j.readiness.stages.map((st) => `${st.id}:${st.status}`).join(' ')} · ${verdict}`);
}

function cmdTokens(file, args) {
  const j = readFindings(file);
  const transcript = flag(args, 'transcript') ?? findTranscript();
  let usage = null;
  try {
    if (transcript) usage = sumUsage(fs.readFileSync(transcript, 'utf8').split('\n'), j.scanned_at, j.scored_at);
  } catch { usage = null; }
  if (usage && usage.total === 0) usage = null;

  const md = tokensMarkdown(usage, j.lang);
  const report = path.join(path.dirname(path.resolve(file)), REPORT_NAME);
  if (fs.existsSync(report)) {
    const text = fs.readFileSync(report, 'utf8');
    fs.writeFileSync(report, text.includes(TOKENS_MARK) ? text.replace(TOKENS_MARK, md) : `${text.trimEnd()}\n\n${md}\n`);
  }
  j.tokens = usage;
  writeJson(file, j);
  console.log(usage ? `TOKENS explore=${usage.explore.total} report=${usage.report.total} total=${usage.total}` : 'TOKENS unavailable');
}

const [mode, arg, ...rest] = process.argv.slice(2);
if (mode === 'scan') cmdScan(arg, rest);
else if (mode === 'audit') cmdAudit(arg);
else if (mode === 'score') cmdScore(arg);
else if (mode === 'tokens') cmdTokens(arg, rest);
else die('usage: node scan.mjs scan <project-path> [--lang th|en] | audit <findings.json> | score <findings.json> | tokens <findings.json> [--transcript <file>]');
