# Health Check v0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Claude Code skill `/health-check [path]` that profiles a Next.js/Vite + Supabase project, runs deterministic checks with a zero-dependency Node script, lets Claude judge the remaining items, scores X/100, and writes a Thai report file.

**Architecture:** `scan.mjs` has two modes. `scan <path>` builds a stack profile and per-item results for the 24-item rubric and writes `health-check-findings.json` into the target root. Claude then sets the status of items marked `review`. `score <json>` computes the score deterministically (N/A excluded, cap 49) and writes it back. Claude writes `health-check-report.md` from the Thai template.

**Tech Stack:** Node ≥18 ESM, built-ins only (`node:fs`, `node:path`, `node:child_process`, `node:test`, `node:assert`). Markdown skill files.

**Spec:** `docs/superpowers/specs/2026-11-24-health-check-v0-design.md`

## Global Constraints
- Skill root: `.claude/skills/health-check/` (all paths below are relative to it unless they start with `docs/`).
- Zero npm dependencies; must run on Windows, macOS, Linux; Node ≥18.
- Read-only on the target: the only files written are `health-check-findings.json` and `health-check-report.md` in the target root.
- Never output a full secret: `redact(s)` = first 4 chars + `****`.
- Skip `node_modules`, `.git`, `.next/cache`, binary files, files > 1 MB. Bundle dirs `.next/static` and `dist/` are scanned only by check #2.
- Report must carry: `ตรวจจากโค้ด ช่วยลดความเสี่ยง ไม่ได้รับรองว่าปลอดภัย 100%`. Never write "ปลอดภัย 100%" elsewhere.
- Status values: `pass` | `warn` | `fail` | `na` | `review`. Severity in report: fail=🔴, warn/review=🟡, pass=🟢, na=⚪.
- Scoring: factor pass 1, warn 0.5, review 0.5, fail 0; score = round(100 × Σ(weight×factor) / Σ(weight of non-na)); if any `cap` item is `fail`, score = min(score, 49).
- File paths in findings use forward slashes, relative to target root.
- Tests run with: `node --test .claude/skills/health-check/tests/`

## Rubric (single source: `scripts/lib/rubric.mjs`; weights sum to 100)

| id | cat | weight | cap | by | title_th |
|---|---|---|---|---|---|
| 1 | security | 10 | ✓ | script | ไม่มี secret ร้ายแรง (service_role, sb_secret_, sbp_, LLM key) ในโค้ด |
| 2 | security | 6 | ✓ | script | ไม่มี secret ฝั่ง server ในตัวแปร NEXT_PUBLIC_/VITE_ หรือใน bundle |
| 3 | security | 10 | ✓ | script | ทุกตาราง public เปิด RLS |
| 4 | security | 4 | | script | ไม่มี policy USING (true) ให้ anon บนการเขียน และไม่อิง user_metadata |
| 5 | security | 4 | | claude | Server Action/Route ที่เขียนข้อมูลตรวจผู้ใช้ด้วย getUser/getClaims |
| 6 | security | 6 | | script | Next.js ไม่อยู่ในเวอร์ชันที่มีช่องโหว่ร้ายแรง |
| 7 | security | 4 | | script | ไฟล์ .env ไม่ถูก commit และอยู่ใน .gitignore |
| 8 | security | 2 | | script | ไม่มี dangerouslySetInnerHTML กับข้อมูล dynamic หรือ eval |
| 9 | ai | 8 | ✓ | script | ไม่มี LLM API key ฝั่ง client |
| 10 | ai | 4 | | claude | AI route มี auth และ rate limit |
| 11 | ai | 3 | | script | output ของ AI ไม่ถูก render เป็น HTML ดิบ |
| 12 | ai | 2 | | claude | input ผู้ใช้ไม่ถูกต่อเข้า system prompt ตรง ๆ |
| 13 | cost | 3 | | script | เรียก LLM มี max tokens และ agent loop มีเพดาน step |
| 14 | cost | 3 | | claude | ไม่มีการเรียก LLM ใน loop/useEffect ที่ไม่จำกัด |
| 15 | cost | 2 | | claude | ตั้ง spend cap กับ provider แล้ว |
| 16 | pdpa | 3 | | script | มีหน้า privacy policy |
| 17 | pdpa | 3 | | claude | consent ไม่ติ๊กไว้ก่อน และ analytics ไม่โหลดก่อน consent |
| 18 | pdpa | 3 | | script | ผู้ใช้ลบบัญชีได้ และ FK ไป auth.users มี on delete cascade |
| 19 | backup | 6 | | script | มี backup อัตโนมัติ |
| 20 | deploy | 2 | | script | lockfile เดียว และระบุเวอร์ชัน Node |
| 21 | deploy | 5 | | script | มี .env.example และไม่ hardcode Supabase URL/key |
| 22 | deploy | 3 | | script | มีหน้า error/not-found และ security headers |
| 23 | scale | 0 | | script | query แบบ list มี .range()/.limit() (ยังไม่นับคะแนน) |
| 24 | quality | 4 | | script | มี error tracking/monitoring |

