# Report template — English (replace every <...>; none may remain in the real report, except `<!-- HEALTH_CHECK_TOKENS -->`, which must stay exactly as is)

Translate the script's Thai `note_th` texts into plain English when you write findings. Keep file paths, code and `evidence_redacted` exactly as given.

```markdown
# App Health Check report: <root_name>

**Production readiness score: <score>/100** <if capped: "· capped at 49 because there are critical issues to fix first">
Checked on <date, e.g. 24 November 2026> · 🔴 <n> · 🟡 <n> · 🟢 <n> · ⚪ not applicable <n>

## What this app is
- What it does: <1 line>
- Personal data collected: <e.g. email, name, phone / none found>
- Takes payments: <yes (stripe/omise) / no>
- Stack: <framework> · Supabase <yes/no> · AI: <aiSdks or none> · Deploy: <deployTarget or not specified>
<if partial: "> ⚠️ This stack is only partly supported; only the general checks ran.">

## 🔴 Fix before real customers use it
### <#id> <title_en> <owasp tags, e.g. `A01` `LLM08`, if any>
- **Found at:** `<file>:<line>` — <evidence_redacted> <(every finding)>
- **Why it matters:** <1 line>
- **How to fix:** <from rubric-en.md>

## 🟡 Fix before you have many users
<same format as above>

## 🟢 Passed
- <#id> <title_en> <owasp tags>

## ⚪ Not applicable to this app
- <#id> <title_en>

## OWASP coverage
Based on the OWASP Top 10 (2025) and the OWASP Top 10 for LLM Applications (2025). This table shows which categories our checks relate to; it does not certify OWASP compliance.

| Category | Related items | Result of the checks |
|---|---|---|
| <code> <name_en> | <#items or -> | <fail: 🔴 issues found · warn: 🟡 should fix · review: 🟡 could not verify · pass: 🟢 no issues in the checks we ran · na: ⚪ not applicable · not_checked: not checked> |
<all 20 categories from `owasp` in findings.json, in order>

## Next steps
1. <the 1–3 most important 🔴 items, briefly>
2. Fix them and run the Health Check again to see your new score

<!-- HEALTH_CHECK_TOKENS -->

---
*Checked from the code. This reduces risk; it does not guarantee the app is 100% secure · Health Check v0.1*
```
