import { byId } from './rubric.mjs';

const FACTOR = { pass: 1, warn: 0.5, review: 0.5, fail: 0 };

export function computeScore(items) {
  const counts = { pass: 0, warn: 0, fail: 0, na: 0, review: 0 };
  let got = 0;
  let max = 0;
  let capped = false;
  for (const it of items) {
    const rule = byId(it.id);
    if (!rule) continue;
    counts[it.status] = (counts[it.status] ?? 0) + 1;
    if (it.status === 'na') continue;
    max += rule.weight;
    got += rule.weight * (FACTOR[it.status] ?? 0.5);
    if (rule.cap && it.status === 'fail') capped = true;
  }
  let score = max === 0 ? 0 : Math.round((100 * got) / max);
  if (capped) score = Math.min(score, 49);
  return { score, capped, counts };
}
