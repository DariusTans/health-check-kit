# Go-Live Kit (990 THB): Open-source catalog for deploy + maintenance

Researched 2026-11-24. Scope: deploy scripts/config, plus maintenance (monitoring/uptime/errors, backup/restore, dependency updates, incident runbook, cost watching, security headers). First stack: Next.js + Supabase. The buyer is a non-expert Thai SME owner and gets no support, so every default has to be self-serve, cheap and low-risk.

Verification legend: **[V]** means I checked it this session against the GitHub API, the raw LICENSE file, or an official docs/pricing page. **[S]** means it comes from secondary sources only. **[K]** means it is prior knowledge I did not re-check, so verify before shipping.

The researcher.md instructions file was blocked by the sandbox (outside the working dir), so I followed general research practice instead.

---

## 0. TL;DR: recommended default path ("Golden Path")

| Need | Default for Thai SME | Cost | Alternative |
|---|---|---|---|
| Hosting (Next.js) | **Vercel**, with functions pinned to **sin1** (Singapore). **Hobby is non-commercial only**, so a business app needs **Pro at $20/mo**. Or use Netlify Free, which allows commercial use. | $0 (personal) / $20 mo | Netlify Free (300 credits, commercial OK), Cloudflare Workers via OpenNext ($5 mo paid recommended), Coolify/Dokploy on a $5 VPS |
| DB/Auth | **Supabase, region ap-southeast-1 (Singapore)**. 2 free projects = dev + prod. | $0 (pauses after ~1 week idle, no backups) / Pro $25 mo | Pro tier for anything with paying customers |
| Env separation | 2 Supabase projects (dev/prod) + Vercel Preview/Production env vars + **t3-env** (zod) validation | $0 | Supabase Branching (paid, $0.01344/branch-hr) |
| DB migrations CI | `supabase/setup-cli` GitHub Action running `supabase db push` on merge to main | $0 | Supabase GitHub integration (branching, paid) |
| Backup | **Daily GitHub Action**: `supabase db dump` (roles/schema/data) + **restore test** -> upload encrypted to **Cloudflare R2** (10 GB free [K]) or a private repo | $0 | backupdrill/supabase-backup-action (MIT, also does Storage files); Supabase Pro daily backups (7-day) |
| Error tracking | **Sentry Developer (free)**: 5k errors, 5M spans, 50 replays, 1 uptime + 1 cron monitor, 1 user, 30-day retention | $0 | GlitchTip hosted (1k events free), self-host GlitchTip (MIT) |
| Uptime | **UptimeRobot Free** (50 monitors, 5-min, commercial use now allowed) **or Better Stack Free** (10 monitors, 3-min, 1 status page) | $0 | Upptime (MIT, GitHub Actions, *public repo* = free minutes), Uptime Kuma (MIT, self-host), Gatus (Apache-2.0) |
| Alerts to phone | **Telegram bot** or **Discord webhook** (free, unlimited, easiest). LINE: Messaging API push from a LINE OA uses the **300 msg/mo free** quota in TH. | $0 | LINE OA Basic 1,280 THB/mo (15k msgs) |
| Dependency updates | **Dependabot** (built into GitHub, free, zero install) with grouped weekly npm updates + security updates | $0 | Renovate via the free Mend GitHub App (Renovate core is **AGPL-3.0**) |
| Security headers | **@nosecone/next** (Arcjet, Apache-2.0) in middleware, or a static `headers()` block in next.config | $0 | next-safe (BSD-3, older) |
| Incident runbook | Thai-language 1-page runbook adapted from **PagerDuty Incident Response docs (Apache-2.0)** | $0 | Google SRE book (read/cite only, CC BY-NC-ND [K]) |
| Cost watching | Vercel Spend Management (Pro) + Supabase spend cap (on by default on Pro [K]) + Sentry quota alerts + a monthly checklist skill | $0 | (overlaps with the "cost detection" researcher; link only) |

