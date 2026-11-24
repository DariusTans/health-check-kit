import fs from 'node:fs';
import path from 'node:path';

const MAX_BYTES = 1024 * 1024;
const SKIP_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'out', '.vercel', '.turbo', 'coverage', '.superpowers', '.cache', '.claude']);
const OWN_OUTPUT = new Set(['health-check-findings.json', 'health-check-report.md']);
const BUNDLE_DIRS = ['.next/static', 'dist'];
const LOCKFILES = new Set(['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'bun.lock']);

function readText(abs) {
  let stat;
  try { stat = fs.statSync(abs); } catch { return null; }
  if (!stat.isFile() || stat.size > MAX_BYTES) return null;
  const buf = fs.readFileSync(abs);
  if (buf.subarray(0, 8000).includes(0)) return null;
  return buf.toString('utf8');
}

function collect(root, dir, out, skip) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const e of entries) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (skip && SKIP_DIRS.has(e.name)) continue;
      if (!skip && (e.name === 'node_modules' || e.name === '.git')) continue;
      collect(root, abs, out, skip);
    } else if (e.isFile()) {
      const rel = path.relative(root, abs).split(path.sep).join('/');
      if (skip && (OWN_OUTPUT.has(rel) || LOCKFILES.has(e.name))) continue;
      const text = readText(abs);
      if (text !== null) out.push({ rel, abs, text });
    }
  }
}

/** Source files of the project (no bundles, deps, lockfiles, or our own output). */
export function walk(root) {
  const out = [];
  collect(root, root, out, true);
  return out;
}

/** Built client bundles only (.next/static, dist/). */
export function walkBundles(root) {
  const out = [];
  for (const d of BUNDLE_DIRS) {
    const abs = path.join(root, d);
    if (fs.existsSync(abs)) collect(root, abs, out, false);
  }
  return out;
}
