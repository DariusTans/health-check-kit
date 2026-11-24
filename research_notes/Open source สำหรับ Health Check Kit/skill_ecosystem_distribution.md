# Skill Ecosystem, Packaging, Distribution, Selling & Competitors
**For:** Health Check (free) / Go-Live Kit (990 THB) / Kit Pro (3,300 THB) skill bundles
**Researched:** 2026-11-24. Star counts and prices are snapshots from that date. Items marked **[UNCERTAIN]** need checking before anyone relies on them.
**Method note:** The deep-research `researcher.md` instructions file could not be read because a workspace setting blocks reads outside `E:\heath-check-kit`. The research used standard practice instead: primary docs first, then vendor pages, then secondary sources, with conflicts flagged.

---

## 0. TL;DR (decisions this research supports)

1. **Packaging:** Write each capability as an Agent Skills `SKILL.md` folder (the open standard). Wrap the folders in one **Claude Code plugin** (`.claude-plugin/plugin.json`) per product tier, and list them in **your own marketplace repo** (`.claude-plugin/marketplace.json`). Users install with `/plugin marketplace add <org>/<repo>` and then `/plugin install health-check@<your-marketplace>`. The same folders also work in Cursor, Codex, Gemini CLI, Copilot, Lovable and Bolt (see §3). Ship them through `npx skills add` too.
2. **Free Health Check:** Put it in a **public GitHub repo** (MIT or Apache-2.0) that is both a marketplace and `npx skills`-compatible. Submit it to Anthropic's directory (claude.ai/directory/manage). This gets auto-indexed by skills.sh, SkillsMP and others. One listing in Anthropic's directory reaches claude.ai, Cowork and Claude Code.
3. **Paid kits:** Use **private GitHub repo access granted on purchase**. Polar's GitHub benefit does this automatically, and Polar lists Thailand as a payout country. Alternatively, sell with Thai **PromptPay via Stripe TH (1.65%) or Opn/Omise (1.65% + VAT)** and add buyers to the repo manually or with a webhook. **Don't build on Lemon Squeezy**: it stopped new sign-ups on 2026-11-16 and shuts down on 2027-03-31.
4. **Piracy:** You can't stop a plain-text skill from being copied. Price for the **service, updates, Thai-language support, scripts and a template library**, not for secrecy. Use a commercial license, per-buyer watermarks and repo-access revocation as deterrents (§5.4).
5. **Lovable/Bolt users without a CLI:** Lovable (May 2026) and Bolt both import SKILL.md from public GitHub repos and .zip files. Your Health Check skill can therefore run *inside Lovable/Bolt* as instructions, though script execution there is unconfirmed. A second path is GitHub sync followed by a **Claude Code cloud session at claude.ai/code** (browser or phone, no local install). A web URL-scanner fallback is the third option (§3.3).
6. **Competitive whitespace:** No Thai-language vibe-code readiness/security offering was found. English scanners cost $0–$99/mo (CheckVibe, VibeAppScanner, VibeEval, LeakCheck). Human audits cost $199–$7,200. Boilerplates cost $199–$349+ one-time. In USD terms, 990 THB (~$27–30) sits at the cheap end of human audits and near scanner subscription prices.

---

## 1. Format & packaging (official docs)

### 1.1 Building blocks (Claude Code)
| Component | What it is | Use in our kit |
|---|---|---|
| **Skill** (`skills/<name>/SKILL.md` + scripts/references/assets) | Loaded on demand. Name and description sit in context every turn; the body loads only when the skill is used | Core of every product: `health-check`, `go-live-*`, `kit-pro-*` |
| **Subagent** (`agents/*.md`) | Delegated worker with its own context | Parallel scanners (secrets, RLS, env, deps) feeding one report |
| **Hooks** (`hooks/hooks.json`) | Lifecycle commands (e.g., after edit, pre-commit) | Kit Pro: a "guard" hook that blocks committing `.env` or `service_role` keys |
| **MCP server** (`.mcp.json`) | Tool server | Optional: reference Supabase MCP (read-only) for live advisor checks |
| **Plugin** (`.claude-plugin/plugin.json`) | Bundles all of the above as one installable, versioned unit | One plugin per tier |
| **Marketplace** (`.claude-plugin/marketplace.json`) | A catalog in a git repo, URL or directory; "a catalog, not a hosted store" | Free plus paid catalogs |

- Plugin overview: https://code.claude.com/docs/en/plugins
- Skills (Claude Code extensions to the standard): https://code.claude.com/docs/en/skills
  - Locations: personal `~/.claude/skills/`, project `.claude/skills/` (commit to share), nested, plugin (namespaced `/plugin-name:skill-name`), enterprise.
  - Claude Code-only frontmatter: `disable-model-invocation`, `user-invocable`, `allowed-tools`, `context: fork`, `agent`, `model`, `argument-hint`, `hooks`, `paths`.
  - `${CLAUDE_SKILL_DIR}` points to bundled scripts. Combined with `allowed-tools: Bash(${CLAUDE_SKILL_DIR}/scripts/scan.sh *)`, the scanner runs without a permission prompt. Good UX for non-dev SMB owners.
  - `` !`command` `` dynamic context injection runs a shell command before Claude reads the skill (e.g., inject `package.json` or `git ls-files`). Admins can block it with `disableSkillShellExecution`.
  - Legacy `.claude/commands/*.md` still works; it has been merged into skills.
