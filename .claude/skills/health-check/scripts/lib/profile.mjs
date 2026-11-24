import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const AI_SDKS = ['openai', '@anthropic-ai/sdk', '@google/generative-ai', '@google/genai', 'ai', 'langchain', '@langchain/core'];
const AUTH = { '@supabase/ssr': 'supabase', '@supabase/auth-helpers-nextjs': 'supabase', 'next-auth': 'next-auth', '@clerk/nextjs': 'clerk' };
const PAYMENTS = ['stripe', 'omise', 'omise-node'];
const ANALYTICS = ['@vercel/analytics', 'posthog-js', 'react-ga4', '@next/third-parties'];
const DEPLOY_FILES = [['vercel.json', 'vercel'], ['netlify.toml', 'netlify'], ['wrangler.toml', 'cloudflare'], ['wrangler.jsonc', 'cloudflare'], ['fly.toml', 'fly'], ['Dockerfile', 'docker']];

export function readPackage(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); } catch { return null; }
}

export function cleanVersion(v) {
  const m = String(v ?? '').match(/(\d+)\.(\d+)\.(\d+)/);
  return m ? m[0] : null;
}

export function isGitRepo(root) {
  try {
    execFileSync('git', ['-C', root, 'rev-parse', '--is-inside-work-tree'], { stdio: 'pipe' });
    return true;
  } catch { return false; }
}

export function buildProfile(root, files) {
  const pkg = readPackage(root);
  const deps = { ...(pkg?.dependencies ?? {}), ...(pkg?.devDependencies ?? {}) };
  const has = (n) => Object.prototype.hasOwnProperty.call(deps, n);
  const exists = (p) => fs.existsSync(path.join(root, p));

  let framework = 'unknown';
  if (has('next')) {
    framework = exists('app') || exists('src/app') ? 'next-app' : 'next-pages';
  } else if (has('vite') || files.some((f) => /^vite\.config\./.test(f.rel))) {
    framework = 'vite-react';
  }

  const supabase = has('@supabase/supabase-js') || has('@supabase/ssr') || exists('supabase');
  const hasMigrations = files.some((f) => /^supabase\/migrations\/.+\.sql$/.test(f.rel));
  const aiSdks = Object.keys(deps).filter((d) => AI_SDKS.includes(d) || d.startsWith('@ai-sdk/'));
  const auth = [...new Set(Object.keys(deps).filter((d) => AUTH[d]).map((d) => AUTH[d]))];
  if (supabase && !auth.includes('supabase') && files.some((f) => /supabase\.auth\./.test(f.text))) auth.push('supabase');
  const payments = Object.keys(deps).filter((d) => PAYMENTS.includes(d));
  const analytics = Object.keys(deps).filter((d) => ANALYTICS.includes(d));
  if (files.some((f) => /googletagmanager\.com\/gtag/.test(f.text))) analytics.push('gtag');
  const deployTarget = DEPLOY_FILES.find(([f]) => exists(f))?.[1] ?? null;

  return {
    framework,
    nextVersion: has('next') ? cleanVersion(deps.next) : null,
    supabase,
    hasMigrations,
    aiSdks,
    auth,
    payments,
    analytics,
    deployTarget,
    isGit: isGitRepo(root),
    partial: framework === 'unknown',
  };
}
