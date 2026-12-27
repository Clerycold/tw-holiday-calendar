// node --test _src/daily.test.mjs：日常小工具的計算核心
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const r = createRequire(import.meta.url), D = r("../assets/tools/daily.js"), Z = r("../assets/tools/zip-data.js"), F = r("../assets/tools/fuel-data.js");

test("計算機：先乘除後加減、括號、小數與百分比", () => {
  for (const [s, v] of [["1+2×3", 7], ["(1+2)*3", 9], ["0.1+0.2", 0.3], ["200+10%", 220], ["200-10%", 180], ["200×10%", 20], ["50%", 0.5], ["-3+5", 2], ["2*-3", -6], ["1,234,567+1", 1234568], ["1.1*3", 3.3], ["10÷4", 2.5], ["100+50%×2", 101], ["(5+5)%", 0.1], [".5+.5", 1]]) assert.equal(D.calc(s), v, s);
  for (const s of ["", "1/0", "1+", "(1+2", "1+2)", "abc", "1..2", "alert(1)"]) assert.throws(() => D.calc(s), undefined, s);
});
test("營業稅：未稅＋稅額＝含稅，含稅反推再加稅會回到原本", () => {
  assert.deepEqual(D.taxFromNet(1000), { net: 1000, tax: 50, gross: 1050 });
  assert.deepEqual(D.taxFromGross(1050), { net: 1000, tax: 50, gross: 1050 });
  for (let g = 1; g < 20000; g++) { const a = D.taxFromGross(g); assert.equal(a.net + a.tax, g); assert.ok(Math.abs(D.taxFromNet(a.net).gross - g) <= 1); }
});
test("BMI：切點落在正確的一邊，健康體重範圍真的健康", () => {
  assert.equal(D.bmi(170, 65).v.toFixed(1), "22.5"); assert.equal(D.bmi(100, 18.4).name, "體重過輕");
  for (const [kg, n] of [[18.5, "健康體重"], [23.9, "健康體重"], [24, "過重"], [27, "輕度肥胖"], [30, "中度肥胖"], [35, "重度肥胖"]]) assert.equal(D.bmi(100, kg).name, n);
  for (let cm = 140; cm <= 200; cm += 0.5) { const b = D.bmi(cm, 60); assert.equal(D.bmi(cm, b.min).name, "健康體重", cm + " min"); assert.equal(D.bmi(cm, b.max).name, "健康體重", cm + " max"); assert.equal(D.bmi(cm, +(b.max + 0.1).toFixed(1)).name, "過重", cm + " max+"); assert.equal(D.bmi(cm, +(b.min - 0.1).toFixed(1)).name, "體重過輕"); }
  assert.equal(D.bmr("m", 170, 65, 30), 1567.5); assert.equal(D.bmr("f", 160, 55, 30), 1239);
});
test("郵遞區號：371 筆，區號、地區、整串地址、舊縣名、英文都查得到", () => {
  assert.equal(Z.length, 371); assert.equal(new Set(Z.map(x => x[1])).size, 23);
  const q = s => D.zipFind(Z, s).map(x => x[0]);
  assert.deepEqual(q("台北市信義區市府路1號"), ["110"]); assert.deepEqual(q("110"), ["110"]); assert.deepEqual(q("110204"), ["110"]);
  assert.deepEqual(q("信義區"), ["110", "201"]); assert.deepEqual(q("台中市西屯區台灣大道"), ["407"]); assert.deepEqual(q("300"), ["300", "300", "300"]);
  assert.deepEqual(q("台北縣板橋市"), ["220"]); assert.deepEqual(q("桃園縣中壢市中正路"), ["320"]); assert.deepEqual(q("高雄縣鳳山市"), ["830"]); assert.deepEqual(q("Banqiao"), ["220"]);
  assert.deepEqual(q("板橋"), ["220"]); assert.deepEqual(q("高雄市鳳山區中正路"), ["830"]); assert.deepEqual(q("220新北市板橋區"), ["220"]); assert.deepEqual(q("不存在的地方"), []);
  assert.equal(q("澎湖縣").length, 6); assert.deepEqual(q("新竹市香山區"), ["300"]); assert.deepEqual(q("臺南市東區"), ["701"]); assert.deepEqual(q("釣魚台"), ["290"]);
  for (const x of Z) assert.ok(D.zipFind(Z, x[1] + x[2]).some(y => y === x), x[1] + x[2]);
});
test("抽籤：不重複、不遺漏、機率平均", () => {
  const a = Array.from({ length: 20 }, (_, i) => i);
  assert.deepEqual(D.shuffle(a).sort((x, y) => x - y), a); assert.equal(new Set(D.pick(a, 5)).size, 5);
  const g = D.groups(a, 3); assert.deepEqual(g.map(x => x.length), [7, 7, 6]); assert.deepEqual(g.flat().sort((x, y) => x - y), a);
  const c = Array(6).fill(0); for (let i = 0; i < 60000; i++) c[D.rnd(6)]++; c.forEach(x => assert.ok(Math.abs(x - 10000) < 600, String(c)));
  assert.deepEqual(D.names("小明, 小華\n阿美、\n\n 大雄 "), ["小明", "小華", "阿美", "大雄"]);
});
test("PDF 頁碼", () => {
  assert.deepEqual(D.pages("1-3,5", 6), [0, 1, 2, 4]); assert.deepEqual(D.pages("4-", 6), [3, 4, 5]); assert.deepEqual(D.pages("3～1、6", 6), [2, 1, 0, 5]);
  for (const s of ["", "0", "7", "a", "2-9", "-"]) assert.throws(() => D.pages(s, 6), undefined, s);
});
test("時差：日光節約、半小時時區、換日", () => {
  const at = (tz, s) => D.offset(tz, Date.parse(s));
  assert.equal(at("Asia/Taipei", "2027-01-15T00:00Z"), 480); assert.equal(at("America/New_York", "2027-01-15T00:00Z"), -300); assert.equal(at("America/New_York", "2027-07-15T00:00Z"), -240); assert.equal(at("Asia/Kolkata", "2027-01-15T00:00Z"), 330);
  assert.equal(new Date(D.toUtc("Asia/Taipei", 2027, 1, 1, 0, 0)).toISOString(), "2026-12-31T16:00:00.000Z");
  assert.equal(new Date(D.toUtc("Europe/London", 2027, 7, 1, 9, 0)).toISOString(), "2027-07-01T08:00:00.000Z");
  assert.deepEqual(D.shifts("America/New_York", 2027).map(x => new Date(x.at).toISOString()), ["2027-03-14T07:00:00.000Z", "2027-11-07T06:00:00.000Z"]);
  assert.deepEqual(D.shifts("Europe/Paris", 2027).map(x => new Date(x.at).toISOString()), ["2027-03-28T01:00:00.000Z", "2027-10-31T01:00:00.000Z"]);
  assert.deepEqual(D.shifts("Asia/Tokyo", 2027), []); assert.equal(D.diffText(60), "快 1 小時"); assert.equal(D.diffText(-150), "慢 2 小時 30 分"); assert.equal(D.diffText(0), "相同");
});
test("油錢與牌價資料", () => {
  assert.equal(D.fuelFill(32.7, 40), 1308); assert.equal(D.fuelFill(32.7, 40, 1), 1268);
  const t = D.fuelTrip(32.7, 360, 12); assert.equal(t.litre, 30); assert.equal(t.cost, 981); assert.ok(Math.abs(t.perKm - 2.725) < 1e-9);
  for (const x of F) { assert.match(x.from, /^\d{4}-\d\d-\d\d$/); assert.ok(x.p92 < x.p95 && x.p95 < x.p98); }
  assert.deepEqual(F.map(x => x.from), F.map(x => x.from).sort().reverse());
});
test("QR code：版本容量符合標準，Wi-Fi 特殊字元有跳脫", () => {
  assert.equal(D.dataWords(1, 0), 19); assert.equal(D.dataWords(1, 3), 9); assert.equal(D.dataWords(7, 1), 124); assert.equal(D.dataWords(40, 0), 2956); assert.equal(D.dataWords(40, 3), 1276);
  assert.equal(D.qr("a".repeat(17), "L").version, 1); assert.equal(D.qr("a".repeat(18), "L").version, 2); assert.equal(D.qr("a".repeat(2953), "L").version, 40);
  assert.throws(() => D.qr("a".repeat(2954), "L"), /太長/);
  assert.equal(D.wifi('My;Net', 'p:"1,\\', "WPA"), 'WIFI:T:WPA;S:My\\;Net;P:p\\:\\"1\\,\\\\;;');
});