- **Context-cost caveat:** Every enabled plugin's skill descriptions cost tokens on every turn. Keep descriptions tight and use `disable-model-invocation: true` for heavy commands like `/go-live`. The official marketplace shows a "Context cost" estimate.

### 1.2 Distribution routes (from https://code.claude.com/docs/en/plugins/publish.md)
| Route | Who can install | Auto-update |
|---|---|---|
| Send folder/.zip; `claude --plugin-dir ./x` or `--plugin-url <zip>`, or drop it in `~/.claude/skills/` | Anyone you send it to | No |
| **Own marketplace** (git repo, may be **private**) | Anyone who can clone it | Off by default; the user turns it on per marketplace |
| **Anthropic's directory** (claude.ai/directory/manage; needs a GitHub repo and a paid claude.ai plan) | claude.ai, Cowork and Claude Code (as `<name>@synced`) | Yes |

- One-command install (v2.1.275+ in-session, v2.1.292+ shell): `/plugin install health-check --marketplace <org>/<repo>`.
- **`claude-plugins-official` no longer takes third-party PRs.** Submissions go only through the directory portal, and the `external_plugins` marketplace.json is "being phased out for third-party plugins". https://github.com/anthropics/claude-plugins-official (Apache-2.0, ~48.1k stars)
- Tooling: `claude plugin validate --strict`, `claude plugin eval` (eval suites), `claude plugin tag` (`{name}--v{version}` tags).
- **Versioning trap:** If `version` is set in plugin.json and you push without bumping it, users never get the update. Either bump it on every release or omit it so the commit SHA is used.
- Marketplace sources: relative path, `github`, `git-subdir`, `url`, `archive` (HTTPS zip, sha256-pinnable, supports `headers`/`headersHelper` auth), `npm`, `command`.
- Hosts: GitHub, any git host, a hosted `marketplace.json` URL, or a shared directory. https://code.claude.com/docs/en/plugins/host-marketplace.md

