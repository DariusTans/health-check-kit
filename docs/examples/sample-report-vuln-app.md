# รายงานตรวจสุขภาพแอป: dogfood-vuln

**คะแนนพร้อมใช้งานจริง: 17/100** · ถูกจำกัดไว้ที่ 49 เพราะมีข้อร้ายแรงที่ต้องแก้ก่อน
ตรวจเมื่อ 24 พฤศจิกายน 2569 · 🔴 12 ข้อ · 🟡 12 ข้อ · 🟢 0 ข้อ · ⚪ ไม่เกี่ยวข้อง 0 ข้อ

## แอปนี้คืออะไร
- ทำอะไร: แอปจดโน้ตที่มีแชทถาม AI (OpenAI)
- ข้อมูลส่วนบุคคลที่เก็บ: บัญชีผู้ใช้ (Supabase Auth), ชื่อในตาราง profiles, ข้อความโน้ต
- รับเงิน: ไม่มี
- Stack: Next.js App Router 15.2.3 · Supabase มี · AI: openai · Deploy: ยังไม่ระบุ

## 🔴 ต้องแก้ก่อนเปิดให้ลูกค้าใช้

### #1 ไม่มี secret ร้ายแรง (service_role, sb_secret_, sbp_, LLM key) ในโค้ด
- **พบที่:** `.env.local:3` — sk-p**** · `.env.local:4` — eyJh**** (service_role) · `lib/admin.ts:2` — eyJh**** (service_role) · `lib/admin.ts:3` — sb_s****
- **ทำไมสำคัญ:** service_role key ข้าม RLS ได้ทั้งหมด ใครเห็นโค้ดก็อ่าน/ลบข้อมูลทุกตารางได้
- **แก้ได้ด้วยอะไร:** ย้ายไปไว้ใน env ฝั่ง server แล้ว rotate key ใหม่ทันทีใน Supabase และ OpenAI

### #2 ไม่มี secret ฝั่ง server ในตัวแปร NEXT_PUBLIC_/VITE_ หรือใน bundle
- **พบที่:** `.env.local:3`, `app/page.tsx:5` — NEXT_PUBLIC_OPENAI_API_KEY · `.next/static/chunks/main.js:1` — sk-p****
- **ทำไมสำคัญ:** ตัวแปร `NEXT_PUBLIC_` ถูกฝังในโค้ดที่ส่งให้ browser และพบ key อยู่ในไฟล์ build แล้ว
- **แก้ได้ด้วยอะไร:** เปลี่ยนชื่อเป็น `OPENAI_API_KEY` แล้วเรียกผ่าน API route เท่านั้น

### #3 ทุกตาราง public เปิด RLS
- **พบที่:** `supabase/migrations/20250101000000_init.sql:2` — table notes
- **ทำไมสำคัญ:** ตาราง notes ไม่มี RLS ใครมี anon key (ซึ่งเปิดเผยอยู่แล้ว) ก็อ่าน/เขียนโน้ตของทุกคนได้
- **แก้ได้ด้วยอะไร:** `alter table public.notes enable row level security;` แล้วเขียน policy `auth.uid() = user_id`

### #9 ไม่มี LLM API key ฝั่ง client
- **พบที่:** `app/page.tsx:5` — dangerouslyAllowBrowser · `app/page.tsx:1` — import openai ในไฟล์ 'use client'
- **ทำไมสำคัญ:** ใครเปิด DevTools ก็เอา key ไปใช้ได้ บิลเป็นของคุณ
- **แก้ได้ด้วยอะไร:** ย้ายการเรียก OpenAI ไปไว้ใน `app/api/chat/route.ts` แล้วให้หน้าเว็บเรียก route นั้น

### #4 policy ไม่เปิดกว้างเกินไป
- **พบที่:** `supabase/migrations/20250101000000_init.sql:9` — anon insert ด้วย `true` · `:10` — อิง user_metadata
- **แก้ได้ด้วยอะไร:** จำกัดเป็น `to authenticated` และใช้ `app_metadata` แทน `user_metadata`

### #6 Next.js ไม่อยู่ในเวอร์ชันที่มีช่องโหว่ร้ายแรง
- **พบที่:** `package.json` — next@15.2.3 (CVE-2025-55182 React2Shell)
- **แก้ได้ด้วยอะไร:** `npm i next@15.2.6` ขึ้นไป (หรือ latest) แล้วทดสอบ build

