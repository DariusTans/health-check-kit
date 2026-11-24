# Kit Pro (3,300 THB): AI Test Runner, open-source build research

Researched on 2026-11-24. Scope: how to combine existing open source into the 5-step flow:
(1) AI writes Thai test cases from the code and routes → (2) the customer edits them in plain Thai → (3) an AI agent runs them in a real browser against STAGING → (4) a report with screenshots → (5) passing runs become deterministic Playwright scripts that re-run without an LLM.

Out of scope here, because other researchers cover them: security scanners, deploy and maintenance, the wider skill ecosystem.

Confidence key: **[V]** I checked it against a primary source (repo, official docs, or the GitHub API on 2026-11-24). **[S]** it comes from secondary sources only. **[I]** it is my own inference or estimate.

---

## 0. TL;DR

- **Playwright now covers almost the whole flow by itself.** In 1.56 (Oct 2025) Playwright added **Test Agents**: planner, generator and healer. `npx playwright init-agents --loop=claude` writes Claude Code subagents into `.claude/agents/`, plus a `playwright-test` MCP server. The pieces map onto the flow like this [V]:
  - The planner explores the app and writes a **Markdown test plan to `specs/`**. That is steps 1 and 2.
  - The generator drives the live browser and **writes `tests/*.spec.ts`**. That is steps 3 and 5.
  - The healer repairs failing specs.
  - The HTML report and trace viewer are built in. That is step 4.
  - Current Playwright is **1.65**, with MCP and `playwright-cli` bundled since 1.62 [V].
- **Fastest path: mostly glue code.** Build Claude Code skills that wrap Playwright Test Agents and Playwright MCP/CLI. The only parts you write yourself are:
  - Thai prompt templates and a Thai test-case format (Markdown).
  - A staging guard.
  - Supabase test-user seeding.
  - Payment test-mode checks.
  - A Thai "summary" page on top of the Playwright HTML report.
- **The customer pays nothing extra for the LLM.** It runs inside their own Claude Code plan. Re-runs cost **0 LLM tokens**, because they are plain `npx playwright test`, and they fit easily in GitHub Actions' free allowance.
- **Effort estimate [I]:** about **6–9 working days** for a sellable v1 on Next.js + Supabase, and about **3–4 more days** to harden it with Omise/Stripe flows, a CI template and a Thai report theme.
- **Avoid as the core:**
  - Stagehand, browser-use, workflow-use, Midscene and Skyvern do not export plain Playwright code. Several are AGPL, or need non-Claude vision models.
  - Shortest, auto-playwright, LaVague, ZeroStep, Magnitude and Octomind are stale, abandoned or discontinued.

---

## 1. Comparison table

Activity is the GitHub API `pushed_at` on 2026-11-24 unless noted. "Exports Playwright" means it produces **plain `@playwright/test` code you can run with no vendor runtime and no LLM**.

