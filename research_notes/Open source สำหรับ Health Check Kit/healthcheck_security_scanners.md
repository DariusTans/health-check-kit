# Health Check Kit: open-source scanners for Security, Deploy Readiness, Code Quality and Scale

Research date: 2026-11-24. Scope: tools that a free Claude Code skill can call on a customer's Next.js + Supabase, Lovable, or Cursor (React/Vite) repo to produce a red/yellow/green report with a "production readiness X/100" score.
Stars and dates come from the GitHub API and the repos.ecosyste.ms API, pulled on 2026-11-24. "Pushed" means the last push to the default branch.

---

## 0. Summary

- **Secrets: use Betterleaks or Gitleaks, both MIT, plus our own JWT-role check.** Betterleaks v1.10.1 is the Gitleaks creator's MIT successor. It is the only permissive scanner with built-in Supabase rules: `sb_secret_` (new secret keys), `sbp_` (management tokens) and a composite project-URL rule. Gitleaks 8.30.1 has OpenAI and Anthropic rules but only a generic `jwt` rule. **No scanner checks the decoded JWT `role` claim**, so no tool reliably flags a legacy `service_role` JWT as a service-role key. The skill has to decode JWTs itself and check `role == "service_role"`. It also has to check whether the key sits in a `NEXT_PUBLIC_*` or `VITE_*` variable, in a `"use client"` file, or in the built bundle (`.next/static`, `dist/`). TruffleHog is AGPL-3.0, so only call it as an external binary and never bundle it.
- **SAST: use the Opengrep engine (LGPL-2.1) with rules we write ourselves.** The Semgrep engine is also LGPL, but the Semgrep Registry rules (`p/nextjs`, `p/react`, the `semgrep/semgrep-rules` repo) are under the **Semgrep Rules License v1.0**. That license covers "internal business purposes" only and allows no distribution and no "as a service" use. **Bundling those rules into a paid Kit is not allowed.** The repo `opengrep/opengrep-rules` is **archived**. Trail of Bits rules are AGPL. The practical path is to write about 20–40 MIT-licensed rules for the Next.js and Supabase stack ourselves, borrowing ideas from MIT projects such as ubon and ship-safe.
- **Dependencies: use OSV-Scanner v2 (Apache-2.0)**, a single Go binary with JSON/SARIF output and an offline database. Fall back to `npm audit --json` (already installed, no setup). Trivy and Grype are Apache-2.0 and fine, but they are heavier, and **Trivy's release pipeline was compromised in March 2026** (CVE-2026-33634). Pin versions and checksums if Trivy is used at all.
- **Supabase: wrap the official `supabase db advisors` command.** It runs Supabase's own **splinter** linter, PostgreSQL license, and is the same check as the Security/Performance Advisor in Studio. If there is no local stack or linked project, use a static fallback: parse `supabase/migrations/*.sql` for tables that never get `ENABLE ROW LEVEL SECURITY` or that grant `anon` access with `USING (true)`.
- **Vibe-coded scanners:** most are new projects with single-digit stars. **ship-safe** (MIT, 869★) and **ubon** (MIT, 49★) are the only ones worth borrowing from. Do not take a dependency on any of them for v0. Copy their ideas, not their code paths.
- **Licensing hazards** (do not bundle or modify-and-ship): TruffleHog (AGPL-3.0), Trail of Bits Semgrep rules (AGPL-3.0), Semgrep Registry rules (Semgrep Rules License), Bearer (Elastic License 2.0, no hosted/managed service), hadolint and shellcheck (GPL-3.0; calling the binary is fine, embedding is not), njsscan (LGPL-3.0, wraps Semgrep).

---

## 1. Secret scanning

| Tool | Repo | License | Stars / activity | Latest release | Supabase / OpenAI / Anthropic coverage | Output | Footprint | Skill fit |
|---|---|---|---|---|---|---|---|---|
| **Betterleaks** | https://github.com/betterleaks/betterleaks | **MIT** (©2026 Zachary Rice) | 3.1k★, pushed 2026-11-20 | v1.10.1 (v2 pre-release in progress) | **Has** `supabase-project-api-key` (`sb_secret_…`), `supabase-management-token` (`sbp_…`), `supabase-project-url` (composite); `openai-api-key`; `anthropic-api-key`, `anthropic-admin-api-key`, Anthropic OAuth tokens; generic `jwt`. Live validation is **opt-in** (`-v/--validate`); keep it off in a free scan. | JSON, SARIF, CSV, JUnit (Gitleaks-compatible flags) | Single Go binary, Homebrew, dnf, Docker `ghcr.io/betterleaks/betterleaks` | ★★★★★ Drop-in for Gitleaks; reads `.gitleaks.toml`. Best default. |
| **Gitleaks** | https://github.com/gitleaks/gitleaks | **MIT** | 31.3k★, pushed 2026-10-28 | v8.30.1 (2026-03-21) | `openai-api-key`, `anthropic-api-key`, `anthropic-admin-api-key`, generic `jwt` / `jwt-base64`, `generic-api-key`. **No Supabase-specific rule** (checked `config/gitleaks.toml`). The original author left; releases have slowed. | JSON, SARIF, CSV, JUnit, template | Single Go binary, Docker | ★★★★ Most familiar. Add a custom TOML for `sb_secret_`, `sbp_` and service_role. |
| **TruffleHog** | https://github.com/trufflesecurity/trufflehog | **AGPL-3.0** ⚠️ | 29.6k★, pushed daily | v3.100.1 (2026-11-23) | 800+ detectors with live verification. Has `supabasetoken` (`sbp_[a-z0-9]{40}`), `openai`, `anthropic`. No service_role JWT detector found. | JSON / JSONL | Single Go binary, Docker | ★★★ External CLI only. AGPL makes vendoring or modifying it a licensing risk for the paid tiers. Verification calls third-party APIs; disable with `--no-verification`. |
| **detect-secrets** (Yelp) | https://github.com/Yelp/detect-secrets | Apache-2.0 | 4.7k★, pushed 2026-04 | v1.5.0 (**2024-05**, stale) | Entropy and keyword plugins; no Supabase or Anthropic plugin | JSON baseline | pip (Python) | ★★ Effectively unmaintained for releases. Skip. |
| **secretlint** | https://github.com/secretlint/secretlint | MIT | 1.5k★, pushed 2026-11-22 | active | Pluggable rule presets (AWS, GCP, Slack, npm, OpenAI…); no Supabase preset found | JSON, SARIF formatter | `npx secretlint` (Node, no binary) | ★★★ Good Node-only fallback when we can't download a binary. |
| GitGuardian ggshield | (proprietary SaaS API) | MIT CLI, but needs an account / API key | — | — | Has a dedicated "Supabase service role JWT" detector | JSON | pip | ✗ Needs a paid or free account. Not offline. |

