// 更新統一發票中獎號碼：node _src/update-invoice.mjs（repo 根目錄），之後要再跑 node _src/build-tools.mjs。
// 每逢單月 25 日下午開獎後執行。資料來源：財政部稅務入口網公開的 invoice.xml（最近 6 期）。
// 抓不到或格式不對就停下來，不會改動現有檔案。加 --check 只比對、不寫檔。
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const SRC = "https://invoice.etax.nat.gov.tw/invoice.xml", OUT = "assets/tools/invoice-data.js";
// INVOICE_XML＝本機檔案，只給測試用
const get = async () => { const r = await fetch(SRC, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`財政部資料讀取失敗：HTTP ${r.status}`); return r.text(); };
const xml = process.env.INVOICE_XML ? readFileSync(process.env.INVOICE_XML, "utf8") : await get();
const draws = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
  const t = it.match(/(\d{3})年\s*(\d{2})~(\d{2})月/), n = k => (it.match(new RegExp(`<p>${k}：([\\d、]+)</p>`)) || [])[1]?.split("、");
  if (!t) throw new Error("看不懂期別：" + it.slice(0, 120));
  const d = { ym: t[1] + t[2], special: n("特別獎")?.[0], grand: n("特獎")?.[0], first: n("頭獎") };
  if (+t[3] !== +t[2] + 1 || +t[2] % 2 !== 1) throw new Error(`期別月份不對：${t[0]}`);
  if (!/^\d{8}$/.test(d.special) || !/^\d{8}$/.test(d.grand) || !(d.first?.length >= 3) || d.first.some(x => !/^\d{8}$/.test(x))) throw new Error(`${d.ym} 號碼格式不對：${JSON.stringify(d)}`);
  return d;
});
if (draws.length < 2 || draws.some((d, i) => i && d.ym >= draws[i - 1].ym)) throw new Error("期數或順序不對");
const text = `// 由 _src/update-invoice.mjs 產生，請勿手改。來源：財政部稅務入口網 ${SRC}\n(function(r){ const d = ${JSON.stringify(draws)};\n  if(typeof module !== "undefined") module.exports = d; else r.InvoiceDraws = d; })(this);\n`;
const same = existsSync(OUT) && readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") === text;
console.log(`最新一期 ${draws[0].ym}：特別獎 ${draws[0].special}、特獎 ${draws[0].grand}、頭獎 ${draws[0].first.join("、")}`);
if (same) console.log("和現有檔案相同，不用更新");
else if (process.argv.includes("--check")) { console.log("有新資料，尚未寫入"); process.exitCode = 2; }
else { writeFileSync(OUT, text); console.log("已更新", OUT, "→ 接著跑 node _src/build-tools.mjs"); }
