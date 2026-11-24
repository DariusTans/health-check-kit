// Items #3 (RLS on public tables), #4 (permissive policies), #18 (account deletion + cascade).
import { finding, lineOf } from '../util.mjs';

const DELETE_USER = /auth\.admin\.deleteUser|delete_user|deleteAccount|delete-account/;

/** Blank out SQL comments (keeping newlines so line numbers survive) and drop identifier quotes. */
function normalizeSql(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/--[^\n]*/g, (m) => ' '.repeat(m.length))
    .replace(/"/g, '')
    .toLowerCase();
}

const tableName = (raw) => {
  const parts = raw.split('.');
  if (parts.length === 2 && parts[0] !== 'public') return null; // only public schema is exposed by default
  return parts[parts.length - 1];
};

export function parseMigrations(files) {
  const migrations = files.filter((f) => /^supabase\/migrations\/.+\.sql$/.test(f.rel)).sort((a, b) => a.rel.localeCompare(b.rel));
  const tables = new Map(); // name -> {file, line}
  const rls = new Set();
  const policies = [];
  const authFks = [];
  for (const f of migrations) {
    const sql = normalizeSql(f.text);
    for (const m of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?([\w.]+)/g)) {
      const name = tableName(m[1]);
      if (name && !tables.has(name)) tables.set(name, { file: f.rel, line: lineOf(sql, m.index) });
    }
    for (const m of sql.matchAll(/drop\s+table\s+(?:if\s+exists\s+)?([\w.]+)/g)) {
      const name = tableName(m[1]);
      if (name) { tables.delete(name); rls.delete(name); }
    }
    for (const m of sql.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?([\w.]+)\s+(enable|disable)\s+row\s+level\s+security/g)) {
      const name = tableName(m[1]);
      if (!name) continue;
      if (m[2] === 'enable') rls.add(name); else rls.delete(name);
    }
    for (const m of sql.matchAll(/create\s+policy\s[\s\S]*?;/g)) {
      policies.push({ file: f.rel, line: lineOf(sql, m.index), sql: m[0] });
    }
    for (const m of sql.matchAll(/references\s+auth\.users(?:\s*\([^)]*\))?([^,;)]*)/g)) {
      authFks.push({ file: f.rel, line: lineOf(sql, m.index), cascade: /on\s+delete\s+(cascade|set\s+null)/.test(m[1]) });
    }
  }
  return { migrations, tables, rls, policies, authFks, functions: migrations.flatMap(parseFunctions) };
}

/** `create function` statements of a migration, including the dollar-quoted body and trailing options. */
function parseFunctions(f) {
  const sql = normalizeSql(f.text);
  const out = [];
  const head = /create\s+(?:or\s+replace\s+)?function\s+([\w.]+)/g;
  let m;
  while ((m = head.exec(sql))) {
    const tag = /\$\w*\$/.exec(sql.slice(m.index));
    let end = sql.indexOf(';', m.index);
    if (tag) {
      const open = m.index + tag.index;
      const close = sql.indexOf(tag[0], open + tag[0].length);
      if (close !== -1) end = sql.indexOf(';', close + tag[0].length);
    }
    if (end === -1) end = sql.length;
    out.push({ file: f.rel, line: lineOf(sql, m.index), name: m[1], sql: sql.slice(m.index, end) });
    head.lastIndex = end;
  }
  return out;
}

function policyProblems(p) {
  const out = [];
  const toMatch = p.sql.match(/\bto\s+([\w,\s]+?)(?:\s+using|\s+with|;)/);
  const roles = toMatch ? toMatch[1] : 'public';
  const forAnon = /\b(anon|public)\b/.test(roles);
  const writes = /\bfor\s+(insert|update|delete|all)\b/.test(p.sql) || !/\bfor\s+select\b/.test(p.sql);
  const alwaysTrue = /(using|with\s+check)\s*\(\s*true\s*\)/.test(p.sql);
  if (forAnon && writes && alwaysTrue) out.push(['fail', 'policy ให้ anon/public เขียนข้อมูลได้ทุกแถว (true)']);
  if (/user_metadata/.test(p.sql)) out.push(['warn', 'policy อิง user_metadata ซึ่งผู้ใช้แก้เองได้']);
  return out;
}

export function run(ctx) {
  const { files, profile } = ctx;
  if (!profile.supabase) return [3, 4, 18, 29].map((id) => ({ id, status: 'na', findings: [] }));

  const db = parseMigrations(files);
  const out = [];

  if (db.migrations.length === 0) {
    const note = 'ไม่พบไฟล์ migration ตรวจ RLS จากโค้ดไม่ได้ แนะนำรัน supabase db advisors หรือดู Security Advisor ใน Supabase Studio';
    out.push({ id: 3, status: 'review', findings: [finding(null, 0, '-', note)] });
    out.push({ id: 4, status: 'review', findings: [finding(null, 0, '-', note)] });
    out.push({ id: 29, status: 'review', findings: [finding(null, 0, '-', note)] });
  } else {
    const f29 = [];
    for (const fn of db.functions.filter((x) => /\bsecurity\s+definer\b/.test(x.sql) && tableName(x.name))) {
      if (!/\bset\s+search_path\b/.test(fn.sql)) {
        f29.push(finding(fn.file, fn.line, `function ${fn.name}`, `ฟังก์ชัน ${fn.name} เป็น security definer แต่ไม่ได้ set search_path อาจถูกหลอกให้เรียกตาราง/ฟังก์ชันปลอมได้`));
      }
      if (!/auth\.(uid|jwt)\s*\(/.test(fn.sql)) {
        f29.push(finding(fn.file, fn.line, `function ${fn.name}`, `ฟังก์ชัน ${fn.name} เป็น security definer ซึ่งข้าม RLS แต่ไม่ได้กรองด้วย auth.uid() ผู้ใช้อาจเห็นข้อมูลของคนอื่น (เช่น เอกสารใน RAG)`));
      }
    }
    out.push({ id: 29, status: f29.length ? 'warn' : 'pass', findings: f29 });

    const f3 = [...db.tables].filter(([name]) => !db.rls.has(name))
      .map(([name, loc]) => finding(loc.file, loc.line, `table ${name}`, `ตาราง ${name} ไม่ได้เปิด RLS ใครมี anon key ก็อ่าน/เขียนได้`));
    out.push({ id: 3, status: f3.length ? 'fail' : 'pass', findings: f3 });

    let worst = 'pass';
    const f4 = [];
    for (const p of db.policies) {
      for (const [sev, note] of policyProblems(p)) {
        f4.push(finding(p.file, p.line, p.sql.slice(0, 60).replace(/\s+/g, ' '), note));
        if (sev === 'fail' || worst === 'pass') worst = worst === 'fail' ? 'fail' : sev;
      }
    }
    out.push({ id: 4, status: worst, findings: f4 });
  }

  const f18 = db.authFks.filter((fk) => !fk.cascade)
    .map((fk) => finding(fk.file, fk.line, 'references auth.users', 'FK ไป auth.users ไม่มี on delete cascade ลบผู้ใช้แล้วข้อมูลค้าง'));
  if (!files.some((f) => DELETE_USER.test(f.text))) {
    f18.push(finding(null, 0, '-', 'ไม่พบช่องทางให้ผู้ใช้ลบบัญชีของตัวเอง (PDPA สิทธิขอลบข้อมูล)'));
  }
  out.push({ id: 18, status: f18.length ? 'warn' : 'pass', findings: f18 });
  return out;
}
