// Items #1 (secrets in code), #2 (server secrets exposed to client), #9 (LLM key on client).
import { redact } from '../redact.mjs';
import { finding, result, matches, isIgnored, isEnvFile } from '../util.mjs';

const SECRET_PATTERNS = [
  [/sb_secret_[A-Za-z0-9_-]{10,}/g, 'Supabase secret key (sb_secret_)'],
  [/sbp_[a-f0-9]{20,}/g, 'Supabase access token (sbp_)'],
  // lookbehind: not part of a longer word (e.g. "risk-..."); lookahead: real keys contain a digit
  [/(?<![A-Za-z0-9_-])sk-ant-(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{20,}/g, 'Anthropic API key'],
  [/(?<![A-Za-z0-9_-])sk-(?:proj-)?(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{20,}/g, 'OpenAI API key'],
  [/AIza[0-9A-Za-z_-]{35}/g, 'Gemini API key'],
];
// AIza keys are also public Maps/Firebase web keys; only count them next to Gemini usage.
const GEMINI_CONTEXT = /gemini|generativelanguage|@google\/genai|@google\/generative-ai/i;
const DOC_FILE = /\.(md|mdx|txt)$|(^|\/)\.env\.(example|sample|template)$/;
const JWT = /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const PUBLIC_ENV = /\b(?:NEXT_PUBLIC_|VITE_)[A-Z0-9_]+/g;
const SENSITIVE_NAME = /SECRET|SERVICE_ROLE|OPENAI|ANTHROPIC|GEMINI|CLAUDE|PRIVATE|API_KEY|TOKEN/;
const SAFE_NAME = /ANON_KEY|PUBLISHABLE|PUBLIC_KEY$|SITE_KEY|_URL$|POSTHOG_KEY|SENTRY_DSN|MAPS|FIREBASE|MAPBOX|TINYMCE|RECAPTCHA|TURNSTILE/;
const LLM_PUBLIC = /\b(?:NEXT_PUBLIC_|VITE_)[A-Z0-9_]*(?:OPENAI|ANTHROPIC|GEMINI|CLAUDE|GOOGLE_AI|GROQ|MISTRAL)[A-Z0-9_]*/g;
// Provider SDKs only: UI hooks (@ai-sdk/react etc.) and type-only imports are safe on the client.
const LLM_IMPORT = /^\s*import\s+(?!type\b)[^;]*?from\s+['"](?:openai|@anthropic-ai\/sdk|@google\/generative-ai|@google\/genai|@ai-sdk\/(?!react|ui-utils|svelte|vue|solid|rsc)[\w-]+)['"]/m;
const USE_CLIENT = /^\s*['"]use client['"]/m;

function jwtRole(token) {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).role ?? null;
  } catch { return null; }
}

function secretFindings(file) {
  const out = [];
  for (const [re, label] of SECRET_PATTERNS) {
    for (const { m, line } of matches(file, re)) {
      if (label === 'OpenAI API key' && m[0].startsWith('sk-ant-')) continue;
      if (label === 'Gemini API key' && !GEMINI_CONTEXT.test(file.text)) continue;
      out.push(finding(file.rel, line, redact(m[0]), `พบ ${label} อยู่ในโค้ด`));
    }
  }
  for (const { m, line } of matches(file, JWT)) {
    if (jwtRole(m[0]) === 'service_role') {
      out.push(finding(file.rel, line, redact(m[0]), 'พบ Supabase service_role key (สิทธิ์เต็ม ข้าม RLS ได้)'));
    }
  }
  return out;
}

export function run(ctx) {
  const { root, files, bundleFiles, profile } = ctx;
  const counted = files.filter((f) => !isEnvFile(f.rel) || !isIgnored(root, f.rel, profile.isGit));

  // #1
  const f1 = counted.flatMap(secretFindings);

  const codeFiles = files.filter((f) => !DOC_FILE.test(f.rel));

  // #2
  const f2 = [];
  for (const file of codeFiles) {
    const seen = new Set();
    for (const { m, line } of matches(file, PUBLIC_ENV)) {
      const name = m[0];
      if (seen.has(name) || SAFE_NAME.test(name) || !SENSITIVE_NAME.test(name)) continue;
      seen.add(name);
      f2.push(finding(file.rel, line, name, `ตัวแปร ${name} ขึ้นต้นด้วย ${name.startsWith("VITE_") ? "VITE_" : "NEXT_PUBLIC_"} จึงถูกส่งไปฝั่ง browser ทุกคนเห็นค่าได้`));
    }
  }
  for (const file of bundleFiles) {
    for (const s of secretFindings(file)) f2.push({ ...s, note_th: `${s.note_th} ใน bundle ที่ส่งให้ browser` });
  }

  // #9
  const f9 = [];
  for (const file of codeFiles) {
    for (const { m, line } of matches(file, /dangerouslyAllowBrowser\s*:\s*true/g)) {
      f9.push(finding(file.rel, line, redact(m[0]), 'เรียก LLM SDK จาก browser โดยตรง (dangerouslyAllowBrowser)'));
    }
    if (USE_CLIENT.test(file.text) && LLM_IMPORT.test(file.text)) {
      f9.push(finding(file.rel, 1, 'use ****', 'import LLM SDK ในไฟล์ที่รันฝั่ง browser (\'use client\')'));
    }
    const seen = new Set();
    for (const { m, line } of matches(file, LLM_PUBLIC)) {
      if (seen.has(m[0])) continue;
      seen.add(m[0]);
      f9.push(finding(file.rel, line, m[0], 'LLM API key อยู่ในตัวแปรที่เปิดให้ browser'));
    }
  }

  return [result(1, f1), result(2, f2), result(9, f9)];
}