### 1.3 Private marketplace mechanics (relevant to paid kits)
From host-marketplace.md:
- "Claude Code has no git token of its own, and marketplace.json has no field for one." Access depends on the user's own git credentials (SSH agent, or an HTTPS credential helper that already holds a credential, e.g., `gh auth login && gh auth setup-git`).
- Users without a GitHub SSH key should set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`.
- A `GITHUB_TOKEN` env var alone does **not** authenticate background updates; it only works through a credential helper.
- **Alternative for buyers without a GitHub account:** use `archive` sources (a zip over HTTPS) with a `headersHelper` that mints a per-buyer bearer token (v2.1.238+). That is a license-key style download. The user accepts the helper command when installing. This is the most "license-server-like" option the platform offers natively.
- **Implication for Thai SMB buyers:** Many won't have GitHub accounts or SSH configured. Plan to (a) ship a zip plus a 1-page Thai install guide (`--plugin-dir` or copy to `~/.claude/skills/`), and (b) offer private-repo access for buyers who have GitHub.

### 1.4 claude.ai / Cowork support (https://claude.com/docs/plugins/platform-support)
| Component | Chat | Cowork | Claude Code |
|---|---|---|---|
| Skills | Loads | Loads | Loads |
| Commands | Loads as a skill | Loads | Loads |
| Agents | Ignored | Loads | Loads |
| Hooks | Ignored | Loads | Loads |
| Local MCP | Ignored | Loads if local | Loads |
| Top-level `bin/` | **Can't install** | **Can't install** | Loads |
- Put scripts in `scripts/`, never in a top-level `bin/`. Otherwise claude.ai and Cowork reject the plugin.
- claude.ai: "Add > Upload plugin" accepts a zip (≤200 MB). Up to 25 self-added marketplaces per account.

### 1.5 Built-in /security-review and anthropics/claude-code-security-review: reuse or competitor?
- **Repo:** https://github.com/anthropics/claude-code-security-review — **MIT**, ~7.1k stars. It's a GitHub Action that reviews **PR diffs** and posts PR comments. It needs `claude-api-key` (an API key). Inputs: `custom-security-scan-instructions` and `false-positive-filtering-instructions`. It deliberately excludes DoS, rate limiting and open redirects. It is "not hardened against prompt injection"; run it only on trusted PRs.
- **Built-in `/security-review`:** Same analysis, run locally on **pending changes**. It can be customised by copying `.claude/commands/security-review.md` from the repo into the project.
- **Claude Code Security / "Claude Security":** Anthropic's codebase vulnerability scanner in Claude Code on the web. It was a research preview in Feb 2026 for Enterprise/Team, left closed preview around 2026-04-30, and some reports call it a public beta at claude.ai/security. https://www.anthropic.com/news/claude-code-security **[UNCERTAIN: current tier and whether Pro/Max users get it]**
- **Verdict: complementary, partly reusable, not a direct competitor.**
  - These tools are **diff/PR-centric and developer-facing**, report in English, and don't produce a readiness score, a deploy/env checklist or a Supabase-RLS-specific verdict.
  - Reuse: (1) fork the MIT prompt `security-review.md` and its false-positive rules as one input to the Health Check "security" section, with attribution and the MIT notice. (2) Kit Pro can install the Action as a "continuous guard" with Thai custom-scan-instructions focused on Supabase/Next.js.
  - Positioning: "/security-review checks new code. Health Check checks whether the *whole app* is ready to go live, in Thai, scored."

---

## 2. Reusable open-source skills/plugins (license matters)

| Repo | License | Stars (≈) | What to take | Notes |
|---|---|---|---|---|
| **anthropics/skills** https://github.com/anthropics/skills | Apache-2.0 (incl. docx/pdf/pptx/xlsx; `skills/docx/LICENSE.txt` confirmed Apache-2.0) | 199.7k | `skill-creator`, `template/`, spec, the marketplace layout (`anthropic-agent-skills` with `document-skills`/`example-skills` plugins) | Older versions had "source-available" doc skills; the current repo says Apache-2.0. **[UNCERTAIN: check per-skill LICENSE and THIRD_PARTY_NOTICES before copying]** |
| **anthropics/claude-plugins-official** | Apache-2.0 (per-plugin may differ) | 48.1k | `/plugins/example-plugin` reference layout | Don't PR it; use the directory portal |
| **anthropics/claude-code-security-review** | MIT | 7.1k | Security audit prompt and FP filter rules | See §1.5 |
| **supabase/agent-skills** https://github.com/supabase/agent-skills | MIT | 3.1k | `supabase` (auth troubleshooting, CLI/MCP, migrations, security audits) and `supabase-postgres-best-practices` (8 categories incl. "Security & RLS", rated Critical) | Installs via `npx skills add supabase/agent-skills` **or** `claude plugin marketplace add supabase/agent-skills`. **Best upstream for the Supabase section; declare it as a recommended companion rather than copying it.** |
| **supabase-community/supabase-mcp** https://github.com/supabase-community/supabase-mcp | Apache-2.0 | 3.0k | Hosted `https://mcp.supabase.com/mcp`, `read_only=true`, `project_ref=` scoping | Use **read-only and project-scoped** for live checks. Tool list includes advisors per docs **[UNCERTAIN: `get_advisors` name not confirmed on README]** |
| **vercel-labs/agent-skills** https://github.com/vercel-labs/agent-skills | MIT | 34.8k | `deploy-to-vercel`, `vercel-optimize` (cost/perf/reliability/caching audit), `react-best-practices`, `web-design-guidelines` | Go-Live Kit deploy step can depend on or adapt `deploy-to-vercel` |
| **vercel-labs/skills** (`npx skills` CLI) https://github.com/vercel-labs/skills | MIT | 40.7k | Cross-agent installer (~79 agents); `npx skills add/find/use/update` | Telemetry feeds the **skills.sh** leaderboard; opt out with `DISABLE_TELEMETRY=1` |
| **obra/superpowers** https://github.com/obra/superpowers | MIT | 325.5k | Model for **multi-harness packaging** (Claude Code, Codex, Cursor, Copilot CLI, Gemini CLI, OpenCode…), skill-behavior evals repo, auto-triggering workflow | Monetized via enterprise services (Prime Radiant), not paid skills. A good precedent: free core plus paid services |
| **trailofbits/skills** https://github.com/trailofbits/skills | **CC-BY-SA-4.0** (share-alike!) | 8.4k | `insecure-defaults`, `static-analysis` (Semgrep/CodeQL/SARIF), `supply-chain-risk-auditor`, `differential-review`, `fp-check` | **Copying into paid kits forces the derivative to be CC-BY-SA.** Learn from it or make it an optional dependency; don't vendor it into a proprietary kit |
| **agentskills/agentskills** (spec) https://github.com/agentskills/agentskills | Code Apache-2.0, docs CC-BY-4.0 | — | `skills-ref validate ./my-skill` validator | Use in CI |
| **hesreallyhim/awesome-claude-code** https://github.com/hesreallyhim/awesome-claude-code | LICENSE present, type not shown **[UNCERTAIN]** | 58.7k | Discovery list | "Only collaborators can create PRs"; submit via issue/CONTRIBUTING |
| **travisvn/awesome-claude-skills** | Apache-2.0 per a secondary source **[UNCERTAIN]** | ~15.8k (Trendshift) | Discovery list | Submit a PR |
| **ComposioHQ/awesome-claude-skills** | Apache-2.0 per a secondary source **[UNCERTAIN]** | n/a | Discovery list | Submit a PR |

