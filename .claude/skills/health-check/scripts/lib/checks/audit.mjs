// Item #25: dependency vulnerabilities via npm/pnpm audit (OWASP A03).
// `scan` never runs the audit: it sends the package list to the registry, so SKILL.md asks the user
// first and then runs `scan.mjs audit <project>`, which calls runAudit().
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { finding } from '../util.mjs';

const SEVERITIES = ['critical', 'high', 'moderate', 'low'];

export function auditCommand(root) {
  if (fs.existsSync(path.join(root, 'package-lock.json'))) return { cmd: 'npm', args: ['audit', '--json', '--omit=dev'], lockfile: 'package-lock.json' };
  if (fs.existsSync(path.join(root, 'pnpm-lock.yaml'))) return { cmd: 'pnpm', args: ['audit', '--json', '--prod'], lockfile: 'pnpm-lock.yaml' };
  return null;
}

/** npm (v7+) and pnpm audit JSON → {counts, packages: [[name, severity]] high/critical first}, or null. */
export function parseAudit(stdout) {
  let j;
  try { j = JSON.parse(stdout); } catch { return null; }
  const meta = j?.metadata?.vulnerabilities;
  if (!meta) return null;
  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, Number(meta[s] ?? 0)]));
  const packages = [];
  if (j.vulnerabilities) {
    for (const [name, v] of Object.entries(j.vulnerabilities)) packages.push([name, v.severity]);
  } else if (j.advisories) {
    for (const a of Object.values(j.advisories)) packages.push([a.module_name, a.severity]);
  }
  const top = packages.filter(([, s]) => s === 'critical' || s === 'high')
    .sort((a, b) => SEVERITIES.indexOf(a[1]) - SEVERITIES.indexOf(b[1]));
  return { counts, packages: [...new Map(top.map((p) => [p[0], p])).values()].slice(0, 10) };
}

export const auditStatus = (c) => (c.critical > 0 ? 'fail' : c.high > 0 ? 'warn' : 'pass');

export function scanItem(root) {
  const cmd = auditCommand(root);
  const note = cmd
    ? 'ต้องรัน npm audit เพื่อตรวจ (ส่งรายชื่อ package ไปที่ registry) ให้ถามผู้ใช้ก่อน'
    : 'ไม่พบ package-lock.json หรือ pnpm-lock.yaml ตรวจ dependency จากโค้ดไม่ได้';
  return { id: 25, status: 'review', findings: [finding(null, 0, '-', note)], review_files: [], audit_available: Boolean(cmd) };
}

/** Runs the audit and returns the item #25 result (status review when it cannot run). */
export function runAudit(root) {
  const cmd = auditCommand(root);
  if (!cmd) return scanItem(root);
  const p = spawnSync(cmd.cmd, cmd.args, { cwd: root, encoding: 'utf8', timeout: 60000, shell: process.platform === 'win32', maxBuffer: 64 * 1024 * 1024 });
  const parsed = parseAudit(p.stdout ?? '');
  if (!parsed) {
    return { id: 25, status: 'review', findings: [finding(null, 0, '-', `รัน ${cmd.cmd} audit ไม่สำเร็จ (ไม่มีอินเทอร์เน็ตหรือไม่ได้ติดตั้ง ${cmd.cmd}) ตรวจ dependency ไม่ได้`)], review_files: [] };
  }
  const c = parsed.counts;
  const findings = parsed.packages.map(([name, sev]) => finding(cmd.lockfile, 0, `${name} (${sev})`, `${name} มีช่องโหว่ระดับ ${sev} อัปเดตด้วย ${cmd.cmd} audit fix หรืออัปเดตเวอร์ชัน`));
  if (findings.length === 0 && (c.moderate || c.low)) {
    findings.push(finding(cmd.lockfile, 0, `moderate ${c.moderate} · low ${c.low}`, 'มีช่องโหว่ระดับกลาง/ต่ำ ไม่นับคะแนน แต่ควรอัปเดตเมื่อสะดวก'));
  }
  return { id: 25, status: auditStatus(c), findings, review_files: [], audit_counts: c };
}