**Key licensing correction:** **Coolify is Apache-2.0, not AGPL** [V]. **Uptime Kuma is MIT** [V]. **Dokploy moved to plain Apache-2.0 on 2026-01-21, plus a source-available `/proprietary` dir** [V]. **CapRover is Apache-2.0** [V]. The copyleft or source-available ones that matter: **Renovate (AGPL-3.0)**, **OpenStatus (AGPL-3.0)**, **Sentry server + self-hosted (FSL-1.1-Apache-2.0)**, and **Highlight (mixed: Apache core + separate licenses for `highlight.io/` and `enterprise/` dirs)** [V].

---

## 1. Licensing: what it means for the kit

Rule of thumb for this kit: **we ship skills, which are prompts plus templates/config, and the user's own GitHub/Vercel/Supabase accounts run the tools.** We never redistribute server binaries, so most copyleft is irrelevant. The rules break down as follows:

- **MIT / Apache-2.0 / BSD**: OK to copy code or snippets into skill templates. Keep the copyright notice (and NOTICE for Apache) in a `THIRD_PARTY_NOTICES.md` inside the kit.
- **AGPL-3.0 (Renovate, OpenStatus)**: **Do not copy their source into the kit.** Instructing users to *use* them is fine: a `renovate.json` config file or a link to the OpenStatus hosted service is not a derivative work. AGPL obligations only bite if *we* modify their code and offer it over a network.
- **FSL-1.1-Apache-2.0 (Sentry server)**: Source-available. You may use and self-host it for your own app, but you may not offer a competing commercial service. Each version converts to Apache-2.0 after 2 years [V: license text header; conversion term per FSL]. **The Sentry SDKs (`@sentry/nextjs`) are MIT [K]**, so bundling SDK setup code is fine. Recommend the hosted free tier, not self-hosting (self-hosted Sentry is heavy: many containers, 16 GB+ RAM [K]).
- **Google SRE book**: free to read online. License is CC BY-NC-ND 4.0 [K]. We can't paste or translate verbatim into a paid product, so **cite and link only**.
- **Dokploy `/proprietary` (DSAL)**: don't copy anything from that directory.

---

## 2. Deploy targets (Next.js + Supabase, Thailand users)

**Latency principle:** put the app and DB in the same region. Vercel functions **default to iad1 (Washington DC)**; Supabase in Singapore paired with a function in iad1 is a classic slowdown. Set `"regions": ["sin1"]` in `vercel.json`, or set it in Project Settings -> Functions. sin1 = AWS ap-southeast-1 = the same region as Supabase Singapore [V]. Singapore is the nearest hyperscaler region to Bangkok.

| Platform | Free tier (Nov 2026) | Commercial on free? | Next.js fit | SEA region | Verdict |
|---|---|---|---|---|---|
| **Vercel** | Hobby: 100 GB Fast Data Transfer, 1M function invocations, 4 active-CPU-hrs, 360 GB-hrs memory, 1M CDN reqs, 5k image transforms, 100 deploys/day, 1-hr runtime logs. Over the limit = feature paused for 30 days [V]. | **No: Hobby is personal/non-commercial; commercial requires Pro** ($20/user/mo) [V/S] | Native, zero config | sin1 Singapore [V] | Default; budget $20/mo for real businesses |
| **Netlify** | Credit-based: 300 credits/mo on Free; the project pauses when credits run out [V/S] | **Yes**, explicitly allowed [S] | Good (OpenNext-based adapter [K]) | Edge global; functions us-east by default [K] | Best *free + commercial* option |
| **Cloudflare Workers + OpenNext** (`opennextjs/opennextjs-cloudflare`, MIT, very active, pushed 2026-11-24, ~1.9k stars) [V] | 100k requests/day, **10 ms CPU per request**, 64 MiB uncompressed worker size (old 3 MiB compressed limit removed) [V] | Yes | Works, but the 10 ms CPU cap on Free will hit SSR-heavy pages. Recommend **Workers Paid $5/mo** [K price] | Global edge incl. Bangkok PoP [K]; DB still in Singapore | Cheapest paid option; more config, riskier for non-experts |
| **Railway** | No ongoing free tier; one-time $5 trial credit (~30 days). Hobby $5/mo usage-based [S] | n/a | Docker/Nixpacks | asia-southeast (Singapore) [K] | Fine, not default |
| **Render** | Free web service: 750 instance-hrs, **spins down after 15 min idle (~1 min cold start)** [S] | Yes, but cold starts hurt | Docker / Node | Singapore region [K] | Not for customer-facing apps on free |
| **Fly.io** | No free tier for new users (pay-as-you-go, card required) [S] | n/a | Docker | `sin` Singapore [S] | Skip for non-experts |
| **Coolify** (`coollabsio/coolify`, **Apache-2.0**, 66k stars, pushed 2026-11-23) [V] | Self-host free; Coolify Cloud ~$5/mo for the control plane [K] | Yes | Nixpacks/Dockerfile, one-click | Any VPS (e.g. a Singapore VPS) | Best self-host PaaS. Still the user's server, which means patching risk. |
| **Dokploy** (`Dokploy/dokploy`, Apache-2.0 + `/proprietary` DSAL since 2026-01-21, 38.7k stars, very active) [V] | Self-host free; cloud plan paid [K] | Yes | Dockerfile/Nixpacks/Compose | Any VPS | Alternative to Coolify |
| **CapRover** (`caprover/caprover`, Apache-2.0, 15k stars, active) [V] | Free | Yes | Dockerfile | Any VPS | Older; only if already used |
| **Kamal** (`basecamp/kamal`, MIT, 14.7k stars, active) [V] | Free | Yes | Docker over SSH | Any VPS | Too technical for target users |

