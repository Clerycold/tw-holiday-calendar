// 更新中油牌價：node _src/update-fuel.mjs（repo 根目錄），之後要再跑 node _src/build-tools.mjs。
// 中油每週日中午公布、週一零時生效。資料來源：台灣中油公開的產品牌價 JSON。
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const SRC = "https://vipmbr.cpc.com.tw/opendata/mainprodlistprice", OUT = "assets/tools/fuel-data.js";
const old = createRequire(import.meta.url)("../" + OUT);
const text = process.env.FUEL_JSON ? readFileSync(process.env.FUEL_JSON, "utf8") : await fetch(SRC, { signal: AbortSignal.timeout(30000) }).then(r => { if (!r.ok) throw new Error("中油回應 " + r.status); return r.text(); });
const rows = JSON.parse(text), WANT = { p92: "92無鉛汽油", p95: "95無鉛汽油", p98: "98無鉛汽油", diesel: "超級柴油" };
const got = Object.fromEntries(Object.entries(WANT).map(([k, name]) => { const r = rows.find(x => x["產品名稱"] === name && x["型別名稱"] === "汽柴油零售"); if (!r) throw new Error("找不到 " + name); return [k, r]; }));
const dates = new Set(Object.values(got).map(r => r["牌價生效日期"]));
const raw = [...dates][0], m = /^(\d{3})(\d\d)(\d\d)$/.exec(raw || "");
if (dates.size !== 1 || !m) throw new Error("生效日期不一致或格式不對：" + [...dates].join(","));
const row = { from: `${+m[1] + 1911}-${m[2]}-${m[3]}`, ...Object.fromEntries(Object.entries(got).map(([k, r]) => [k, +r["參考牌價_金額"]])) };
for (const k of Object.keys(WANT)) if (!(row[k] >= 10 && row[k] <= 80)) throw new Error(`${WANT[k]} 價格不合理：${row[k]}`);
if (row.from < old[0].from) throw new Error("官方日期比現有資料舊");
if (row.from === old[0].from) { if (JSON.stringify(row) !== JSON.stringify(old[0])) throw new Error("同一個生效日價格卻不同，請人工確認"); console.log("沒有新資料", row.from); }
else {
  const list = [row, ...old].slice(0, 12);
  writeFileSync(OUT, `// 由 _src/update-fuel.mjs 產生，請勿手改。來源：台灣中油 ${SRC}\n(function(r){ const d = ${JSON.stringify(list)};\n  if(typeof module !== "undefined") module.exports = d; else r.FuelData = d; })(this);\n`);
  console.log("已更新", JSON.stringify(row));
}
