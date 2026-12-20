// 分帳計算機回歸測試：node --test _src/split-bill.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const C = createRequire(import.meta.url)("../assets/tools/calc.js");
const sum = a => a.reduce((s, x) => s + x, 0);

test("allocInt：總和不變、餘數給排前面的人", () => {
  assert.deepEqual(C.allocInt([1, 1, 1], 1000), [334, 333, 333]);
  assert.deepEqual(C.allocInt([1, 1, 1], 1001), [334, 334, 333]);
  assert.deepEqual(C.allocInt([2, 1], 100), [67, 33]);
  assert.deepEqual(C.allocInt([0, 0], 100), [0, 0]);
  for (let t = 0; t < 500; t += 37) assert.equal(sum(C.allocInt([1.3, 0.5, 2, 1], t)), t);
});

test("聚餐均分：服務費 10%、剛好湊齊", () => {
  const r = C.splitEven({ total: 2680, svc: 10, people: 4 });
  assert.equal(r.svcAmt, 268); assert.equal(r.grand, 2948);
  assert.equal(r.lo, 737); assert.equal(r.hiCount, 0); assert.equal(r.each, 737);
  const r2 = C.splitEven({ total: 1000, people: 3 });
  assert.equal(r2.lo, 333); assert.equal(r2.hiCount, 1); assert.equal(r2.collected, 1000);
});

test("聚餐均分：壽星免付、折抵、無條件進位", () => {
  const r = C.splitEven({ total: 6000, svc: 10, people: 6, free: 1, round: 10 });
  assert.equal(r.grand, 6600); assert.equal(r.payers, 5); assert.equal(r.each, 1320); assert.equal(r.extra, 0);
  const r2 = C.splitEven({ total: 5000, svc: 10, discount: 500, people: 8, round: 100 });
  assert.equal(r2.grand, 5000); assert.equal(r2.each, 700); assert.equal(r2.collected, 5600); assert.equal(r2.extra, 600);
  const r3 = C.splitEven({ total: 5000, people: 8, round: 50 });
  assert.equal(r3.each, 650);
  assert.equal(C.splitEven({ total: 1000, people: 2, round: 10 }).each, 500); // 剛好整除不多進位
  assert.equal(C.splitEven({ total: 100, people: 0 }).error, "people");
  assert.equal(C.splitEven({ total: 100, people: 2, free: 5 }).payers, 1); // 免付人數不能等於全部
});

test("各點各的：共享菜平分、服務費依比例、總和等於帳單", () => {
  const r = C.splitItems({ items: [{ name: "A", amt: 300 }, { name: "B", amt: 500 }, { name: "C", amt: 0 }], shared: 600, svc: 10 });
  assert.equal(r.base, 1400); assert.equal(r.svcAmt, 140); assert.equal(r.grand, 1540);
  assert.deepEqual(r.rows.map(x => x.pay), [550, 770, 220]);
  const r2 = C.splitItems({ items: [{ amt: 333 }, { amt: 333 }, { amt: 334 }], shared: 101, svc: 10, discount: 99 });
  assert.equal(sum(r2.rows.map(x => x.pay)), r2.grand);
});

test("旅遊結算：代墊、部分人分攤、份數、外幣", () => {
  const members = [{ name: "小明", w: 1 }, { name: "小華", w: 1 }, { name: "阿美", w: 1 }];
  // 小明付住宿 9000 三人分；小華付晚餐 1500 只有小華、阿美吃
  const r = C.settle({ members, expenses: [{ amt: 9000, payer: 0, among: [0, 1, 2] }, { amt: 1500, payer: 1, among: [1, 2] }] });
  assert.equal(r.total, 10500);
  assert.deepEqual(r.owed, [3000, 3750, 3750]);
  assert.deepEqual(r.net, [6000, -2250, -3750]);
  assert.deepEqual(r.transfers, [{ from: 2, to: 0, amt: 3750 }, { from: 1, to: 0, amt: 2250 }]);
  // 小孩算半份；日圓 10000 × 0.21
  const r2 = C.settle({ members: [{ w: 1 }, { w: 1 }, { w: 0.5 }], expenses: [{ amt: 10000, rate: 0.21, payer: 0, among: [0, 1, 2] }] });
  assert.equal(r2.total, 2100); assert.deepEqual(r2.owed, [840, 840, 420]);
  // 沒有勾分攤對象的那筆列入 bad，不計算
  const r3 = C.settle({ members, expenses: [{ amt: 100, payer: 0, among: [] }] });
  assert.deepEqual(r3.bad, [0]); assert.equal(r3.total, 0);
});

test("旅遊結算：隨機資料差額總和為 0、轉帳最多 人數−1 筆", () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 300; k++) {
    const m = 2 + Math.floor(rnd() * 7);
    const members = Array.from({ length: m }, () => ({ w: rnd() < 0.2 ? 0.5 : 1 }));
    const expenses = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => ({
      amt: Math.round(rnd() * 5000 * 100) / 100, rate: rnd() < 0.3 ? 0.2134 : 1, payer: Math.floor(rnd() * m),
      among: Array.from({ length: m }, (_, i) => i).filter(() => rnd() < 0.8),
    }));
    const r = C.settle({ members, expenses });
    assert.equal(sum(r.net), 0);
    assert.equal(sum(r.paid), r.total); assert.equal(sum(r.owed), r.total);
    assert.ok(r.transfers.length <= m - 1);
    // 照轉帳清單付完，每個人都歸零
    const bal = r.net.slice(); r.transfers.forEach(t => { bal[t.from] += t.amt; bal[t.to] -= t.amt; assert.ok(t.amt > 0); });
    assert.ok(bal.every(x => x === 0));
  }
});