**Recommendation:** The skill asks "Is this app making money / used by customers?" If yes, pick **Vercel Pro ($20)** (simplest), **Netlify Free** (free), or **Cloudflare Workers Paid ($5)** (cheapest, more steps). If it's a hobby/demo, pick **Vercel Hobby**. Self-host PaaS (Coolify) goes in an "advanced" appendix only, because no-support + a VPS that needs OS patching = risk.

### Deploy templates to reuse
- **Next.js standalone Dockerfile**: `vercel/next.js/examples/with-docker` (MIT, part of the next.js repo) [K]. Needs `output: "standalone"` in next.config. This is the base for the Railway/Render/Fly/Coolify outputs.
- **OpenNext Cloudflare**: `npm create cloudflare -- --framework=next`, or add `@opennextjs/cloudflare` + `wrangler.jsonc`. Docs: https://opennext.js.org/cloudflare. Run `wrangler deploy --dry-run` to check size.
- **Vercel**: no workflow needed (Git integration). Template `vercel.json` = `{ "regions": ["sin1"] }`.
- **Official Supabase + Next.js starter**: `npx create-next-app -e with-supabase` (vercel/next.js examples, MIT) [K].
- **Supabase migrations CI**: `supabase/setup-cli@v1` action (supabase CLI repo is MIT [V]). Pattern:
  ```yaml
  on: { push: { branches: [main] } }
  jobs:
    migrate:
      runs-on: ubuntu-latest
      env:
        SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
        SUPABASE_DB_PASSWORD: ${{ secrets.PROD_DB_PASSWORD }}
      steps:
        - uses: actions/checkout@v4
        - uses: supabase/setup-cli@v1
        - run: supabase link --project-ref ${{ secrets.PROD_PROJECT_ID }}
        - run: supabase db push
  ```
  Add a PR job that runs `supabase db start` and `supabase db lint` / `supabase test db` against a local stack (no prod access). Docs: https://supabase.com/docs/guides/deployment/managing-environments [K URL].

---

## 3. Dev/prod separation (Supabase)

- **Free default: 2 Supabase projects** (`myapp-dev`, `myapp-prod`). The free plan allows exactly 2 active free projects [V/S]. Migrations live in `supabase/migrations/` and are promoted dev -> prod by the CI above.
  - Caveat: free projects **pause after ~1 week of low activity** [V]. The dev project will pause, which is harmless. The prod project can pause on low-traffic SME apps! Mitigation: the uptime monitor pings an endpoint that touches the DB (e.g. `/api/health` doing `select 1`) every 5 min. That keeps it active. It's widely used, but it is a gray area under Supabase's intent [S], so flag it honestly and recommend Pro ($25) once there are paying customers.