**Gap found:** No widely starred open-source skill does "**production readiness score for an AI-built Next.js + Supabase app**" with a non-English report. Existing work is either generic security review (Anthropic, Trail of Bits), vendor best practices (Supabase, Vercel), or URL-based SaaS scanners (§6). That is our wedge.

**License strategy recommendation:**
- Free Health Check: **MIT or Apache-2.0** (Apache adds a patent grant and NOTICE; both are compatible with the MIT/Apache upstreams above). Keep attributions in a `THIRD_PARTY_NOTICES.md`.
- Paid kits: a **proprietary/commercial EULA** (the spec allows `license: Proprietary. LICENSE.txt has complete terms`). You may incorporate MIT/Apache-2.0 code if you keep its notices. **Exclude CC-BY-SA content** (Trail of Bits).

---

## 3. Portability: Agent Skills open standard

### 3.1 Spec (https://agentskills.io/specification.md)
- Required: `name` (≤64 chars, lowercase/digits/hyphens, no `--`, **must match the folder name**) and `description` (≤1024 chars; say what the skill does *and when to use it*, with trigger keywords).
- Optional: `license`, `compatibility` (≤500 chars, e.g., "Requires Node 20+, git"), `metadata` (string map, e.g., version), `allowed-tools` (experimental).
- Progressive disclosure: metadata ~100 tokens; body <5,000 tokens and **<500 lines**; references are loaded on demand and kept one level deep.
- Origin: Anthropic created it and released it as an open standard; the community governs it via GitHub and Discord. No formal governance body is documented.
- **Thai-language note:** The description should include English trigger words ("health check", "production ready", "go live", "security audit") **and** Thai ones ("ตรวจสุขภาพแอป", "พร้อมขึ้นระบบ"), so it triggers whichever language the owner types in.

### 3.2 Who reads SKILL.md (verified on vendor docs where marked ✔)
| Tool | Paths scanned | Notes |
|---|---|---|
| **Claude Code** ✔ | `~/.claude/skills`, `.claude/skills`, plugins | Full features (hooks, subagents, `${CLAUDE_SKILL_DIR}`) |
| **Cursor** ✔ https://cursor.com/docs/context/skills | `.agents/skills`, `.cursor/skills`, `~/.agents/skills`, `~/.cursor/skills`, **plus `.claude/skills`, `.codex/skills`** for compatibility | `/skill-name` manual, auto, `disable-model-invocation`, `paths` |
| **OpenAI Codex** (CLI/IDE/ChatGPT) ✔ https://learn.chatgpt.com/docs/build-skills | `.agents/skills`, `$HOME/.agents/skills`, `/etc/codex/skills` | Optional `agents/openai.yaml` (display, `allow_implicit_invocation`); `$skill` or `/skills`; plugins for bundling; `$skill-installer` |
| **Gemini CLI** ✔ https://geminicli.com/docs/cli/skills/ | `.gemini/skills` or `.agents/skills` (workspace), `~/.gemini/skills` or `~/.agents/skills` | `gemini skills install <git-url> --path <subdir> --scope user/workspace` |
| **GitHub Copilot** ✔ https://docs.github.com/en/copilot/concepts/agents/about-agent-skills | `.github/skills`, **`.claude/skills`**, `.agents/skills`; personal `~/.copilot/skills`, `~/.agents/skills` | Copilot app, CLI, cloud agent, code review, VS Code/VS/JetBrains agent mode |
| **Lovable** ✔ https://docs.lovable.dev/features/skills | Workspace Settings → Skills → Upload ZIP/.skill or **Import from public GitHub** (repo, subdir or SKILL.md link) | Launched May 2026. All plans. SKILL.md ≤100k chars; ≤200 files/10 MB. **Private repos fail.** Script execution not documented **[UNCERTAIN]** |
| **Bolt.new** ✔ https://support.bolt.new/building/skills | Import from file (.md/.mdx or .zip ≤2 MB, **one skill file per zip**) or public GitHub (≤2 MB), with "Update from GitHub" | All plans; frontmatter name/description |
| OpenCode, Antigravity, Factory Droid, Kimi, Qwen, etc. | Various | Secondary sources claim 30+ tools and ~79 in `npx skills` **[counts inconsistent]** |

**Portability design rules:**
- Put the canonical copy at `skills/<name>/SKILL.md` inside the plugin. For non-Claude users, provide `npx skills add <org>/<repo>`, which installs into each agent's path.
- `.agents/skills/` is the emerging cross-vendor path (Cursor, Codex, Gemini, Copilot all read it). `.claude/skills/` is read by Claude Code, Cursor and Copilot.
- Keep the core logic in **scripts that need only Node** (the Next.js users already have it) and in plain-Markdown instructions. Treat Claude-only features (hooks, `context: fork`) as progressive enhancements.
- For Lovable/Bolt (no shell, possibly no script execution), add an **"instructions-only mode"**: the skill tells the builder agent to inspect files and the Supabase schema itself, then write the Thai report. Expect lower accuracy and label it as such.

