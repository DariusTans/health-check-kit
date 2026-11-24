// Readiness stages for the report ("how ready is this app for real users") and run-to-run changes.
// Every scored rubric item belongs to exactly one stage. Payments are deliberately not a stage yet.

const s = (id, items, name_th, name_en, can_th, can_en, not_th, not_en) => ({ id, items, name_th, name_en, can_th, can_en, not_th, not_en });

export const STAGES = [
  s(1, [1, 2, 9], 'ทดลองกับคนรู้จัก', 'Try it with people you know',
    'ทดลองกับคนรู้จักได้', 'Fine to try with people you know',
    'ยังไม่ควรให้ใครใช้ จนกว่าจะแก้เรื่อง key ที่หลุด', 'Not ready for anyone yet: fix the leaked keys first'),
  s(2, [3, 4, 5, 6, 7, 8, 10, 11, 25, 26, 27, 28, 29], 'เปิดให้คนทั่วไปสมัคร', 'Open sign-ups to the public',
    'เปิดให้คนทั่วไปสมัครได้', 'Ready to open sign-ups to the public',
    'ยังไม่ควรเปิดให้คนทั่วไปสมัคร', 'not ready to open sign-ups to the public'),
  s(3, [16, 17, 18], 'เก็บข้อมูลส่วนบุคคล (PDPA)', 'Collect personal data (PDPA)',
    'เก็บข้อมูลส่วนบุคคลได้', 'Ready to collect personal data',
    'ยังไม่ควรเก็บข้อมูลส่วนบุคคลของผู้ใช้จริง', 'not ready to collect real users\' personal data'),
  s(4, [12, 13, 14, 15, 19, 20, 21, 22, 23, 24], 'รองรับ user เยอะ / คุมค่า AI', 'Handle many users / control AI costs',
    'รองรับผู้ใช้จำนวนมากได้', 'Ready for many users',
    'ยังไม่พร้อมรองรับผู้ใช้จำนวนมาก', 'not ready for many users yet'),
];

function stageStatus(ids, statusOf) {
  const st = ids.map((id) => statusOf.get(id)).filter((x) => x && x !== 'na');
  if (st.length === 0) return 'na';
  if (st.includes('fail')) return 'fail';
  if (st.includes('warn') || st.includes('review')) return 'warn';
  return 'pass';
}

export function computeReadiness(items) {
  const statusOf = new Map(items.map((i) => [i.id, i.status]));
  const stages = STAGES.map((st) => ({
    id: st.id, name_th: st.name_th, name_en: st.name_en, items: st.items,
    status: stageStatus(st.items, statusOf),
    fail_ids: st.items.filter((id) => statusOf.get(id) === 'fail'),
    warn_ids: st.items.filter((id) => ['warn', 'review'].includes(statusOf.get(id))),
  }));

  let verdict_th;
  let verdict_en;
  const firstFail = stages.findIndex((x) => x.status === 'fail');
  if (firstFail === 0) {
    verdict_th = STAGES[0].not_th;
    verdict_en = STAGES[0].not_en;
  } else if (firstFail > 0) {
    const prev = stages.slice(0, firstFail).reverse().find((x) => x.status !== 'na');
    const p = STAGES[prev.id - 1];
    const f = STAGES[firstFail];
    verdict_th = `${p.can_th} แต่${f.not_th}`;
    verdict_en = `${p.can_en}, but ${f.not_en}`;
  } else if (stages.some((x) => x.status === 'warn')) {
    verdict_th = 'เปิดให้ผู้ใช้จริงได้ แต่ควรแก้ข้อ 🟡 ก่อนมีผู้ใช้เยอะ';
    verdict_en = 'Ready for real users, but fix the 🟡 items before you grow';
  } else {
    verdict_th = 'พร้อมเปิดให้ผู้ใช้จริง ตามข้อที่ตรวจจากโค้ด';
    verdict_en = 'Ready for real users, based on what we could check in the code';
  }
  return { stages, verdict_th, verdict_en };
}

const BAD = new Set(['fail', 'warn']);

/** What changed since the previous run, or null without one. */
export function computeChanges(previous, items) {
  if (!previous || typeof previous.score !== 'number') return null;
  const before = previous.statuses ?? {};
  const fixed = [];
  const added = [];
  for (const it of items) {
    const was = before[it.id];
    if (BAD.has(was) && !BAD.has(it.status) && it.status !== 'review') fixed.push(it.id);
    if (!BAD.has(was) && BAD.has(it.status)) added.push(it.id);
  }
  return { score_before: previous.score, fixed, new: added };
}
