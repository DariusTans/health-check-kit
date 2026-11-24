import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const lineOf = (text, index) => text.slice(0, index).split('\n').length;

export const finding = (file, line, evidence_redacted, note_th) => ({ file, line, evidence_redacted, note_th });

export const result = (id, findings, failStatus = 'fail', extra = {}) => ({
  id,
  status: findings.length ? failStatus : 'pass',
  findings,
  ...extra,
});

const NEWLINES = new WeakMap();

/** 1-based line of `index` in a file, via a cached newline index (binary search). */
function fileLine(file, index) {
  let nl = NEWLINES.get(file);
  if (!nl) {
    nl = [];
    for (let i = file.text.indexOf('\n'); i !== -1; i = file.text.indexOf('\n', i + 1)) nl.push(i);
    NEWLINES.set(file, nl);
  }
  let lo = 0, hi = nl.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (nl[mid] < index) lo = mid + 1; else hi = mid;
  }
  return lo + 1;
}

/** All matches of a global regex in a file, as {m, line}. */
export function matches(file, re) {
  const out = [];
  for (const m of file.text.matchAll(re)) out.push({ m, line: fileLine(file, m.index) });
  return out;
}

function globToRe(glob) {
  const g = glob.replace(/^\//, '').replace(/\/$/, '');
  const re = g.replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '\u0001')
    .replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')
    .replace(/\u0000/g, '(?:.*/)?').replace(/\u0001/g, '.*');
  return new RegExp(`(^|/)${re}$`);
}

/** True if `rel` is ignored by git (git repo) or by the root .gitignore (simple globs). */
export function isIgnored(root, rel, isGit) {
  if (isGit) {
    try {
      execFileSync('git', ['-C', root, 'check-ignore', '-q', rel], { stdio: 'pipe' });
      return true;
    } catch { return false; }
  }
  let lines = [];
  try { lines = fs.readFileSync(path.join(root, '.gitignore'), 'utf8').split(/\r?\n/); } catch { return false; }
  let ignored = false;
  for (const raw of lines) {
    const l = raw.trim();
    if (!l || l.startsWith('#')) continue;
    if (l.startsWith('!')) { if (globToRe(l.slice(1)).test(rel)) ignored = false; }
    else if (globToRe(l).test(rel)) ignored = true;
  }
  return ignored;
}

export const isEnvFile = (rel) => /(^|\/)\.env(\.[\w.-]+)?$/.test(rel) && !/\.example$|\.sample$|\.template$/.test(rel);