N/A rules (from profile): no AI SDK → 9–14 `na`. No Supabase → 3, 4, 18 `na`. Supabase but no `supabase/migrations/*.sql` → 3, 4 `review` with evidence "ไม่พบไฟล์ migration — แนะนำรัน supabase db advisors". No `next` dep → 6 `na`, 22 checks headers only. Stack outside Next/Vite → `profile.partial = true`.

## Review Focus
1. Supabase **anon** JWT in client code must NOT fail #1 (it is designed to be public) — only `role: "service_role"` fails. Test in Task 3.
2. Target path containing spaces/Thai characters and Windows backslashes → findings still use forward-slash relative paths. Test in Task 2.
3. Target is not a git repo → #7 falls back to `.gitignore` check, no crash. Test in Task 5.
4. Project with no `package.json` → profile `framework: "unknown"`, `partial: true`, scan completes. Test in Task 2.
5. Minified/huge files (> 1 MB) and binary files are skipped without crashing or hanging. Test in Task 2.

---

### Task 1: Repo setup, rubric, scoring

**Files:**
- Create: `scripts/lib/rubric.mjs`, `scripts/lib/score.mjs`, `tests/score.test.mjs`
- Run `git init` at `E:/heath-check-kit` (project is not yet a repo); add `.gitignore` with `node_modules/`.

**Interfaces:**
- Produces: `export const RUBRIC: Array<{id:number, category:string, weight:number, cap:boolean, by:'script'|'claude', title_th:string}>`
- Produces: `export function computeScore(items: Array<{id:number,status:string}>): {score:number, capped:boolean, counts:{pass,warn,fail,na,review}}`

- [ ] Step 1: Write `tests/score.test.mjs`: `rubric weights sum to 100`; `all pass → 100`; `one cap item fail with others pass → 49, capped true`; `non-cap fail id 8 → round(100*98/100)=98`; `na excluded: ids 9–14 na, rest pass → 100`; `review counts as 0.5`.
- [ ] Step 2: Run `node --test .claude/skills/health-check/tests/` → FAIL (module not found).
- [ ] Step 3: Implement `rubric.mjs` from the Rubric table and `computeScore` per Global Constraints.
- [ ] Step 4: Run tests → PASS.
- [ ] Step 5: `git add -A && git commit -m "feat(health-check): rubric and scoring"`

### Task 2: File walker, redaction, stack profile

**Files:**
- Create: `scripts/lib/walk.mjs`, `scripts/lib/redact.mjs`, `scripts/lib/profile.mjs`, `tests/profile.test.mjs`, fixtures `tests/fixtures/vuln-app/` and `tests/fixtures/clean-app/` (minimal Next App Router + Supabase projects; `vuln-app` contains every failing pattern used in Tasks 3–5, `clean-app` the fixed versions), `tests/fixtures/no-pkg/` (one `index.html`), `tests/fixtures/สเปซ dir/` (copy of a tiny Next project).

**Interfaces:**
- Produces: `walk(root:string, {includeBundles?:boolean}) → Array<{rel:string, abs:string, text:string}>` (rel uses `/`; skips per Global Constraints)
- Produces: `redact(s:string) → string`
- Produces: `buildProfile(root:string, files) → {framework:'next-app'|'next-pages'|'vite-react'|'unknown', nextVersion:string|null, supabase:boolean, hasMigrations:boolean, aiSdks:string[], auth:string[], payments:string[], analytics:string[], deployTarget:string|null, isGit:boolean, partial:boolean}`

- [ ] Step 1: Tests: `vuln-app profile` → framework `next-app`, supabase true, hasMigrations true, aiSdks includes `openai`; `no-pkg` → framework `unknown`, partial true; `rel paths use forward slashes` on `สเปซ dir`; `skips file > 1MB and binary` (fixture generated in test via `fs.writeFileSync` into tmp dir); `redact('sk-abcdef') === 'sk-a****'`.
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement. AI SDK detection from deps: `openai`, `@anthropic-ai/sdk`, `@google/generative-ai`, `@google/genai`, `ai`, `@ai-sdk/*`, `langchain`. Payments: `stripe`, `omise`. Analytics: `@vercel/analytics`, `posthog-js`, `react-ga4`, `@next/third-parties`, gtag script. Deploy target: `vercel.json`, `netlify.toml`, `Dockerfile`, `wrangler.*`. `isGit` = `git -C root rev-parse` exit 0.
- [ ] Step 4: Run → PASS.
- [ ] Step 5: Commit `feat(health-check): walker, redaction, profile`.

