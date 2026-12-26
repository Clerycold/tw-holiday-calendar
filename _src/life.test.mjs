// 發票對獎、電費、產假排程回歸測試：node --test _src/life.test.mjs
// 標準答案都來自官方：台電〈各類電價表及計算範例〉、台電常見問答、勞動部性平法新制 Q&A、財政部中獎號碼單
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const L = createRequire(import.meta.url)("../assets/tools/life.js");
const D = s => new Date(s + "T00:00"), k = L.key;
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.51, `${a} ≠ ${b}`);

test("電費：台電官方範例", () => {
  near(L.powerStd(400, "summer", 1), 1015);
  near(L.powerStd(800, "summer", 1), 3067);
  const share = L.summerShare(D("2026-09-13"), D("2026-11-11"));
  assert.deepEqual([share.summer, share.total], [18, 60]);
  const want = (1.78 * 240 + 2.55 * 110) * 18 / 60 + (1.78 * 240 + 2.26 * 110) * 42 / 60;
  near(L.powerBill({ kwh: 350, months: 2, share: 18 / 60 }).amount, want);
  near(L.powerTou2({ peak: 1200, off: 1000, months: 1, share: 1 }), 8535);
});
test("電費：級距邊界、兩個月加倍、各段度數加總", () => {
  assert.equal(L.powerStd(0, "summer", 1), 0);
  near(L.powerStd(120, "winter", 1), 213.6); near(L.powerStd(240, "winter", 2), 427.2);
  const r = L.powerBill({ kwh: 2500, months: 2, share: 0.5 });
  assert.equal(r.tiers.reduce((s, t) => s + t.kwh, 0), 2500);
  near(r.tiers.reduce((s, t) => s + t.amount, 0), r.amount);
  for (let i = 0, p = -1; i < 3000; i += 50) { const a = L.powerBill({ kwh: i, months: 2, share: .3 }).amount; assert.ok(a > p); p = a; }
});
test("電費：時間電價損益平衡點代回去兩邊相等", () => {
  for (const [kwh, share] of [[1000, 0], [1400, 1], [900, .3]]) {
    const p = L.touBreakEven({ kwh, months: 2, share });
    if (p > 0 && p < 1) near(L.powerTou2({ peak: kwh * p, off: kwh * (1 - p), months: 2, share }), L.powerBill({ kwh, months: 2, share }).amount);
  }
  assert.ok(L.touBreakEven({ kwh: 200, months: 2, share: 0 }) <= 0, "用電很少時時間電價不可能比較省");
});

const draw = { ym: "11509", special: "97606522", grand: "76160702", first: ["02096005", "28745017", "76740352"] };
test("發票：完整 8 碼各獎別", () => {
  const p = n => L.checkInvoice(n, draw).prize?.id;
  assert.equal(p("97606522"), "special"); assert.equal(p("76160702"), "grand"); assert.equal(p("02096005"), "first");
  assert.equal(p("12096005"), "second"); assert.equal(p("11096005"), "third"); assert.equal(p("11196005"), "fourth");
  assert.equal(p("11116005"), "fifth"); assert.equal(p("11111005"), "sixth"); assert.equal(p("11111105"), undefined);
  assert.equal(L.checkInvoice("17606522", draw).status, "none", "特別獎只差一碼也沒有獎");
});
test("發票：只輸入末幾碼", () => {
  assert.equal(L.checkInvoice("005", draw).status, "atleast"); assert.equal(L.checkInvoice("005", draw).prize.id, "sixth");
  assert.equal(L.checkInvoice("522", draw).status, "maybe"); assert.equal(L.checkInvoice("522", draw).maybe[0], "special");
  assert.equal(L.checkInvoice("702", draw).maybe[0], "grand");
  assert.equal(L.checkInvoice("123", draw).status, "none");
  const r = L.checkInvoice("9005", draw); assert.equal(r.status, "win"); assert.equal(r.prize.id, "sixth");
  assert.equal(L.checkInvoice("12", draw).status, "short"); assert.equal(L.checkInvoice("12a", draw).status, "short");
});
test("發票：開獎日、領獎期間、稅後金額", () => {
  const a = L.invoiceDates("11509"); assert.deepEqual([k(a.draw), k(a.from), k(a.to)], ["2026-11-25", "2026-12-06", "2027-03-05"]);
  const b = L.invoiceDates("11511"); assert.deepEqual([k(b.draw), k(b.from), k(b.to)], ["2027-01-25", "2027-02-06", "2027-05-05"]);
  assert.equal(L.invoiceLabel("11509"), "115 年 9～10 月"); assert.equal(L.nextYm("11511"), "11601"); assert.equal(L.nextYm("11509"), "11511");
  assert.deepEqual(L.PRIZES.map(p => L.prizeNet(p.amount)), [7960000, 1592000, 159200, 31840, 7960, 3984, 996, 200]);
});

test("產假：勞動部銜接案例", () => {
  // 2027/1/1 當天是 8 週產假最後一天 → 14 週；前一天休完 → 8 週
  assert.equal(L.maternity({ birth: D("2026-11-07") }).weeks, 14);
  assert.equal(L.maternity({ birth: D("2026-11-06") }).weeks, 8);
  const m = L.maternity({ birth: D("2027-01-05") });
  assert.equal(m.days, 98); assert.equal(k(m.end), "2027-04-12"); assert.equal(k(m.forcedEnd), "2027-03-01");
  assert.equal(k(m.earliestBack), "2027-03-02"); assert.equal(k(m.firstApplyBy), "2027-02-20");
});
test("產假：產檢假接在產假後的次一工作日", () => {
  // 勞動部舉例：產假最後一天是星期五 → 從下週一起接續 2 個工作日
  const m = L.maternity({ birth: D("2027-02-20"), antenatal: 2 });   // 98 天後最後一天 2027/5/28（五）
  assert.equal(k(m.end), "2027-05-28"); assert.equal(m.end.getDay(), 5);
  assert.deepEqual(m.antenatalDays.map(k), ["2027-05-31", "2027-06-01"]); assert.equal(k(m.back), "2027-06-02");
  assert.equal(L.maternity({ birth: D("2026-12-20"), antenatal: 2 }).antenatalDays.length, 0, "施行日前已分娩不適用合併產檢假");
});
test("產假：提前開始休、提前銷假", () => {
  const m = L.maternity({ birth: D("2027-06-20"), start: D("2027-06-07") });
  assert.equal(k(m.end), "2027-09-12");
  const e = L.maternity({ birth: D("2027-02-20"), returnWeeks: 10, antenatal: 2 });
  assert.equal(k(e.end), "2027-04-30"); assert.equal(k(e.applyBy), "2027-04-21"); assert.equal(e.antenatalDays.length, 0, "提前銷假就不能再接產檢假");
});
test("陪產假：勞動部案例", () => {
  const p = (b, used) => L.paternity({ birth: D(b), used });
  assert.equal(p("2026-12-18", 5).left, 9); assert.equal(p("2026-12-17", 5).days, 7);
  const x = p("2027-03-10", 0); assert.equal(x.days, 14); assert.equal(k(x.first), "2027-01-10"); assert.equal(k(x.last), "2027-05-08");
});
test("預產期與週數", () => {
  assert.equal(k(L.eddFromLmp(D("2026-10-01"))), "2027-07-08");
  assert.deepEqual(L.gestAge(D("2027-07-08"), D("2026-12-26")), { w: 12, d: 2, days: 86 });
});