### 3.3 Lovable/Bolt users with no local CLI: options ranked
1. **Inside Lovable/Bolt directly:** Import the public Health Check repo (Lovable: Settings → Skills → Import from GitHub; Bolt: Import from GitHub) and type `/health-check`. Zero install. Limits: no guaranteed script execution; the agent's view is limited to what the platform exposes; it spends the user's credits (Lovable says skills add no extra credit cost beyond the message).
2. **GitHub sync, then Claude Code in the browser:** Lovable/Bolt both sync to GitHub. The user opens **claude.ai/code** (Pro/Max/Ultra/Team; also the mobile Code tab), connects the repo through the Claude GitHub App, and runs the skill in an Anthropic-hosted VM. If the repo commits `.claude/skills/health-check/` or `.claude/settings.json` with the marketplace and `enabledPlugins`, the cloud session loads it. Note: cloud sessions **don't** load the user's *local* plugins. https://code.claude.com/docs/en/claude-code-on-the-web **[UNCERTAIN: confirm project-level `extraKnownMarketplaces` and `enabledPlugins` install automatically in cloud sessions; repo `.claude/agents` and `.claude/settings.json` are confirmed to load]**
3. **GitHub Action:** A one-click workflow file the consultancy gives the customer (paste it into `.github/workflows/`) that runs the Health Check on push and uploads the Thai report as an artifact or PR comment. It needs an API key (the cost question goes to the deploy researchers).
4. **Web fallback (lead magnet):** A URL-only external scan (exposed anon/service keys in JS bundles, open Supabase tables via the anon key, `.env` exposure, security headers), the same approach competitors take (§6), plus an upsell to the repo-level scan. Other researchers cover the scanners themselves.
5. **Done-for-you:** The consultancy runs it on the customer's repo. This doubles as a Kit Pro service component.

---

