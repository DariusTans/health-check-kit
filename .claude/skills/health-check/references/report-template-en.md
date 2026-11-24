# Report template — English (replace every <...>; none may remain in the real report, except `<!-- HEALTH_CHECK_TOKENS -->`, which must stay exactly as is)

All data comes from findings.json: `readiness`, `changes`, `owasp`, `items` · prompts and times come from `fix-prompts.md` (EN column) · "If you don't fix it" describes the effect on the business/users, not jargon (base it on "Why" in the rubric). Translate the script's Thai `note_th` texts into plain English; keep file paths, code and `evidence_redacted` exactly as given.

````markdown
# App Health Check report: <root_name>
Checked on <date, e.g. 25 November 2026>

## What this app is
- What it does: <1 line>
- Personal data collected: <e.g. email, name, phone / none found>
- Takes payments: <yes (stripe/omise) / no>
- Stack: <framework> · Supabase <yes/no> · AI: <aiSdks or none> · Deploy: <deployTarget or not specified>
<if partial: "> ⚠️ This stack is only partly supported; only the general checks ran.">

## How ready is it for real users?
**<readiness.verdict_en>**

Score **<score>/100** <if capped: "(capped at 49 because of critical issues)"> <if changes: "· last time <score_before> · <n> fixed · <n> new"> · 🔴 <n> · 🟡 <n> · 🟢 <n>

| Stage | Status | Blocked by |
|---|---|---|
| <stage.id>. <stage.name_en> | <fail: ❌ · warn: ⚠️ · pass: ✅ · na: ⚪ not applicable> | <fail_ids as 🔴 #id short name / warn_ids as 🟡 #id / -> |
<all 4 stages in order>

**Already done well:** <1–2 specific things that passed and matter for this app, e.g. "RLS is on for all 6 tables"; never praise something that was not checked>

## 🔴 Fix before launch
### <#id> <title_en> <owasp tags, e.g. `A01` `LLM08`, if any>
- **If you don't fix it:** <effect on the business or users, 1 line>
- **Found at:** `<file>:<line>` — <evidence_redacted> <(every finding)>
- **Time:** about <from fix-prompts.md>
- **Copy this prompt into the AI you build with (Claude Code / Cursor / Lovable):**
  ```text
  <EN prompt from fix-prompts.md filled with the real files/lines/names + the closing sentence>
  ```

## 🟡 Fix before you have many users
<same format; items that must be done outside the code go in the checklist below>

## Checklist outside the code
<items that cannot be verified from code, e.g. #15 spend caps, #19 backups on Supabase Pro, #25 if npm audit was not run · drop this section if empty>
- [ ] <what to do> — <where, e.g. OpenAI → Project → Limits> (<#id>)

## 🟢 Passed
- <#id> <title_en> <owasp tags>

## ⚪ Not applicable to this app
- <#id> <title_en>

## Next steps
1. <the 1–3 🔴 items to fix first, briefly>
2. Fix them and run the Health Check again; the next report will compare against this one

## Appendix

### OWASP coverage
Based on the OWASP Top 10 (2025) and the OWASP Top 10 for LLM Applications (2025). This table shows which categories our checks relate to; it does not certify OWASP compliance.

| Category | Related items | Result of the checks |
|---|---|---|
| <code> <name_en> | <#items or -> | <fail: 🔴 issues found · warn: 🟡 should fix · review: 🟡 could not verify · pass: 🟢 no issues in the checks we ran · na: ⚪ not applicable · not_checked: not checked> |
<all 20 categories from `owasp`, in order>

<!-- HEALTH_CHECK_TOKENS -->

---
*Checked from the code. This reduces risk; it does not guarantee the app is 100% secure · Payments are not checked yet · Health Check v0.2*
````
