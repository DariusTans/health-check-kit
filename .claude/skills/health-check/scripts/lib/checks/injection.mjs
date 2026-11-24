// Item #26: SQL / PostgREST filters built by string concatenation (OWASP A05 Injection).
import { finding, result, matches } from '../util.mjs';

const CODE = /\.(m?[jt]sx?|cjs|vue|svelte)$/;
const CODE_PATTERNS = [
  [/\.(?:or|filter|not|textSearch)\(\s*`[^`]*\$\{/g, 'filter ของ Supabase สร้างจาก template string ที่มีตัวแปร ผู้ใช้อาจแทรกเงื่อนไขเพิ่มได้ (เช่น ,id.gt.0) ใช้ .eq()/.ilike() แยกค่าแทน'],
  [/\bsql\.unsafe\s*\(|\$(?:queryRawUnsafe|executeRawUnsafe)\s*\(|\bsql\.raw\s*\(/g, 'ใช้คำสั่ง SQL แบบ unsafe/raw ถ้ามี input ผู้ใช้ปน เสี่ยง SQL injection'],
  [/\.(?:query|execute)\(\s*`[^`]*\b(?:select|insert|update|delete|where)\b[^`]*\$\{/gi, 'สร้าง SQL ด้วย template string ที่มีตัวแปร ใช้ parameter ($1) แทน'],
];
const SQL_EXECUTE = /\bexecute\s+(?!format\s*\()[^;]*\|\|/gi;

export function run(ctx) {
  const out = [];
  for (const f of ctx.files) {
    if (CODE.test(f.rel)) {
      for (const [re, note] of CODE_PATTERNS) {
        for (const { m, line } of matches(f, re)) out.push(finding(f.rel, line, m[0].slice(0, 40), note));
      }
    } else if (/^supabase\/migrations\/.+\.sql$/.test(f.rel)) {
      for (const { line } of matches(f, SQL_EXECUTE)) {
        out.push(finding(f.rel, line, 'execute ... ||', 'ฟังก์ชัน SQL ต่อ string แล้ว execute ใช้ format(%I, %L) หรือ execute ... using แทน'));
      }
    }
  }
  return [result(26, out, 'warn')];
}