- **Supabase Branching**: preview DB per PR via the GitHub integration. **Not on Free; $0.01344/branch-hr (~$9.7/mo if a branch is left running)** [V/S]. Overkill for this tier.
- **Vercel envs**: Production -> prod Supabase keys; Preview + Development -> dev keys. The skill generates `.env.example` and a checklist (never put `SUPABASE_SERVICE_ROLE_KEY` in `NEXT_PUBLIC_*`).
- **Env validation**: **`@t3-oss/env-nextjs`** (t3-oss/t3-env, MIT, 4k stars; last push 2026-04-01, so slower but stable) [V]. It fails the build when vars are missing or misnamed, and splits `server` vs `client` schemas with zod. Alternative: plain `zod` `.parse(process.env)` in `env.ts`.

---

## 4. Backup & restore

**Facts:** Supabase **Free = no automatic backups**. Supabase itself recommends exporting regularly with the CLI [V]. **Pro ($25) = daily backups, 7-day retention** [V/S]; PITR is a paid add-on [K]. **Storage files (images/uploads) are NOT in DB dumps** [V/S].

| Tool | License / activity | What it does | Use in kit |
|---|---|---|---|
| **Supabase official "Automated backups using GitHub Actions"**, https://supabase.com/docs/guides/deployment/ci/backups [V] | Docs (copy the pattern, rewrite it ourselves) | `supabase db dump --role-only`, schema, and `--data-only --use-copy` (exclude `storage.buckets_vectors`, `storage.vector_indexes`). Daily cron. Commits to the repo. **Optional restore-check step** loads the dump into a local `supabase db start` with `psql --single-transaction ON_ERROR_STOP=1`. | **Default.** Change it to upload to R2/private storage, NOT a public repo (data.sql has emails and password hashes). Use the **Session pooler** connection string, because GitHub runners are IPv4-only [V]. |
| **backupdrill/supabase-backup-action** (+ `backupdrill` CLI) [V MIT 2026] | MIT, new in 2026, small project | pg_dump 17 + Storage files -> S3/R2/B2, checksummed manifest, restore drill | Best alternative if they need Storage backups. Young project, so pin the version. |
| **mansueli/Supa-Backup** [V Apache-2.0] | Apache-2.0 (author is a Supabase staffer [K]) | Action -> dumps into the repo | Simple alt |
| Generic pg_dump -> S3 (Neon guide pattern) | n/a | pg_dump, gzip, aws s3 cp | Reference |
| rclone | MIT [K] | Copy Supabase Storage buckets (S3-compatible) -> R2 | Storage backup step |

**Kit design:** The `backup` skill generates `.github/workflows/backup.yml`. It runs a daily dump, then encrypts with `age` or `gpg` using a passphrase stored in GitHub Secrets [K], uploads to Cloudflare R2 (free 10 GB storage, zero egress [K]), and keeps 14-30 days via an R2 lifecycle rule. A **monthly restore drill** workflow (`workflow_dispatch` + cron) restores into a local Supabase in CI and runs a row-count sanity check, then alerts Telegram/LINE on failure. The kit also ships a `RESTORE.md` in Thai with step-by-step `psql` restore into a *new* project (never overwrite prod first).

---

## 5. Monitoring, error tracking, uptime, alerts

