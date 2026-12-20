// 驗收測試：國曆 ⇄ 農曆（assets/tools/calc.js 的 toLunar／fromLunar）。執行（repo 根目錄）：node --test _src/lunar-checks.test.mjs
// 完整驗證（2026-12-20）：1901～2100 年 73,049 天逐日和香港天文台「公曆與農曆日期對照表」T{年}c.txt 比對，0 筆不一致。
// 這裡留下容易出錯的日期當作回歸測試。
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const C = createRequire(import.meta.url)("../assets/tools/calc.js");
const D = s => new Date(s + "T00:00");

// [國曆, 農曆年, 月, 是否閏月, 日]（香港天文台官方表，2026-12-20 讀取）
const HKO = [
  ["1900-01-31", 1900, 1, false, 1],
  ["1906-04-24", 1906, 4, false, 1],   // 朔接近午夜，官方是 4/24
  ["1906-04-23", 1906, 3, false, 30],
  ["1906-05-23", 1906, 4, true, 1],
  ["1917-03-23", 1917, 2, true, 1],    // 早年曆書置閏和天文規則不同
  ["1917-04-21", 1917, 3, false, 1],
  ["1922-06-25", 1922, 5, true, 1],
  ["1922-07-24", 1922, 6, false, 1],
  ["2020-05-23", 2020, 4, true, 1],
  ["2023-03-22", 2023, 2, true, 1],
  ["2025-07-25", 2025, 6, true, 1],
  ["2026-02-16", 2025, 12, false, 29], // 2026 除夕是十二月廿九
  ["2027-01-07", 2026, 11, false, 30],
  ["2027-01-08", 2026, 12, false, 1],
  ["2027-02-06", 2027, 1, false, 1],
  ["2033-12-22", 2033, 11, true, 1],   // 2033 閏十一月
  ["2057-02-04", 2057, 1, false, 1],
  ["2061-04-20", 2061, 3, true, 1],
  ["2097-02-12", 2097, 1, false, 1],
];
test("國曆查農曆和香港天文台一致", () => {
  for (const [s, y, m, leap, d] of HKO) {
    const r = C.toLunar(D(s));
    assert.deepEqual([r.year, r.month, r.leap, r.day], [y, m, leap, d], s);
  }
});
test("農曆查國曆和香港天文台一致", () => {
  for (const [s, y, m, leap, d] of HKO) assert.equal(C.key(C.fromLunar(y, m, leap, d)), s, `${y} ${leap ? "閏" : ""}${m} 月 ${d} 日`);
});
test("每個農曆年的正月初一和春節表相同、月數正確", () => {
  for (let y = C.LUNAR_Y0; y <= C.LUNAR_Y1; y++) {
    const ms = C.lunarMonths(y);
    assert.equal(C.key(ms[0].start), C.key(C.springFestival(y)), `${y} 正月初一`);
    assert.equal(ms.length, C.leapMonthOf(y) ? 13 : 12, `${y} 月數`);
    const days = ms.reduce((a, m) => a + m.len, 0);
    if (y < C.LUNAR_Y1) assert.equal(C.key(new Date(ms[0].start.getFullYear(), ms[0].start.getMonth(), ms[0].start.getDate() + days)), C.key(C.springFestival(y + 1)), `${y} 年底接到下一年春節`);
  }
});
test("不存在的日期回傳 null", () => {
  assert.equal(C.fromLunar(2027, 6, true, 1), null, "2027 沒有閏六月");
  assert.equal(C.fromLunar(2025, 12, false, 30), null, "2025 十二月是小月");
  assert.equal(C.fromLunar(1899, 1, false, 1), null, "表外年份");
  assert.equal(C.toLunar(D("1900-01-30")), null, "1900 春節以前");
});
test("和行事曆的春節、端午、中秋一致", () => {
  const want = { "春節 初一": [1, 1], "端午節": [5, 5], "中秋節": [8, 15] };
  for (const [k, name] of Object.entries(C.TW_HOL)) {
    if (!want[name]) continue;
    const r = C.toLunar(D(k));
    assert.deepEqual([r.month, r.day, r.leap], [...want[name], false], `${k} ${name}`);
  }
});
test("月份與日期名稱", () => {
  assert.equal(C.lunarMonthName(1, false), "正月");
  assert.equal(C.lunarMonthName(6, true), "閏六月");
  assert.deepEqual([1, 10, 11, 20, 21, 30].map(C.lunarDayName), ["初一", "初十", "十一", "二十", "廿一", "三十"]);
});
