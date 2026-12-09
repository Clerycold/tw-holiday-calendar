// 生活時事圖卡（hook 標語、stats 對照卡）的檢查，build-news.mjs 會呼叫；測試見 news-checks.test.mjs
// 原則：圖上每個數字都要在文章結論或內文找得到；標語可以吸睛，但不能用騙點擊的字眼。
export const BANNED = ["震驚", "必看", "內幕", "竟然", "驚爆", "瘋傳", "嚇壞", "不看後悔", "秘密", "真相"];
export const HOOK_MAX = 24;

// 抽出完整數字：區塊標記（表格格、段落、換行…）換成空白，避免相鄰兩格黏成一個數字；行內標記（<b> 等）直接拿掉。
// 只有合法千分位（1,400、30,900）才當成一個數字，「1,2」是兩個數字；分數 2/3、小數 13.5 視為一個整體。
const BLOCK = /<\/?(?:td|th|tr|table|thead|tbody|p|li|ul|ol|br|div|h[1-6]|section|details|summary|dt|dd)\b[^>]*>/gi;
const numbers = s => ((s || "").replace(BLOCK, " ").replace(/<[^>]+>/g, "")
  .match(/(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:\/\d+)?/g) || []);

export function checkCard(a) {
  if (!a.hook) return [];
  const err = [];
  // 文章和圖卡用同一套規則切成完整數字（13.5、2/3 是一個整體），去掉千分位逗號後精確比對
  const tokens = new Set(numbers(`${a.answer} ${a.body}`).map(n => n.replace(/,/g, "")));
  const has = n => tokens.has(n.replace(/,/g, ""));
  for (const k of ["badge", "imgsrc"]) if (!a[k]) err.push(`有 hook 就要寫 ${k}`);
  if (!a.stats || !a.stats.length) err.push("有 hook 就要至少一張 stats（標籤 | 舊值 | 新值 | 單位）");
  if (a.hook.length > HOOK_MAX) err.push(`hook 最多 ${HOOK_MAX} 字（現在 ${a.hook.length}）`);
  for (const w of BANNED) if (a.hook.includes(w)) err.push(`hook 不要用「${w}」這種騙點擊的字`);
  for (const n of numbers(a.hook)) if (!has(n)) err.push(`hook 裡的 ${n} 在結論和內文都找不到`);
  const stats = a.stats || [];
  if (stats.length > 2) err.push("stats 最多 2 張");
  for (const s of stats) {
    if (s.length !== 4) { err.push(`stats 要 4 欄（標籤 | 舊值 | 新值 | 單位，舊值可留空）：${s.join(" | ")}`); continue; }
    for (const n of numbers(`${s[1]} ${s[2]}`)) if (!has(n)) err.push(`stats「${s[0]}」的 ${n} 在結論和內文都找不到`);
  }
  return err;
}

// 每篇文章都要有圖卡：沒有 hook 就報錯，避免又出現全文字的文章
export function requireCard(a) {
  return a.hook ? [] : ["缺少 hook（圖卡標語）：每篇都要有 hook、badge、imgsrc、stats，並在 _src/news/illust/ 放插圖，格式見 _src/news/README.md"];
}

// 圖卡的替代文字：直接由圖上的標語、生效日與數字組成，和圖永遠一致
export function cardAlt(a) {
  const st = (a.stats || []).map(([label, old, nw, unit]) =>
    old ? `${label}由 ${old}${unit ? " " + unit : ""} 調到 ${nw}${unit ? " " + unit : ""}` : `${label} ${nw}${unit ? " " + unit : ""}`);
  return `${a.hook}（${a.badge}）：${st.join("；")}。資料來源：${a.imgsrc}。`;
}