| Tool | Repo | License | Stars / activity (2026-11-24) | Exports plain Playwright? | NL test file format | Screenshots / trace / report | Thai | Claude Code fit | LLM cost per run |
|---|---|---|---|---|---|---|---|---|---|
| **Playwright Test Agents** (planner/generator/healer) | github.com/microsoft/playwright | Apache-2.0 [V] | 100.9k★, pushed today; v1.65 [V] | **Yes.** The generator writes `tests/*.spec.ts` [V] | **Markdown plans in `specs/`**: title, overview, numbered scenarios with Steps and Expected Results [V] | Full Playwright: screenshots, video, trace viewer, HTML report [V] | Plan text is whatever Claude writes, so Thai works if you prompt for it [I]. Locators such as `getByRole(name:'เข้าสู่ระบบ')` handle Thai UI text [I] | **Native.** `init-agents --loop=claude` writes the `.claude/agents/*` files [V] | Agentic plan and generate only. Re-runs cost $0 |
| **Playwright MCP** | github.com/microsoft/playwright-mcp | Apache-2.0 [V] | 40.1k★, pushed 2026-11-18 [V] | **Yes.** `--codegen typescript` is the default: each tool call returns the equivalent Playwright code [V] | none (free prompt) | `browser_take_screenshot`, `browser_start/stop_tracing`, video tools, `--save-session`, `--output-dir` [V]. `--caps=testing` adds `browser_verify_*` and `browser_generate_locator` [V] | Same as above | `claude mcp add playwright npx @playwright/mcp@latest` [V]. Also bundled as `npx playwright mcp` since 1.62 [V] | Accessibility snapshot per step. Token-heavy (see §6) |
| **Playwright CLI** (`@playwright/cli`) | github.com/microsoft/playwright-cli | Apache-2.0 [V] | 15.4k★, pushed 2026-11-18 [V] | **Yes.** `recording-start/stop` prints the actions as Playwright code; also `generate-locator` [V] | none | `screenshot`, `tracing-start/stop`, `video-start` with chapters [V] | Same | `playwright-cli install --skills` installs Claude Code skills [V]. Microsoft says it is "more token-efficient" than MCP [V] | Lower than MCP (no tool schemas, no forced snapshots) [V, vendor claim] |
| Playwright codegen / trace viewer / HTML reporter | (core) | Apache-2.0 | core | codegen records by hand → TS | n/a | HTML report: timeline, run list, step filter, `show-report x.zip` (1.60), `onlyFailures` (1.65) [V] | Test titles can be Thai (UTF-8) [I] | Used by all of the above | 0 |
| **Claude in Chrome** (`claude --chrome`) | closed (Anthropic extension) | proprietary | active; needs extension ≥1.0.36 [V] | **No** code export. It can record GIFs and save screenshots [V] | none | GIF recording, screenshots to disk, console reading [V] | Excellent (Claude) | Built in, but needs **Pro/Max/Team/Enterprise login**. Not available with API keys or `setup-token`, not on WSL, visible browser only, no CI [V] | Comes out of the customer's Claude plan |
| Anthropic API `browser_toolset_20260801` / computer use | API | proprietary | current [V] | No | none | screenshots | Excellent | Would need a custom harness. Not glue | about 6.6k tokens of toolset overhead per request, plus screenshots [V] |
| **Midscene.js** (ByteDance) | github.com/web-infra-dev/midscene | MIT [V] | 15.7k★, pushed today [V] | **No.** It runs inside Playwright through `PlaywrightAgent` and a fixture, but steps remain `aiAct` / `aiAssert` calls [V] | **YAML** (Midscene Test, beta) and Gherkin (`Given`/`When` → aiAct, `Then` → aiAssert). Only one Scenario per input, no Outline or tables [V] | Best visual HTML replay report. Also step reports, `summary.json`, Markdown results (v1.15) [V] | Docs don't say whether non-English Gherkin works [V]. It probably does, since step text goes to the LLM [I] | Has "Midscene Skills" [V]. **Claude is not in its model list** (Qwen, Doubao, Gemini, GPT, UI-TARS…) [V], so you need a second vendor key | Cache (`.cache.yaml`: plans and XPaths) cuts calls, but `aiAssert` and `aiQuery` are **never cached** [V] |
| **Stagehand v3** (Browserbase) | github.com/browserbase/stagehand | MIT [V] | 26.1k★, pushed today [V] | **No.** It has an action cache (`cacheDir`, portable, committable) that replays without inference [V]. v3 **no longer depends on Playwright** [S] | none (TS code with `act("...")`) | basic | Fine (LLM-agnostic) | Hosted MCP needs a Browserbase key [V]. Usable locally [V] | Low after cache warm-up |
| **browser-use** | github.com/browser-use/browser-use | MIT [V] | 121.9k★, pushed today [V] | **No.** The agent writes Python against raw CDP [V]. "Deterministic rerun" is a **Cloud** feature [S] | none | screenshots, GIF | Fine | Python. Has a `browser-use skill install` skill [V] | Per step. `result.cost_usd` reports it [V] |
| workflow-use (browser-use) | github.com/browser-use/workflow-use | **AGPL-3.0** [V] | 4.3k★, pushed today; README says "very early development" [V] | No. Its own JSON workflow, replayed without AI [V] | `*.workflow.json` | — | — | Poor | 0 on replay |
| **Skyvern** | github.com/Skyvern-AI/skyvern | **AGPL-3.0** [V] | 23.5k★, pushed today [V] | Partly. "Code caching" generates code from a successful run and replays it without an LLM, falling back to AI [V]. Output is Skyvern-SDK code, not plain `@playwright/test` [S/I] | Workflow blocks (UI/YAML) | yes | Fine | Heavy (Python server, Postgres or Docker). AGPL is a problem in a paid kit | 2.7x cheaper on cached runs (vendor claim) [S] |
| Shortest (antiwork) | github.com/antiwork/shortest | MIT [V] | 5.7k★; **last push 2026-08-06**, no releases [V] | No | NL strings in `.test.ts` (`shortest("Login …")`) [V] | basic | — | Uses the Anthropic API directly [V] | Per run, Claude |
| auto-playwright | github.com/lucgagan/auto-playwright | MIT | 846★; **last push 2025-07-08 → abandoned** [V] | No (`auto()` at runtime) | — | — | — | — | Per run |
| ZeroStep | npm `@zerostep/playwright` 0.1.5 | — | **GitHub repo returns 404** [V]. Treat as dead | No | — | — | — | — | Per run (SaaS) |
| LaVague | github.com/lavague-ai/LaVague | Apache-2.0 | 6.4k★; **last push 2025-01-21 → abandoned** [V] | No | — | — | — | — | — |
| Magnitude | github.com/magnitudedev/browser-agent (renamed) | Apache-2.0 [V] | Last commit **2026-02-08** [V]. `magnitudedev/magnitude` is now a **local LLM inference engine**, i.e. the team pivoted [V] → **at risk / abandoned** | No. Its "deterministic caching" was still "in progress" [V] | TS `agent.act/check` | — | — | — | Vision LLM per step |
| Bug0 / passmark | github.com/bug0inc/passmark | **FSL-1.1** (converts to Apache later) [S] | new | No. Caches steps in Redis and runs inside Playwright [S] | `runSteps()` NL | Playwright HTML report plus an AI summary [S] | — | — | Needs Gemini and Claude [S] |
| QA Wolf | github.com/qawolf/qawolf | Apache-2.0 [V] | 3.5k★. It is now only a CLI that runs flows from the paid platform [V] | Platform only | — | — | — | — | SaaS |
| Octomind | (SaaS) | partial OSS | **Reported discontinued May 2026** (a competitor's page, unconfirmed) [S] | Was exportable | — | — | — | — | — |
| Checksum.ai | (SaaS) | proprietary | active [S] | Yes, real Playwright in your repo, but needs its runtime CLI and API key for the AI parts [S] | NL | — | — | — | Paid |
| lackeyjb/playwright-skill | github.com/lackeyjb/playwright-skill | MIT [V] | 3.3k★, pushed 2026-11-01 [V] | It writes and runs ad-hoc Playwright scripts [V] | none | screenshots [V] | — | A Claude Code skill and plugin [V]. **A good reference for skill packaging** | per session |

**Conclusion:** only the Microsoft Playwright stack (Test Agents, MCP and CLI) both runs a real browser agentically *and* emits plain `@playwright/test` code. It is also Apache-2.0, very active, and has first-class Claude Code integration. Everything else either locks you into its own runtime, needs a non-Claude vision model, or is AGPL or dead.

---

## 2. Playwright details that matter (verified)

**Release notes** (playwright.dev/docs/release-notes, no dates on the page):

| Version | What it added |
|---|---|
| 1.56 | Test Agents; `page.consoleMessages()`, `page.pageErrors()`, `page.requests()` |
| 1.57 | Chrome for Testing; HTML report Speedboard; webServer `wait` |
| 1.58 | Timeline for merged reports; trace-viewer code search |
| 1.59 | `page.screencast` (action annotations, chapters); `browser.bind()` exposes a test browser to playwright-cli and MCP; `npx playwright trace` CLI for agents; `retain-on-failure-and-retries`; `page.ariaSnapshot()` |
| 1.60 | `show-report` accepts `.zip`; `toMatchAriaSnapshot` |
| 1.62 | **MCP and CLI bundled** (`npx playwright mcp`, `npx playwright cli`); HTML report `mergeFiles`; WebP screenshots |
| 1.63 | Aria and screen snapshots in the trace; perfetto reporter; duration waterfall |
| 1.64 | WebMCP; video `fps`; `page.getByRef()` |
| 1.65 | Bun runner; `onlyFailures` option and a `failures` reporter |

**Test Agents** (playwright.dev/docs/test-agents):
- Loops: `vscode`, `claude`, `codex`, `opencode`.
- Inputs: a request, a **seed test** (`tests/seed.spec.ts`, which sets up fixtures and login), and an optional PRD.
- Plan format: `# <App> – <Area> Test Plan` → `## Test Scenarios` → `### 1. …` with `**Seed:**` → `#### 1.1 …` with numbered **Steps** and **Expected Results**.
- The generator checks selectors live and writes specs whose comments mirror the plan steps.
- The healer replays a failing test, finds an equivalent element, and patches the spec, or skips it if the feature is actually broken.
- Re-run `init-agents` after every Playwright upgrade.
- Reported but unconfirmed [S]: `--loop=claude` may **overwrite an existing root `.mcp.json`** with only the `playwright-test` entry. **Back it up, or have the skill merge it.**

**Playwright MCP flags that matter:**

| Flag / tool | Use |
|---|---|
| `--allowed-origins` / `--blocked-origins` | Origin allow and block lists. The docs say these are **not a security boundary and don't affect redirects** [V] |
| `--isolated`, `--storage-state` | Load a logged-in test user |
| `--secrets <dotenv>` | Masks values in tool output so the test password never reaches the LLM context [V] |
| `--init-script` | Inject a page script before the app's own scripts |
| `--test-id-attribute` | Choose the test-id attribute |
| `--codegen typescript` | Default; returns Playwright code per tool call |
| `--output-dir` | Where auto-named screenshots and files go |
| `--caps=testing` | Adds `browser_verify_text_visible`, `browser_verify_element_visible`, `browser_verify_value` and `browser_generate_locator`. Assertions become explicit and exportable |

---

## 3. Recommended architecture (glue-code path)

```
/kitpro-testgen   (skill 1)  reads app/ routes (Next.js app router: app/**/page.tsx, route.ts, middleware),
                             Supabase schema/RLS, forms → writes tests-th/*.md  (Thai plan, Playwright-planner-compatible headings)
   ↓ customer edits Thai markdown (plain language)
/kitpro-run       (skill 2)  staging guard → seed test users (Supabase admin API) → for each case:
                             Playwright Test Agents "generator" (or Playwright MCP --caps=testing) drives the real browser,
                             screenshots per step, writes tests/generated/<case>.spec.ts on pass
   ↓
/kitpro-report    (skill 3)  npx playwright test (now deterministic) → HTML report + trace + Thai summary.md/html
                             (pass/fail per Thai case, screenshot gallery, "what to fix" in Thai)
/kitpro-heal      (skill 4)  Playwright healer on failing specs; ask before changing expected results
CI template                   .github/workflows/e2e.yml runs specs on push/nightly — 0 LLM tokens
```

Why this works:
1. **Step 1 (Thai test generation)** is a Claude Code skill prompt plus the planner. Claude reads the routes from code, which beats crawling alone. The skill tells the planner: "write the plan in Thai, but keep the English heading markers." Then the generator and healer can still parse it. Keep the headings `#### 1.1`, `**Steps:**`, `**Expected Results:**` (or Thai equivalents defined in the skill), and keep the Thai content beneath them [I].
2. **Step 3 (agentic run)** uses the Playwright Test Agents generator through the `playwright-test` MCP. Claude runs inside the customer's own Claude Code. The browser is Playwright Chromium, headless or headed, so it can also run in CI with an API key.
   - Claude in Chrome is **not** the right executor: it needs a visible browser and a claude.ai login, can't run in CI, and has no code export. Keep it only as an optional "watch it click" demo mode.
3. **Step 5 (deterministic scripts)** comes for free: the generator's output *is* `@playwright/test`. Cases that fail become a list of "AI couldn't complete" or "bug found" entries, not specs.
4. **Step 4 (report)**: use the Playwright HTML report with `screenshot: 'on'`, `trace: 'retain-on-failure'` and `video: 'retain-on-failure'`, plus a small Thai summary page built from the JSON reporter output. You don't need Allure for v1. Allure 3 is Apache-2.0 [V], but it adds a dependency, and its docs only offer English and Spanish UI [V].
   - **Sharing**: zip the `playwright-report/` folder (`show-report` opens zips since 1.60). Or publish it to GitHub Pages, or to a static host another researcher picks.

**Optional add-on:** Midscene, only if a customer's UI is canvas or image-heavy and DOM locators fail. It needs a Qwen/Doubao/Gemini key, so it is not the default.

---

## 4. Thai plain-language test case format (customer-editable)

Keep it compatible with the Playwright planner. Example `tests-th/01-login.md`:

```markdown
# แอปจองคิว – ทดสอบการเข้าสู่ระบบ

**Seed:** `tests/seed.spec.ts`
**เว็บที่ทดสอบ:** staging เท่านั้น (ห้าม production)

#### 1.1 ผู้ใช้เข้าสู่ระบบด้วยอีเมลและรหัสผ่านที่ถูกต้อง
**ขั้นตอน (Steps):**
1. เปิดหน้า /login
2. กรอกอีเมลของ "ผู้ใช้ทดสอบ A"
3. กรอกรหัสผ่านของ "ผู้ใช้ทดสอบ A"
4. กดปุ่ม "เข้าสู่ระบบ"

**ผลที่คาดหวัง (Expected Results):**
- ไปที่หน้า /dashboard
- เห็นข้อความ "ยินดีต้อนรับ"

#### 1.2 รหัสผ่านผิดต้องแสดงข้อความเตือน
...
```

Rules for the skill prompt:
- Refer to test users by alias ("ผู้ใช้ทดสอบ A"), never by their real values. The run skill maps aliases to the seeded accounts and passes them through `--secrets`.
- One behaviour per case.
- Write Expected Results as observable facts: URL, visible text, toast.
- Copy UI labels *exactly* from the code. Claude can grep JSX for Thai strings.

Midscene's Gherkin is a reference for the "Given/When/Then" style. It is less friendly than numbered Thai steps for non-experts [I].

Thai-specific gotchas:
- **Tofu boxes in CI screenshots.** Linux CI images ship Latin fonts only. Install `fonts-thai-tlwg` (and `fonts-noto-color-emoji`), and `await page.evaluate(() => document.fonts.ready)` before screenshots [S].
- `getByText` with Thai can mis-match because of zero-width or combining marks. Prefer `getByRole` and `getByTestId`, and have skill 1 suggest adding `data-testid` to key buttons [I].
- Set `locale: 'th-TH'` and `timezoneId: 'Asia/Bangkok'` in the Playwright config so dates and currency (฿) render the way users see them [I].

---

## 5. Safety patterns (staging only, test mode only)

Use layered guards. No single one is enough, because Playwright MCP's `--allowed-origins` is explicitly *not* a security boundary [V].

1. **Config guard (hard stop)** in `playwright.config.ts` / `globalSetup` [I]:
   - `BASE_URL` must come from `.env.staging`.
   - Abort if the hostname is not in `KITPRO_ALLOWED_HOSTS` (for example `*.vercel.app` previews, `staging.`, `localhost`), or matches `KITPRO_PROD_HOSTS`.
   - Abort if `NEXT_PUBLIC_SUPABASE_URL`'s project ref equals the prod ref.
   - Abort if any payment key lacks a test prefix: Stripe `sk_test_`/`pk_test_`; Omise `skey_test_`/`pkey_test_` [I, the prefix convention is well known]; 2C2P must point at `sandbox-pgw.2c2p.com`, not `pgw.2c2p.com` [V].
2. **MCP layer:** run Playwright MCP with `--allowed-origins "<staging origin>;<supabase staging>;<payment sandbox origins>"` and `--blocked-origins "<prod origin>"`, plus `--isolated`.
3. **Claude Code hook:** add a PreToolUse hook matching `mcp__playwright__browser_navigate` / `mcp__playwright-test__*`. It denies any URL whose host is not allowlisted. This also catches redirects the agent tries to follow by hand [I]. Ship it in the skill's settings snippet, and explain it to the customer. Don't silently change their settings.
4. **Test data:** create users with the **Supabase admin API** (`auth.admin.createUser({ email_confirm: true })`) from a Node script using the *staging* service-role key, then save `storageState` for Playwright [S]. Avoid raw `INSERT INTO auth.users` in `seed.sql`, which is fragile and skips identities [S]. Never seed prod.
   - Use an email convention such as `kitpro+<case>@<customer-domain>` and tear the data down after the run.
5. **Payments:**
   - **Stripe:** test keys and card 4242 4242 4242 4242.
   - **Omise:** test card 4242 4242 4242 4242 or 4111 1111 1111 1111 [V]. Failure-simulation cards need a 3DS-enabled test account from Omise support [V]. **PromptPay test charges must be marked Successful/Failed by hand in the Omise dashboard (Actions menu)** [V], so the agent can't finish PromptPay unaided. Either mark the case "manual step" or call the test-mode API from the test.
   - **2C2P:** sandbox host, Visa 4111111111111111 with OTP 123456 (from an older doc page; check the current table) [S].
6. **Secrets:** Playwright MCP `--secrets` masks test passwords in what the LLM sees [V]. Keep `.env.staging` out of git.

---

## 6. Cost

**LLM, agentic phase (steps 1–3)** [I, estimates]:
- **Where the tokens go.** A Playwright MCP step returns an accessibility snapshot, typically 2–15k tokens on a Next.js page. A 10-step case with re-reasoning is about 100–300k input tokens cumulative (mostly cache reads) and 5–15k output.
- **Per case.** Current API prices [V]: Sonnet 5 / 5.5 cost $2 per million input tokens and $10 per million output. Cache hits cost $0.20/MTok (Sonnet 5) or $0.10/MTok (Sonnet 5.5). Haiku 5.5 costs $0.10/$0.50 under 100k tokens. That puts Sonnet at roughly **$0.05–0.40 per case**, about 2–14 THB at around 35 THB/USD (assumed rate). A 20-case suite is about 1–8 USD for generation.
- **Who pays.** Inside Claude Code on a Pro/Max plan, this comes out of the customer's subscription limits rather than per-token billing. Big suites can hit those limits, so batch roughly 5–10 cases per session.
- **Token savers.** `playwright-cli` instead of MCP (Microsoft's own claim is that it is more token-efficient) [V]; Playwright 1.59+ `ariaSnapshot` depth/mode [V].

**Deterministic re-runs (step 5):**
- **LLM cost: 0.**
- **GitHub Actions** [V]:
  - Public repos: free.
  - Private repos: now a dollar allowance, $12/mo on Free and $18/mo on Pro, which is about 2,000 or 3,000 Linux 2-core minutes at $0.006/min.
  - A 20-spec suite runs in about 2–5 min including browser install. Hundreds of runs a month fit in the free allowance.
- **Healer:** runs only when a spec breaks, so the cost is occasional.

---

## 7. Fastest build plan and effort [I]

| # | Work item | Reuse | Days |
|---|---|---|---|
| 1 | Skill pack scaffold (4 skills + `/kitpro-setup`): installs `@playwright/test`, runs `init-agents --loop=claude` (backs up `.mcp.json`), adds MCP config with `--caps=testing`, `--isolated`, origin lists and `--secrets` | Playwright Test Agents, playwright-mcp; lackeyjb/playwright-skill as a packaging reference | 1 |
| 2 | Route and form extractor prompt for Next.js app router + Supabase (reads `app/**/page.tsx`, server actions, `middleware.ts`, RLS policies) → Thai plan in the planner format | Claude itself; planner agent | 1–1.5 |
| 3 | Staging guard (globalSetup + PreToolUse hook + key-prefix checks) | — | 1 |
| 4 | Supabase test-user seeding and teardown script → `storageState`; `seed.spec.ts` template | supabase-js admin API | 0.5–1 |
| 5 | Run skill: loop cases → generator → collect specs, screenshots, pass/fail JSON; "bug vs. agent failure" triage in Thai | generator / healer agents, MCP verify tools | 1.5–2 |
| 6 | Thai report: Playwright HTML report + JSON reporter → `summary-th.html` (gallery, per-case status, fix hints); zip for sharing | Playwright reporters | 1 |
| 7 | CI template (GitHub Actions, Thai fonts, `--with-deps`, artifact upload) | Playwright docs | 0.5 |
| 8 | Payment recipes: Stripe test card; Omise card + PromptPay manual mark; 2C2P sandbox | vendor docs | 1–1.5 |
| 9 | Dogfood on 2–3 sample Next.js + Supabase apps; Thai docs and video for customers | — | 1–2 |

**Total: about 8–11 days for a solid v1.** An MVP of items 1–6, demo-able, is about 6 days. Lovable and Cursor customers still work: the specs and CI are tool-agnostic. Only the skills are Claude Code specific, and the Playwright agents also support the `vscode`, `codex` and `opencode` loops [V].

**Risks:**
- Playwright agent definitions change with each release. Pin the Playwright version in the kit and re-run `init-agents` on upgrades [V].
- Generated specs can be flaky on Supabase auth redirects and email OTP. Prefer `storageState` login and avoid email flows.
- The PromptPay/Omise QR step cannot be fully automated in test mode [V].
- Vision-only UIs (canvas) are a weak spot for DOM-based agents. The fallback is Midscene, which needs an extra model key.

---

## 8. Sources

- Playwright release notes: https://playwright.dev/docs/release-notes
- Playwright Test Agents: https://playwright.dev/docs/test-agents
- Playwright MCP repo and README: https://github.com/microsoft/playwright-mcp (the flags table read from raw README.md)
- Playwright CLI: https://github.com/microsoft/playwright-cli
- `init-agents --loop=claude` files and the `.mcp.json` overwrite report: https://dev.classmethod.jp/en/articles/claude-code-playwright-test-agents/ , https://www.issoh.co.jp/md/tech/19781 [S]
- Claude Code + Chrome: https://code.claude.com/docs/en/chrome
- Anthropic pricing (models, browser and computer toolset overhead): https://platform.claude.com/docs/en/about-claude/pricing
- Midscene: https://github.com/web-infra-dev/midscene , https://midscenejs.com/caching , https://midscenejs.com/model-strategy , https://midscenejs.com/advanced/bdd-style-scripts-with-gherkin , https://midscenejs.com/test-runner-overview
- Stagehand: https://github.com/browserbase/stagehand , https://docs.stagehand.dev/v3/best-practices/caching , https://www.browserbase.com/changelog/stagehand-v3
- browser-use: https://github.com/browser-use/browser-use ; workflow-use: https://github.com/browser-use/workflow-use ; Cloud deterministic rerun: https://docs.browser-use.com/cloud/agent/cache-script.md
- Skyvern: https://github.com/Skyvern-AI/skyvern , https://skyvern.com/docs/developers/features/code-caching
- Shortest: https://github.com/antiwork/shortest ; auto-playwright: https://github.com/lucgagan/auto-playwright ; LaVague: https://github.com/lavague-ai/LaVague ; ZeroStep: https://www.npmjs.com/package/@zerostep/playwright
- Magnitude: https://raw.githubusercontent.com/magnitudedev/browser-agent/main/README.md , https://github.com/magnitudedev/browser-agent/commits/main , https://github.com/magnitudedev/magnitude
- Bug0/passmark: https://raw.githubusercontent.com/bug0inc/passmark/main/README.md ; QA Wolf CLI: https://github.com/qawolf/qawolf ; Octomind discontinued (competitor claim): https://www.testmuai.com/octomind-alternative/ ; Checksum: https://unpkg.com/@checksum-ai/runtime@4.12.0/README.md
- playwright-skill: https://github.com/lackeyjb/playwright-skill
- Allure 3: https://allurereport.org/docs/v3/
- GitHub Actions billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions
- Omise testing: https://docs.omise.co/api-testing , https://docs.omise.co/promptpay ; 2C2P sandbox: https://developer.2c2p.com/docs/sandbox-setup , https://developer.2c2p.com/v3.2.6/docs/sandbox
- Supabase test users: https://getautonoma.com/blog/how-to-test-supabase-auth , https://github.com/orgs/supabase/discussions/9251 [S]
- Thai fonts in CI: https://dev.to/zoetaka38/why-your-playwright-screenshots-show-for-japanese-chinese-korean-text-and-the-3-line-15pj , https://blueprints.launchpad.net/ubuntu/bionic/+package/fonts-thai-tlwg [S]
- Repo metadata (stars, license, pushed_at, archived): GitHub REST API, queried 2026-11-24.