### #7 ไฟล์ .env ไม่ถูก commit และอยู่ใน .gitignore
- **พบที่:** `.env.local` — ไม่อยู่ใน `.gitignore`
- **แก้ได้ด้วยอะไร:** เพิ่ม `.env*` และ `!.env.example` ใน `.gitignore` ถ้าเคย push แล้วให้ rotate ทุก key

### #10 AI route มี auth และ rate limit
- **พบที่:** `app/api/chat/route.ts:3` — POST ไม่เช็คผู้ใช้และไม่มี rate limit
- **แก้ได้ด้วยอะไร:** เพิ่ม `getUser()` + `@upstash/ratelimit` ต่อผู้ใช้

### #11 output ของ AI ไม่ถูก render เป็น HTML ดิบ
- **พบที่:** `components/Answer.tsx:2` — rehype-raw · `app/page.tsx:12` — dangerouslySetInnerHTML
- **แก้ได้ด้วยอะไร:** เอา `rehype-raw` ออก หรือใช้ `rehype-sanitize`

### #14 ไม่มีการเรียก LLM ใน loop/useEffect ที่ไม่จำกัด
- **พบที่:** `app/page.tsx:9` — useEffect ไม่มี deps เรียก AI ทุกครั้งที่ render
- **แก้ได้ด้วยอะไร:** เรียก AI เมื่อผู้ใช้กดส่งเท่านั้น หรือใส่ deps ให้ถูก

### #16 มีหน้า privacy policy
- **พบที่:** ไม่พบหน้า privacy policy
- **แก้ได้ด้วยอะไร:** สร้าง `/privacy` แล้วลิงก์ไว้ที่ footer และหน้าสมัคร

### #21 มี .env.example และไม่ hardcode Supabase URL/key
- **พบที่:** `src/integrations/supabase/client.ts:2` — https://abcd**** · ไม่มี `.env.example`
- **แก้ได้ด้วยอะไร:** ใช้ `process.env.NEXT_PUBLIC_SUPABASE_URL` และแยก project dev/prod

## 🟡 ควรแก้ก่อนมีผู้ใช้เยอะ
- **#5** `app/actions.ts:4` — Server Action เขียนข้อมูลโดยไม่เรียก `getUser()` ก่อน → เพิ่มการเช็คผู้ใช้
- **#8** `app/page.tsx:12` — dangerouslySetInnerHTML กับข้อมูล dynamic → sanitize ด้วย DOMPurify
- **#12** `app/api/chat/route.ts:8` — input ผู้ใช้ถูกต่อเข้า system prompt → ย้ายไปไว้ใน role user
- **#13** `app/api/chat/route.ts:5`, `app/page.tsx:10` — ไม่มี max tokens → ใส่ `max_tokens`
- **#15** ยืนยันจากโค้ดไม่ได้ → ตั้ง hard limit ใน OpenAI และ Spend Cap ใน Supabase/Vercel
- **#17** `app/layout.tsx:4` — โหลด Google Analytics ก่อนได้ consent → ใช้ consent banner
- **#18** FK ไป auth.users ไม่มี cascade และไม่มีทางลบบัญชี → เพิ่ม route ลบบัญชี + `on delete cascade`
- **#19** ไม่พบ backup อัตโนมัติ → ตั้ง GitHub Action `supabase db dump` รายวัน
- **#20** มี 2 lockfile และไม่ระบุเวอร์ชัน Node → ลบ lockfile ที่ไม่ใช้ ใส่ `engines`
- **#22** ไม่มี error.tsx / not-found.tsx / security headers
- **#23** `app/notes/page.tsx:3` — select ไม่แบ่งหน้า (ยังไม่นับคะแนน)
- **#24** ไม่มี error tracking → ติดตั้ง Sentry

## 🟢 ผ่านแล้ว
- (ยังไม่มี)

## ⚪ ไม่เกี่ยวข้องกับแอปนี้
- (ไม่มี)

## ขั้นต่อไป
1. rotate service_role key และ OpenAI key ทันที แล้วย้ายไปไว้ฝั่ง server
2. เปิด RLS ตาราง notes และแก้ policy anon insert
3. อัปเดต Next.js ให้พ้น React2Shell
4. แก้แล้วรัน Health Check ซ้ำเพื่อดูคะแนนใหม่

---
*ตรวจจากโค้ด ช่วยลดความเสี่ยง ไม่ได้รับรองว่าปลอดภัย 100% · Health Check v0*
