// Single source of truth for the 24 Health Check items. Weights sum to 100.
const r = (id, category, weight, cap, by, title_th) => ({ id, category, weight, cap, by, title_th });

export const RUBRIC = [
  r(1, 'security', 10, true, 'script', 'ไม่มี secret ร้ายแรง (service_role, sb_secret_, sbp_, LLM key) ในโค้ด'),
  r(2, 'security', 6, true, 'script', 'ไม่มี secret ฝั่ง server ในตัวแปร NEXT_PUBLIC_/VITE_ หรือใน bundle'),
  r(3, 'security', 10, true, 'script', 'ทุกตาราง public เปิด RLS'),
  r(4, 'security', 4, false, 'script', 'ไม่มี policy USING (true) ให้ anon บนการเขียน และไม่อิง user_metadata'),
  r(5, 'security', 4, false, 'claude', 'Server Action/Route ที่เขียนข้อมูลตรวจผู้ใช้ด้วย getUser/getClaims'),
  r(6, 'security', 6, false, 'script', 'Next.js ไม่อยู่ในเวอร์ชันที่มีช่องโหว่ร้ายแรง'),
  r(7, 'security', 4, false, 'script', 'ไฟล์ .env ไม่ถูก commit และอยู่ใน .gitignore'),
  r(8, 'security', 2, false, 'script', 'ไม่มี dangerouslySetInnerHTML กับข้อมูล dynamic หรือ eval'),
  r(9, 'ai', 8, true, 'script', 'ไม่มี LLM API key ฝั่ง client'),
  r(10, 'ai', 4, false, 'claude', 'AI route มี auth และ rate limit'),
  r(11, 'ai', 3, false, 'script', 'output ของ AI ไม่ถูก render เป็น HTML ดิบ'),
  r(12, 'ai', 2, false, 'claude', 'input ผู้ใช้ไม่ถูกต่อเข้า system prompt ตรง ๆ'),
  r(13, 'cost', 3, false, 'script', 'เรียก LLM มี max tokens และ agent loop มีเพดาน step'),
  r(14, 'cost', 3, false, 'claude', 'ไม่มีการเรียก LLM ใน loop/useEffect ที่ไม่จำกัด'),
  r(15, 'cost', 2, false, 'claude', 'ตั้ง spend cap กับ provider แล้ว'),
  r(16, 'pdpa', 3, false, 'script', 'มีหน้า privacy policy'),
  r(17, 'pdpa', 3, false, 'claude', 'consent ไม่ติ๊กไว้ก่อน และ analytics ไม่โหลดก่อน consent'),
  r(18, 'pdpa', 3, false, 'script', 'ผู้ใช้ลบบัญชีได้ และ FK ไป auth.users มี on delete cascade'),
  r(19, 'backup', 6, false, 'script', 'มี backup อัตโนมัติ'),
  r(20, 'deploy', 2, false, 'script', 'lockfile เดียว และระบุเวอร์ชัน Node'),
  r(21, 'deploy', 5, false, 'script', 'มี .env.example และไม่ hardcode Supabase URL/key'),
  r(22, 'deploy', 3, false, 'script', 'มีหน้า error/not-found และ security headers'),
  r(23, 'scale', 0, false, 'script', 'query แบบ list มี .range()/.limit() (ยังไม่นับคะแนน)'),
  r(24, 'quality', 4, false, 'script', 'มี error tracking/monitoring'),
];

export const byId = (id) => RUBRIC.find((x) => x.id === id);
