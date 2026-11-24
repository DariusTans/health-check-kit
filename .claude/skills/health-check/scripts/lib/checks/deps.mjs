// Item #6: known critical Next.js vulnerabilities by version.
import { finding } from '../util.mjs';

const parse = (v) => v.split('.').map(Number);
const cmp = (a, b) => {
  const x = parse(a), y = parse(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};
const inRange = (v, lo, hi) => cmp(v, lo) >= 0 && cmp(v, hi) <= 0;

// [lo, hi] inclusive vulnerable ranges
const REACT2SHELL = [
  ['15.0.0', '15.0.4'], ['15.1.0', '15.1.8'], ['15.2.0', '15.2.5'], ['15.3.0', '15.3.5'],
  ['15.4.0', '15.4.7'], ['15.5.0', '15.5.6'], ['16.0.0', '16.0.6'],
];
const MIDDLEWARE_BYPASS = [['0.0.0', '12.3.4'], ['13.0.0', '13.5.8'], ['14.0.0', '14.2.24'], ['15.0.0', '15.2.2']];

const NOTES = {
  'CVE-2025-55182': 'React2Shell: คนภายนอกสั่งรันโค้ดบนเซิร์ฟเวอร์ได้โดยไม่ต้องล็อกอิน',
  'CVE-2025-29927': 'ข้ามการตรวจสิทธิ์ใน middleware ได้',
};

export function nextVulns(version) {
  const out = [];
  if (REACT2SHELL.some(([lo, hi]) => inRange(version, lo, hi))) out.push('CVE-2025-55182');
  if (MIDDLEWARE_BYPASS.some(([lo, hi]) => inRange(version, lo, hi))) out.push('CVE-2025-29927');
  return out;
}

export function run(ctx) {
  const v = ctx.profile.nextVersion;
  if (!v) return [{ id: 6, status: 'na', findings: [] }];
  const findings = nextVulns(v).map((cve) => finding('package.json', 0, `next@${v}`, `${cve} ${NOTES[cve]} — อัปเดต Next.js เป็นเวอร์ชันที่แก้แล้ว`));
  return [{ id: 6, status: findings.length ? 'fail' : 'pass', findings }];
}