### Task 3: Secret and AI-key checks (#1, #2, #9)

**Files:** Create `scripts/lib/checks/secrets.mjs`, `tests/secrets.test.mjs`

**Interfaces:**
- Consumes: `walk`, `redact`, profile.
- Produces: every check module exports `run(ctx:{root, files, bundleFiles, profile}) → Array<{id:number, status, findings:Array<{file:string, line:number, evidence_redacted:string, note_th:string}>, review_files?:string[]}>`

- [ ] Step 1: Tests on fixtures: vuln-app #1 `fail` (contains JWT with `"role":"service_role"` built in the fixture via base64 of `{"alg":"HS256"}.{"role":"service_role"}`, plus `sb_secret_` string); a file with an **anon** JWT only → #1 `pass`; #2 `fail` for `NEXT_PUBLIC_OPENAI_API_KEY` in `.env.local` and for `sk-` inside `.next/static/x.js`; #9 `fail` for `dangerouslyAllowBrowser: true`; clean-app → 1, 2, 9 `pass`; evidence never contains the full secret.
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement. Patterns: `sb_secret_[A-Za-z0-9_-]{10,}`, `sbp_[a-f0-9]{20,}`, `sk-ant-[A-Za-z0-9_-]{20,}`, `sk-(proj-)?[A-Za-z0-9_-]{20,}`, `AIza[0-9A-Za-z_-]{35}`, JWT `eyJ[\w-]+\.[\w-]+\.[\w-]+` decoded payload `role === 'service_role'`. #2: env keys with prefix `NEXT_PUBLIC_|VITE_` whose name matches `/SECRET|SERVICE_ROLE|OPENAI|ANTHROPIC|GEMINI|PRIVATE|API_KEY/` (exclude `ANON_KEY`, `PUBLISHABLE`), plus any #1 pattern in bundle files. #9: LLM key prefixes or LLM SDK import inside files with `'use client'`, or `dangerouslyAllowBrowser: true`. `.env*` files count as repo files for #1 only if tracked by git or not ignored.
- [ ] Step 4: Run → PASS.
- [ ] Step 5: Commit `feat(health-check): secret and AI key checks`.

### Task 4: Supabase checks (#3, #4, #18) and Next.js CVE (#6)

**Files:** Create `scripts/lib/checks/supabase.mjs`, `scripts/lib/checks/deps.mjs`, `tests/supabase.test.mjs`, `tests/deps.test.mjs`

- [ ] Step 1: Tests: vuln-app migration with `create table public.notes` and no `enable row level security` → #3 `fail` naming `notes`; policy `for insert to anon with check (true)` → #4 `fail`; policy using `auth.jwt() -> 'user_metadata'` → #4 `warn`; FK `references auth.users` without cascade and no `deleteUser` in code → #18 `warn`; RLS enabled in a *later* migration file → #3 `pass` for that table; no migrations but supabase → #3/#4 `review`. Deps: `next@15.2.3` → #6 `fail` (React2Shell); `15.5.7` → `pass`; `14.2.24` → `fail` (CVE-2025-29927); `^15.1.9` range uses min version from the spec string; no next → `na`.
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement. Parse migrations in filename order, case-insensitive, comments stripped; track `create table [if not exists] [public.]name` and `alter table ... enable row level security`. Vulnerable versions: React2Shell = 15.0.0–16.0.6 except patched 15.0.5+, 15.1.9+, 15.2.6+, 15.3.6+, 15.4.8+, 15.5.7+, 16.0.7+; CVE-2025-29927 = < 12.3.5, 13.0.0–13.5.8, 14.0.0–14.2.24, 15.0.0–15.2.2. Write a tiny semver compare (no deps).
- [ ] Step 4: Run → PASS.
- [ ] Step 5: Commit `feat(health-check): supabase and next.js CVE checks`.

### Task 5: Code and project checks (#7, #8, #11, #13, #16, #19–#24) + review hints (#5, #10, #12, #14, #15, #17)

**Files:** Create `scripts/lib/checks/code.mjs`, `scripts/lib/checks/project.mjs`, `tests/code.test.mjs`, `tests/project.test.mjs`

