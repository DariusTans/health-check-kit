// Items #27 (excessive agency, Claude reviews) and #28 (system prompt on the client).
import { finding, result, matches } from '../util.mjs';

const CODE = /\.(m?[jt]sx?|cjs|vue|svelte)$/;
const USE_CLIENT = /^\s*['"]use client['"]/m;
const SYSTEM_PROMPT = /role\s*:\s*['"]system['"]|\bsystem\s*:\s*[`'"]|\bsystemInstruction\s*:|\b[A-Z_]*SYSTEM_PROMPT\s*=/g;
const PUBLIC_PROMPT = /\b(?:NEXT_PUBLIC_|VITE_)[A-Z0-9_]*PROMPT[A-Z0-9_]*/g;
const TOOL_DEF = /\btools\s*:\s*[{[]|\btool\s*\(\s*\{|\binput_schema\s*:|\bfunctionDeclarations\s*:|\bfunction_declarations\b|\btype\s*:\s*['"]function['"]/;

export function run(ctx) {
  const code = ctx.files.filter((f) => CODE.test(f.rel));

  // #28
  const f28 = [];
  for (const f of code) {
    if (USE_CLIENT.test(f.text)) {
      for (const { line } of matches(f, SYSTEM_PROMPT)) {
        f28.push(finding(f.rel, line, 'system prompt', 'system prompt อยู่ในไฟล์ฝั่ง client ใครก็เปิดดูได้จาก browser ย้ายไปไว้ฝั่ง server'));
        break;
      }
    }
    for (const { m, line } of matches(f, PUBLIC_PROMPT)) {
      f28.push(finding(f.rel, line, m[0], 'prompt อยู่ในตัวแปร public ถูกฝังไปกับโค้ดที่ส่งให้ browser'));
      break;
    }
  }

  // #27
  const toolFiles = code.filter((f) => TOOL_DEF.test(f.text)).map((f) => f.rel);
  const r27 = toolFiles.length
    ? { id: 27, status: 'review', findings: [finding(null, 0, '-', 'ตรวจว่า tool ที่ลบ/แก้/ส่งข้อมูล จำกัดเฉพาะข้อมูลของผู้ใช้คนนั้น และให้ผู้ใช้ยืนยันก่อนทำสิ่งที่ย้อนกลับไม่ได้')], review_files: toolFiles }
    : { id: 27, status: 'na', findings: [], review_files: [] };

  return [result(28, f28, 'warn'), r27];
}
