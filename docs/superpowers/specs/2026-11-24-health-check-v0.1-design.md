# Health Check v0.1 — เลือกภาษา, จำนวน token, OWASP

ต่อยอดจาก `2026-11-24-health-check-v0-design.md` ผู้ใช้ทดลอง v0 แล้วพอใจ และขอเพิ่ม 3 เรื่อง

## 1. เลือกภาษารายงาน (th / en, ค่าเริ่มต้น th)
- ใน SKILL.md มีขั้นแรกสุด (ก่อนสแกน): ถามผู้ใช้ "รายงานภาษาไทยหรือ English? (ค่าเริ่มต้น: ไทย)"
  - ถ้าผู้ใช้ระบุมาแล้ว (`/health-check en ./app`, "in English") ไม่ต้องถาม
  - ถ้าไม่ตอบหรือตอบไม่ชัด ใช้ th
- เพิ่ม `references/rubric-en.md` และ `references/report-template-en.md` (เนื้อหาเดียวกับฉบับไทย)
- `rubric.mjs` เพิ่ม `title_en` ทุกข้อ · `findings.json` เพิ่ม `lang`
- ข้อความ `note_th` ที่ script สร้างยังเป็นภาษาไทย ถ้าเป็นรายงาน en ให้ Claude แปลตอนเขียนรายงาน (ไม่เพิ่ม note_en ใน script — การตัดสินใจของผม: script ไม่ต้องรู้ภาษา, ถ้าผิด: คำแปลอาจไม่ตรงกันในแต่ละรอบ)

## 2. จำนวน token (ท้ายรายงาน + แชท)
- คำสั่งใหม่ `node scan.mjs tokens <findings.json>`
  - อ่าน transcript ของ session Claude Code บนเครื่อง: ไฟล์ `.jsonl` ที่แก้ล่าสุดใน `~/.claude/projects/*/` (รองรับ `CLAUDE_CONFIG_DIR`)
  - รวม `usage` ของข้อความ assistant (ไม่นับซ้ำ message id เดียวกัน) แยก 2 ช่วง:
    - **สำรวจและตัดสิน**: `scanned_at` ถึง `scored_at` (คำสั่ง `score` บันทึก `scored_at` เพิ่ม)
    - **เขียนรายงาน**: `scored_at` ถึงตอนรัน `tokens`
  - แยกเป็น input / output / cache write / cache read และรวมทั้งหมด
  - แทนที่ `<!-- HEALTH_CHECK_TOKENS -->` ในรายงานด้วยตาราง และพิมพ์สรุปบรรทัดเดียวให้ Claude บอกในแชท
  - หาไฟล์ไม่เจอ / อ่านไม่ได้ → เขียนว่า "อ่านจำนวน token ไม่ได้ (ใช้ได้เฉพาะ Claude Code บนเครื่อง)" ห้ามเดาตัวเลข
- ข้อจำกัดที่ต้องบอก: เป็นรูปแบบไฟล์ภายในของ Claude Code อาจเปลี่ยนได้; ตัวเลขช่วงเขียนรายงานไม่รวมข้อความสุดท้ายที่ Claude สรุปในแชท

## 3. OWASP Top 10 (2025) และ OWASP LLM Top 10 (2025)
- `rubric.mjs` เพิ่ม `owasp: ['A01', 'LLM05', ...]` ทุกข้อ และรายงานแสดงป้ายข้างชื่อข้อ
- รายงานมีหัวข้อ "ความครอบคลุม OWASP": แต่ละหมวดบอกว่าข้อไหนเกี่ยวข้อง หรือ "ยังไม่ได้ตรวจ" — ห้ามเขียนว่า "ผ่าน OWASP" หรือ "ได้มาตรฐาน OWASP"
- เพิ่ม 5 ข้อใหม่ที่ตรวจจากโค้ดได้:

| # | หมวด OWASP | ตรวจอะไร | ใครตัดสิน | น้ำหนัก |
|---|---|---|---|---|
| 25 | A03 Supply Chain | `npm audit` / `pnpm audit` (มี lockfile, timeout 60s) critical → fail, high → warn, รันไม่ได้ → review | script | 4 |
| 26 | A05 Injection | สร้าง SQL/filter ด้วย string ต่อกับ input: `.or(\`...${}\`)`, `sql.unsafe`, `query(\`...${}\`)`, `execute ... \|\|` ใน migration → warn | script | 3 |
| 27 | LLM06 Excessive Agency | tool ของ AI agent ที่ลบ/แก้/ส่งข้อมูลได้ มีการยืนยันหรือจำกัดสิทธิ์ไหม | claude (review_files = ไฟล์ที่นิยาม tool) | 3 |
| 28 | LLM07 System Prompt Leakage | system prompt อยู่ในไฟล์ `'use client'` หรือมี secret/URL ภายในใน prompt → warn | script | 2 |
| 29 | LLM08 Vector/Embedding | function `security definer` ใน migration ที่ไม่ `set search_path` และตาราง vector ไม่เปิด RLS → warn | script | 2 |

- น้ำหนักรวมจะเป็น 114 ไม่ใช่ 100: คะแนนคิดเป็นสัดส่วนอยู่แล้ว (`got/max × 100`) จึงไม่กระทบสูตร — ไม่ปรับน้ำหนักข้อเดิมเพื่อให้คะแนนเก่าเทียบกันได้ (การตัดสินใจของผม, ถ้าผิด: คะแนนแอปเดิมจะขยับเล็กน้อยเพราะตัวหารเปลี่ยน)
- ข้อใหม่ไม่มี cap · ไม่มี AI SDK → 27, 28 เป็น na · ไม่มี supabase → 29 เป็น na · ไม่มี lockfile → 25 เป็น review
- หมวดที่ยังไม่ตรวจ (บอกในรายงานตรง ๆ): A06 Insecure Design, A08 Integrity, LLM03 Supply Chain ของโมเดล, LLM04 Data Poisoning, LLM09 Misinformation

## ไม่ทำในรอบนี้
- note_en ใน script, การแปลอัตโนมัติด้วยเครื่องมืออื่น, ราคาเป็นเงินบาทจาก token
