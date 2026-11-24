// OWASP Top 10 (2025) and OWASP Top 10 for LLM Applications (2025), mapped to our rubric items.
import { RUBRIC } from './rubric.mjs';

const o = (code, name_en, name_th) => ({ code, name_en, name_th });

export const OWASP = [
  o('A01', 'Broken Access Control', 'การควบคุมสิทธิ์เข้าถึงบกพร่อง'),
  o('A02', 'Security Misconfiguration', 'ตั้งค่าความปลอดภัยผิดพลาด'),
  o('A03', 'Software Supply Chain Failures', 'ช่องโหว่จาก dependency/supply chain'),
  o('A04', 'Cryptographic Failures', 'การจัดการ key และการเข้ารหัสบกพร่อง'),
  o('A05', 'Injection', 'การแทรกคำสั่ง (Injection)'),
  o('A06', 'Insecure Design', 'การออกแบบที่ไม่ปลอดภัย'),
  o('A07', 'Authentication Failures', 'การยืนยันตัวตนบกพร่อง'),
  o('A08', 'Software or Data Integrity Failures', 'ความถูกต้องของซอฟต์แวร์/ข้อมูลบกพร่อง'),
  o('A09', 'Security Logging & Alerting Failures', 'ขาดการบันทึกและแจ้งเตือน'),
  o('A10', 'Mishandling of Exceptional Conditions', 'จัดการข้อผิดพลาดไม่ดี'),
  o('LLM01', 'Prompt Injection', 'การแทรกคำสั่งผ่าน prompt'),
  o('LLM02', 'Sensitive Information Disclosure', 'ข้อมูลสำคัญรั่วไหล'),
  o('LLM03', 'Supply Chain', 'supply chain ของโมเดล'),
  o('LLM04', 'Data and Model Poisoning', 'ข้อมูล/โมเดลถูกปนเปื้อน'),
  o('LLM05', 'Improper Output Handling', 'จัดการ output ของ AI ไม่ปลอดภัย'),
  o('LLM06', 'Excessive Agency', 'AI agent มีสิทธิ์มากเกินไป'),
  o('LLM07', 'System Prompt Leakage', 'system prompt รั่วไหล'),
  o('LLM08', 'Vector and Embedding Weaknesses', 'จุดอ่อนของ vector/embedding'),
  o('LLM09', 'Misinformation', 'ข้อมูลผิดจาก AI'),
  o('LLM10', 'Unbounded Consumption', 'ใช้ทรัพยากร/ค่าใช้จ่ายไม่จำกัด'),
];

const RANK = { fail: 3, warn: 2, review: 1, pass: 0 };

/**
 * One entry per OWASP category: related items and the worst status among applicable ones.
 * status: fail | warn | review | pass | na (all related items na) | not_checked (no related items).
 */
export function owaspCoverage(items) {
  const statusOf = new Map(items.map((i) => [i.id, i.status]));
  return OWASP.map(({ code, name_en, name_th }) => {
    const ids = RUBRIC.filter((r) => r.owasp.includes(code)).map((r) => r.id);
    let status = ids.length ? 'na' : 'not_checked';
    for (const id of ids) {
      const s = statusOf.get(id);
      if (s === undefined || s === 'na') continue;
      if (status === 'na' || RANK[s] > RANK[status]) status = s;
    }
    return { code, name_en, name_th, items: ids, status };
  });
}