**Recommended Supabase key logic** (custom code inside the skill, about 50 lines):
1. Find JWT-shaped strings (`eyJ…\.eyJ…\.…`), base64url-decode the middle part, and read `role` and `ref`.
   - `role:"service_role"` in any committed file → 🔴 critical.
   - `role:"anon"` → fine (it is public by design), but it raises the priority of the RLS checks.
2. Find `sb_secret_…` (new format) or `sbp_…` → 🔴. `sb_publishable_…` → OK.
3. Find environment-variable names that start with a **client-exposed prefix** and contain secret-ish words, for example `NEXT_PUBLIC_.*(SERVICE_ROLE|SECRET|OPENAI|ANTHROPIC|STRIPE_SECRET|PRIVATE)` and `VITE_.*(…)`. Next.js inlines every `NEXT_PUBLIC_*` variable into the client bundle, and Vite does the same for `VITE_*`.
4. If a build exists, grep `.next/static/**` and `dist/assets/**` for the same patterns. This catches Lovable-style bundle leaks; Escape.tech found anon JWTs plus open PostgREST APIs in Lovable bundles.
5. Run `git log` history through Betterleaks (`betterleaks git .`). Keys deleted from HEAD still count as leaked.

Sources: [gitleaks.toml](https://github.com/gitleaks/gitleaks/blob/master/config/gitleaks.toml), [betterleaks.toml](https://github.com/betterleaks/betterleaks/blob/main/config/betterleaks.toml), [Betterleaks launch (Help Net Security, 2026-03-19)](https://www.helpnetsecurity.com/2026/03/19/betterleaks-open-source-secrets-scanner/), [Aikido: Betterleaks as Gitleaks successor](https://www.aikido.dev/blog/betterleaks-gitleaks-successor), [TruffleHog supabasetoken detector](https://github.com/trufflesecurity/trufflehog/tree/main/pkg/detectors/supabasetoken), [GitGuardian Supabase service-role JWT detector](https://docs.gitguardian.com/secrets-detection/secrets-detection-engine/detectors/specifics/supabase_service_role_jwt).

---

## 2. SAST (code patterns)

| Tool | Repo | License | Activity | Latest | Next.js / React / Supabase rules | Output | Footprint | Skill fit / notes |
|---|---|---|---|---|---|---|---|---|
| **Opengrep** | https://github.com/opengrep/opengrep | **LGPL-2.1** (engine) | 3.4k★, pushed 2026-11-24 | **v2.0.0 (2026-11-13)** | No bundled rules. `opengrep/opengrep-rules` is **ARCHIVED** (last push 2025-11). Runs Semgrep-syntax YAML rules. Cross-file taint in the free engine. | JSON, SARIF | Cosign-signed self-contained binaries (Linux/macOS/Windows; the Windows build ships DLLs alongside the exe). Install scripts. Also has an agent skill: `npx skills add opengrep/skills`. | ★★★★★ Engine of choice. Calling an LGPL binary from our skill creates no copyleft obligation on our code. Ship **our own** MIT rules. |
| **Semgrep CE** | https://github.com/semgrep/semgrep | LGPL-2.1 (engine) | 17.9k★ | v1.186.0 (2026-11-18) | Registry has `p/nextjs`, `p/react`, `p/typescript`, `p/secrets`, but under the **Semgrep Rules License v1.0** ⚠️ | JSON, SARIF, etc. | pip / Homebrew / Docker (Python wrapper plus OCaml core; heavier than Opengrep) | ★★★ Fine if the *customer* runs `semgrep --config p/nextjs` for their own internal use. **Do not vendor, copy or redistribute those rules in the Kit, and do not run them as a service for clients.** Inter-file analysis is paid-only (Semgrep Code). |
| semgrep/semgrep-rules | https://github.com/semgrep/semgrep-rules | Semgrep Rules License v1.0 | 1.3k★ | — | Many JS/TS/React rules | — | — | ⚠️ "use the rules only for your own internal business purposes… does not allow you to distribute the rules, or to make them available to others as a service." [license](https://semgrep.dev/legal/rules-license) |
| trailofbits/semgrep-rules | https://github.com/trailofbits/semgrep-rules | **AGPL-3.0** ⚠️ | 537★, pushed 2026-05 | — | Few JS rules | — | — | ✗ Do not bundle. |
| **eslint-plugin-security** | https://github.com/eslint-community/eslint-plugin-security | Apache-2.0 | 2.4k★ | v4.2.1 (2026-10-30) | Generic Node rules: `detect-eval-with-expression`, `detect-non-literal-fs-filename`, `detect-object-injection` (noisy), `detect-child-process`, unsafe regex… Nothing Next.js- or Supabase-specific. | ESLint JSON / SARIF via `@microsoft/eslint-formatter-sarif` | npm (requires an ESLint flat config) | ★★ Noisy on frontend code. Optional. |
| **Bearer CLI** | https://github.com/Bearer/bearer | **Elastic License 2.0** ⚠️ (GitHub shows NOASSERTION) | 2.8k★ | v2.1.3 (2026-10-28) | JS/TS rules, including privacy/PII dataflow (useful for PDPA). OWASP Top 10 mapping. | JSON, SARIF, HTML | Single binary, Docker | ★★★ The customer can run it locally. ELv2 forbids providing it "as a hosted or managed service". Running it on the customer's machine is OK; **don't run it on our servers for clients** and don't bundle a modified copy. |
| njsscan | https://github.com/ajinabraham/njsscan | LGPL-3.0 | 461★, pushed 2026-10 | — | Node/Express patterns (via semgrep + libsast) | JSON, SARIF | pip | ★★ Express-centric. Skip. |
| **ubon** | https://github.com/luisfer/ubon | **MIT** | 49★, pushed 2026-09-26 | v3.2.x (npm) | **Next.js-specific:** Server Actions without auth, `'use client'` importing server actions, Edge routes calling Node-only APIs, client env leaks (Next/Vite), hardcoded LLM keys in client bundles, Supabase RLS checks, insecure cookies, CORS, redirects, streaming endpoints without a rate limit, hallucinated imports, OSV dependency advisories | JSON, NDJSON, SARIF 2.1.0, MCP | `npx ubon@latest check` (Node ≥20) | ★★★★ Closest to our scope. MIT, so we can borrow its rule ideas. Small community; don't hard-depend on it. |
| **ship-safe** | https://github.com/asamassekou10/ship-safe | **MIT** | **869★**, pushed 2026-10-17 | v9.x–10.x (README is inconsistent) | Its SupabaseRLSAgent checks for a service_role key in client code, tables without RLS, and anon-key inserts. Also covers secrets plus git history, supply chain (typosquats, install scripts), and CORS/CSP config. Has a `vibe-check` command that gives an emoji grade and a numeric score with a letter grade. | JSON (`schemaVersion: 1`), SARIF | `npx ship-safe` (**Node ≥22.13**); `--no-ai` for a fully local scan | ★★★★ Most mature "vibe app" scanner, and its scoring idea is similar to ours. Watch the Node 22 requirement, the LLM features (keep `--no-ai`), and the `/share` feature that publishes public URLs (never use it). Good benchmark for our own scorer. |
| GuardVibe | https://github.com/goklab/guardvibe | Apache-2.0 | 6★ | v3.8x | Claims 684 rules: Next.js App Router (Server Actions, CSP, CVE-2025-29927 version check), Supabase RLS / service_role, Clerk, Prisma | Markdown, JSON, SARIF | `npx guardvibe` / MCP | ★★ Very low adoption and self-reported numbers. Use only as a rule-idea reference. |
| vibe-hardening | https://github.com/vibe-hardening/cli | MIT | 5★, pushed 2026-05-08 | v0.4.0 "preview" | 74 rules, including missing Next.js API middleware auth, Supabase tables without RLS, service_role in client components; OSV lookup; hallucinated packages | JSON, Markdown, HTML, SVG badge (no SARIF) | `npx vibe-hardening scan` | ★★ Possibly stalled (no push since May). Reference only. |
| Kelp | https://github.com/Mic52M/kelp (the MayurK-cmd fork has 0★) | MIT | 0★ | — | Secrets, Supabase RLS from schema, edge functions with `verify_jwt=false` (live probe), CORS | JSON | `npx @kelp-security/cli` | ✗ No traction. Its edge-function probe idea is interesting for the paid tier. |
| vibecheck (ArisRhiannon), vibe-shield (gomzkov), vibesec, vibescan-cli, vibeAuditor (PyPI wrapper around Semgrep/CodeQL/OSV/Trivy/gitleaks) | various | mostly MIT | ≤5★ | 2026 | — | — | — | ✗ Hobby-grade. Ignore, except **vibeAuditor's "next-supabase profile wrapping existing scanners"**, which validates our architecture. |

**Custom rule set to write for v0** (Opengrep YAML, MIT, about 25 rules):
- `createClient(…SERVICE_ROLE…)` in any file with `"use client"`, under `src/components`, `app/**/page.tsx` (non-server), or in a Vite `src/**` app. In Vite/Lovable apps everything in `src/` ships to the browser.
- `process.env.NEXT_PUBLIC_*SECRET*` or `import.meta.env.VITE_*SECRET*`.
- A Server Action (`"use server"`) or a Route Handler (`app/api/**/route.ts`) that never calls `auth.getUser()` / `getSession()` / `auth()` before a DB write.
- `supabase.auth.getSession()` used for authorization on the server. Supabase docs recommend `getUser()` / `getClaims()` because `getSession()` trusts the cookie.
- `dangerouslySetInnerHTML` with non-literal content; `eval` / `new Function`.
- `.rpc(` or `.from(...).select('*')` with no `.range()` / `.limit()` (scale, see §6).
- `fetch(` to OpenAI/Anthropic from client code (AI category, shared with the other researcher).
- `middleware.ts` used as the only auth gate. CVE-2025-29927 showed that middleware can be bypassed, and the Next.js docs say not to rely on Proxy/middleware or layout checks alone.
- Permissive CORS (`Access-Control-Allow-Origin: *` together with credentials).

Sources: [Semgrep Rules License](https://semgrep.dev/legal/rules-license), [Semgrep vs Opengrep FAQ](https://semgrep.dev/docs/faq/comparisons/opengrep), [Codacy migrating to Opengrep (2026-02)](https://docs.codacy.com/release-notes/cloud/cloud-2026-02-migrating-semgrep/), [Bearer LICENSE (ELv2)](https://github.com/Bearer/bearer/blob/main/LICENSE.txt), [ship-safe README](https://github.com/asamassekou10/ship-safe), [ubon](https://github.com/luisfer/ubon), [GuardVibe](https://github.com/goklab/guardvibe), [vibe-hardening](https://github.com/vibe-hardening/cli), [vibeAuditor](https://pypi.org/project/vibeauditor/).

---

## 3. Dependency vulnerabilities (SCA)

| Tool | Repo | License | Activity | Latest | Output | Offline | Footprint | Fit |
|---|---|---|---|---|---|---|---|---|
| **OSV-Scanner v2** | https://github.com/google/osv-scanner | Apache-2.0 | 11.6k★ | v2.7.1 (2026-11-09) | `--format json \| sarif \| markdown \| table \| html \| cyclonedx \| spdx` | **Yes**: `--offline-vulnerabilities --download-offline-databases`, then `--offline` | Single Go binary | ★★★★★ Default choice. Reads `package-lock.json`, `pnpm-lock.yaml`, `yarn.lock` and `bun.lock`. Has guided remediation (`osv-scanner fix`) for npm, useful for the paid Kit. |
| **npm audit** | (built into npm) | Artistic-2.0 (npm) | — | — | `npm audit --json` | No (calls the registry API) | Zero install | ★★★★ Zero-friction fallback. Needs a lockfile. Use `pnpm audit --json` / `yarn npm audit --json` for other package managers. |
| **Trivy** | https://github.com/aquasecurity/trivy | Apache-2.0 | 39.7k★ | v0.76.2 (2026-11-05) | JSON, SARIF, CycloneDX, table | Yes (offline DB) | Single binary, but the DB download is about 500 MB+ | ★★★ Overkill for a JS repo. It also does IaC, Dockerfile and misconfiguration scanning, which is nice for Kit Pro. ⚠️ **March 2026 supply-chain compromise**: malicious v0.69.4 binary, `trivy-action` tags rewritten, malicious Docker Hub images v0.69.5/0.69.6 (CVE-2026-33634 / GHSA-69fq-xp46-6x23). If used, pin by checksum/SHA. |
| **Grype** | https://github.com/anchore/grype | Apache-2.0 | 13.3k★ | v0.122.1 (2026-11-18) | JSON, SARIF, CycloneDX, table | Yes (DB) | Single binary (pair with Syft for SBOMs) | ★★★ Fine alternative; no advantage over OSV-Scanner for npm. |

**Must-flag framework CVEs**: version checks against `package.json` / lockfile, with a 🔴 label in Thai.
- **CVE-2025-55182 "React2Shell"**: unauthenticated RCE in React Server Components. Affects Next.js 15.0.0–16.0.6 on the App Router. Fixed in 15.0.5 / 15.1.9 / 15.2.6 / 15.3.6 / 15.4.8 / 15.5.7 / 16.0.7. The Next.js tracker CVE-2025-66478 was rejected as a duplicate. ([Next.js advisory](https://nextjs.org/blog/CVE-2025-66478), [Vercel bulletin](https://vercel.com/react2shell))
- **CVE-2025-29927**: Next.js middleware authorization bypass via the `x-middleware-subrequest` header. Fixed in 12.3.5 / 13.5.9 / 14.2.25 / 15.2.3.
OSV-Scanner will catch both. Hard-code them as a separate "headline" check so the Thai report can explain them in plain language.

Sources: [OSV-Scanner offline mode](https://google.github.io/osv-scanner/usage/offline-mode/), [Trivy advisory GHSA-69fq-xp46-6x23](https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23), [Aqua blog](https://www.aquasec.com/blog/trivy-supply-chain-attack/), [The Hacker News, 2026-03](https://thehackernews.com/2026/03/trivy-security-scanner-github-actions.html).

---

## 4. Supabase-specific checks (RLS and database)

| Tool | Repo / docs | License | What it detects | How to run | Output | Fit |
|---|---|---|---|---|---|---|
| **splinter** (Supabase Postgres linter, the engine behind the Security and Performance Advisors) | https://github.com/supabase/splinter · lint docs https://supabase.github.io/splinter/ | **PostgreSQL License** (permissive; bundling the SQL is OK) | 0001 unindexed foreign keys · 0002 auth.users exposed · 0003 auth RLS InitPlan (`auth.uid()` re-evaluated per row; perf) · 0004 no primary key · 0005 unused index · 0006 multiple permissive policies · 0007 policy exists but RLS disabled · 0008 RLS enabled with no policy · 0009 duplicate index · 0010 security definer view · 0011 function search_path mutable · 0013 **RLS disabled in public** · 0014 extension in public · 0015 RLS references `user_metadata` (user-editable!) · plus others on the Studio side (e.g. materialized_view_in_api, foreign_table_in_api, sensitive columns exposed, insecure queue exposed) | `psql "$DATABASE_URL" -f splinter.sql`. Set `pgrst.db_schemas` first if you expose schemas other than `public`. | Rows: `name, title, level (ERROR/WARN/INFO), facing, categories (SECURITY/PERFORMANCE), description, detail, remediation, metadata(jsonb), cache_key` | ★★★★★ The authoritative check. Map `level` straight to red/yellow. |
| **`supabase db advisors`** (Supabase CLI, MIT, 2.5k★) | https://supabase.com/docs/reference/cli/supabase-db-advisors | MIT | Runs splinter | `supabase db advisors --type all --level info` (local stack by default); `--remote[=ref\|url]` for a linked or remote project (v3 syntax; `--linked` / `--db-url` deprecated and removed in v4); `--fail-on error` for CI | Text (JSON output not documented for this command; verify, or run `splinter.sql` via `supabase db query -o json`) | ★★★★ Best UX if the customer has the CLI and a linked project. Needs the DB password or a login for `--remote`. The local stack needs Docker. |
| **`supabase db lint`** | Supabase CLI | MIT | Runs `plpgsql_check` on user-schema functions (type errors, dead code) inside a rolled-back transaction | `supabase db lint` | JSON / pretty | ★★ Function bugs, not RLS. Code-quality bonus. |
| **Supabase MCP `get_advisors`** | Supabase MCP server | Apache-2.0 | Same advisors via the Management API | MCP tool call from Claude Code | JSON | ★★★★ If the customer already connected the Supabase MCP, this is the zero-config path. Covered by the other researchers. |
| **index_advisor** | https://github.com/supabase/index_advisor | PostgreSQL License | Recommends `CREATE INDEX` for a given query, using hypopg | `select * from index_advisor('select … where col = $1');` (requires `create extension index_advisor` plus hypopg) | Rows: `startup_cost_before/after, total_cost_before/after, index_statements[], errors[]` | ★★★ For Kit Pro / Scale. Run it over the top queries from `pg_stat_statements`. |
| **Static migration RLS check** (custom) | — | ours | Each `CREATE TABLE public.x` in `supabase/migrations/*.sql` must have a matching `ALTER TABLE … ENABLE ROW LEVEL SECURITY`. Flag `CREATE POLICY … USING (true)` / `WITH CHECK (true)` for the `anon` or `public` role, `GRANT … TO anon`, `SECURITY DEFINER` functions without `SET search_path`, and storage buckets created with `public = true`. | grep / SQL parse | ours | ★★★★★ **Works offline with no database credentials.** Lovable/Bolt projects usually commit `supabase/migrations`. This is the v0 core check. |
| supabase-pentest-skills (yoanbernabeu) | https://github.com/yoanbernabeu/supabase-pentest-skills | unclear ("other"; check) | Claude skills that extract anon/service keys from bundles, enumerate tables via PostgREST, and test RLS with anon | Claude Code skill | Markdown | ★★★ Reference for an *active* "can anon read your tables?" check (Kit Pro). Live probing of a production URL should need explicit opt-in. |
| squawk (Postgres migration linter) | https://github.com/sbdchd/squawk | Apache-2.0 | Unsafe migrations: adding NOT NULL without a default, `CREATE INDEX` without `CONCURRENTLY`, table-locking ALTERs, `varchar` limits… | `squawk supabase/migrations/*.sql` (single binary or `npx squawk-cli`) | JSON, GitHub-style output | ★★★ Deploy-readiness / Scale item. Cheap to add. |

**Background research on the Lovable / vibe-coded leaks** (useful for report copy and for prioritizing checks):
- **CVE-2025-48757** (CVSS 9.3, CWE-863): missing or insufficient RLS in Lovable-generated Supabase projects. More than 170 apps exposed. Found by Matt Palmer. Lovable disputes it, saying RLS configuration is the customer's responsibility. ([NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-48757), [Superblocks write-up](https://www.superblocks.com/blog/lovable-vulnerabilities))
- **Escape.tech (2025)**: scanned 5,600+ vibe-coded apps and found 2,000+ vulnerabilities, 400+ exposed secrets and 175 PII exposures. The anon JWT in the Lovable bundle plus PostgREST was the key path. ([methodology](https://escape.tech/blog/methodology-how-we-discovered-vulnerabilities-apps-built-with-vibe-coding/))
- **The Register (2026-02-27)**: a Lovable-hosted app with basic flaws exposed 18k users. ([link](https://www.theregister.com/2026/02/27/lovable_app_vulnerabilities))
- **Wiz**: common security risks in vibe-coded apps. ([link](https://www.wiz.io/blog/common-security-risks-in-vibe-coded-apps))
- Takeaway for scoring: **an open RLS table (splinter 0013/0007/0008) or a service_role key in client code = automatic 🔴 and a score cap.** The anon key alone is not a finding.

---

## 5. Deploy readiness

| Check | Tool | License | Notes |
|---|---|---|---|
| `.env*` committed / not in `.gitignore` | custom (`git ls-files \| grep -E '^\.env'`) + Betterleaks | — | Next.js checklist: "Ensure your `.env.*` files are added to `.gitignore` and only public variables are prefixed with `NEXT_PUBLIC_`." |
| `.env.example` present and keys consistent with code usage | custom (diff `process.env.X` / `import.meta.env.X` usages vs `.env.example`); **dotenv-linter** for syntax | dotenv-linter MIT (2.1k★, last push 2026-02, slowing) | dotenv-linter catches duplicate keys, bad quoting and ordering. Not essential. |
| Env separation (dev vs prod Supabase project) | custom: look for ≥2 distinct `*.supabase.co` refs across `.env.*`, or hard-coded `https://xxxx.supabase.co` in source | — | Hard-coded project URL/key in `src/integrations/supabase/client.ts` is a **Lovable default**. Yellow, not red (the anon key is public), but it means there's no environment separation. |
| Typed env validation | detect `@t3-oss/env-nextjs`, `zod` env schema, `envalid` | — | Bonus points. |
| Build reproducibility | custom: lockfile present and single package manager (not both `package-lock.json` and `bun.lockb`), `engines.node` or `.nvmrc` set, `next build` / `vite build` + `tsc --noEmit` pass | — | Running `next build` is the strongest single signal. It takes about 1–3 minutes, so make it optional ("deep mode"). |
| Security headers (static) | custom: parse `next.config.*` `headers()`, `middleware.ts` / `proxy.ts` CSP, `vercel.json` / `netlify.toml` / `_headers` | — | Look for CSP, HSTS, X-Frame-Options / `frame-ancestors`, X-Content-Type-Options, Referrer-Policy, Permissions-Policy. Next.js recommends CSP ([guide](https://nextjs.org/docs/app/guides/content-security-policy)). |
| Security headers / HTTPS (live URL, optional) | **MDN HTTP Observatory** `npx @mdn/mdn-http-observatory <host>` | **MPL-2.0** (file-level copyleft; calling it is fine) | 149★, active. JSON output with grade and score. Scans from the local machine. The old `observatory-cli` / http-observatory is **deprecated**. Alternative: **drHEADer** (MIT, 111★, last push 2025-01; stale). |
| Outdated front-end libs on a live site | is-website-vulnerable (Apache-2.0, 2k★) | Apache-2.0 | Needs Chrome/Lighthouse. Optional. |
| CI workflows safety | **zizmor** (MIT, 7.1k★) / **actionlint** (MIT, 4.4k★) | MIT | If `.github/workflows` exists: unpinned actions, `pull_request_target` injection, secrets in logs. Relevant after the Trivy incident. Kit Pro. |
| Dockerfile lint | hadolint | **GPL-3.0** ⚠️ | External binary only. Rarely relevant for Vercel/Lovable apps. |
| Error pages | custom: `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx` exist | — | Straight from the Next.js production checklist. |

---

## 6. Code quality and scale risk (from code)

| Tool | Repo | License | Stars / activity | Detects | Output | Footprint | Fit |
|---|---|---|---|---|---|---|---|
| **React Doctor** | https://github.com/millionco/react-doctor | MIT (per README; GitHub metadata says "other", check the LICENSE file) | **15.2k★**, pushed 2026-11-17 | Deterministic checks for state/effects misuse, performance, architecture, security, a11y, maintainability. Next.js, Vite, Astro, TanStack, RN, Expo. Ships its own agent skill (`npx react-doctor@latest install`). | Console (JSON/score not documented) | `npx react-doctor@latest` (telemetry on by default; use `--no-telemetry`) | ★★★★ Strong fit for a "Bugs / code quality" section. Always pass `--no-telemetry`. |
| **knip** | https://github.com/webpro-nl/knip | ISC | 12.7k★, active | Unused files, exports and dependencies, plus unlisted dependencies (often hallucinated imports) | JSON reporter | `npx knip --reporter json` | ★★★★ Very cheap signal for AI-generated cruft. |
| **oxlint** (oxc) | https://github.com/oxc-project/oxc | MIT | 23.5k★ | 500+ ESLint-compatible rules (react, react-hooks, nextjs, jsx-a11y, import), very fast, no config needed | JSON, SARIF (check), GitHub | `npx oxlint@latest` (prebuilt binary) | ★★★★★ Zero-config lint where the project's own ESLint setup is missing or broken (common in Lovable exports). |
| Biome | https://github.com/biomejs/biome | Apache-2.0 / MIT | 26.2k★ | Lint + format | JSON, SARIF(?) | `npx @biomejs/biome lint` | ★★★ Alternative to oxlint. |
| `tsc --noEmit` | TypeScript | Apache-2.0 | — | Type errors (AI code often has `// @ts-ignore` or `any` everywhere) | text | already in project | ★★★★ Also count `any`, `@ts-ignore` and `eslint-disable`. |
| jscpd | https://github.com/kucherenko/jscpd | MIT | 6.6k★ | Copy-paste duplication % | JSON | `npx jscpd` | ★★★ The duplication ratio is a good "maintainability" number. |
| dependency-cruiser | https://github.com/sverweij/dependency-cruiser | MIT | 7.4k★ | Circular deps, client→server import violations (rules configurable) | JSON | `npx depcruise` | ★★★ Can enforce "client component must not import server-only/service-role module". |
| `@next/bundle-analyzer` / `next build` output | Next.js | MIT | — | First-load JS size per route | text | in project | ★★ Scale/perf hint. |

**Scale-risk heuristics. No off-the-shelf OSS tool detects these for supabase-js, so they must be custom rules:**
- **Missing pagination**: `supabase.from('x').select(...)` chains without `.range()`, `.limit()` or `.single()`/`.maybeSingle()` in list views. PostgREST caps responses at the default `max_rows` of 1000, so the app breaks silently past 1,000 rows. → 🟡
- **N+1**: `await supabase.from(...)` inside `for` / `.map(async` / `forEach` loops, or inside a component rendered in a list. → 🟡
- **Client-side heavy filtering**: `.select('*')` then `.filter()`/`.sort()` in JS. → 🟡
- **Realtime subscriptions without cleanup** (`.channel(...).subscribe()` without `removeChannel` in the `useEffect` cleanup). → 🟡 (cost + connection limits)
- **Missing indexes**: splinter 0001 (unindexed FKs); static check that columns used in `.eq('col')` / RLS policies `auth.uid() = user_id` have an index in migrations; splinter 0003 (auth RLS InitPlan, so wrap `(select auth.uid())`). index_advisor for deep mode.
- **Migration safety**: squawk.
- Generic ORM N+1 detectors exist for Rails (bullet) and Django (nplusone), **none for supabase-js / PostgREST**. Prisma has no static N+1 linter either (Prisma Optimize is SaaS). Confirmed gap, and a differentiator for the Kit.

---

## 7. Checklists and rubrics to base the 20–25 items on

| Source | URL | License / reuse | Use |
|---|---|---|---|
| **OWASP Top 10:2025** (final, Nov 2025) | https://owasp.org/Top10/2025/ | CC BY-SA 4.0 | A01 Broken Access Control (→ RLS, Server Action auth), A02 Security Misconfiguration (→ headers, CORS, debug), A03 **Software Supply Chain Failures** (new → deps, lockfile, CI pinning), A04 Cryptographic Failures, A05 Injection, A06 Insecure Design, A07 Authentication Failures, A08 Software/Data Integrity, A09 Logging & Alerting, A10 **Mishandling of Exceptional Conditions** (new → error pages / error handling). Category list from search summaries plus own knowledge; verify on owasp.org. OWASP says it is not meant as a compliance checklist. |
| **OWASP ASVS 5.0.0** (released 2025-05-30) | https://github.com/OWASP/ASVS | **CC BY-SA 4.0**: attribute; derivative *text* must be ShareAlike. Map to IDs and write our own Thai wording rather than translating the text verbatim into a paid product. | 17 chapters, about 350 requirements, L1/L2/L3. **Use L1 as the backbone.** New V9 (self-contained tokens) and V10 (OAuth/OIDC) are relevant to Supabase JWTs. |
| **Next.js production checklist** (updated 2026-11-06) | https://nextjs.org/docs/app/guides/production-checklist | docs (MIT site) | Security: taint APIs, auth inside each Server Action (not only Proxy/layout), server-only Data Access Layer, rate limiting, `.env` in `.gitignore` + `NEXT_PUBLIC_` only for public, CSP. Ops: error.tsx/global-error.tsx/not-found, `next build`, Lighthouse, bundle analyzer. Also see [Data Security guide](https://nextjs.org/docs/app/guides/data-security). |
| **Supabase Production Security Checklist** | https://supabase.com/docs/guides/security/production-checklist | docs | RLS on every table; RLS for replicated/Realtime tables (Postgres Changes DELETE not filtered → use Broadcast with Realtime Authorization); SSL enforcement; network restrictions; account MFA / org MFA enforcement; >1 org owner; email confirmations; remove test phone numbers; OTP expiry ≤3600s; custom SMTP; threat review against the OWASP Top 10. |
| **Supabase Production Checklist** (perf/availability/rate limits) | https://supabase.com/docs/guides/deployment/going-into-prod | docs | Backups/PITR (needs compute add-on), indexes, rate limits, abuse prevention (CAPTCHA). Overlaps the Data & Backup category (other researcher). |
| Supabase Shared Responsibility Model | https://supabase.com/docs/guides/deployment/shared-responsibility-model | docs | Good for the Thai explanation of "why Lovable/Supabase doesn't protect you automatically". |

### Proposed checklist for these four categories (items, detection method and severity cap)

Scoring suggestion: each item is worth 0/½/1 times a weight. A **"red-flag cap"** applies: any 🔴 critical item caps the overall score at 49 ("not ready"), so a pretty score can't hide an open database.

**Security (about 45% weight)**
1. S1 No service_role / `sb_secret_` / `sbp_` key in repo or git history: Betterleaks + JWT role decode → 🔴 cap
2. S2 No server secrets under `NEXT_PUBLIC_` / `VITE_` or in the built client bundle: custom → 🔴 cap
3. S3 No AI provider keys (OpenAI/Anthropic/Gemini) in client code or bundle: Betterleaks + custom → 🔴
4. S4 RLS enabled on every `public` table (splinter 0013/0007, or static migration parse) → 🔴 cap
5. S5 No permissive `USING (true)` policies for anon on writable tables; no RLS reliance on `user_metadata` (splinter 0015) → 🔴/🟡
6. S6 Every Server Action / Route Handler that writes checks auth (`getUser`/`getClaims`, not `getSession`): Opengrep custom → 🔴/🟡
7. S7 No known-critical framework CVEs (React2Shell, CVE-2025-29927) → 🔴; other high/critical deps: OSV-Scanner → 🟡
8. S8 `.env*` gitignored and not committed → 🔴 if committed with secrets
9. S9 Dangerous sinks (`dangerouslySetInnerHTML` with dynamic data, `eval`, raw SQL via `rpc` built from strings) → 🟡
10. S10 Security headers / CSP configured (static parse; live Observatory optional) → 🟡
11. S11 Supabase function hygiene: SECURITY DEFINER with search_path (splinter 0010/0011), storage buckets not public unintentionally → 🟡

**Deploy readiness (about 25%)**
12. D1 Lockfile present, single package manager, Node version pinned → 🟡
13. D2 `next build` / `vite build` and `tsc --noEmit` pass (deep mode) → 🔴 if build fails
14. D3 `.env.example` complete versus code usage; no hard-coded Supabase URL/key in source (Lovable default) → 🟡
15. D4 Separate dev/prod Supabase projects (or at least env-driven config) → 🟡
16. D5 Error/404 pages and a global error boundary exist → 🟡
17. D6 DB migrations committed (`supabase/migrations`) and squawk-clean → 🟡
18. D7 (if CI exists) GitHub Actions pinned / zizmor-clean → 🟡

**Code quality (about 15%)**
19. Q1 Lint clean on the critical tier (oxlint: react-hooks rules-of-hooks, nextjs rules) → 🟡
20. Q2 Dead code / unused or unlisted deps (knip); hallucinated imports → 🟡
21. Q3 Type-safety debt (count of `any`, `@ts-ignore`, `eslint-disable`) and React Doctor findings → 🟡

**Scale (about 15%)**
22. C1 List queries paginated (`.range`/`.limit`) → 🟡
23. C2 No DB calls inside loops (N+1) → 🟡
24. C3 Foreign keys and RLS-policy columns indexed (splinter 0001, 0003 InitPlan) → 🟡
25. C4 Realtime subscriptions cleaned up; no `select('*')` on wide tables in hot paths → 🟡

---

## 8. Recommended minimal v0 stack (free Health Check skill)

Design principle: **zero accounts, offline-first, read-only, finishes in under 2 minutes.** Run only binaries and npx packages under permissive licenses. Anything copyleft or source-available stays an external CLI (or is left out of v0). The skill uses Bash to run the tools, normalizes their JSON/SARIF into one findings schema `{id, category, severity, file, line, evidence_redacted, fix_th}`, and has Claude write the Thai report.

| Layer | v0 choice | Why | Fallback |
|---|---|---|---|
| Secrets | **Betterleaks** (MIT): `betterleaks dir . -f json` + `betterleaks git .` (no `-v`) | Native Supabase `sb_secret_`/`sbp_` rules; Gitleaks-compatible | Gitleaks with a custom TOML; or a pure-grep regex pack if no binary can be downloaded |
| Supabase key semantics | **Custom script** (Node, MIT, ours): JWT decode to read `role`, plus the `NEXT_PUBLIC_`/`VITE_` + bundle scan | No tool does this | — |
| RLS / DB | **Static migration parser** (ours) always; plus **`supabase db advisors`** (local) or `psql -f splinter.sql` when a DB URL is available | Works offline on Lovable repos; splinter is authoritative and PostgreSQL-licensed | Supabase MCP `get_advisors` if connected |
| SAST | **Opengrep** (LGPL-2.1 binary) + **our own MIT ruleset** (about 25 Next.js/Supabase rules) | Avoids the Semgrep Rules License; cross-file taint is free | Claude reading the flagged files directly (LLM review) for items Opengrep can't express |
| Dependencies | **OSV-Scanner v2**: `osv-scanner scan source -r . --format json` | Single binary, Apache-2.0, offline DB | `npm audit --json` |
| Code quality | **oxlint** + **knip** (`npx`), `tsc --noEmit` | Zero config, fast, permissive | React Doctor `--no-telemetry` (deep mode) |
| Deploy | Custom file and config checks (env, lockfile, headers, error pages); `squawk` on migrations | Cheap and deterministic | — |
| Live URL (opt-in) | `npx @mdn/mdn-http-observatory <host>` | Headers/HTTPS grade, no account | skip |

**Deferred to the Go-Live Kit / Kit Pro (paid):** TruffleHog verified scans (AGPL, external only), Trivy/IaC, zizmor/actionlint, index_advisor on `pg_stat_statements`, live anon-RLS probe (supabase-pentest-skills style, explicit opt-in), `osv-scanner fix` guided upgrades, Bearer privacy dataflow (ELv2; customer-local only), React Doctor deep scan, `next build` + Lighthouse.

**Licensing rules of thumb for the commercial ladder**
- ✅ Can bundle or modify and ship: MIT / Apache-2.0 / ISC / PostgreSQL. That covers Betterleaks, Gitleaks, OSV-Scanner, Trivy, Grype, splinter.sql, index_advisor, oxlint, knip, jscpd, dependency-cruiser, squawk, zizmor, ubon/ship-safe ideas, and our own rules. Keep their NOTICE/LICENSE files.
- ⚠️ Call as an unmodified external binary only (don't embed or patch): LGPL-2.1 Opengrep/Semgrep engine (dynamic or exec use is fine), MPL-2.0 Observatory (file-level copyleft), GPL-3.0 hadolint/shellcheck, AGPL-3.0 TruffleHog.
- ❌ Do not redistribute: Semgrep Registry rules (Semgrep Rules License v1.0: internal use only, no distribution, no as-a-service use); Trail of Bits rules (AGPL); Bearer (ELv2: never offer as a hosted service). OWASP ASVS/Top 10 text is CC BY-SA. Reference IDs and write original Thai text.
- Supply-chain hygiene for our own skill: pin exact tool versions and verify SHA256 or cosign signatures on download (Opengrep and Betterleaks publish signed artifacts). The Trivy March 2026 compromise shows that security tools are themselves targets. Never auto-enable "validate/verify" network calls that would send a customer's secrets to third-party APIs.

---

## 9. Open questions / to verify before build
- Check whether `supabase db advisors` supports `-o json` (not documented on the CLI reference page). If not, run `splinter.sql` via `supabase db query -o json` or psql `\copy … to stdout with csv header`.
- Confirm the React Doctor LICENSE file (GitHub metadata says "other", README says MIT) and whether it has a JSON output mode.
- Betterleaks v2 is in pre-release. Pin v1.10.x for v0 and re-test on v2 GA.
- Confirm the license of yoanbernabeu/supabase-pentest-skills before borrowing anything.
- Opengrep Windows packaging (exe plus DLLs): test on the target Thai customers' typical Windows + Claude Code setup.
- Measure the false-positive rates of our custom pagination and N+1 rules on 5–10 real Lovable exports before turning them into scored items.
