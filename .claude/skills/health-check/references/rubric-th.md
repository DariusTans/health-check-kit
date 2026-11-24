# Rubric Health Check v0 (24 ข้อ)

ระดับ: 🔴 fail = ต้องแก้ก่อนเปิดให้ลูกค้าใช้ · 🟡 warn = ควรแก้ก่อนมีผู้ใช้เยอะ · 🟢 pass · ⚪ na = ไม่เกี่ยวกับแอปนี้
ข้อ **cap** (#1, #2, #3, #9) ถ้าเป็น 🔴 คะแนนรวมจะไม่เกิน 49 · คะแนนและน้ำหนักอยู่ใน `scripts/lib/rubric.mjs`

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