## 4. Discovery and lead generation for the free skill
- **Anthropic directory** (claude.ai/directory/manage): highest-trust surface; reaches claude.ai, Cowork and Claude Code. Needs a paid plan and passes review per the pre-submission checklist (https://claude.com/docs/plugins/pre-submission-checklist).
- **skills.sh** (Vercel): leaderboard built from `npx skills` install telemetry, with **no submission flow**. Installs are the ranking signal, so tell every user `npx skills add <org>/health-check`. https://vercel.com/blog/building-a-self-driving-skills-sh-leaderboard
- **SkillsMP** (skillsmp.com): auto-aggregates skills from GitHub repos (it returned 403 to the fetcher; mechanics are from secondary sources). **[UNCERTAIN: indexing threshold]**
- **claude-plugins.dev** (returned 402 to the fetcher), **claudemarketplaces.com** (independent directory with "most-installed" lists), and Skillselion all refresh from skills.sh, GitHub and MCP registries.
- **Awesome lists:** hesreallyhim/awesome-claude-code (58.7k), travisvn/awesome-claude-skills, ComposioHQ/awesome-claude-skills, and BehiSecc/awesome-claude-skills.
- **Paid marketplaces with free listings** (Agensi, SkillHQ, Agent37) can also list the free tier as a funnel.
- **Plugin relevance:** A marketplace entry can carry a `relevance` block (e.g., detects `next.config.*` and `supabase/`), but suggestions only appear when an admin lists the marketplace in `pluginSuggestionMarketplaces`. That's enterprise-only, so low value for SMBs. https://code.claude.com/docs/en/plugins/relevance.md
- **GitHub SEO:** Repo topics (`claude-code-plugin`, `agent-skills`, `supabase`, `nextjs`, `lovable`, `vibe-coding`, `thai`) and a README with a sample Thai report screenshot.
- **Thai channels** (not researched in depth): Thai Facebook groups for Lovable, Cursor and vibe coding, LINE OA broadcast, and YouTube demos. These are likely the real lead source, ahead of global directories.

---

## 5. Selling paid skills

### 5.1 How people sell today
- **No Anthropic paid marketplace.** Anthropic's plugin system handles no payments. Its directory doesn't document paid listings **[UNCERTAIN: no explicit policy found]**.
- **Third-party paid skill marketplaces (nascent; all claims are vendor-reported):**
  - **Agensi** (agensi.io): creator keeps **70%**, Stripe Connect. Typical prices **$5–15**, specialized up to $25; >$30 needs justification. Median listing earns **<$50/mo**, top listings $500–3,000/mo. **Runtime delivery via MCP `get_skill`** (not files), with a license that bars saving to disk. https://www.agensi.io/learn/how-to-monetize-skill-md-skills-developer-guide-2026
  - **SkillHQ** (skillhq.dev): seller keeps **80% (Starter, PayPal payouts) / 85% (Pro, Stripe Connect)**. `skillhq install seller/skill` CLI. **Per-download invisible fingerprint plus SimHash paraphrase detection**, then DMCA. Suggested €2–50. https://skillhq.dev/blog/how-to-make-money-selling-claude-code-skills
  - **Agent37:** mentioned as a paid platform; terms not verified. **[UNCERTAIN]**
- **Direct sales (most common for bundles):** a Gumroad-style download or private-repo access. Example: Ryan Doser's "AI Skills Stack", reportedly >$20k by Sept 2026 at $99 for 60+ skills (self-reported). https://ryandoser.com/sell-claude-skills/
- **Boilerplate precedent:** ShipFast sells repo access. The buyer emails their GitHub username and gets added. https://shipfa.st

### 5.2 Checkout platforms (fees and Thailand fit)
| Platform | Fees | Thailand fit | Notes |
|---|---|---|---|
| **Polar.sh** https://polar.sh/resources/pricing | Starter **5% + 50¢**; Pro ($20/mo) 3.8% + 40¢; +1.5% non-US cards; payout $2/mo active + 0.25% + 25¢; 1% FX outside EU; $15/dispute | **Thailand is listed** as a supported payout country (Stripe Connect Express) https://polar.sh/docs/merchant-of-record/supported-countries.md | **GitHub repo access benefit**: auto-invites buyers to a private org repo (Read role); one-time purchase = lifetime access; revoked on subscription cancel. Merchant of record (handles global tax). Watch out: collaborators count as seats on paid GitHub orgs; use a free org. https://polar.sh/docs/features/benefits/github-access. **No PromptPay** (cards) **[UNCERTAIN]** |
| **Gumroad** https://gumroad.com/pricing | **10% + $0.50** direct; 30% via Discover | Payouts by direct deposit or PayPal "depending on country" **[UNCERTAIN: TH bank deposit]** | MoR since 2025-01-01. License-key feature exists historically but wasn't on the pricing page **[UNCERTAIN]** |
| **Lemon Squeezy** | — | Thai bank payouts were supported | **AVOID: no new sign-ups since 2026-11-16; shuts down 2027-03-31**; successor is Stripe Managed Payments (35+ countries, waitlist). https://docs.lemonsqueezy.com/help/getting-started/supported-countries, https://www.lemonsqueezy.com/blog/2026-update |
| **Stripe Thailand** (direct) https://stripe.com/th/pricing/local-payment-methods | **PromptPay 1.65%**; domestic cards 3.65% + ฿10; intl cards 4.75% + ฿10; +2% FX | Native TH entity; Payment Links support PromptPay | PromptPay: THB only, 10 THB min, no recurring, **no disputes**, refunds need the customer's bank account number; statement shows "STRIPE PAYMENTS (THAILAND) LTD". VAT applies to Stripe fees; 3% WHT may apply. https://docs.stripe.com/payments/promptpay. Thai Stripe accounts can't be Connect accounts for non-Thai platforms that take an application fee (https://support.stripe.com/questions/stripe-thailand-support-for-marketplaces), so it doesn't fit Agensi-style marketplaces **[UNCERTAIN how Polar handles this]** |
| **Opn Payments (Omise)** https://www.omise.co/pricing/thailand | **PromptPay 1.65%**, cards up to 3.65%, TrueMoney 2.65%, mobile banking ฿10/txn, all **+7% VAT on the fee**; transfer ฿30 (<2M THB) | Thai-native; "Payment Links+" product (price not shown) | 2025 promo lowered PromptPay to 1.20% **[UNCERTAIN if still active]** |
| **2C2P** https://www.2c2p.com/th | Not researched in depth | Enterprise-leaning SEA gateway | Probably overkill for presale **[UNCERTAIN]** |
| **Ko-fi** | 5% on shop sales (Free plan); 0% on Gold; plus Stripe/PayPal fees | Stripe Thailand listed as supported (needs a full Stripe account, not Express) https://help.ko-fi.com/hc/en-us/articles/360009265834 | Quick presale storefront; digital downloads |
| **LINE OA / LINE MyShop** | Fee schedule not found **[UNCERTAIN]** | Very high reach in TH (LINE OA 12B conversations in 2025) | Best for **presale conversation plus manual PromptPay QR** (bank PromptPay to a business account can be ~free), then send repo invite or zip |

**Recommendation for presale (fastest):** Collect a Stripe TH Payment Link or Opn Payment Link with PromptPay plus cards, at 990 / 3,300 THB. Collect the GitHub username, or an email for zip delivery, at checkout. Run a webhook or manual step that invites the buyer to the private repo (GitHub API `PUT /repos/{owner}/{repo}/collaborators/{username}`) or emails a download. Promote through LINE OA and Facebook. Add Polar later for international and card buyers who want automated repo access.

### 5.3 Paid-kit delivery patterns (choose one per tier)
| Pattern | Buyer UX | Revocable? | Effort |
|---|---|---|---|
| Private GitHub repo as a marketplace (`/plugin marketplace add org/kit-pro`) | Best for GitHub users; updates via `/plugin marketplace update` | Yes (remove collaborator) but already-cloned copies stay | Low |
| Zip download (Gumroad/Ko-fi/email) and `--plugin-dir` or copy to `~/.claude/skills` | Works for anyone, no GitHub needed | No | Lowest |
| `archive` source with `headersHelper` license token | One install command; gated updates | Yes, for future updates | Medium (needs a token server) |
| Runtime delivery via your own MCP server (Agensi model) | Skill text never written to disk | Yes | High, and breaks offline/portable use |
| Done-for-you service component (Kit Pro) | Consultancy runs it | n/a | Service time |

### 5.4 Anti-piracy realities
- A skill is plain Markdown plus scripts. Once installed it sits in `~/.claude/plugins/` or the repo, and **anyone can copy it**. Agensi's guide itself says selling the folder is equivalent to selling your source code.
- Deterrents that actually exist: SkillHQ-style per-buyer **fingerprints/watermarks** (embed buyer ID in comments and metadata), DMCA takedowns, **revoking repo access** so pirates miss updates, a commercial EULA, and keeping high-value logic **server-side** (e.g., a hosted scoring API or the Thai report generator) when piracy matters.
- **Best defense for this offer:** the paid value is **Thai-language guidance, fix playbooks, templates (env, RLS policies, deploy configs), updates as Supabase/Next.js change, and access to the consultancy** (LINE support group, office hours). Kit Pro at 3,300 THB should bundle a human component that can't be pirated.

---

## 6. Competitors and comparables (lightweight scan)

### 6.1 Automated vibe-coding security/readiness scanners (mostly URL-based, English)
| Product | Price (as listed; vendor or affiliate sources, conflicting) | Approach |
|---|---|---|
| **CheckVibe** (checkvibe.dev) | Free 4 scans/mo; solo $24–99/mo; Team $25/seat/mo (PR reviews, AutoFix PRs) | Live URL plus GitHub/GitLab repo scanning (SAST, deps, secrets) https://checkvibe.dev/best/vibe-coding-security-tools |
| **Vibe App Scanner** (vibeappscanner.com) | $9–19 one-time; $39–99/mo; AppSumo LTD $49–249 (ends 2026-11-23) | URL-based audits of the deployed app |
| **VibeEval** | Free surface scan; $19/mo; $199 lifetime | Browser-agent testing; lists Lovable, Bolt, Cursor, v0, Replit, Windsurf |
| **LeakCheck / VibeLocked** (vibelocked.com) | Free (5 scans/10 min); Pro $15/mo | Exposed keys, open Supabase tables, leaked .env |
| **Scanbee** | Free (3 targets, 20 scans/mo) | URL plus GitHub |
| **VibeWrench** | Free 3/mo; $9–19/mo | Multi-tool subscription |
| **Apify actors** ("Vibe Code Security Scanner", "Supabase Security Auditor") | ~$0.05/site | Pay-per-run scrapers https://apify.com/magnova/vibe-code-security-scanner |
| **unpwned.io** | n/a **[UNCERTAIN]** | Lovable/Supabase Q&A and scanning |
| **Built-in, free:** Lovable Security Scan (basic: config, schema, RLS; deep AI code review ~2–4 min; runs before publish) https://lovable.dev/blog/how-lovable-protects-your-apps-automatically; **Supabase Security Advisor** (dashboard); **Claude `/security-review`**; **Claude Security** | Free / included | Third parties report Lovable checks that RLS *exists* but not whether the policies are *correct* **[conflicting claims]** |

**Positioning takeaways:** Competitors are URL-first, English-only, subscription-priced and security-only. None offers a **Thai report, a readiness score that covers deploy/env/backup/monitoring/legal (PDPA), and a guided fix-it kit run inside the user's own agent**. Free built-ins (Lovable scan, Supabase Advisor) set a floor: the Health Check must visibly go further (RLS policy *logic*, service_role leaks, env separation, readiness beyond security). The free tier should also *call* those built-ins ("Did you run Supabase Security Advisor? Here's what it means in Thai").

### 6.2 Human "vibe code audit" services
| Provider | Price | Deliverable |
|---|---|---|
| Valletta Software https://vallettasoftware.com/vibe-audit | from **$199** fixed | Senior engineer review |
| Upwork gigs (vibe code rescue/readiness audits) | **$199–2,500**, 27-point scorecard | Auth, data, secrets, deploy, code quality, scalability |
| Contra "VibeCheck" production-readiness audit | **$997** (1 week), ~$1,000 (3-day) | Score plus risk map plus roadmap |
| Indianic Vibe-to-Production https://www.indianic.com/vibe-to-production/pricing | **$2K–5K** audit | Fixed-scope |
| Develomentor https://develomentor.com/vibe-to-production/ | **$7,200** flat | Assessment |
| Fiverr gigs | Various, several "on hold" | — |
Common deliverables across these: **readiness score, ranked risk map, remediation roadmap.** This confirms the Health Check output format matches market expectations. Kit Pro (3,300 THB ≈ $90–100) undercuts every human audit.

### 6.3 Boilerplates / starter kits (price anchors, one-time)
| Kit | Price | Notes |
|---|---|---|
| **ShipFast** https://shipfa.st | **$199** Starter / $249 All-in / $299 + CodeFast (list $299/$349/$648; "$100 off" banner) | Next.js, Supabase or Mongo, Stripe; GitHub repo access |
| **Supastarter** | ~$299 solo, $1,499 agency (secondary sources) **[UNCERTAIN]** | Next.js, multi-DB |
| **Makerkit** https://makerkit.dev | from ~$299–349 (vendor page), up to ~$649 | Next.js + Supabase (RLS), ships an MCP server |
These sell *starting points*. Our kits sell *getting an existing AI-built app to production*: a different job, same buyer psychology (one-time, lifetime updates, repo access).

### 6.4 Paid skill bundles (direct comparables)
- Typical single paid skill: **$5–25** (Agensi), **€2–50** (SkillHQ). Bundles: **~$99** (Ryan Doser's Skills Stack).
- 990 THB (~$27–30) for Go-Live Kit sits at the top of single-skill pricing and is cheap for a bundle. 3,300 THB (~$90–100) matches the bundle anchor. Justify Kit Pro with a service and support component.

### 6.5 Thai-language offerings
- Searches in Thai and English found **no Thai-language vibe-code security/readiness product or service**. Lovable has a Thai blog page on secure vibe coding (https://lovable.dev/th/blog/secure-vibe-coding), which is content, not a competing offer. **[UNCERTAIN: Thai Facebook groups and LINE-based freelancers weren't searchable and likely offer ad-hoc "fix my Lovable app" services]**

---

## 7. Recommended repo layout (synthesis)

```
thai-golive-kit/                      # PUBLIC repo = free marketplace
├── .claude-plugin/marketplace.json   # name: "golive-th" (unique; avoid reserved names)
├── plugins/health-check/
│   ├── .claude-plugin/plugin.json    # name, displayName (Thai), description, homepage, repository, license
│   ├── skills/health-check/
│   │   ├── SKILL.md                  # name: health-check; EN+TH trigger words; license: MIT
│   │   ├── scripts/scan.mjs          # Node-only; outputs JSON findings
│   │   ├── references/rubric-th.md   # red/yellow/green criteria + score weights
│   │   └── assets/report-template-th.md
│   └── agents/                       # optional parallel checkers (Claude Code/Cowork only)
├── .agents/skills/health-check -> symlink or copy for Cursor/Codex/Gemini/Copilot  (or rely on `npx skills add`)
├── THIRD_PARTY_NOTICES.md            # MIT/Apache attributions (security-review prompt, etc.)
└── README.md / README.th.md          # install for Claude Code, Cursor, Lovable (Import from GitHub), Bolt, claude.ai/code

thai-golive-kit-pro/                  # PRIVATE repo(s), access granted on purchase
├── .claude-plugin/marketplace.json   # lists go-live-kit and kit-pro plugins
├── plugins/go-live-kit/ ...          # LICENSE.txt = commercial EULA; skills with `license: Proprietary`
└── plugins/kit-pro/ ...              # + hooks (secret guard), GitHub Action template, subagents
```
Install commands to publish:
- Claude Code: `/plugin marketplace add <org>/thai-golive-kit`, then `/plugin install health-check@golive-th`
- Any agent: `npx skills add <org>/thai-golive-kit --skill health-check`
- Lovable: Settings → Skills → Import from GitHub → paste the subdir URL
- Bolt: Skills → Import from GitHub → pick the folder
- Gemini CLI: `gemini skills install https://github.com/<org>/thai-golive-kit --path plugins/health-check/skills/health-check`
- Paid (GitHub buyers): `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` + `gh auth login && gh auth setup-git`, then `/plugin marketplace add <org>/thai-golive-kit-pro`

---

## 8. Open questions / to verify
- Does the Anthropic directory allow listing a free plugin that upsells a paid one? Any policy on commercial plugins? (Check https://claude.com/docs/directory/publish.)
- Lovable/Bolt: do imported skills execute bundled scripts? Test with a dummy skill.
- Cloud sessions (claude.ai/code): do repo-level `extraKnownMarketplaces` and `enabledPlugins` auto-install? Test.
- Polar + Thai payout via Stripe Connect Express: confirm onboarding actually works for a Thai company (Stripe's Thai Connect restrictions conflict with this).
- Current Opn PromptPay promo rate; LINE MyShop fees.
- Exact licenses of the awesome-* lists (only matters if we copy content; linking is fine).
- Claude Security availability for Pro/Max (affects whether customers get a free alternative).