test("圖片：看檔頭判斷真正格式，副檔名不準也不會認錯", () => {
  const b = (...x) => new Uint8Array(Buffer.concat(x.map(v => Buffer.from(v)))), k = u => { const r = D.imgKind(u); return r && r.label + (r.anim ? "動" : ""); };
  const box = (brand, more = "") => b([0, 0, 0, 16 + more.length], "ftyp" + brand, [0, 0, 0, 0], more);
  assert.equal(k(b([0x89], "PNG\r\n\x1a\n", new Uint8Array(40))), "PNG"); assert.equal(k(b([0xFF, 0xD8, 0xFF, 0xE0])), "JPG");
  assert.equal(k(b("RIFF", [0, 0, 0, 0], "WEBPVP8 ", new Uint8Array(9))), "WebP"); assert.equal(k(b("RIFF", [0, 0, 0, 0], "WEBPVP8X", [10, 0, 0, 0, 2, 0])), "WebP動");
  assert.equal(k(b("GIF89a", [0x21, 0xF9, 4, 0], [0x21, 0xF9, 4, 0])), "GIF動"); assert.equal(k(b("GIF89a", [0x21, 0xF9, 4, 0])), "GIF");
  assert.equal(k(box("avif")), "AVIF"); assert.equal(k(box("mif1", "miafavif")), "AVIF"); assert.equal(k(box("heic", "mif1heic")), "HEIC"); assert.equal(k(box("mp42", "isom")), null);
  assert.equal(k(b('<?xml version="1.0"?>\n<svg xmlns="x">')), "SVG"); assert.equal(k(b("<html><body>")), null); assert.equal(k(b("%PDF-1.7")), null); assert.equal(k(new Uint8Array(0)), null);
});
test("圖片：縮放、檔名、ZIP", async () => {
  assert.deepEqual(D.imgFit(4000, 3000, 1920), [1920, 1440]); assert.deepEqual(D.imgFit(800, 600, 1920), [800, 600]); assert.deepEqual(D.imgFit(4000, 1, 1000), [1000, 1]);
  assert.deepEqual(D.imgNames(["a.webp", "A.png", "圖.v2.jfif", "x<y>.PNG", ".png", "無副檔名"], "jpg"), ["a.jpg", "A (2).jpg", "圖.v2.jpg", "x_y_.jpg", "圖片.jpg", "無副檔名.jpg"]);
  const { crc32 } = await import("node:zlib"), data = Buffer.from("你好 zip"), z = Buffer.concat(D.zip([{ name: "圖.jpg", data: new Uint8Array(data) }, { name: "b.jpg", data: new Uint8Array(0) }], new Date(2026, 11, 27, 9, 30)));
  assert.equal(z.readUInt32LE(14), crc32(data)); const end = z.length - 22; assert.equal(z.readUInt32LE(end), 0x06054B50); assert.equal(z.readUInt16LE(end + 10), 2);
  const dir = z.readUInt32LE(end + 16); assert.equal(z.readUInt32LE(dir), 0x02014B50); assert.equal(z.readUInt32LE(end + 12) + dir, end);
});
