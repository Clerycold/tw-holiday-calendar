// 驗收測試：民國西元換算、年齡、生肖（assets/tools/calc.js）。執行（repo 根目錄）：node --test _src/roc-year-checks.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const C = createRequire(import.meta.url)("../assets/tools/calc.js");
const D = s => new Date(s + "T00:00"), k = d => d && C.key(d);

// 香港天文台「公曆與農曆日期對照表」T{年}c.txt（2026-12-19 讀取），挑朔或節氣接近午夜、容易差一天的年份
const HKO = [
  [1910, "1910-02-10", "1910-02-05"], [1914, "1914-01-26", "1914-02-04"], [1915, "1915-02-14", "1915-02-05"],
  [1916, "1916-02-03", "1916-02-05"], [1919, "1919-02-01", "1919-02-05"], [1935, "1935-02-04", "1935-02-05"],
  [1947, "1947-01-22", "1947-02-04"], [1952, "1952-01-27", "1952-02-05"], [1954, "1954-02-03", "1954-02-04"],
  [1980, "1980-02-16", "1980-02-05"], [1985, "1985-02-20", "1985-02-04"], [2013, "2013-02-10", "2013-02-04"],
  [2017, "2017-01-28", "2017-02-03"], [2022, "2022-02-01", "2022-02-04"], [2027, "2027-02-06", "2027-02-04"],
  [2046, "2046-02-06", "2046-02-04"], [2050, "2050-01-23", "2050-02-03"], [2055, "2055-01-28", "2055-02-04"],
  [2083, "2083-02-17", "2083-02-03"], [2088, "2088-01-24", "2088-02-04"], [2092, "2092-02-07", "2092-02-04"],
];
test("春節、立春和香港天文台一致", () => {
  for (const [y, sf, lc] of HKO) {
    assert.equal(k(C.springFestival(y)), sf, `${y} 春節`);
    assert.equal(k(C.lichun(y)), lc, `${y} 立春`);
  }
  assert.equal(k(C.springFestival(2026)), C.key(D(Object.keys(C.TW_HOL).find(x => C.TW_HOL[x] === "春節 初一" && x.startsWith("2026")))), "和行事曆 2026 春節相同");
});
test("相鄰兩年春節相隔一個農曆年", () => {
  for (let y = C.LUNAR_Y0 + 1; y <= C.LUNAR_Y1; y++) {
    const d = Math.round((C.springFestival(y) - C.springFestival(y - 1)) / 864e5);
    assert.ok([353, 354, 355, 383, 384, 385].includes(d), `${y}：${d} 天`);
  }
});
test("民國西元換算（沒有民國 0 年）", () => {
  assert.equal(C.toRoc(2027).label, "民國 116 年");
  assert.equal(C.toRoc(1912).label, "民國 1 年");
  assert.equal(C.toRoc(1911).label, "民國前 1 年");
  assert.equal(C.fromRoc(79), 1990);
  assert.equal(C.fromRoc(-1), 1911);
});
test("生肖以春節分界、立春另列", () => {
  assert.equal(C.ganzhi(2027) + C.zodiac(2027), "丁未羊");
  assert.equal(C.ganzhi(1984), "甲子");
  let z = C.zodiacOf(D("2027-02-05"));   // 立春之後、春節之前
  assert.deepEqual([z.animal, z.lichunAnimal], ["馬", "羊"]);
  assert.equal(C.zodiacOf(D("2027-02-04")).onLichun, true);
  z = C.zodiacOf(D("1990-01-20"));
  assert.deepEqual([z.lunarYear, z.animal], [1989, "蛇"]);
});
test("足歲、虛歲、2/29 生日", () => {
  assert.equal(C.ageOf(D("1990-05-10"), D("2027-05-09")).full, 36);
  const a = C.ageOf(D("1990-05-10"), D("2027-05-10"));
  assert.deepEqual([a.full, a.birthday, a.toNext], [37, true, 366]);
  assert.equal(C.ageOf(D("2000-02-29"), D("2001-02-28")).full, 0);
  assert.equal(C.ageOf(D("2000-02-29"), D("2001-03-01")).full, 1);
  assert.equal(k(C.ageOf(D("2000-02-29"), D("2000-12-01")).next), "2001-03-01");
  assert.equal(C.ageOf(D("2026-12-19"), D("2027-02-05")).nominal, 1);   // 還沒過春節
  assert.equal(C.ageOf(D("2026-12-19"), D("2027-02-06")).nominal, 2);   // 過了春節加 1 歲
  assert.equal(C.ageOf(D("2027-01-01"), D("2026-12-31")), null);
});
test("國小入學以 9/1 分界", () => {
  assert.equal(C.schoolEntry(D("2020-09-01")).year, 2026);
  assert.equal(C.schoolEntry(D("2020-09-02")).year, 2027);
  assert.equal(C.schoolEntry(D("2020-05-01")).schoolYear, 115);
});
