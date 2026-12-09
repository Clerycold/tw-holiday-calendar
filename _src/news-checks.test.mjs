// 驗收測試：圖卡標語與數字的檢查。執行（repo 根目錄）：node --test _src/news-checks.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { checkCard, requireCard, cardAlt } from "./news-checks.mjs";

const base = () => ({
  answer: "2027 年起最低工資<b>月薪 30,900 元</b>（原 29,500 元，多 1,400 元），月薪首度超過 3 萬。",
  body: "<p>時薪 205 元（原 196 元）。</p>",
  hook: "月薪首度破 3 萬！每月多 1,400 元",
  badge: "2027/1/1 起生效",
  stats: [["每月最低工資", "29,500", "30,900", "元"], ["每小時最低工資", "196", "205", "元"]],
  imgsrc: "勞動部、行政院",
});

test("正確的資料沒有錯誤", () => assert.deepEqual(checkCard(base()), []));

test("每篇文章都一定要有圖卡（hook）", () => {
  assert.ok(requireCard({ answer: "x", body: "y" }).some(e => e.includes("hook")));
  assert.deepEqual(requireCard(base()), []);
});

test("替代文字由標語與數字自動組成", () => {
  const alt = cardAlt(base());
  for (const t of ["月薪首度破 3 萬", "2027/1/1 起生效", "每月最低工資", "29,500", "30,900 元", "205 元"]) assert.ok(alt.includes(t), t);
  const b = base(); b.stats = [["年終", "", "1.5", "個月"]];
  assert.ok(cardAlt(b).includes("年終 1.5 個月") && !cardAlt(b).includes("調到"));
});

test("標語裡的數字內文找不到就報錯", () => {
  const a = base(); a.hook = "月薪首度破 3 萬！每月多 1,500 元";
  assert.ok(checkCard(a).some(e => e.includes("1,500")));
});

test("數字比對忽略千分位逗號", () => {
  const a = base(); a.hook = "每月多 1400 元";
  assert.deepEqual(checkCard(a), []);
});

test("對照卡的數字內文找不到就報錯", () => {
  const a = base(); a.stats[1][2] = "210";
  assert.ok(checkCard(a).some(e => e.includes("210")));
});

test("聳動但不實的用字報錯", () => {
  for (const w of ["震驚", "必看", "內幕", "竟然", "驚爆", "瘋傳"]) {
    const a = base(); a.hook = `${w}！每月多 1,400 元`;
    assert.ok(checkCard(a).some(e => e.includes(w)), w);
  }
});

test("標語太長報錯（最多 24 字）", () => {
  const a = base(); a.hook = "月薪首度破 3 萬！每月多 1,400 元，連續第 3 年調漲還會繼續漲下去";
  assert.ok(checkCard(a).some(e => e.includes("24")));
});

test("有 hook 就一定要有 stats、badge、imgsrc", () => {
  const a = base(); delete a.badge; a.stats = []; delete a.imgsrc;
  const e = checkCard(a).join("\n");
  assert.match(e, /badge/); assert.match(e, /stats/); assert.match(e, /imgsrc/);
});

test("stats 最多 2 張、格式是 4 欄", () => {
  const a = base(); a.stats.push(["x", "", "3", "萬"]);
  assert.ok(checkCard(a).some(e => e.includes("最多 2")));
  const b = base(); b.stats[0] = ["只有兩欄", "3"];
  assert.ok(checkCard(b).some(e => e.includes("4 欄")));
});

test("小數、分數不能只對到一部分", () => {
  const a = base(); a.answer = "費率 13.5%，曠職發 2/3。"; a.body = "";
  a.hook = "費率 13%"; a.stats = [["x", "", "13.5%", ""]];
  assert.ok(checkCard(a).some(e => e.includes("13")), "13 不能對到 13.5");
  const b = base(); b.answer = "曠職發 2/3。"; b.body = ""; b.hook = "曠職發 3"; b.stats = [["x", "", "2/3", ""]];
  assert.ok(checkCard(b).some(e => e.includes("3")), "3 不能對到 2/3");
  const c = base(); c.answer = "費率 13.5%，曠職發 2/3。"; c.body = ""; c.hook = "費率 13.5%"; c.stats = [["x", "", "2/3", ""]];
  assert.deepEqual(checkCard(c), []);
});

test("表格相鄰格、逗號分隔的數字不能黏成一個", () => {
  const a = base(); a.answer = "<table><tr><td>1</td><td>2</td></tr></table>"; a.body = "";
  a.hook = "共 12 天"; a.stats = [["x", "", "12", "天"]];
  assert.ok(checkCard(a).some(e => e.includes("12")), "相鄰儲存格");
  const b = base(); b.answer = "第 1,2 條"; b.body = ""; b.hook = "共 12 天"; b.stats = [["x", "", "12", "天"]];
  assert.ok(checkCard(b).some(e => e.includes("12")), "1,2 不是千分位");
  const c = base(); c.answer = "<p>月薪 <b>30,900</b> 元</p>"; c.body = ""; c.hook = "月薪 30,900 元"; c.stats = [["x", "", "30900", "元"]];
  assert.deepEqual(checkCard(c), [], "行內標記和千分位照常比對");
});
