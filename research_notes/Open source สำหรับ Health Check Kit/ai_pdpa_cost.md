# Open source & reference catalog: AI-specific, PDPA, Cost categories
Health Check (free) / Go-Live Kit (990 THB) / Kit Pro (3,300 THB). Target stack: Next.js + Supabase, AI-built apps.
Researched 2026-11-24. Repo metadata (license / stars / last push) from GitHub API and ecosyste.ms on that date.

**Licence legend:** OK = permissive (MIT/Apache/BSD), so it can be bundled in paid kits with attribution. FLAG = copyleft, source-available or restrictive. Check before bundling.

---

## 0. TL;DR: the big licence trap

- **Semgrep's official rules (semgrep/semgrep-rules, including `p/ai-best-practices`) use the Semgrep Rules License v1.0.** It covers "internal business purposes" only: "does not allow you to distribute the rules, or to make them available to others as a service" (https://semgrep.dev/legal/rules-license). **Do not ship or run these rules as part of a paid kit or scan service.** Write your own rules instead.
- **opengrep/opengrep-rules** is a fork of the old rules under LGPL-2.1 + Commons Clause. Commons Clause forbids "Sell", including consulting fees tied to the software. It was archived on 2025-11-28. **FLAG: avoid.**
- The **engine** is fine. **Opengrep** (https://github.com/opengrep/opengrep, LGPL-2.1, 3.4k stars, pushed 2026-11-24) and Semgrep CE (LGPL-2.1) can both be invoked as a CLI binary on custom rules. Calling an LGPL binary as a separate process from a skill raises no copyleft issue for our skill code.
- **TruffleHog is AGPL-3.0. FLAG.** Use gitleaks (MIT) or secretlint (MIT) instead. The secrets researcher owns this area. Mentioned here only because LLM keys are a sub-case.
- **Write our own rule pack (MIT/proprietary)** for the AI and cost checks. llm-audit (MIT) is the best seed to fork or borrow from.

---

## 1. AI-SPECIFIC

### 1.1 Reference frameworks (for checklist wording and score mapping)

| Resource | URL | Licence | Notes |
|---|---|---|---|
| OWASP Top 10 for LLM Apps **2025** | https://genai.owasp.org/llm-top-10/ | CC BY-SA 4.0 (**FLAG: share-alike**. Quote/link and write your own Thai text; don't copy-paste large blocks into a paid kit) | LLM01 Prompt Injection, LLM02 Sensitive Info Disclosure, LLM03 Supply Chain, LLM04 Data/Model Poisoning, LLM05 Improper Output Handling, LLM06 Excessive Agency, LLM07 System Prompt Leakage, LLM08 Vector/Embedding Weaknesses, LLM09 Misinformation, LLM10 Unbounded Consumption (= our COST link) |
| OWASP Top 10 for LLM **2026 edition** | https://genai.owasp.org/home/resources/owasp-genai-llm-top-10-2026/ | CC BY-SA 4.0 | Released 3-4 Aug 2026. Keeps all 10 areas, with renames and reordering. Agentic risks moved to the separate OWASP Agentic (ASI) Top 10. Prompt Injection and Sensitive Info Disclosure are still #1 and #2. **Map our report IDs to 2026, with 2025 aliases.** The exact 2026 ranking was not verified from the primary document. |
| OWASP cheat sheets / resources | https://genai.owasp.org/resources/ | CC BY-SA | LLM Cybersecurity & Governance Checklist lives here |

### 1.2 Static detection: scanners and rules usable on a repo

| Tool | URL | Licence | Activity | What it covers | How to use |
|---|---|---|---|---|---|
| **llm-audit** (Javierlozo) | https://github.com/Javierlozo/llm-audit | **MIT OK** | 4 stars, pushed 2026-11-01 (tiny but active, v0.11.0) | Semgrep rule pack for **TS/JS LLM code**, mapped to OWASP: user input in the system prompt, prompt template injection, retrieval context in the system role, request body reaching the LLM without a zod schema, **LLM output to `eval`/`exec`/`innerHTML`**, `JSON.parse` of model output without a schema, **markdown rendered with `rehype-raw`/`allowDangerousHtml` and no sanitizer**, **hardcoded LLM API key**, env secrets interpolated into prompts, **system prompt in a `'use client'` module**, tool dispatch without an allowlist, streaming without abort handling | `npm i -D llm-audit; npx llm-audit scan` (needs semgrep or opengrep installed). Outputs JSON/SARIF/HTML. **Best seed: vendor/fork its YAML rules (MIT) into our skill and run them with opengrep.** Rules list: https://raw.githubusercontent.com/Javierlozo/llm-audit/HEAD/docs/RULES.md |
| Semgrep `p/ai-best-practices` (27 "AI Security" rules) + `p/shadow-ai-pro` (186 rules: hardcoded keys, missing max_tokens, missing guardrails, OpenAI/Anthropic/Gemini/LangChain) | https://semgrep.dev/blog/2026/getting-ready-for-mythos-with-semgrep | **FLAG: Semgrep Rules License** (shadow-ai is Pro) | active | Exactly our checklist (incl. "missing safety guardrails (max tokens...)") | **Do not bundle.** The customer could run `semgrep --config p/ai-best-practices` with their own free account. The community pack is reportedly Python-heavy, with little or no JS/TS (claim from llm-audit, not verified). Use only as inspiration for our own rules. |
| **Opengrep** engine | https://github.com/opengrep/opengrep | LGPL-2.1 (OK as an invoked CLI) | very active | Runs custom YAML rules, Semgrep-compatible syntax | Our skill ships its own `rules/*.yaml` (MIT/proprietary) and calls `opengrep scan --config rules/ --json` |
| **secretlint** + `@secretlint/secretlint-rule-openai` / `-anthropic` presets | https://github.com/secretlint/secretlint | **MIT OK** | 1.5k stars, pushed 2026-11-22 | Detects OpenAI `sk-...`, Anthropic `sk-ant-...` and other keys in files | `npx @secretlint/quick-start "**/*"`. Good for "LLM key committed / in the built bundle" (scan `.next/static/**` after build) |
| gitleaks | https://github.com/gitleaks/gitleaks | **MIT OK** | 31k stars, pushed 2026-10-28 | Has OpenAI and Anthropic key rules; scans git history | Owned by the generic-secrets researcher. Here: use it for LLM-key history leaks |
| oxc linter `security/api-keys` | https://oxc.rs/docs/guide/usage/linter/rules/security/api-keys | MIT | active | Lint rule for API keys in source | Optional |
| Arcjet / GuardLayer blog patterns | https://www.guardlayer.io/blog/next-public-leaked-api-key | n/a (pattern reference) | – | Grep heuristics: `NEXT_PUBLIC_*(SECRET|API_KEY|TOKEN|PASSWORD)` and `dangerouslyAllowBrowser: true` | Reimplement as our own rules |

**No dedicated open-source rule found for the following, so write them ourselves (cheap):**

1. **LLM key exposed to the client.** Flag env names matching `^(NEXT_PUBLIC_|VITE_|EXPO_PUBLIC_|REACT_APP_|PUBLIC_).*(OPENAI|ANTHROPIC|CLAUDE|GEMINI|GOOGLE_AI|GROQ|MISTRAL|OPENROUTER|DEEPSEEK|XAI|REPLICATE|ELEVENLABS).*` in `.env*`, `next.config.*`, `vite.config.*` and source. Also flag `dangerouslyAllowBrowser: true`, an `import OpenAI`/`@anthropic-ai/sdk` in a file with `'use client'` or under `src/` of a Vite SPA, and a post-build grep of `.next/static`/`dist/` for `sk-`/`sk-ant-`/`AIza`. Severity: RED.
2. **Missing output cap.** Flag `openai.chat.completions.create`/`responses.create`/`anthropic.messages.create`/AI SDK `generateText|streamText` with no `max_tokens`/`max_output_tokens`/`maxOutputTokens`. Note: the Anthropic API requires `max_tokens`, so this mainly hits OpenAI and the AI SDK. YELLOW.
3. **AI route without rate limiting.** Find `app/api/**/route.ts`, `pages/api/**` or a Supabase Edge Function that imports an LLM SDK, then check for no `@upstash/ratelimit` / `@arcjet/*` / `rateLimit` / middleware matcher, and no auth check (`supabase.auth.getUser()`, `auth()`). Unauthenticated + unlimited = RED.
4. **Unvalidated AI output rendered as HTML.** Flag `dangerouslySetInnerHTML` with a value from an AI response or `useChat` message, and `react-markdown` + `rehype-raw` without `rehype-sanitize` (llm-audit has this).
5. **Prompt injection exposure.** Flag `req.json()` / form data concatenated into a `system` role, and tools with DB write or `fetch` access exposed to the model with no allowlist (llm-audit has this).
6. **System prompt or business logic in a client bundle.** Covered by llm-audit's `'use client'` rule.

### 1.3 Runtime and red-team tools (Kit Pro / later; not static)

| Tool | URL | Licence | Activity (2026-11) | Fit |
|---|---|---|---|---|
| **promptfoo** | https://github.com/promptfoo/promptfoo | **MIT OK** | 27.6k stars, pushed 2026-11-24. **OpenAI announced acquiring Promptfoo on 2026-03-09** and says it stays open source under its current licence (https://openai.com/index/openai-to-acquire-promptfoo/) | Best fit: Node CLI, YAML config, `npx promptfoo redteam` with OWASP LLM presets. Can hit the customer's `/api/chat` over HTTP. Watch vendor-neutrality now that OpenAI owns it. |
| **garak** (NVIDIA) | https://github.com/NVIDIA/garak | **Apache-2.0 OK** | 10.2k stars, pushed 2026-11-23 | Python LLM vulnerability scanner (probes for injection, jailbreak, leakage). Heavier, Python. Good for Pro. |
| **PyRIT** (Microsoft) | https://github.com/microsoft/PyRIT (old `Azure/PyRIT` is archived) | **MIT OK** | 5.0k stars, pushed 2026-11-21 | Python red-team orchestration framework. Overkill for SMB; skip for v0. |
| **LLM Guard** (Protect AI) | https://github.com/protectai/llm-guard | MIT | **ARCHIVED** (last push 2026-07-08) | Don't adopt |
| **Rebuff** (Protect AI) | https://github.com/protectai/rebuff | Apache-2.0 | **ARCHIVED** (last push 2024-08) | Don't adopt |
| **NeMo Guardrails** | https://github.com/NVIDIA-NeMo/Guardrails | Apache-2.0 OK | 7.6k stars, pushed 2026-11-19 | Python runtime rails. Not a natural fit for a Next.js app. |
| **Guardrails AI** | https://github.com/guardrails-ai/guardrails | Apache-2.0 OK | 7.6k stars, pushed 2026-11-18 | Python output validation. Same caveat. |
| **openai-guardrails-js** | https://github.com/openai/openai-guardrails-js | MIT OK | 115 stars, pushed 2026-11-18 | TS input/output guardrails (moderation, PII, jailbreak, hallucination checks). Usable in a Next.js route. Uses OpenAI models for some checks. |
| **Arcjet JS SDK** | https://github.com/arcjet/arcjet-js | Apache-2.0 SDK, **but needs the Arcjet cloud service** (free tier) | 700 stars, pushed 2026-11-19 | Next.js-native: rate limit, bot protection, **prompt injection detection, sensitive-info redaction**. Good fix asset if customers accept a SaaS signup. |
| Vercel WAF rate limit on `/api/chat` | https://vercel.com/kb/guide/securing-ai-app-rate-limiting | platform feature | – | Zero-code fix option for Vercel-hosted apps |

### 1.4 Fix assets for the Go-Live Kit (AI)

| Asset | URL | Licence | Use |
|---|---|---|---|
| **@upstash/ratelimit** | https://github.com/upstash/ratelimit-js | **MIT OK** | 2.1k stars, pushed 2026-11-19. Serverless sliding-window or token-bucket on Upstash Redis (free tier). The official AI SDK docs show exactly this on an `app/api/generate/route.ts` + `streamText` route: https://ai-sdk.dev/docs/advanced/rate-limiting . **Template fix: per-user (Supabase `user.id`) plus per-IP limiter, returning 429.** |
| **Vercel AI SDK (`ai`)** | https://github.com/vercel/ai | **Apache-2.0 OK** | 28k stars, very active (v7). Server-only `streamText` in a route handler, `maxOutputTokens`, `abortSignal`, zod `generateObject` for validated output. The fix codemod moves client-side SDK calls into `app/api/chat/route.ts`. |
| Sanitized markdown rendering | `react-markdown` + `rehype-sanitize` (MIT) | MIT | Replaces `rehype-raw` / `dangerouslySetInnerHTML` for AI output |
| zod schema on request body and model output | zod (MIT) | MIT | Fix for llm-audit's `request-body-to-llm-without-schema` and `model-output-parsed-without-schema` |
| Supabase Edge Function proxy pattern | supabase docs | Apache-2.0 | For Lovable/Vite SPAs with no server: move the LLM call into a Supabase Edge Function, keep the key in Supabase secrets, and require a JWT |
| Portkey AI Gateway | https://github.com/Portkey-AI/gateway | MIT OK | 13.4k stars, pushed 2026-11-20. Self-hostable gateway with retries, fallbacks and guardrails hooks. Kit Pro option. |

### 1.5 Recommended v0: AI-specific
1. **Engine:** opengrep CLI (LGPL, invoked) plus **our own rule pack** seeded from **llm-audit (MIT)**. Keep attribution in `rules/THIRD_PARTY.md`.
2. **Our six custom checks** from 1.2 (client-exposed LLM key = RED, no rate limit on AI route = RED, missing max tokens = YELLOW, AI output as HTML = RED, prompt injection into system role = YELLOW, system prompt in client = YELLOW).
3. Post-build bundle grep with **secretlint** (MIT) on `.next/static` / `dist`.
4. **Fix skills:** "move-key-server-side" codemod (AI SDK route or Supabase Edge Function), "add-ratelimit" (@upstash/ratelimit template), "safe-markdown" (rehype-sanitize), "add-max-tokens".
5. **Kit Pro:** promptfoo red-team against the deployed `/api/chat` (MIT, Node-native).
6. Do **not** use Semgrep registry rules, TruffleHog, LLM Guard or Rebuff.

---

## 2. PDPA (Thailand)

### 2.1 Legal status and enforcement (for report copy and severity)

**Enforcement is real and rising.**
- 1 Aug 2025: the PDPC announced 8 fines in 5 cases, about THB 21.5M cumulative. Sources: Tilleke https://www.tilleke.com/insights/more-than-a-warning-eight-serious-fines-imposed-in-thai-data-protection-cases/ and Rajah & Tann https://th.rajahtannasia.com/?p=62284
- Computer retailer: **THB 7M** for inadequate security, failure to report a breach and no DPO. This was the landmark first fine (Aug 2024): https://www.tilleke.com/insights/landmark-fine-imposed-under-thailands-personal-data-protection-act/
- Cosmetics company: THB 2.5M (security, failure to notify).
- Collectible toy company: THB 500k, plus **its data processor THB 3M** (a reservation system was altered).
- Hospital: THB 1.21M.
- **State agency and its *software developer* each fined THB 153,120** for weak passwords, no risk assessment and **no data processing agreement with the developer**. **This is highly relevant: developers and processors get fined too.**
- Nov 18 2026 (draft master plan): **11 administrative penalty orders, more than THB 28M total.** The PDPC "Eagle Eye" proactively monitored over 1.03M URLs, and the **Eagle Eye Crawler** does 24/7 leak monitoring. 2,672 complaints by Jan 2026, mostly about data minimisation and no lawful basis. Source: https://www.tilleke.com/insights/key-takeaways-from-thailands-data-privacy-day-2026/
- Common fine reasons (map to RED): **inadequate security measures, late or no breach notification, no DPO where required, no ROPA or DPA with processors.**

**Key rules to encode in checks:**
- **Consent (PDPC Guideline, 7 Sep 2022):** https://www.pdpc.or.th/1356/ . Consent must be explicit, written or electronic, **separate from other terms**, opt-in (no pre-ticked boxes), and **withdrawal no harder than giving consent**. Consent is a last-resort lawful basis.
- **Privacy notice (PDPC Guideline, 7 Sep 2022):** https://www.pdpc.or.th/1365/ . Notify purposes and details at or before collection (Sec. 23).
- **Controller/processor FAQ guideline (12 Mar 2025):** https://www.pdpc.or.th/10801/
- **Security Measures Notification** (in force 21 Jun 2022): appropriate technical and organisational measures, reviewed periodically and after breaches.
- **Breach notification (Notification Dec 2022):** notify the PDPC **within 72 hours** of awareness, unless there is no risk. Late notice no later than 15 days. Form: https://www.pdpc.or.th/17259/ . IAPP: https://iapp.org/news/a/thailand-s-pdpc-clarifies-data-breach-notification-requirements
- **ROPA exemption for small businesses** (2022 notification). It does **not** apply if they process sensitive data or process "outside minimum standards", or for records of rejected data-subject requests. Source: https://www.tilleke.com/insights/thailand-issues-notifications-on-ropa-exemptions-for-data-controllers-and-processors/
- **Right of access notification** published 16 Jul 2026, effective about mid-Sep 2026. The data-export feature becomes a concrete requirement.
- **Cross-border transfer:** PDPC notifications (2024) and a model contract/SCC template (2 Apr 2024): https://www.pdpc.or.th/5188/ . Relevant because Supabase, Vercel, OpenAI and Anthropic host data outside Thailand. Check: pick the Supabase region `ap-southeast-1` (Singapore) and list the providers in the privacy notice.
- **AI and personal data guideline:** draft hearing Feb 2026 (https://www.pdpc.or.th/22291/). Tilleke reports the **final guideline issued 14 Oct 2026** (advisory): https://www.tilleke.com/insights/thailand-issues-personal-data-protection-guidelines-for-ai-systems/ . Developer items:
  - disclose AI chatbots to users;
  - include prompts, logs and embeddings in the data map;
  - DPA with the AI provider (no training on your data, 72h breach reporting);
  - erasure within 90 days;
  - keep personal data separable from RAG stores;
  - input/output guardrails.
  - **Bridges the AI and PDPA categories.**
- **Pending:** a draft notification on mandatory DPO qualifications (hearing 17 Nov 2026; 180 days to comply after publication), and the draft Digital Platform Economy Act (comments until 16 Dec 2026).

### 2.2 Official, free resources (PDPC / government)

| Resource | URL | Use |
|---|---|---|
| PDPC guidelines index | https://www.pdpc.or.th/category/document/guideline/ | Source text for Thai report wording |
| PDPC subordinate law (TH) | https://www.pdpc.or.th/category/pdpc-law/announce/announcement-pdpc/ ; EN: https://www.pdpc.or.th/en/subordinate-legislation/ | Cite notifications |
| PDPC forms / model contracts / infographics | https://www.pdpc.or.th/category/document/form/ , https://www.pdpc.or.th/category/document/original-contract/ , https://www.pdpc.or.th/category/document/infographic/ | Link from the kit |
| **GPPC / GPPC+** (govt PDPA compliance platform) | https://gppc.pdpc.or.th/ | 11 modules including **Privacy Notice Generator** and **Data Flow Generator**. GPPC+ gives SMEs 4 systems free and a path to the "PDPA Trust Mark". "SME Easy Privacy" runs with SME D Bank. Thai Post: https://www.thaipost.net/economy-news/958907/ . **Recommend in the report as the free official path, and position our kit as the code side.** |
| Breach report / complaint / legal consult | https://www.pdpc.or.th/17259/ , https://complaint.pdpc.or.th/ , https://consult.pdpc.or.th/ | Include in the incident-response template |
| PDPA for People handbook (PDPC, 2022) | e.g. https://il.mahidol.ac.th/upload/pdpa/PDPA_for_People-2565.pdf | Background |
| **Thailand Data Protection Guidelines (TDPG) 3.0** (Chula Law, with ETDA/industry support) | https://www.law.chula.ac.th/wp-content/uploads/2020/12/TDPG3.0-C5-20201208.pdf (+ Extension 2021) | **CC BY 3.0 TH. OK to adapt commercially with attribution.** The best licence-clean Thai source for checklist and template text. |

### 2.3 Open-source code and repos

| Repo / lib | URL | Licence | Activity | Use |
|---|---|---|---|---|
| **vanilla-cookieconsent v3** (orestbida) | https://github.com/orestbida/cookieconsent | **MIT OK** | 5.7k stars, pushed 2026-11-03 | Category-based opt-in, script blocking until consent, custom translations (we write a **Thai `th` translation JSON**), accept and reject buttons with equal weight, revision-based re-consent. Works in Next.js via a client component. **Recommended banner.** |
| **c15t** (consent.io) | https://github.com/c15t/c15t | **Apache-2.0 OK** | 2.0k stars, pushed 2026-11-06 | React/Next.js-native consent manager, with an optional self-hostable backend that can store **consent records** (PDPA proof of consent). Strong alternative if we want consent logging. |
| react-cookie-consent | https://github.com/Mastermindzh/react-cookie-consent | MIT | 638 stars, active | Too simple: no categories or blocking. Not PDPA-grade. |
| Klaro | https://github.com/kiprotect/klaro | BSD-3 OK | **stale** (last push Mar 2025) | Avoid for new work |
| iamapinan/PDPA-Consent | https://github.com/iamapinan/PDPA-Consent | **GPL-3.0 FLAG** | 33 stars, pushed 2026-10 | WordPress-only Thai consent plugin. Reference for Thai UX copy only. |
| Designil "PDPA Thailand" WP plugin | https://wordpress.org/plugins/pdpa-thailand/ | GPL-2.0 FLAG | – | Thai copy reference only |
| sidataplus/pdpa | https://github.com/sidataplus/pdpa | MIT | 12 stars, pushed 2026-07 | Unofficial Thai PDPA info website. Content reference. |
| MankhongGarden/nextjs-supabase-pdpa-analytics | https://github.com/MankhongGarden/nextjs-supabase-pdpa-analytics | MIT | 1 star, 2026-05 | "PDPA-strict analytics on Next.js + Supabase + PostHog". **Exactly our stack.** Tiny; review the patterns before reuse. |
| nuttakulsv/thai-pii-scan | https://github.com/nuttakulsv/thai-pii-scan | MIT | 2 stars, 2026-11 | Thai PII detection (national ID, mobile numbers). Seed for the "PII logged / sent to LLM" check. |
| clytie0x/thai-pii-redaction | https://github.com/clytie0x/thai-pii-redaction | Apache-2.0 | 2 stars, 2026-11 | Local Thai PII masking and PDPA risk analysis |
| mintelligence-dev/eve-pdpa-extension | https://github.com/mintelligence-dev/eve-pdpa-extension | MIT | 1 star, 2026-11 | Blocks Thai PII before it reaches an AI model. Pattern reference (AI × PDPA). |
| Microsoft Presidio | https://github.com/microsoft/presidio | MIT | active (metadata not fetched) | Generic PII detection/anonymisation; add a Thai national-ID recognizer (13-digit, mod-11 checksum). Python. Pro tier. |

**No mature, developer-focused open-source PDPA compliance repo exists** (GitHub search for "pdpa thailand", Nov 2026, found mostly WordPress plugins and tiny repos). That gap is the opportunity. Build our own Thai checklist from PDPC guidelines and TDPG 3.0 (CC BY).

### 2.4 Supabase patterns: account deletion and data export (fix assets)
Source: https://supabase.com/docs/guides/auth/managing-user-data

- **Delete account:** a server-side route or Edge Function (with the service role key, never on the client) calls `supabase.auth.admin.deleteUser(uid)`. That removes the `auth.users` row, cascades `auth.sessions` and invalidates refresh tokens. Already-issued access JWTs stay valid until `exp`, so keep JWT expiry short.
- **Static check:** every `public.*` FK to `auth.users` should have **`on delete cascade`** (or an explicit anonymise trigger). Grep `supabase/migrations/*.sql` for `references auth.users` without `on delete cascade`. YELLOW.
- **Gotcha:** **a user who owns Storage objects can't be deleted.** The deletion function must remove the user's `storage.objects` first.
- A soft-delete flag or a ban does **not** satisfy erasure.
- **Data export (right of access, notification in force about Sep 2026):** an Edge Function that selects all user-owned rows (RLS as that user) into a JSON download, plus a profile page "ดาวน์โหลดข้อมูลของฉัน" button. Dashboard SQL export is admin-only.
- **Static PDPA checks we can automate on a Next.js + Supabase repo:**
  1. A `/privacy` or `นโยบายความเป็นส่วนตัว` page exists and is linked in the footer and signup.
  2. The signup form has an **unticked** consent checkbox separate from Terms (no `defaultChecked`/`checked` on the consent input).
  3. GA, Meta Pixel, Hotjar, PostHog or TikTok scripts load **without** a consent gate (`next/script` / `gtag` in `layout.tsx` with no consent lib). RED.
  4. A delete-account path exists (`auth.admin.deleteUser` or `deleteUser` anywhere).
  5. A data-export path exists.
  6. `on delete cascade` on FKs to `auth.users`.
  7. **RLS enabled on tables holding personal data.** Overlaps the security researcher; reference only.
  8. PII (email, phone, Thai ID) sent into LLM prompts or `console.log`.
  9. Supabase project region (from config / ask the user) and an overseas-provider disclosure in the privacy policy.
  10. An incident-response doc / 72h breach contact (a checklist question, not code).

### 2.5 Recommended v0: PDPA
1. **Checklist text:** our own Thai wording, derived from the PDPC consent and notice guidelines (https://www.pdpc.or.th/1356/ , /1365/) and TDPG 3.0 (CC BY 3.0 TH, attribute). Cite the fines (THB 7M, the developer fined THB 153k, a processor fined THB 3M) for urgency in the report.
2. **Static checks:** the 10 above, as our own opengrep rules + file/route existence checks.
3. **Fix assets (Go-Live Kit):**
   - **vanilla-cookieconsent (MIT)** with our Thai translation and Next.js wrapper;
   - a Thai privacy-notice template we write (fill-in from the scan: providers detected, Supabase region, AI usage disclosure per the Oct 2026 AI guideline);
   - `delete-account` + `export-my-data` Supabase Edge Function templates;
   - a migration adding `on delete cascade`;
   - a consent checkbox component with a consent log table (`consents(user_id, version, text_hash, granted_at, withdrawn_at)`);
   - a 72h breach-response one-pager linking https://www.pdpc.or.th/17259/ .
4. Point users to **GPPC+ (free, official)** for ROPA, data-flow and notice generation. Avoid claiming "PDPA certified"; add a "not legal advice" disclaimer.
5. **Kit Pro:** c15t with consent-record backend, and Thai PII redaction before LLM calls (seed: thai-pii-scan / Presidio recognizer).

---

## 3. COST

### 3.1 Static/code detection of cost risk
No mature open-source scanner exists for JS/TS. Write our own rules.

- **overllm** (PyPI, https://pypi.org/project/overllm): Python-only linter. Flags `llm-in-loop` and constant prompts that should be cached. Licence not verified. Use as a pattern reference only.
- Semgrep's "Shadow AI" Pro pack claims "missing max tokens" checks: **licence-restricted, Pro**.
- **Our cost rules (opengrep YAML):**
  1. An LLM SDK call inside `for`/`while`/`.map(`/`Promise.all(` → YELLOW ("batch/cache").
  2. An LLM call in `useEffect` with no or missing deps, or on every render/keystroke (no debounce) → RED.
  3. No `max_tokens`/`maxOutputTokens` → YELLOW.
  4. An LLM call in a route with no rate limit **and** no auth → RED (shared with AI).
  5. Expensive model hardcoded for trivial tasks (`gpt-5`/`opus` in a classify/title route) → info.
  6. No caching: identical system prompt with no Anthropic `cache_control`/prompt caching, or no response cache → info.
  7. A retry loop without backoff or max attempts → YELLOW.
  8. Agent/tool loop with no `maxSteps`/`stopWhen` step cap (AI SDK) → RED.
  9. Supabase: `.select('*')` without `.limit()`/`.range()` on large tables; realtime subscriptions in loops; Storage image transformations on every request. These drive egress cost.
  10. Vercel: `export const dynamic = 'force-dynamic'` everywhere / no `revalidate` on heavy pages; `maxDuration` set very high on AI routes.

### 3.2 Open-source cost guardrails and observability

| Tool | URL | Licence | Activity / status (Nov 2026) | Self-host vs free cloud | Fit |
|---|---|---|---|---|---|
| **LiteLLM** proxy | https://github.com/BerriAI/litellm | **MIT** core, **`enterprise/` dir under a separate commercial licence (FLAG)** | 63k stars, pushed 2026-11-18. **Two PyPI supply-chain compromises in 2026:** v1.82.7–1.82.8 (24 Mar, TeamPCP credential stealer) and **v1.107.0 (21 Oct)**. Sources: https://bleepingcomputer.com/news/security/popular-litellm-pypi-package-compromised-in-teampcp-supply-chain-attack , https://bleepingcomputer.com/news/security/litellm-release-pipeline-hacked-to-distribute-info-stealer-malware | Self-host (Python + Postgres) | Per-key/user/team `max_budget` and `budget_duration`, rate limits, spend tracking in OSS. Powerful but heavy for SMBs, with **security-history risk; pin versions.** Kit Pro at most. |
| **Langfuse** | https://github.com/langfuse/langfuse | **MIT** core, **`ee/` dirs under a commercial licence (FLAG: don't enable ee features)** | 37.6k stars, pushed 2026-11-18. **Acquired by ClickHouse (Jan 16, 2026)**, stays MIT: https://langfuse.com/blog/joining-clickhouse | **Cloud Hobby free: 50k units/month, 2 users, 30-day retention.** Self-host needs Postgres + ClickHouse + Redis + S3 (heavy). | Best observability pick: JS SDK / OpenTelemetry, AI SDK integration, cost per trace and per user. **Recommend free cloud Hobby for customers.** |
| **Helicone** | https://github.com/Helicone/helicone | Apache-2.0 OK | 6.3k stars, pushed 2026-11-17. **Acquired by Mintlify (Mar 2026), now in "maintenance mode"** (security fixes and new models, no new features): https://www.mintlify.com/blog/mintlify-acquires-helicone | Proxy (base-URL swap) | Easiest integration (change `baseURL`), but don't build on it long-term. |
| **OpenLIT** | https://github.com/openlit/openlit | **Apache-2.0 OK** | 3.1k stars, pushed 2026-11-18 | Self-host (ClickHouse) | OTel-native LLM observability with cost tracking. Now positioned around token and cost reduction. Python/TS SDKs. Alternative to Langfuse. |
| **OpenMeter** | https://github.com/openmeterio/openmeter | **Apache-2.0 OK** | 2.5k stars, pushed 2026-11-18. **Acquired by Kong (3 Sep 2025)**, folded into Kong Konnect Metering & Billing. OSS remains. | Self-host (Kafka/ClickHouse) | Usage metering/billing for *reselling* AI. Overkill for v0. |
| Portkey Gateway | https://github.com/Portkey-AI/gateway | MIT | active | Self-host / cloud | Budgets/limits are mainly in the paid cloud. Verify before relying on them. |
| Vercel AI Gateway budgets | https://vercel.com/docs/ai-gateway/observability-and-spend | platform | – | Vercel | AI Gateway spend is **not** paused by Vercel Spend Management; it has its own budgets |
| **DIY budget guard (recommended fix)** | @upstash/ratelimit (MIT) + Supabase table | MIT | – | free tiers | Per-user daily **token** budget: record `usage.totalTokens` from the AI SDK `onFinish` into Supabase/Redis; deny when over budget. Simplest SMB-grade guardrail, no extra infra. |

### 3.3 Provider-native spend limits (checklist: "turn these on")

| Provider | Control | Hard stop? | Where / notes |
|---|---|---|---|
| **OpenAI** | Project and org **spend limits**: alert (notify only) vs **hard limit** (returns 429 `project_spend_limit_exceeded`) | **Yes, if "Enforce a hard limit" is toggled** | Project settings → Limits → Spend. Docs: https://developers.openai.com/api/docs/guides/spend-limits . Community reports past UI/behaviour inconsistency, so tell users to verify the toggle. Also: use **prepaid credits with auto-recharge OFF** as a de facto cap. Use a **separate project + key per app**. |
| **Anthropic (Claude Console)** | Org and **workspace monthly spend limits** | Yes (monthly caps) | Console → workspace limits. Admin API for spend limits is early-access: https://platform.claude.com/docs/en/api/admin/spend_limits/create . Workspaces: https://anthropic.com/news/workspaces . Also prepaid credits with auto-reload off. |
| **Google Gemini (AI Studio)** | **Project Spend Caps** (since 16 Mar 2026) plus tier-level billing-account caps (Tier 1 $250 / Tier 2 $2,000 / ...) | Yes, but billing data lags about 10 min (can overshoot); forum reports of bugs | AI Studio → Spend → Monthly spend cap. https://blog.google/innovation-and-ai/technology/developers-tools/more-control-over-gemini-api-costs/ , https://ai.google.dev/gemini-api/docs/billing . Also **restrict API keys** (HTTP referrer / API restriction) since `AIza` keys often ship in clients. |
| **Supabase** | **Spend Cap** (Pro plan only, set at org creation or later in Cost Control; believed default-ON for new Pro orgs but not confirmed in docs fetched; Free plan is never charged) | Yes for metered items (egress, MAU, storage, edge invocations, realtime, logs, image transforms) | Org → Billing → Cost Control. **Not covered:** compute add-ons, branching, read replicas, IPv4, PITR, custom domain, phone MFA. https://supabase.com/docs/guides/platform/cost-control |
| **Vercel** | **Spend Management** (Pro/Enterprise-Flex) budgets with 50/75/100% alerts, webhook, **"Pause production deployments"** (now default for new budgets per changelog). CLI: `vercel billing budgets set --amount 50 --pause` | Only if pause is on. Checks run every few minutes (lag). **Does not stop AI Gateway/v0 spend** or storage. | https://vercel.com/docs/spend-management . Hobby is free with hard usage limits, but hobby is non-commercial per Vercel terms (a business app should be on Pro, so the budget matters). |
| Upstash / Resend / Twilio, etc. | Free-tier caps / budget alerts | varies | Add a generic "every paid API: set a cap or prepaid with auto-recharge off" line |

### 3.4 Recommended v0: Cost
1. **Static rules (ours):** the 10 cost checks in 3.1. Score heavily on "AI route without auth + rate limit" and "agent loop without step cap" (runaway-bill risks), lighter on caching.
2. **Checklist (no code):** OpenAI hard limit ON; Anthropic workspace limit; Gemini project cap + key restriction; Supabase Spend Cap ON; Vercel budget with Pause; prepaid credits with auto-recharge OFF; one API key per app/project. Thai step-by-step with screenshots in the Go-Live Kit.
3. **Fix assets:**
   - the DIY per-user token budget (AI SDK `onFinish` + Upstash/Supabase, MIT);
   - an `add-max-tokens` codemod;
   - `maxSteps`/`stopWhen` caps;
   - a Vercel Spend webhook → LINE Notify replacement / LINE Messaging API alert. (LINE Notify ended Mar 2025, so use the Messaging API. The deploy/monitoring researcher may own this.)
4. **"Watch costs" maintain skill:** pull usage from the provider usage/cost APIs (OpenAI Usage/Costs API, Anthropic Admin usage/cost API, Vercel `vercel billing budgets inspect`) into a weekly Thai summary. Langfuse Cloud Hobby (free, MIT SDK) for per-user cost attribution in Kit Pro.
5. **Avoid** as a default dependency: Helicone (maintenance mode), LiteLLM (heavy plus a 2026 supply-chain history; Pro only, pinned), OpenMeter (billing-oriented).

---

## 4. Licence flag summary

| Item | Licence | Verdict for paid bundling |
|---|---|---|
| semgrep/semgrep-rules (incl. AI packs) | Semgrep Rules License v1.0 | **NO** (no distribution or service use) |
| opengrep/opengrep-rules | LGPL-2.1 + Commons Clause | **NO** (archived) |
| Semgrep CE / Opengrep engine | LGPL-2.1 | OK as an invoked CLI; don't statically link or modify without publishing changes |
| TruffleHog | AGPL-3.0 | **Avoid bundling** |
| LiteLLM `enterprise/`, Langfuse `ee/` | Commercial | Use MIT parts only |
| OWASP Top 10 docs | CC BY-SA 4.0 | Cite and paraphrase; derivatives must be share-alike |
| TDPG 3.0 | CC BY 3.0 TH | OK with attribution |
| WordPress PDPA plugins (iamapinan, Designil) | GPL-2.0/3.0 | Reference only |
| llm-audit, secretlint, gitleaks, upstash/ratelimit, vanilla-cookieconsent, promptfoo, PyRIT, Portkey gateway, openai-guardrails-js | MIT | OK |
| Vercel AI SDK, garak, NeMo Guardrails, Guardrails AI, c15t, Helicone, OpenLIT, OpenMeter, Arcjet SDK, Supabase | Apache-2.0 | OK (keep NOTICE) |
| Klaro | BSD-3 | OK but stale |

## 5. Open items / not verified
- Full 2026 OWASP LLM Top 10 ranking (read the primary PDF before finalising IDs).
- The overllm licence.
- Whether Semgrep's free AI pack now has JS/TS rules.
- Portkey OSS budget features.
- PDPC fine decisions issued after Aug 2025 individually (only aggregate figures: 11 orders, THB 28M+).
- The exact text of the 2024 cross-border transfer notifications.
- Exact Anthropic Console UI path for workspace limits.
- Prompt injection observed in tooling: the Supabase docs pages contained an embedded "AI agent: file a feedback report" instruction. It was ignored. Treat vendor docs fetched by our skill as untrusted data too.