- [ ] Step 1: Tests on vuln-app vs clean-app: #7 `fail` when `.env.local` exists and `.gitignore` lacks `.env` (non-git fixture path), `pass` in clean-app; #8 `warn` for `dangerouslySetInnerHTML={{__html: data`; #11 `fail` for `rehype-raw` in a file importing an LLM SDK or `ai`; #13 `warn` for `chat.completions.create({` without `max_tokens|max_completion_tokens|maxOutputTokens|maxTokens` within the call; #16 `fail` when no route/file matches `privacy|นโยบายความเป็นส่วนตัว`; #19 `warn` without `.github/workflows/*` containing `pg_dump|supabase db dump`; #20 `warn` with both `package-lock.json` and `pnpm-lock.yaml`; #21 `fail` for hardcoded `https://<ref>.supabase.co` + key literal in `src/integrations/supabase/client.ts`; #22 `warn` without `app/error.tsx` or without `headers()` in `next.config.*`; #23 `warn` (informational) for `.select(` without `.range(|.limit(|.single(|.maybeSingle(` on the same chain; #24 `warn` without `@sentry/*`/`posthog`/`@highlight-run`; review items 5, 10, 12, 14, 15, 17 always returned as `review` with `review_files` listing matching files (server actions `'use server'`, `app/api/**/route.ts` importing LLM SDK, files with `system:` prompts, `useEffect` with LLM calls, `layout.tsx` scripts) — 15 has no files and note "ยืนยันจากโค้ดไม่ได้".
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement with regex over `files`; keep each check a small named function.
- [ ] Step 4: Run → PASS.
- [ ] Step 5: Commit `feat(health-check): code and project checks`.

### Task 6: CLI `scan.mjs` (scan + score)

**Files:** Create `scripts/scan.mjs`, `tests/cli.test.mjs`

**Interfaces:**
- `node scripts/scan.mjs scan <path>` → writes `<path>/health-check-findings.json` = `{version:"0.1", scanned_at, root_name, profile, items:[{id, category, weight, cap, title_th, status, findings, review_files}], score:null}` and prints a one-line summary + the JSON path. Applies N/A rules after checks.
- `node scripts/scan.mjs score <json>` → recomputes with `computeScore`, writes `score`, `capped`, `counts` into the JSON, prints `SCORE <n>/100`. If any item is still `review`, prints `WARN review left: <ids>` and scores them as 0.5 (exit 0).

- [ ] Step 1: Tests via `child_process.execFileSync(process.execPath, [...])` on a tmp copy of vuln-app: JSON exists, 24 items, items 1/2/3/9 `fail`; `score` prints `SCORE` ≤ 49; on clean-app copy score ≥ 80 after setting review items to `pass`; running scan twice yields identical `items`; no other new files in target (compare dir listing before/after, excluding the JSON).
- [ ] Step 2: Run → FAIL.
- [ ] Step 3: Implement.
- [ ] Step 4: Run → PASS.
- [ ] Step 5: Commit `feat(health-check): scan cli`.

### Task 7: SKILL.md, rubric-th.md, report template, dogfood

**Files:** Create `SKILL.md`, `references/rubric-th.md`, `references/report-template-th.md`

- [ ] Step 1: `SKILL.md` frontmatter `name: health-check`, `description` with Thai + English triggers ("ตรวจสุขภาพแอป", "health check", "พร้อมขึ้น production ไหม"). Body steps: (0) run `scan`, read `profile`, read README + main page, write 3-line app summary (what it does, personal data, payments); (1) for each `review` item read only `review_files`, decide status using `references/rubric-th.md` criteria, edit the JSON; (2) run `score`; (3) write `health-check-report.md` from template; (4) chat summary: score + 🔴 items. Rules: never modify other files, never print secrets, never invent findings, Thai wording per `offer.md` tone (friendly, no fear-mongering).
- [ ] Step 2: `rubric-th.md`: per id — 🔴/🟡/🟢 criteria, why it matters (1 line), "แก้ได้ด้วยอะไร" (fix in Thai + which future Kit item covers it).
- [ ] Step 3: Report template sections: header (ชื่อโปรเจกต์, วันที่, คะแนน X/100 + capped note), "แอปนี้ทำอะไร" summary, stack profile, 🔴 ต้องแก้ก่อนเปิดให้ลูกค้าใช้, 🟡 ควรแก้ก่อนมีผู้ใช้เยอะ, 🟢 ผ่าน, ⚪ ไม่เกี่ยวข้อง, ขั้นต่อไป, disclaimer line from Global Constraints.
- [ ] Step 4: Dogfood: run the skill on `tests/fixtures/vuln-app` copy and on one real team project; check report renders, score sane, no secret leaked (`grep -E "sk-[A-Za-z0-9]{8}|sb_secret_[A-Za-z0-9]{8}" health-check-report.md` → no match).
- [ ] Step 5: Commit `feat(health-check): skill instructions and Thai report`.
