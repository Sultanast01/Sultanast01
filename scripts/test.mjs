import assert from 'node:assert/strict';
import { computeStats, levels, streakSvg, contribSvg, placeholderSvg, statsSvg } from './generate.mjs';
const mk = (arr) => arr.map((c, i) => ({ date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), count: c }));
let s = computeStats(mk([0, 1, 1, 1]));
assert.equal(s.current, 3); assert.equal(s.activeToday, true); assert.equal(s.longest.len, 3); assert.equal(s.next.outfit, 'glasses');
s = computeStats(mk([1, 1, 1, 0]));            // nothing yet today: the streak is still alive until the day ends
assert.equal(s.current, 3); assert.equal(s.activeToday, false);
s = computeStats(mk([1, 1, 0, 0]));            // missed a whole day: broken
assert.equal(s.current, 0); assert.equal(s.longest.len, 2); assert.equal(s.longest.start, '2026-01-01');
s = computeStats(mk([2, 0, 1, 1, 0, 5, 5, 5, 5, 0, 1]));
assert.equal(s.longest.len, 4); assert.equal(s.total, 25); assert.equal(s.current, 1);
s = computeStats(mk(Array(40).fill(1))); assert.equal(s.next, null); assert.equal(s.current, 40);
s = computeStats([]); assert.equal(s.current, 0); assert.equal(s.total, 0);
const lv = levels([0, 1, 2, 3, 4, 8, 9, 20]); assert.equal(lv(0), 0); assert.ok(lv(1) >= 1 && lv(20) === 4);
const days = mk(Array.from({ length: 400 }, (_, i) => (i % 3 ? i % 7 : 0)));
for (const svg of [streakSvg(computeStats(days), 'x'), contribSvg(days, 'x'), placeholderSvg('streak.exe', 900, 250), streakSvg(computeStats(mk([0, 0])), 'x')]) {
  assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>')); assert.ok(!/<script|onload|href=/i.test(svg));
}
const ns = statsSvg({ prs: 14, merged: 9, commits: 1234, issues: 0 }, 'x');
assert.ok(ns.startsWith('<svg') && !/<script|onload|href=/i.test(ns) && ns.includes('numbers.exe'));
console.log('all stats checks passed');
