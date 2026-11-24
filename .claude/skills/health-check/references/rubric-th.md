# Rubric Health Check v0.1 (29 ข้อ)

ระดับ: 🔴 fail = ต้องแก้ก่อนเปิดให้ลูกค้าใช้ · 🟡 warn = ควรแก้ก่อนมีผู้ใช้เยอะ · 🟢 pass · ⚪ na = ไม่เกี่ยวกับแอปนี้
ข้อ **cap** (#1, #2, #3, #9) ถ้าเป็น 🔴 คะแนนรวมจะไม่เกิน 49 · คะแนนและน้ำหนักอยู่ใน `scripts/lib/rubric.mjs` · ป้าย OWASP ของแต่ละข้ออยู่ในช่อง `owasp` ของ findings.json

## Security

**#1 ไม่มี secret ร้ายแรงในโค้ด** (script, cap)
- 🔴 พบ service_role JWT, `sb_secret_`, `sbp_`, OpenAI/Anthropic/Gemini key ในไฟล์ที่ไม่ได้ถูก ignore
- ทำไม: ใครเห็นโค้ดก็ใช้สิทธิ์เต็มของฐานข้อมูลหรือใช้เงินค่า AI ของคุณได้
- แก้ได้ด้วย: ย้ายไปไว้ใน env ฝั่ง server แล้ว **rotate key ใหม่ทันที** (key ที่หลุดถือว่าใช้ต่อไม่ได้) · Go-Live Kit: skill แก้ช่องโหว่

**#2 ไม่มี secret ฝั่ง server ใน `NEXT_PUBLIC_`/`VITE_` หรือใน bundle** (script, cap)
- 🔴 ตัวแปรที่ขึ้นต้นด้วย `NEXT_PUBLIC_` หรือ `VITE_` มีชื่อแบบ SECRET/SERVICE_ROLE/API_KEY หรือเจอ key ในไฟล์ build
- ทำไม: ตัวแปรที่มี prefix เหล่านี้จะถูกฝังลงในโค้ดที่ส่งให้ browser
- แก้ได้ด้วย: ตัด prefix ออก แล้วเรียกผ่าน API route หรือ Server Action แทน · anon/publishable key ใช้ได้ตามปกติ

**#3 ทุกตาราง public เปิด RLS** (script, cap)
- 🔴 มีตารางใน migration ที่ไม่มี `enable row level security` · 🟡/review ไม่มีไฟล์ migration
- ทำไม: anon key เปิดเผยได้ก็จริง แต่จะปลอดภัยก็ต่อเมื่อมี RLS ถ้าไม่มี ใครก็อ่านหรือเขียนตารางนั้นได้
- แก้ได้ด้วย: `alter table <t> enable row level security;` แล้วเขียน policy ตาม `auth.uid()` · เช็คด้วย Security Advisor ใน Supabase Studio

**#4 policy ไม่เปิดกว้างเกินไป** (script)
- 🔴 policy ให้ anon/public `insert/update/delete/all` ด้วย `true` · 🟡 policy อิง `user_metadata`
- แก้ได้ด้วย: จำกัด role เป็น `authenticated` และเทียบกับ `auth.uid()` · ใช้ `app_metadata` แทน `user_metadata`

**#5 โค้ดที่เขียนข้อมูลตรวจตัวผู้ใช้** (claude)
- 🟢 Server Action/Route ที่ insert/update/delete เรียก `supabase.auth.getUser()` หรือ `getClaims()` แล้วเช็คผลก่อน หรือพึ่ง RLS ที่ผูกกับ `auth.uid()` ผ่าน client ของผู้ใช้
- 🟡 ใช้ `getSession()` ฝั่ง server (ปลอมได้) · 🔴 เขียนข้อมูลด้วย service_role client โดยไม่เช็คผู้ใช้
- แก้ได้ด้วย: เพิ่ม `const { data: { user } } = await supabase.auth.getUser(); if (!user) return ...`

**#6 Next.js ไม่อยู่ในเวอร์ชันที่มีช่องโหว่ร้ายแรง** (script)
- 🔴 อยู่ในช่วงที่โดน React2Shell (CVE-2025-55182) หรือ middleware bypass (CVE-2025-29927)
- แก้ได้ด้วย: `npm i next@latest` (หรืออย่างน้อยเป็นเวอร์ชัน patch ของสายที่ใช้อยู่) แล้วทดสอบ build

**#7 ไฟล์ `.env` ไม่ถูก commit** (script)
- 🔴 มีไฟล์ env ที่ถูก commit หรือไม่อยู่ใน `.gitignore` · 🟡 `.gitignore` ยังไม่มี `.env*`
- แก้ได้ด้วย: เพิ่ม `.env*` และ `!.env.example` ใน `.gitignore` · ถ้าเคย commit ไปแล้ว ต้อง rotate key ทุกตัวในไฟล์

**#8 ไม่มี HTML/โค้ดจาก string ที่ไม่ปลอดภัย** (script)
- 🟡 `dangerouslySetInnerHTML` กับข้อมูล dynamic หรือ `eval`/`new Function`
- แก้ได้ด้วย: render เป็นข้อความธรรมดา หรือ sanitize ด้วย DOMPurify

## AI

**#9 ไม่มี LLM key ฝั่ง client** (script, cap)
- 🔴 `dangerouslyAllowBrowser: true` · import LLM SDK ในไฟล์ `'use client'` · `NEXT_PUBLIC_OPENAI...`
- ทำไม: key ที่อยู่ใน browser ใครเปิด DevTools ก็เอาไปใช้ได้ บิลเป็นของคุณ
- แก้ได้ด้วย: ย้ายการเรียก AI ไปไว้ใน API route หรือ Server Action แล้วให้หน้าเว็บเรียก route นั้นแทน

**#10 AI route มี auth และ rate limit** (claude)
- 🟢 route ที่เรียก AI เช็คผู้ใช้ และจำกัดจำนวนครั้ง (เช่น `@upstash/ratelimit` หรือนับใน DB)
- 🟡 มีอย่างใดอย่างหนึ่ง · 🔴 ไม่มีทั้งสองอย่าง (ใครก็ยิงได้ไม่จำกัด)
- แก้ได้ด้วย: ใส่ `getUser()` + rate limit ต่อ user/IP

**#11 output ของ AI ไม่ถูก render เป็น HTML ดิบ** (script)
- 🔴 ใช้ `rehype-raw` หรือ `dangerouslySetInnerHTML` ในไฟล์ที่ใช้ AI
- แก้ได้ด้วย: เอา `rehype-raw` ออก หรือใส่ `rehype-sanitize`

**#12 input ผู้ใช้ไม่ถูกต่อเข้า system prompt ตรง ๆ** (claude)
- 🟡 เอาข้อความผู้ใช้ไปต่อใน `system` prompt · tool ที่เขียนหรือลบข้อมูลไม่มี allowlist
- 🟢 ข้อความผู้ใช้อยู่ใน `role: "user"` เท่านั้น
- แก้ได้ด้วย: แยก system/user · จำกัด tool ที่ AI เรียกได้

## Cost

**#13 มี max tokens และเพดาน step** (script)
- 🟡 เรียก LLM โดยไม่ใส่ `max_tokens`/`maxOutputTokens` · agent ที่ใช้ tools ไม่มี `maxSteps`/`stopWhen`
- แก้ได้ด้วย: ใส่เพดาน token ทุกจุดที่เรียก AI

**#14 ไม่มีการเรียก LLM ใน loop ที่ไม่จำกัด** (claude)
- 🔴 เรียก AI ใน `useEffect` ที่ไม่มี deps หรือใน loop ตามจำนวนข้อมูล · 🟡 loop ที่มีขอบเขตแต่ไม่มี cache
- แก้ได้ด้วย: ใส่ deps ให้ถูก · cache ผลลัพธ์ · batch

**#15 ตั้ง spend cap กับ provider แล้ว** (claude)
- ยืนยันจากโค้ดไม่ได้ → 🟡 เสมอ พร้อมบอกวิธีตั้ง: OpenAI (Project → Limits → Enforce hard limit), Anthropic (Workspace limit), Gemini (Spend cap), Supabase (Spend Cap), Vercel (Spend Management)

## PDPA

**#16 มีหน้า privacy policy** (script)
- 🔴 ไม่พบหน้าหรือลิงก์ privacy policy
- แก้ได้ด้วย: สร้างหน้า `/privacy` ที่บอกว่าเก็บข้อมูลอะไร เพื่ออะไร และติดต่อใคร แล้วลิงก์ไว้ที่ footer และหน้าสมัคร

**#17 consent ถูกต้อง** (claude)
- 🔴 checkbox consent ติ๊กไว้ก่อน (`defaultChecked`) หรือรวมอยู่กับการยอมรับ Terms · 🟡 analytics/pixel โหลดใน layout ก่อนผู้ใช้ให้ consent
- 🟢 ไม่มี analytics และไม่มีการขอ consent ที่ผิด หรือมี consent banner ที่โหลด script หลังผู้ใช้กดยอมรับ
- แก้ได้ด้วย: ใช้ consent banner (เช่น vanilla-cookieconsent) · แยก checkbox ของแต่ละวัตถุประสงค์

**#18 ลบบัญชีได้ และ FK มี cascade** (script)
- 🟡 FK ไป `auth.users` ไม่มี `on delete cascade` · ไม่พบทางให้ผู้ใช้ลบบัญชี
- แก้ได้ด้วย: เพิ่ม route ลบบัญชีที่เรียก `auth.admin.deleteUser` ฝั่ง server · ใส่ `on delete cascade`

## Data & Backup

**#19 มี backup อัตโนมัติ** (script)
- 🟡 ไม่พบ workflow backup (ถ้าใช้ Supabase Pro อยู่ ให้เขียนโน้ตว่ามี daily backup 7 วัน แต่ต้องทดสอบ restore)
- แก้ได้ด้วย: GitHub Action ที่รัน `supabase db dump` ทุกวัน แล้วเก็บแบบเข้ารหัส · Go-Live Kit: เครื่องมือ backup

## Deploy readiness

**#20 lockfile เดียว และระบุเวอร์ชัน Node** (script) — 🟡 · แก้ได้ด้วย: ลบ lockfile ที่ไม่ได้ใช้ · ใส่ `"engines": {"node": ">=20"}`
**#21 มี `.env.example` และไม่ hardcode Supabase** (script) — 🔴 hardcode URL หรือ key ในโค้ด (Lovable มักทำแบบนี้เป็นค่าเริ่มต้น) · 🟡 ไม่มี `.env.example` · แก้ได้ด้วย: ใช้ `process.env`/`import.meta.env` แล้วแยก project dev และ prod
**#22 มีหน้า error/not-found และ security headers** (script) — 🟡 · แก้ได้ด้วย: สร้าง `app/error.tsx` และ `app/not-found.tsx` · ใส่ `headers()` ใน `next.config`

## Scale & Quality

**#23 query แบบ list มีการแบ่งหน้า** (script, น้ำหนัก 0) — 🟡 แจ้งเพื่อรู้ไว้ ยังไม่นับคะแนน · Supabase คืนข้อมูลได้สูงสุด 1,000 แถวต่อครั้ง · แก้ได้ด้วย: `.range(from, to)`
**#24 มี error tracking / monitoring** (script) — 🟡 · แก้ได้ด้วย: Sentry (มี free tier) + uptime monitor · Go-Live Kit: monitoring

## OWASP เพิ่มเติม (v0.1)

**#25 dependency ไม่มีช่องโหว่ high/critical** (script ผ่าน `scan.mjs audit`, A03)
- ต้อง**ถามผู้ใช้ก่อนรัน**เสมอ เพราะ `npm audit` ส่งรายชื่อ package และเวอร์ชันไปที่ npm registry
- 🔴 มีช่องโหว่ critical · 🟡 มีช่องโหว่ high · 🟢 ไม่มี high/critical (moderate/low แจ้งไว้ไม่นับคะแนน)
- ผู้ใช้ไม่อนุญาต / ไม่มี lockfile / รันไม่สำเร็จ → 🟡 "ยืนยันจากโค้ดไม่ได้ กรุณารัน npm audit เอง"
- แก้ได้ด้วย: `npm audit fix` หรืออัปเดต package ที่แจ้ง แล้วทดสอบ build · เปิด Dependabot ใน GitHub

**#26 ไม่สร้าง SQL หรือ filter ด้วยการต่อ string** (script, A05)
- 🟡 `.or(\`...${x}\`)`/`.filter(\`...\`)` ของ Supabase, `sql.unsafe`, `$queryRawUnsafe`, `sql.raw`, `query(\`select ... ${x}\`)`, หรือ `execute '...' || x` ใน migration
- ทำไม: ผู้ใช้อาจพิมพ์ข้อความที่กลายเป็นเงื่อนไขหรือคำสั่ง SQL เพิ่ม แล้วเห็นหรือแก้ข้อมูลที่ไม่ควรได้
- แก้ได้ด้วย: ใช้ `.eq()/.ilike()` แยกค่า · ใช้ parameter (`$1`) · ใน plpgsql ใช้ `format('%I', ...)` หรือ `execute ... using`

**#27 tool ของ AI agent มีสิทธิ์เท่าที่จำเป็น** (claude, LLM06)
- 🟢 tool อ่านอย่างเดียว หรือ tool ที่เขียน/ลบ/ส่งข้อมูล จำกัดเฉพาะข้อมูลของผู้ใช้คนนั้น (ใช้ client ของผู้ใช้ + RLS หรือเช็ค user id) และให้ผู้ใช้กดยืนยันก่อนทำสิ่งที่ย้อนกลับไม่ได้
- 🟡 tool เขียน/ลบได้โดยไม่มีการยืนยัน · 🔴 tool ใช้ service_role หรือรับ SQL/URL/อีเมลปลายทางจาก AI ได้อิสระ
- แก้ได้ด้วย: แยก tool อ่านกับเขียน · ใช้ `needsApproval`/ขั้นยืนยันใน UI · จำกัด allowlist ของสิ่งที่ tool ทำได้

**#28 system prompt ไม่ถูกส่งไปฝั่ง client** (script, LLM07)
- 🟡 system prompt อยู่ในไฟล์ `'use client'` หรือในตัวแปร `NEXT_PUBLIC_*PROMPT*`/`VITE_*PROMPT*`
- ทำไม: ใครก็เปิดดูได้จาก browser และ prompt มักมีกติกาภายในที่ใช้หาทางหลบได้ · อย่าใส่ secret ใน prompt เด็ดขาด
- แก้ได้ด้วย: ย้าย prompt ไปไว้ใน API route หรือ Server Action

**#29 ฟังก์ชัน security definer ไม่ข้าม RLS** (script, A01 · LLM08)
- 🟡 ฟังก์ชันใน schema public ที่เป็น `security definer` แต่ไม่ `set search_path` หรือไม่กรองด้วย `auth.uid()` (พบบ่อยใน `match_documents` ของ RAG/pgvector)
- ทำไม: security definer รันด้วยสิทธิ์เจ้าของ ข้าม RLS ผู้ใช้อาจค้นเจอเอกสารของคนอื่น
- แก้ได้ด้วย: เปลี่ยนเป็น `security invoker` ถ้าไม่จำเป็น · ใส่ `set search_path = ''` · เพิ่ม `where user_id = auth.uid()` · ตาราง vector ต้องเปิด RLS เหมือนตารางอื่น (#3)

## หมวด OWASP ที่ยังไม่ได้ตรวจ
A06 Insecure Design, A08 Software/Data Integrity, LLM03 Supply Chain ของโมเดล, LLM04 Data/Model Poisoning, LLM09 Misinformation — ตรวจจากโค้ดได้ไม่ดี ให้บอกในรายงานตรง ๆ ว่ายังไม่ได้ตรวจ
