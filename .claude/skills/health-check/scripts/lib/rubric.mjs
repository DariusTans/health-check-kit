// Single source of truth for the Health Check items. Weights are relative (score = got/max × 100).
// owasp: related OWASP Top 10 (2025) "Axx" and OWASP Top 10 for LLM Applications (2025) "LLMxx" categories.
const r = (id, category, weight, cap, by, owasp, title_th, title_en) => ({ id, category, weight, cap, by, owasp, title_th, title_en });

export const RUBRIC = [
  r(1, 'security', 10, true, 'script', ['A04', 'LLM02'], 'ไม่มี secret ร้ายแรง (service_role, sb_secret_, sbp_, LLM key) ในโค้ด', 'No critical secrets (service_role, sb_secret_, sbp_, LLM keys) in code'),
  r(2, 'security', 6, true, 'script', ['A02', 'A04', 'LLM02'], 'ไม่มี secret ฝั่ง server ในตัวแปร NEXT_PUBLIC_/VITE_ หรือใน bundle', 'No server secrets in NEXT_PUBLIC_/VITE_ variables or client bundles'),
  r(3, 'security', 10, true, 'script', ['A01'], 'ทุกตาราง public เปิด RLS', 'Row Level Security enabled on every public table'),
  r(4, 'security', 4, false, 'script', ['A01'], 'ไม่มี policy USING (true) ให้ anon บนการเขียน และไม่อิง user_metadata', 'No anon write policies with USING (true) and no user_metadata checks'),
  r(5, 'security', 4, false, 'claude', ['A01', 'A07'], 'Server Action/Route ที่เขียนข้อมูลตรวจผู้ใช้ด้วย getUser/getClaims', 'Server Actions/Routes that write data verify the user with getUser/getClaims'),
  r(6, 'security', 6, false, 'script', ['A03'], 'Next.js ไม่อยู่ในเวอร์ชันที่มีช่องโหว่ร้ายแรง', 'Next.js is not on a version with critical known vulnerabilities'),
  r(7, 'security', 4, false, 'script', ['A02', 'A04'], 'ไฟล์ .env ไม่ถูก commit และอยู่ใน .gitignore', '.env files are not committed and are listed in .gitignore'),
  r(8, 'security', 2, false, 'script', ['A05'], 'ไม่มี dangerouslySetInnerHTML กับข้อมูล dynamic หรือ eval', 'No dangerouslySetInnerHTML with dynamic data and no eval'),
  r(9, 'ai', 8, true, 'script', ['A04', 'LLM02'], 'ไม่มี LLM API key ฝั่ง client', 'No LLM API keys on the client'),
  r(10, 'ai', 4, false, 'claude', ['A01', 'LLM10'], 'AI route มี auth และ rate limit', 'AI routes require auth and have rate limits'),
  r(11, 'ai', 3, false, 'script', ['A05', 'LLM05'], 'output ของ AI ไม่ถูก render เป็น HTML ดิบ', 'AI output is not rendered as raw HTML'),
  r(12, 'ai', 2, false, 'claude', ['LLM01'], 'input ผู้ใช้ไม่ถูกต่อเข้า system prompt ตรง ๆ', 'User input is not concatenated into the system prompt'),
  r(13, 'cost', 3, false, 'script', ['LLM10'], 'เรียก LLM มี max tokens และ agent loop มีเพดาน step', 'LLM calls set max tokens and agent loops have a step limit'),
  r(14, 'cost', 3, false, 'claude', ['LLM10'], 'ไม่มีการเรียก LLM ใน loop/useEffect ที่ไม่จำกัด', 'No LLM calls inside unbounded loops or useEffect'),
  r(15, 'cost', 2, false, 'claude', ['LLM10'], 'ตั้ง spend cap กับ provider แล้ว', 'Spend caps are set with the providers'),
  r(16, 'pdpa', 3, false, 'script', [], 'มีหน้า privacy policy', 'Has a privacy policy page'),
  r(17, 'pdpa', 3, false, 'claude', [], 'consent ไม่ติ๊กไว้ก่อน และ analytics ไม่โหลดก่อน consent', 'Consent is not pre-checked and analytics wait for consent'),
  r(18, 'pdpa', 3, false, 'script', [], 'ผู้ใช้ลบบัญชีได้ และ FK ไป auth.users มี on delete cascade', 'Users can delete their account and FKs to auth.users cascade'),
  r(19, 'backup', 6, false, 'script', [], 'มี backup อัตโนมัติ', 'Automatic backups are in place'),
  r(20, 'deploy', 2, false, 'script', ['A03'], 'lockfile เดียว และระบุเวอร์ชัน Node', 'A single lockfile and a pinned Node version'),
  r(21, 'deploy', 5, false, 'script', ['A02'], 'มี .env.example และไม่ hardcode Supabase URL/key', 'Has .env.example and no hardcoded Supabase URL/key'),
  r(22, 'deploy', 3, false, 'script', ['A02', 'A10'], 'มีหน้า error/not-found และ security headers', 'Has error/not-found pages and security headers'),
  r(23, 'scale', 0, false, 'script', [], 'query แบบ list มี .range()/.limit() (ยังไม่นับคะแนน)', 'List queries use .range()/.limit() (not scored yet)'),
  r(24, 'quality', 4, false, 'script', ['A09'], 'มี error tracking/monitoring', 'Has error tracking/monitoring'),
  r(25, 'security', 4, false, 'script', ['A03'], 'dependency ไม่มีช่องโหว่ระดับ high/critical (npm audit)', 'No high/critical vulnerabilities in dependencies (npm audit)'),
  r(26, 'security', 3, false, 'script', ['A05'], 'ไม่สร้าง SQL หรือ filter ด้วยการต่อ string กับ input', 'SQL and query filters are not built by concatenating input'),
  r(27, 'ai', 3, false, 'claude', ['LLM06'], 'tool ของ AI agent ที่ลบ/แก้/ส่งข้อมูลได้ มีการจำกัดสิทธิ์หรือให้ผู้ใช้ยืนยัน', 'AI agent tools that delete/change/send data are limited or need user confirmation'),
  r(28, 'ai', 2, false, 'script', ['LLM07'], 'system prompt ไม่ถูกส่งไปฝั่ง client', 'System prompts are not shipped to the client'),
  r(29, 'security', 2, false, 'script', ['A01', 'LLM08'], 'ฟังก์ชัน security definer (เช่น match_documents ของ RAG) ไม่ข้าม RLS', 'security definer functions (e.g. RAG match_documents) do not bypass RLS'),
];

export const byId = (id) => RUBRIC.find((x) => x.id === id);
