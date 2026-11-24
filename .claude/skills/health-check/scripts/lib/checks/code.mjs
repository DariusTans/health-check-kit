// Items #8, #11, #13, #23 (script) and review hints for #5, #10, #12, #14, #15, #17 (Claude decides).
import { finding, result, matches } from '../util.mjs';

const CODE = /\.(m?[jt]sx?|cjs|vue|svelte)$/;
const LLM_IMPORT = /from\s+['"](?:openai|@anthropic-ai\/sdk|@google\/generative-ai|@google\/genai|ai|@ai-sdk\/[\w-]+|langchain|@langchain\/[\w-]+)['"]/;
const LLM_CALL = /(?:chat\.completions\.create|responses\.create|messages\.create|generateText|streamText|generateObject|streamObject|generateContent)\s*\(/g;
const MAX_TOKENS = /max_tokens|max_completion_tokens|max_output_tokens|maxOutputTokens|maxTokens|maxOutputTokens/;
const STEP_LIMIT = /maxSteps|stopWhen|max_turns|maxIterations/;
const USE_SERVER = /^\s*['"]use server['"]/m;
const WRITE_HANDLER = /export\s+(?:async\s+)?(?:function|const)\s+(POST|PUT|PATCH|DELETE)\b/;

/** Text of the call's argument list starting at the "(" ending `start`. */
function callArgs(text, start) {
  let depth = 0;
  for (let i = start; i < text.length && i < start + 4000; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return text.slice(start, i + 1);
  }
  return text.slice(start, start + 4000);
}

export function run(ctx) {
  const code = ctx.files.filter((f) => CODE.test(f.rel));
  const llmFiles = code.filter((f) => LLM_IMPORT.test(f.text));

  // #8
  const f8 = [];
  for (const f of code) {
    for (const { m, line } of matches(f, /dangerouslySetInnerHTML\s*=\s*\{\{\s*__html\s*:\s*([^}]+)\}\}/g)) {
      if (!/^\s*(['"`])[^$]*\1\s*$/.test(m[1])) f8.push(finding(f.rel, line, 'dangerouslySetInnerHTML', 'แสดง HTML จากข้อมูล dynamic โดยไม่ sanitize เสี่ยง XSS'));
    }
    for (const { line } of matches(f, /\beval\s*\(|new\s+Function\s*\(/g)) {
      f8.push(finding(f.rel, line, 'eval', 'ใช้ eval/new Function รันโค้ดจากข้อความ'));
    }
  }

  // #11
  const f11 = [];
  for (const f of llmFiles) {
    for (const { line } of matches(f, /rehype-raw|rehypeRaw|dangerouslySetInnerHTML/g)) {
      f11.push(finding(f.rel, line, 'raw HTML', 'ไฟล์ที่ใช้ AI render HTML ดิบ คำตอบของ AI อาจฝังสคริปต์ได้'));
      break;
    }
  }

  // #13
  const f13 = [];
  const callFiles = new Set();
  for (const f of code) {
    for (const { m, line } of matches(f, LLM_CALL)) {
      callFiles.add(f.rel);
      const args = callArgs(f.text, m.index + m[0].length - 1);
      if (!MAX_TOKENS.test(args)) f13.push(finding(f.rel, line, m[0].replace(/\s*\($/, ''), 'เรียก LLM โดยไม่กำหนด max tokens ค่าใช้จ่ายต่อครั้งไม่มีเพดาน'));
      if (/\btools\s*:/.test(args) && !STEP_LIMIT.test(args)) f13.push(finding(f.rel, line, 'tools', 'agent ที่ใช้ tools ไม่จำกัดจำนวน step อาจวนไม่จบ'));
    }
  }

  // #23
  const f23 = [];
  for (const f of code) {
    for (const { m, line } of matches(f, /\.select\(/g)) {
      const before = f.text.slice(Math.max(0, m.index - 300), m.index);
      const lastFrom = before.lastIndexOf('.from(');
      if (lastFrom === -1) continue;
      const chainBefore = before.slice(lastFrom);
      if (/\.(insert|update|upsert|delete)\(/.test(chainBefore)) continue;
      const after = f.text.slice(m.index, m.index + 400).split(/;|\n\s*\n/)[0];
      if (!/\.(range|limit|single|maybeSingle)\(|count\s*:/.test(after)) {
        f23.push(finding(f.rel, line, '.select(', 'ดึงข้อมูลแบบ list โดยไม่แบ่งหน้า (.range/.limit) ข้อมูลเยอะแล้วช้า'));
      }
    }
  }

  // review hints
  const rels = (arr) => [...new Set(arr.map((f) => f.rel ?? f))];
  const review = (id, files, note) => ({
    id,
    status: files.length ? 'review' : 'na',
    findings: files.length ? [finding(null, 0, '-', note)] : [],
    review_files: files,
  });
  const routeFiles = code.filter((f) => /(^|\/)(app\/.*\/route|pages\/api\/.*)\.[jt]sx?$/.test(f.rel));
  const serverWrites = rels(code.filter((f) => USE_SERVER.test(f.text)).concat(routeFiles.filter((f) => WRITE_HANDLER.test(f.text))));
  const aiRoutes = rels(routeFiles.filter((f) => LLM_IMPORT.test(f.text)).concat(code.filter((f) => USE_SERVER.test(f.text) && LLM_IMPORT.test(f.text))));
  const promptFiles = [...callFiles];
  const loopFiles = rels(code.filter((f) => callFiles.has(f.rel) && /useEffect\s*\(|for\s*\(|while\s*\(|\.map\(|\.forEach\(/.test(f.text)));
  const consentFiles = rels(code.filter((f) => /(^|\/)(app|src\/app)\/layout\.[jt]sx?$|(^|\/)pages\/_(app|document)\.[jt]sx?$/.test(f.rel) || /type=["']checkbox["']|consent|signup|sign-up|register|สมัคร/i.test(f.text)));

  return [
    result(8, f8, 'warn'),
    result(11, f11),
    result(13, f13, 'warn'),
    result(23, f23, 'warn'),
    review(5, serverWrites, 'ตรวจว่าโค้ดที่เขียนข้อมูลเรียก supabase.auth.getUser()/getClaims() ก่อน (ไม่ใช่ getSession)'),
    review(10, aiRoutes, 'ตรวจว่า route ที่เรียก AI มีการล็อกอินและ rate limit'),
    review(12, promptFiles, 'ตรวจว่า input ของผู้ใช้ไม่ถูกต่อเข้า system prompt และ tool ที่เขียนข้อมูลมี allowlist'),
    review(14, loopFiles, 'ตรวจว่าไม่มีการเรียก LLM ใน loop หรือ useEffect ที่รันซ้ำไม่จำกัด'),
    { id: 15, status: 'review', findings: [finding(null, 0, '-', 'ยืนยันจากโค้ดไม่ได้ ต้องเข้าไปตั้ง spend cap ใน dashboard ของ OpenAI/Anthropic/Gemini, Supabase และ Vercel')], review_files: [] },
    review(17, consentFiles, 'ตรวจว่า checkbox consent ไม่ได้ติ๊กไว้ก่อน แยกจาก Terms และ analytics ไม่โหลดก่อนได้ consent'),
  ];
}