### Error tracking
| Option | License | Free tier | Notes |
|---|---|---|---|
| **Sentry (hosted)**, https://sentry.io/pricing | Server: **FSL-1.1-Apache-2.0** [V]. SDK MIT [K]. | Developer: **5k errors, 5M spans, 50 replays, 1 cron, 1 uptime monitor, 1 user, 30-day lookback**. Team $26/mo annual, $29 monthly [V] | **Default.** `npx @sentry/wizard@latest -i nextjs` auto-configures Next.js [K]. Set `tracesSampleRate` low (0.1) and filter noise to stay inside 5k. |
| **GlitchTip** (gitlab.com/glitchtip, **MIT** [V], active, last activity 2026-11-24) | MIT | Hosted free: 1,000 events/mo (errors + uptime + transactions all count); paid from $15 for 100k [S]. Self-host = unlimited. | Sentry-SDK compatible. Caveat: Sentry SDK v11 span-streaming format is not read by GlitchTip, so use errors-only or the workaround [S]. |
| **Highlight.io** | Mixed license (Apache core + separate dir licenses) [V] | Acquired by **LaunchDarkly (Apr 2025)**; docs "no longer being updated", users pointed to LaunchDarkly Observability [S] | **Avoid**: product in transition. |

### Uptime / status pages
| Option | License / activity | Free tier | Notes |
|---|---|---|---|
| **UptimeRobot** | SaaS | 50 monitors, 5-min checks. The non-commercial restriction added late 2024 was **reversed (terms updated 2026-05-26)**, and the help center says any use incl. commercial is OK [S, official help page]. One report says new accounts get 10 monitors [S unverified]. | Default #1 (largest, simplest UI) |
| **Better Stack Uptime** | SaaS | 10 monitors/heartbeats, 3-min checks, 1 status page [S official pricing snippet] | Default #2 (nicer, includes a status page) |
| **Upptime** (`upptime/upptime`, MIT, 17k stars, active) [V] | MIT | Free via GitHub Actions + Pages. **Must use a public repo** or it eats ~3,000 Actions min/mo [S] | Good "no account" option; a public status page is OK for most SMEs |
| **Uptime Kuma** (`louislam/uptime-kuma`, **MIT**, 94.8k stars, very active) [V] | MIT | Self-host only (needs a VPS ~$4-5/mo) | 90+ notification types incl. Telegram, Discord, LINE Messaging API [K: see issue #5527 re LINE Notify removal] |
| **Gatus** (`TwiN/gatus`, Apache-2.0, 12.9k stars, active) [V] | Apache-2.0 | Self-host; config-as-YAML | Developer-oriented |
| **OpenStatus** (`openstatusHQ/openstatus`, **AGPL-3.0**, 9.3k stars, active) [V] | AGPL | Hosted free tier exists [K] | Use hosted only; don't bundle code |
| Sentry Uptime | (in Sentry) | 1 uptime monitor free [V] | Nice: same tool as errors |
| Vercel/Checkly | Checkly is SaaS, free tier [K] | | ixartz boilerplate uses Checkly |

**Health endpoint template:** `app/api/health/route.ts` returns 200 plus a DB ping (`select 1` through the Supabase client). It doubles as the anti-pause ping (section 3).

### Alerts to phone (LINE Notify is dead)
- **LINE Notify shut down 31 March 2025** [S, LINE dev news]. The replacement is the **LINE Messaging API via a LINE Official Account**. Push messages count toward the OA monthly quota. **Thailand Free OA = 300 messages/mo**; Basic 1,280 THB (15k), Pro 1,780 THB (35k), excl. 7% VAT [S]. Reply messages are free today, but **from 1 Feb 2027, TH OAs get 25k free Reply msgs/mo, and above that goes through a LINE agency** [S, single secondary source]. For alerts (push), 300/mo is enough if alerts are deduplicated.
  - Setup burden: create OA -> enable Messaging API -> channel access token -> get the user ID (the user must add the bot as a friend, then capture userId via webhook or the LINE Developers console "Your user ID"). That's ~15 minutes, and doable with a step-by-step Thai guide plus a tiny relay (Vercel route or Cloudflare Worker) that turns webhook JSON into LINE push.
  - Official SDK: `line/line-bot-sdk-nodejs` (Apache-2.0 [K]). LINE also published "LINE Bot MCP Server" on GitHub [S].
- **Telegram Bot API**: free, unlimited for this use, 2-minute setup (BotFather -> token -> chat_id). Natively supported by UptimeRobot [K], Better Stack [K], Uptime Kuma, Gatus, and Upptime (via action) [K]. **Recommended default for alerts.** Thai users have Telegram less often than LINE, so offer LINE as option 2.
- **Discord webhook**: free, no bot needed. Sentry alerts -> email by default; Slack/Discord integrations exist [K].
- **Email**: always on as the fallback (all tools).

---

## 6. Dependency updates
- **Dependabot (default)**: built into GitHub, free, no license concern. Template `.github/dependabot.yml`:
  ```yaml
  version: 2
  updates:
    - package-ecosystem: npm
      directory: "/"
      schedule: { interval: weekly, day: monday, time: "09:00", timezone: "Asia/Bangkok" }
      open-pull-requests-limit: 5
      groups:
        minor-and-patch: { update-types: ["minor", "patch"] }
      ignore:
        - dependency-name: "next"
          update-types: ["version-update:semver-major"]
    - package-ecosystem: github-actions
      directory: "/"
      schedule: { interval: monthly }
  ```
  Also turn on Dependabot security updates in repo settings. Pair it with Vercel preview deploys, so each PR gets a preview URL to click and check before merging. **Low-risk rule for non-experts: merge patch/minor only after the preview works. Never auto-merge majors.**
- **Renovate** (`renovatebot/renovate`, **AGPL-3.0**, 23k stars, very active) [V]. The **Mend-hosted GitHub App is free** [S], so the user just installs the app and a `renovate.json` with `"extends": ["config:recommended"]` + `"timezone": "Asia/Bangkok"` + `"schedule": ["before 9am on monday"]`. Fine to instruct; don't vendor its code. More powerful (automerge, dashboard), but noisier, so it's the alternative.

---

## 7. Incident-response runbook
- **PagerDuty Incident Response docs** (`PagerDuty/incident-response-docs`, **Apache-2.0** [V], https://response.pagerduty.com). Adapt it into a 1-page Thai runbook: severity levels (SEV1 site down / SEV2 feature broken / SEV3 minor), roles collapsed to "owner = you", steps (acknowledge -> check status pages -> roll back -> communicate -> postmortem). Attribution required (Apache NOTICE).
- **Google SRE book, "Managing Incidents" / postmortem chapters** (sre.google/books). Cite only (CC BY-NC-ND [K]).
- Postmortem templates: `dastergon/postmortem-templates` (GitHub collection) [K, verify license]. Atlassian Incident Handbook (free to read, proprietary) [K].
- **Kit runbook content (SME-specific, self-serve):**
  1. Site down? Check status.vercel.com / status.supabase.com / Cloudflare status first.
  2. **Roll back**: Vercel Dashboard -> Deployments -> previous -> "Promote to Production" / Instant Rollback (1 click) [K]. Netlify: "Publish deploy" on an older deploy.
  3. Supabase paused? Dashboard -> Restore project.
  4. Bad migration or data loss? Follow RESTORE.md into a new project, then swap env vars.
  5. Leaked key? Rotate the Supabase keys (secret/service-role) + Vercel env + redeploy.
  6. Quota exceeded (Vercel Hobby paused 30 days)? Upgrade or move to Netlify.
  7. Customer communication template in Thai (LINE OA broadcast / FB page post).
  8. Postmortem, 5 questions.

---

## 8. Security headers / HTTPS
- **`@nosecone/next`** (Arcjet; repo `arcjet/arcjet-js`, **Apache-2.0** [V]). Use `createMiddleware()` in `middleware.ts`. Sets CSP, HSTS, COOP/COEP/CORP, X-Frame, etc. with sane defaults. Works with or without the Arcjet service. **The default CSP can break** third-party scripts (analytics, Supabase storage images, LINE login), so the skill must add allowlists for `*.supabase.co` and run a preview check [S]. Makerkit's Next.js Supabase kit uses it [S].
- **next-safe** (`trezy/next-safe`, BSD-3-Clause [V]): older and less maintained [K]. Prefer nosecone.
- **Zero-dependency option**: a static `async headers()` in `next.config.ts` (HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, frame-ancestors). Lowest risk for no-support customers. **Recommend this as default**, with nosecone/CSP nonce as opt-in.
- HTTPS: automatic on Vercel/Netlify/Cloudflare. The skill only verifies the custom-domain redirect (apex -> www) and HSTS.
- (Deep security scanning belongs to the other researcher.)

---

## 9. Boilerplates to borrow from (production checklist code)
| Repo | License | Borrowable bits |
|---|---|---|
| **ixartz/Next-js-Boilerplate** | MIT [S] | Sentry + Spotlight setup, Checkly monitoring-as-code, **T3 Env**, GitHub Actions CI, Dependabot/Renovate config; targets Next.js 16 [S] |
| ixartz/SaaS-Boilerplate | MIT [S, verify] | Same, SaaS-flavored |
| vercel/next.js `examples/with-supabase`, `examples/with-docker` | MIT [K] | Supabase SSR auth wiring, standalone Dockerfile |
| next-forge (vercel/next-forge) | MIT [K] | Security headers via nosecone, env validation, observability package. Good reference architecture. |
| Makerkit Next.js Supabase **Lite** | MIT [K, verify]; full kit is commercial | CSP/nosecone config, Supabase migrations layout. **Don't copy from the paid kit.** |
| supabase/supabase `examples/` | Apache-2.0 [K] | Auth/RLS examples |

---

## 10. Cost watching (deploy/maintenance angle only)
- **Vercel**: Hobby hard-stops (pauses features 30 days) rather than billing. On Pro, set **Spend Management** with an amount + notifications + "pause projects" option [V: listed feature on Pro]. The skill also writes a monthly checklist: Usage tab -> Fast Data Transfer, Active CPU, Image Transformations (5k free, so a common surprise; use `unoptimized` or a remote loader for big catalogs).
- **Supabase**: Pro has the **spend cap on by default** (no overage, throttles instead) [K]. Watch egress, DB size (500 MB free), and MAU. Free = 500 MB DB, 2 projects [V/S].
- **Sentry**: set per-project rate limits + spike protection so 5k errors isn't burned by one bug loop [K].
- **Cloudflare**: Workers Free hard-fails over 100k req/day (Error 1027) [V], so a traffic spike = downtime. Mention it in the runbook.
- GitHub Actions: backup/restore cron fits the free minutes (private repo 2,000 min/mo [K]). **Do not put Upptime in a private repo.**

---

## 11. Proposed skill set (assembly plan)
1. `golive-detect-stack`: read package.json / supabase dir / next.config, and ask 3 questions (commercial? budget? LINE or Telegram?).
2. `golive-deploy`: emit `vercel.json` (sin1) or `wrangler.jsonc` + OpenNext, or Dockerfile (standalone) + platform config; a Thai step-by-step deploy guide.
3. `golive-env`: `.env.example`, `src/env.ts` (t3-env), Vercel env mapping checklist, 2-project Supabase setup, `supabase-migrate.yml`.
4. `golive-backup`: `backup.yml` + `restore-drill.yml` + `RESTORE.md` (Thai).
5. `golive-monitor`: Sentry wizard steps, `/api/health`, UptimeRobot/Better Stack setup guide, Telegram + LINE alert relay route.
6. `golive-deps`: `dependabot.yml` (or `renovate.json`), with a "how to review an update PR safely" guide.
7. `golive-headers`: next.config headers (default) / nosecone (opt-in) + verification via securityheaders.com.
8. `golive-runbook`: Thai incident runbook + postmortem template (PagerDuty-derived, attributed).
9. `golive-cost-check`: monthly checklist + spend caps.

Ship `THIRD_PARTY_NOTICES.md` listing PagerDuty (Apache-2.0), nosecone (Apache-2.0), Supabase CLI patterns (MIT), t3-env (MIT), and any copied example code.

---

## Sources
- GitHub API (repo license/pushed_at/stars), queried 2026-11-24: coollabsio/coolify, Dokploy/dokploy, caprover/caprover, basecamp/kamal, opennextjs/opennextjs-cloudflare, louislam/uptime-kuma, TwiN/gatus, upptime/upptime, openstatusHQ/openstatus, getsentry/sentry, renovatebot/renovate, t3-oss/t3-env
- Raw LICENSE files: getsentry/sentry & getsentry/self-hosted (FSL-1.1-Apache-2.0), Dokploy LICENSE.MD, caprover LICENSE, trezy/next-safe (BSD-3), arcjet/arcjet-js (Apache-2.0), PagerDuty/incident-response-docs (Apache-2.0), supabase/cli (MIT), backupdrill/supabase-backup-action (MIT), mansueli/Supa-Backup (Apache-2.0), highlight/highlight (mixed), gitlab.com/glitchtip/glitchtip-backend (MIT)
- Vercel Hobby plan: https://vercel.com/docs/plans/hobby (updated 2026-11-12); Fair use: https://vercel.com/docs/limits/fair-use-guidelines; Regions: https://vercel.com/docs/regions
- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/ ; OpenNext: https://opennext.js.org/cloudflare ; https://dev.classmethod.jp/en/articles/cloudflare-workers-64mib-size-limit/
- Netlify credit pricing: https://www.netlify.com/changelog/netlify-pricing-update-introducing-credit-based-plans/ ; https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/
- Railway/Render/Fly: https://flaviocopes.com/hosting-free-tiers/ ; https://render.com/articles/platforms-with-a-real-free-tier-for-developers-in-2026
- Dokploy license change: https://dokploy.com/blog/we-are-updating-dokploys-open-source-license
- Supabase pricing/pausing/backups: https://supabase.com/pricing ; https://supabase.com/docs/guides/platform/free-project-pausing ; https://supabase.com/docs/guides/deployment/ci/backups ; https://supabase.com/docs/guides/platform/manage-your-usage/branching
- backupdrill: https://cdn.jsdelivr.net/npm/backupdrill@2.11.0/README.md
- Sentry pricing: https://sentry.io/pricing/
- GlitchTip: https://glitchtip.com/ ; https://betterstack.com/community/comparisons/sentry-vs-glitchtip/
- Highlight/LaunchDarkly: https://highlight.io/blog/joining-launchdarkly ; https://launchdarkly.com/blog/launchdarkly-acquires-highlight/
- UptimeRobot: https://help.uptimerobot.com/en/articles/11604710-who-should-use-uptimerobot-s-free-plan ; https://uptimerobot.com/pricing
- Better Stack: https://betterstack.com/uptime/pricing
- Upptime: https://github.com/upptime/upptime ; https://dev.to/digital-clouds/unlimited-and-free-uptime-monitor-and-status-page-3h4n
- LINE: https://developers.line.biz/en/docs/messaging-api/pricing/ ; https://developers.line.biz/en/news/tags/end-of-life ; https://medium.com/linedevth/line-notify-migration-tips-0432e5f7af6e ; https://www.relevantaudience.com/social-media-marketing/line-reply-api-25000-free-messages-agency-global-platform/ ; https://github.com/louislam/uptime-kuma/issues/5527
- Renovate: https://github.com/renovatebot/renovate ; https://docs.renovatebot.com/getting-started/running/
- nosecone: https://docs.arcjet.com/nosecone/quick-start ; https://blog.arcjet.com/nosecone-a-library-for-setting-security-headers-in-next-js-sveltekit-node-js-bun-and-deno/ ; https://makerkit.dev/docs/md/next-supabase-turbo/security/csp
- PagerDuty IR: https://response.pagerduty.com ; Google SRE: https://sre.google/books/
- ixartz boilerplate: https://github.com/ixartz/Next-js-Boilerplate

## Open items to verify before shipping
- UptimeRobot free monitor count for new accounts (50 vs 10).
- LINE TH 2027 reply-message change (single secondary source).
- Cloudflare Workers Paid price ($5) and the Free 10 ms CPU impact on a real Next.js + Supabase SSR app (test it).
- Sentry SDK license (MIT) and the `@sentry/wizard` Next.js 16 compatibility.
- next-safe maintenance status; Makerkit Lite license; dastergon/postmortem-templates license.
- Whether Supabase considers keep-alive pings on Free acceptable.
