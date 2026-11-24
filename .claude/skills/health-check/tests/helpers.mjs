import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { walk, walkBundles } from '../scripts/lib/walk.mjs';
import { buildProfile } from '../scripts/lib/profile.mjs';

export const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

export const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFiY2RlZmdoaWprbG1ub3AiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTcwMDAwMDAwMH0.c2lnbmF0dXJlc2lnbmF0dXJlc2ln';

export function ctxFor(root) {
  const files = walk(root);
  return { root, files, bundleFiles: walkBundles(root), profile: buildProfile(root, files) };
}

export const fixture = (name) => ctxFor(path.join(FIX, name));

/** Temp project from a {rel: content} map. */
export function tmpProject(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-'));
  for (const [rel, content] of Object.entries(files)) {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
  return dir;
}

/** Copy a fixture to a temp dir (outside any git repo). */
export function tmpCopy(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hc-copy-'));
  fs.cpSync(path.join(FIX, name), dir, { recursive: true });
  return dir;
}

export const item = (results, id) => results.find((r) => r.id === id);
