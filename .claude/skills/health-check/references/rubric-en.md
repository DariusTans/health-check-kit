# Health Check rubric v0.1 (29 items) — English

Levels: 🔴 fail = fix before real customers use it · 🟡 warn = fix before you have many users · 🟢 pass · ⚪ na = does not apply to this app
**Cap** items (#1, #2, #3, #9): if any is 🔴 the total score is capped at 49 · weights live in `scripts/lib/rubric.mjs` · OWASP tags are in each item's `owasp` field in findings.json

## Security

**#1 No critical secrets in code** (script, cap, A04 · LLM02)
- 🔴 service_role JWT, `sb_secret_`, `sbp_`, OpenAI/Anthropic/Gemini key in a file that is not ignored
- Why: anyone who sees the code gets full database access or spends your AI budget
- Fix with: move it to a server-side env var, then **rotate the key immediately** (a leaked key is burned) · Go-Live Kit: fix-it skill

**#2 No server secrets in `NEXT_PUBLIC_`/`VITE_` or bundles** (script, cap, A02 · A04 · LLM02)
- 🔴 a `NEXT_PUBLIC_`/`VITE_` variable named like SECRET/SERVICE_ROLE/API_KEY, or a key found in build output
- Why: variables with these prefixes are embedded in the code sent to the browser
- Fix with: drop the prefix and call it through an API route or Server Action · anon/publishable keys are fine

**#3 RLS on every public table** (script, cap, A01)
- 🔴 a table in the migrations without `enable row level security` · 🟡/review no migration files
- Why: the anon key is public by design; it is only safe with RLS. Without it anyone can read or write that table
- Fix with: `alter table <t> enable row level security;` plus policies on `auth.uid()` · check Security Advisor in Supabase Studio

**#4 Policies are not too open** (script, A01)
- 🔴 a policy lets anon/public `insert/update/delete/all` with `true` · 🟡 a policy relies on `user_metadata`
- Fix with: restrict the role to `authenticated` and compare with `auth.uid()` · use `app_metadata` instead of `user_metadata`

**#5 Code that writes data checks the user** (claude, A01 · A07)
- 🟢 Server Actions/Routes that insert/update/delete call `supabase.auth.getUser()` or `getClaims()` and check the result, or rely on RLS tied to `auth.uid()` through the user's client
- 🟡 uses `getSession()` on the server (can be spoofed) · 🔴 writes with a service_role client without checking the user
- Fix with: `const { data: { user } } = await supabase.auth.getUser(); if (!user) return ...`

**#6 Next.js is not on a critically vulnerable version** (script, A03)
- 🔴 in the React2Shell (CVE-2025-55182) or middleware bypass (CVE-2025-29927) ranges
- Fix with: `npm i next@latest` (or at least the patched release of your line) and test the build

**#7 `.env` files are not committed** (script, A02 · A04)
- 🔴 an env file is committed or not in `.gitignore` · 🟡 `.gitignore` has no `.env*`
- Fix with: add `.env*` and `!.env.example` to `.gitignore` · if it was ever committed, rotate every key in it

**#8 No unsafe HTML/code from strings** (script, A05)
- 🟡 `dangerouslySetInnerHTML` with dynamic data, or `eval`/`new Function`
- Fix with: render as plain text, or sanitize with DOMPurify

## AI

**#9 No LLM key on the client** (script, cap, A04 · LLM02)
- 🔴 `dangerouslyAllowBrowser: true` · an LLM SDK imported in a `'use client'` file · `NEXT_PUBLIC_OPENAI...`
- Why: anyone can copy a key from DevTools, and the bill is yours
- Fix with: move AI calls to an API route or Server Action and have the page call that

**#10 AI routes have auth and rate limits** (claude, A01 · LLM10)
- 🟢 routes that call AI check the user and limit requests (e.g. `@upstash/ratelimit` or a DB counter)
- 🟡 only one of the two · 🔴 neither (anyone can call it without limit)
- Fix with: `getUser()` + a per-user/IP rate limit

**#11 AI output is not rendered as raw HTML** (script, A05 · LLM05)
- 🔴 `rehype-raw` or `dangerouslySetInnerHTML` in files that use AI
- Fix with: remove `rehype-raw` or add `rehype-sanitize`

**#12 User input is not concatenated into the system prompt** (claude, LLM01)
- 🟡 user text is concatenated into the `system` prompt · tools that write or delete have no allowlist
- 🟢 user text only appears in `role: "user"`
- Fix with: keep system and user separate · limit which tools the AI can call

## Cost

**#13 Max tokens and step limits** (script, LLM10)
- 🟡 LLM call without `max_tokens`/`maxOutputTokens` · an agent with tools but no `maxSteps`/`stopWhen`
- Fix with: set a token ceiling on every AI call

**#14 No LLM calls in unbounded loops** (claude, LLM10)
- 🔴 AI called in a `useEffect` with no deps, or in a loop over data · 🟡 a bounded loop without caching
- Fix with: correct deps · cache results · batch

**#15 Spend caps are set with providers** (claude, LLM10)
- Cannot be verified from code → always 🟡, with how to set it: OpenAI (Project → Limits → Enforce hard limit), Anthropic (Workspace limit), Gemini (Spend cap), Supabase (Spend Cap), Vercel (Spend Management)

## Privacy (Thai PDPA)

**#16 Has a privacy policy page** (script)
- 🔴 no privacy policy page or link found
- Fix with: a `/privacy` page saying what data you collect, why, and who to contact; link it in the footer and on sign-up

**#17 Consent is done right** (claude)
- 🔴 consent checkbox pre-checked (`defaultChecked`) or bundled with accepting the Terms · 🟡 analytics/pixels load in the layout before consent
- 🟢 no analytics and no wrong consent, or a consent banner that loads scripts only after the user accepts
- Fix with: a consent banner (e.g. vanilla-cookieconsent) · a separate checkbox per purpose

**#18 Account deletion and FK cascade** (script)
- 🟡 an FK to `auth.users` without `on delete cascade` · no way for users to delete their account
- Fix with: a server route that calls `auth.admin.deleteUser` · add `on delete cascade`

## Data & Backup

**#19 Automatic backups** (script)
- 🟡 no backup workflow found (on Supabase Pro, note the 7-day daily backups but that restores must be tested)
- Fix with: a daily GitHub Action running `supabase db dump`, stored encrypted · Go-Live Kit: backup tool

## Deploy readiness

**#20 One lockfile and a pinned Node version** (script, A03) — 🟡 · Fix with: delete unused lockfiles · add `"engines": {"node": ">=20"}`
**#21 Has `.env.example` and no hardcoded Supabase** (script, A02) — 🔴 URL or key hardcoded in code (Lovable often does this by default) · 🟡 no `.env.example` · Fix with: `process.env`/`import.meta.env` and separate dev and prod projects
**#22 Error/not-found pages and security headers** (script, A02 · A10) — 🟡 · Fix with: `app/error.tsx` and `app/not-found.tsx` · `headers()` in `next.config`

## Scale & Quality

**#23 List queries are paginated** (script, weight 0) — 🟡 for information, not scored · Supabase returns at most 1,000 rows per request · Fix with: `.range(from, to)`
**#24 Error tracking / monitoring** (script, A09) — 🟡 · Fix with: Sentry (has a free tier) + an uptime monitor · Go-Live Kit: monitoring

## OWASP additions (v0.1)

**#25 No high/critical dependency vulnerabilities** (script via `scan.mjs audit`, A03)
- Always **ask the user before running it**: `npm audit` sends the package names and versions to the npm registry
- 🔴 critical vulnerabilities · 🟡 high · 🟢 no high/critical (moderate/low are listed, not scored)
- User declined / no lockfile / could not run → 🟡 "Could not verify from code — please run npm audit yourself"
- Fix with: `npm audit fix` or update the listed packages, then test the build · enable Dependabot on GitHub

**#26 SQL and filters are not built by string concatenation** (script, A05)
- 🟡 Supabase `.or(\`...${x}\`)`/`.filter(\`...\`)`, `sql.unsafe`, `$queryRawUnsafe`, `sql.raw`, `query(\`select ... ${x}\`)`, or `execute '...' || x` in a migration
- Why: a user can type text that becomes extra conditions or SQL and see or change data they should not
- Fix with: `.eq()/.ilike()` with separate values · parameters (`$1`) · in plpgsql use `format('%I', ...)` or `execute ... using`

**#27 AI agent tools have only the access they need** (claude, LLM06)
- 🟢 tools are read-only, or tools that write/delete/send are scoped to the current user's data (user client + RLS or a user id check) and ask the user to confirm irreversible actions
- 🟡 tools can write/delete without confirmation · 🔴 a tool uses service_role or accepts free-form SQL/URLs/recipient emails from the AI
- Fix with: separate read and write tools · `needsApproval` or a confirm step in the UI · an allowlist of what each tool may do

**#28 System prompts are not shipped to the client** (script, LLM07)
- 🟡 a system prompt in a `'use client'` file or in a `NEXT_PUBLIC_*PROMPT*`/`VITE_*PROMPT*` variable
- Why: anyone can read it in the browser, and prompts often hold internal rules that help people get around them · never put secrets in a prompt
- Fix with: move the prompt into an API route or Server Action

**#29 security definer functions do not bypass RLS** (script, A01 · LLM08)
- 🟡 a public-schema `security definer` function without `set search_path` or without an `auth.uid()` filter (common in RAG/pgvector `match_documents`)
- Why: security definer runs with the owner's rights and skips RLS, so a user may retrieve other users' documents
- Fix with: use `security invoker` if possible · `set search_path = ''` · `where user_id = auth.uid()` · vector tables need RLS like any other table (#3)

## OWASP categories not checked yet
A06 Insecure Design, A08 Software/Data Integrity, LLM03 model Supply Chain, LLM04 Data/Model Poisoning, LLM09 Misinformation — hard to judge from code; say plainly in the report that they were not checked
