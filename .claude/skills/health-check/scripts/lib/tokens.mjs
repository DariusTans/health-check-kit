// Token usage of this Health Check run, read from the local Claude Code session transcript.
// The transcript is Claude Code's internal format and may change; callers must handle null.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const empty = () => ({ input: 0, output: 0, cache_write: 0, cache_read: 0, total: 0 });

function add(acc, u) {
  acc.input += u.input_tokens ?? 0;
  acc.output += u.output_tokens ?? 0;
  acc.cache_write += u.cache_creation_input_tokens ?? 0;
  acc.cache_read += u.cache_read_input_tokens ?? 0;
  acc.total = acc.input + acc.output + acc.cache_write + acc.cache_read;
}

/** Sum assistant usage in [start, mid) as explore and [mid, ∞) as report; one count per message id. */
export function sumUsage(lines, start, mid) {
  const explore = empty();
  const report = empty();
  const seen = new Set();
  for (const line of lines) {
    let j;
    try { j = JSON.parse(line); } catch { continue; }
    if (j?.type !== 'assistant' || !j.message?.usage || !j.timestamp) continue;
    if (j.timestamp < start) continue;
    const id = j.message.id ?? j.uuid;
    if (id && seen.has(id)) continue;
    if (id) seen.add(id);
    add(mid && j.timestamp >= mid ? report : explore, j.message.usage);
  }
  return { explore, report, total: explore.total + report.total };
}

/** Most recently modified top-level session transcript under the Claude config dir, or null. */
export function findTranscript() {
  const base = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
  let best = null;
  let dirs = [];
  try { dirs = fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return null; }
  for (const d of dirs) {
    let names = [];
    try { names = fs.readdirSync(path.join(base, d.name)); } catch { continue; }
    for (const n of names) {
      if (!n.endsWith('.jsonl')) continue;
      const p = path.join(base, d.name, n);
      const t = fs.statSync(p).mtimeMs;
      if (!best || t > best.t) best = { p, t };
    }
  }
  return best?.p ?? null;
}

const fmt = (n) => n.toLocaleString('en-US');

export function tokensMarkdown(usage, lang) {
  const en = lang === 'en';
  if (!usage) {
    return en
      ? '### Tokens used\nCould not read token usage (only available when run in Claude Code on this machine).'
      : '### จำนวน token ที่ใช้\nอ่านจำนวน token ไม่ได้ (ใช้ได้เฉพาะเมื่อรันใน Claude Code บนเครื่อง)';
  }
  const head = en
    ? '### Tokens used\n| Phase | Input | Output | Cache write | Cache read | Total |\n|---|---:|---:|---:|---:|---:|'
    : '### จำนวน token ที่ใช้\n| ช่วง | Input | Output | Cache write | Cache read | รวม |\n|---|---:|---:|---:|---:|---:|';
  const row = (label, u) => `| ${label} | ${fmt(u.input)} | ${fmt(u.output)} | ${fmt(u.cache_write)} | ${fmt(u.cache_read)} | ${fmt(u.total)} |`;
  const note = en
    ? '*From the Claude Code session log. Does not include the final chat summary.*'
    : '*นับจาก log ของ session Claude Code ไม่รวมข้อความสรุปสุดท้ายในแชท*';
  return [
    head,
    row(en ? 'Explore and decide' : 'สำรวจและตัดสิน', usage.explore),
    row(en ? 'Write report' : 'เขียนรายงาน', usage.report),
    `| **${en ? 'Total' : 'รวม'}** | | | | | **${fmt(usage.total)}** |`,
    '',
    note,
  ].join('\n');
}
