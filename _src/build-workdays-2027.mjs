// 產生「2027 每月工作天數」：/2027/workdays/（12 個月都在這一頁），並更新 sitemap.xml。
// 2026-12-26：原本的 /2027/workdays/01/～12/ 併入總覽，舊網址改成轉址頁，轉到總覽的 #m1～#m12。
// 執行：node _src/build-workdays-2027.mjs（在 repo 根目錄）
// 假日資料直接用 assets/tools/calc.js 的 TW_HOL（和 /tools/workdays/ 同一份），
// 並在建置時和首頁 index.html 的 HOL 逐筆比對，兩邊不一致就中止，避免頁面數字和工具算出來的不同。
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { redirectPage } from "./redirect-page.mjs";
const require_ = createRequire(import.meta.url);
const { TW_HOL } = require_("../assets/tools/calc.js");

const SITE = "https://fangjiatw.com";
const YEAR = 2027;
const UPDATED = "2026-12-26";
const UPDATED_ZH = UPDATED.split("-").map(Number).reduce((a, n, i) => a + n + ["年 ", " 月 ", " 日"][i], "").replace(/^(\d+)年/, "$1 年");
const HEADER = readFileSync(new URL("./header.html", import.meta.url), "utf8").trim();
const FONT_LINKS = readFileSync(new URL("./font-links.html", import.meta.url), "utf8").trim();
const esc = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const W = "日一二三四五六";
const pad = n => String(n).padStart(2, "0");
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const md = d => `${d.getMonth() + 1}/${d.getDate()}（${W[d.getDay()]}）`;
const mdY = d => (d.getFullYear() === 2027 ? "" : d.getFullYear() + "/") + md(d);  // 跨年的日期標出年份
const isWeekend = d => d.getDay() === 0 || d.getDay() === 6;

// ---------- 1. 假日資料一致性檢查：calc.js TW_HOL vs 首頁 HOL ----------
{
  const home = readFileSync("index.html", "utf8");
  const homeKeys = [...home.matchAll(/"(2027-\d\d-\d\d)":\["[^"]+","[hm]"\]/g)].map(m => m[1]).sort();
  const calcKeys = Object.keys(TW_HOL).filter(k => k.startsWith("2027")).sort();
  if (homeKeys.join() !== calcKeys.join()) {
    throw new Error(`2027 假日資料不一致\n首頁 HOL：${homeKeys}\ncalc.js TW_HOL：${calcKeys}`);
  }
}

// ---------- 2. 逐日計算 ----------
// 把同一個節日的不同名稱合併成一個（春節初一～補假都算「春節」），給描述與 FAQ 用
const fest = n => /春節|小年夜|除夕/.test(n) ? "春節" : n === "元旦補假" ? "元旦補假" : n.replace(/補假$/, "");
// 連假：連續 3 天以上的放假日（週末＋國定假日／補假），且裡面至少有 1 天國定假日
const off = d => isWeekend(d) || !!TW_HOL[key(d)];
const blocks = [];
for (let d = new Date(YEAR - 1, 11, 20); d <= new Date(YEAR + 1, 0, 10); d.setDate(d.getDate() + 1)) {
  if (!off(d)) continue;
  const s = new Date(d); let e = new Date(d);
  while (off(new Date(e.getFullYear(), e.getMonth(), e.getDate() + 1))) e = new Date(e.getFullYear(), e.getMonth(), e.getDate() + 1);
  const days = []; for (let x = new Date(s); x <= e; x.setDate(x.getDate() + 1)) days.push(new Date(x));
  const names = [...new Set(days.map(x => TW_HOL[key(x)]).filter(Boolean).map(fest))];
  if (days.length >= 3 && names.length) blocks.push({ s, e, len: days.length, names });
  d = new Date(e);  // 用副本往下走，不要動到已存進 blocks 的結束日
}

const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const m = i + 1, dim = new Date(YEAR, m, 0).getDate();
  let weekend = 0, wkHol = 0; const work = [], hol = [];
  for (let day = 1; day <= dim; day++) {
    const d = new Date(YEAR, i, day), k = key(d), h = TW_HOL[k];
    if (h) hol.push({ d, name: h, weekend: isWeekend(d) });
    if (isWeekend(d)) weekend++;
    else if (h) wkHol++;
    else work.push(d);
  }
  const mb = blocks.filter(b => b.s <= new Date(YEAR, i, dim) && b.e >= new Date(YEAR, i, 1));
  const r = { m, mm: pad(m), dim, weekend, wkHol, work: work.length, hours: work.length * 8, first: work[0], last: work.at(-1), hol, blocks: mb,
    festW: [...new Set(hol.filter(h => !h.weekend).map(h => fest(h.name)))] };
  if (r.work !== dim - weekend - wkHol) throw new Error(`${m} 月天數拆解對不上`);
  return r;
});
const H1 = MONTHS.slice(0, 6).reduce((a, x) => a + x.work, 0), H2 = MONTHS.slice(6).reduce((a, x) => a + x.work, 0);
const TOTAL = MONTHS.reduce((a, x) => ({ dim: a.dim + x.dim, weekend: a.weekend + x.weekend, wkHol: a.wkHol + x.wkHol, work: a.work + x.work }), { dim: 0, weekend: 0, wkHol: 0, work: 0 });
if (TOTAL.dim !== 365) throw new Error("2027 應為 365 天");

// ---------- 3. 共用版型 ----------
const TITLE_SUF = "｜放假日曆";
function page({ path, title, desc, h1, crumbs, body, faq = [] }) {
  const url = SITE + path;
  if ((title + TITLE_SUF).length < 26 || (title + TITLE_SUF).length > 38) throw new Error(`標題長度 ${(title + TITLE_SUF).length}：${title}`);
  const graph = [
    { "@type": "WebPage", name: title, url, description: desc, inLanguage: "zh-Hant-TW", dateModified: UPDATED, publisher: { "@type": "Organization", name: "放假日曆", url: SITE + "/" } },
    { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "放假日曆", item: SITE + "/" },
      ...crumbs.map(([n, u], i) => ({ "@type": "ListItem", position: i + 2, name: n, item: SITE + u }))] },
  ];
  if (faq.length) graph.push({ "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
  const faqHtml = faq.length ? `
  <section>
    <h2>常見問題</h2>
${faq.map(([q, a]) => `    <details><summary>${q}</summary><p>${a}</p></details>`).join("\n")}
  </section>` : "";
  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="google-adsense-account" content="ca-pub-1876699539464325">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}${TITLE_SUF}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/og/tools-workdays.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${FONT_LINKS}
<link rel="stylesheet" href="/assets/site.css?v=13">
<link rel="stylesheet" href="/assets/tools/tools.css?v=13">
<link rel="stylesheet" href="/assets/post.css?v=2">
<style>.wd-calc{font-variant-numeric:tabular-nums}.mlist{display:flex;flex-wrap:wrap;gap:6px}.mlist a{min-width:52px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--rule);border-radius:999px;background:var(--sheet);color:var(--ink);text-decoration:none;font-size:.9rem;padding:0 10px}.mlist a:hover{border-color:var(--c);color:var(--c)}.wd-list{display:grid;gap:12px;margin-top:14px}.wd-m{border:1px solid var(--rule);border-radius:14px;background:var(--sheet);padding:14px 18px 16px}.wd-m:target{border-color:var(--c);box-shadow:0 0 0 2px var(--cs)}.wd-m h3{margin:0;font-size:1.2rem;display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px}.wd-m h3 span{font-size:.88rem;font-weight:700;color:var(--c)}.wd-m p{margin:6px 0 0;font-size:.92rem;color:var(--muted)}.wd-m p b{color:var(--ink)}.wd-m ul{margin:10px 0 0;padding-left:1.2em;display:grid;gap:6px}</style>
<script type="application/ld+json">
${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 1)}
</script>
</head>
<body>
${HEADER}

<main class="article post post-work">
  <div>
    <div class="crumb"><a href="/">放假日曆</a> › ${crumbs.map(([n, u], i) => i === crumbs.length - 1 ? n : `<a href="${u}">${n}</a>`).join(" › ")}</div>
    <h1>${h1}</h1>
    <div class="meta">更新日期：${UPDATED_ZH} · 資料來源：人事行政總處 116 年政府行政機關辦公日曆表</div>
  </div>
${body}${faqHtml}
</main>

<footer><a href="/about/">關於我們</a> · <a href="/privacy/">隱私權政策</a> · <a href="/disclosure/">聯盟連結揭露</a><br>放假日曆｜台灣生活資訊與免費試算工具。<br>工作天數依政府行政機關辦公日曆表、週休二日計算；民間企業補假、排班制請以公司公告為準。</footer>
<script>
document.addEventListener("click", e => {
  const b = e.target.closest(".copy[data-copy]"); if(!b) return;
  const text = document.getElementById(b.dataset.copy).textContent, t = b.textContent;
  const done = ok => { b.textContent = ok ? "已複製" : "複製失敗"; setTimeout(() => b.textContent = t, 1500); };
  const legacy = () => { try{ const a = document.createElement("textarea"); a.value = text; a.setAttribute("readonly",""); a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); const ok = document.execCommand("copy"); a.remove(); done(ok); }catch(err){ done(false); } };
  if(navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => done(true), legacy); else legacy();
});
</script>
<script src="/assets/post.js?v=2" defer></script>
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "4c058fe6d8d047d290cd5fe7c73a3d15"}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
`;
}
const formula = (id, text) => `<div class="formula"><code id="${id}">${text}</code><button type="button" class="copy" data-copy="${id}">複製</button></div>`;
const monthList = `<nav class="mlist" aria-label="2027 各月份重點">${MONTHS.map(x => `<a href="#m${x.m}">${x.m} 月</a>`).join("")}</nav>`;
const money = n => n.toLocaleString("en-US");
const WAGE = 205; // 2027 年最低時薪，見 /news/2027-minimum-wage/

// ---------- 各月重點 ----------
// 2026-12-26：12 個單月頁併入本頁，每月只留該月專屬的事；共通規定（補假協商、加倍工資、Excel 公式）各寫一次。
// 內容取自原單月頁（2026-12-02 已逐條查證法條與公告），沒有新增未查證的事實。
const MONTH_POINTS = {
  1: [
    `<b>薪資新制 1/1 上路</b>：最低工資月薪 30,900 元、<a href="/news/2027-minimum-wage/">時薪 205 元</a>；勞保普通事故費率（含就業保險 1%）由 12.5% 調為 <a href="/news/2027-labor-insurance-rate/">13%</a>，薪資單上的自付額會變多。`,
    `<b>扣繳憑單</b>：公司原則上 1 月底前向國稅局申報、2/10 前交給員工（所得稅法第 92 條）。上面的 115 年度薪資，就是 5 月報稅要用的數字。`,
    `<b>軍公教年終 1/27 發</b>：115 年年終工作獎金 1.5 個月，<a href="/news/2027-civil-servant-year-end-bonus/">未滿一年怎麼算</a>另有規定。`,
    `<b>寒假 1/21（四）開始</b>，2/11 開學，有小孩的家庭可以先看<a href="/2027/hanjia/">寒假請假攻略</a>。`,
  ],
  2: [
    `<b>春節放 7 天</b>：再請 2/11、2/12 兩天，可以從 2/4 休到 2/14，共 11 天。詳見<a href="/2027/chunjie/">春節連假攻略</a>。`,
    `<b>時薪制落差最大</b>：每個工作天排 8 小時，1 月領 ${money(MONTHS[0].hours * WAGE)} 元，2 月只有 ${money(MONTHS[1].hours * WAGE)} 元，少 ${money((MONTHS[0].hours - MONTHS[1].hours) * WAGE)} 元。月薪制照領，不會因為工作天少而變少。`,
    `<b>2/28 是房屋稅基準日</b>：這天登記的所有人，要繳 5 月開徵的房屋稅（房屋稅條例第 6 條之 1）。2 月底前後買賣房屋，可以在契約裡講好怎麼分攤。`,
  ],
  3: [
    `<b>3/1 之後到 4/2 都沒有國定假日</b>，工作天和 7、8、11 月並列全年最多。3/2～3/5 請 4 天，可以從 2/27 休到 3/7，詳見 <a href="/2027/228/">228 連假攻略</a>。`,
    `<b>清明要請假的人，3 月就要先說</b>：請 4/7～4/9 三天能連休 9 天，四月初出國、賞櫻的人多。`,
    `<b>先整理報稅單據</b>：扣繳憑單、房租與醫藥費收據先收好，今年新增的扣除項目看 <a href="/news/2027-tax-filing-changes/">2027 報稅新制</a>。`,
  ],
  4: [
    `<b>清明連假 4 天</b>：再請 4/7～4/9，可以從 4/3 休到 4/11，詳見<a href="/2027/qingming/">清明連假攻略</a>。`,
    `<b>勞動節前請 4/26～4/29</b>，接政府 4/30 的補假可以連休 9 天；公司 4/30 不一定放，先看<a href="/2027/laodong/">勞動節補假規定</a>。`,
    `<b>使用牌照稅</b>：自用汽機車每年 4/1～4/30 繳，實際期限以繳款書為準。4 月有 3 天平日放假，要臨櫃繳的話記得避開。`,
  ],
  5: [
    `<b>勞動節遇週六</b>：公司如果把補假排在 5 月，你的 5 月就是 ${MONTHS[4].work - 1} 個工作天，不是 ${MONTHS[4].work} 天。`,
    `<b>綜所稅 5/1～5/31</b>：申報 115 年度（2026 年）的所得，可以先用<a href="/tools/income-tax/">所得稅試算</a>看是退稅還是補稅。`,
    `<b>房屋稅也是 5/1～5/31</b>：有房的上班族，這個月要同時準備兩筆錢。`,
  ],
  6: [
    `<b>端午節 6/9（三）只放 1 天</b>：往前或往後請 2 天休 5 天，前後各請 2 天休 9 天，詳見<a href="/2027/duanwu/">端午節請假攻略</a>。`,
    `<b>上半年結算</b>：1～6 月共 ${H1} 個工作天、${money(H1 * 8)} 小時，可以拿來核對出勤與加班時數。`,
    `<b>下一個國定假日要等到 9/15</b>，暑假想休長假，現在就要留特休。`,
  ],
  7: [
    `<b>公路使用養護安全管理費</b>：就是以前的汽車燃料使用費，115 年 5 月改名。自用車和機車每年 7 月一次徵收，起訖日期以經徵機關公告為準。看到新名稱不用急著當成詐騙，從監理機關的官方管道確認後再繳。`,
    `<b>1 月到職的人滿半年</b>：依勞動基準法第 38 條，在同一雇主工作滿 6 個月有 3 天特休，還剩幾天可以用<a href="/tools/annual-leave/">特休計算機</a>算。`,
    `<b>下半年開始</b>：7～12 月共 ${H2} 個工作天，比上半年${H2 > H1 ? `多 ${H2 - H1} 天` : H2 < H1 ? `少 ${H1 - H2} 天` : "一樣多"}。`,
  ],
  8: [
    `<b>父親節 8/8 不是國定假日</b>，2027 年剛好是週日。7、8 月合計 ${MONTHS[6].work + MONTHS[7].work} 個工作天，6/10～9/14 是全年最長沒有國定假日的一段。`,
    `<b>8/31 是地價稅基準日</b>：這天登記的土地所有權人，要繳 11 月開徵的地價稅（土地稅法第 40 條）。`,
  ],
  9: [
    `<b>教師節勞工也放假</b>：9/27（一）請 1 天，就能從 9/25 連休到 9/28，共 4 天。`,
    `<b>中秋節 9/15（三）只放 1 天</b>：請 2 天休 5 天、請 4 天休 9 天，詳見<a href="/2027/zhongqiu/">中秋節請假攻略</a>。`,
    `<b>9/22 前申請自用住宅地價稅 2‰</b>：依土地稅法第 41 條，要在開徵 40 日前提出，逾期從下一年才適用。期限以各縣市稅務局公告為準。`,
  ],
  10: [
    `<b>兩個週一放假</b>：週一的例行會議、出貨排程要提前調整。詳見<a href="/2027/guoqing/">國慶</a>、<a href="/2027/guangfu/">光復節</a>連假攻略。`,
    `<b>最長可以休 17 天</b>：請 10/12～10/15 和 10/18～10/22 共 9 天，從 10/9 休到 10/25，要看公司是否同意一次請這麼久。`,
    `<b>營業用車繳第 2 期牌照稅</b>：10/1 起一個月內繳另一半，自用車不用。`,
  ],
  11: [
    `<b>整個月沒有國定假日</b>，下一個假日是 12/24 的補假。年底趕進度容易累積加班，一個月原則上不能超過 46 小時，詳見<a href="/news/overtime-comp-time/">加班上限與補休</a>。`,
    `<b>地價稅 11/1～11/30</b>：實際期限以稅單為準，算法看<a href="/2026/land-value-tax/">地價稅試算與繳納</a>。`,
    `<b>特休剩幾天，現在開始排</b>：採曆年制的公司，多半在 12/31 結算。`,
  ],
  12: [
    `<b>請 12/27～12/30 四天</b>，可以從 12/24 連休到 2028/1/2，共 10 天，詳見<a href="/2027/xingxian/">年底連假攻略</a>。`,
    `<b>政府機關最後一個上班日是 12/30（四）</b>：最後兩週各少一個週五，結帳、交貨和請款要往前排。`,
    `<b>沒休完的特休不會不見</b>：年度終結時雇主要發給工資，或雙方協商遞延到下一年度，詳見<a href="/news/annual-leave-year-end/">特休沒休完怎麼辦</a>。`,
  ],
};
{ const miss = MONTHS.filter(x => !MONTH_POINTS[x.m]).map(x => x.m);
  if (miss.length) throw new Error("MONTH_POINTS 缺少月份：" + miss.join(", ")); }

const rankOf = x => {
  const more = MONTHS.filter(y => y.work > x.work).length, same = MONTHS.filter(y => y.work === x.work && y.m !== x.m);
  return more === 0 ? "全年最多" : more + same.length === MONTHS.length - 1 ? "全年最少" : "";
};
const monthCard = x => `      <article class="wd-m" id="m${x.m}">
        <h3>${x.m} 月<span>${x.work} 個工作天・${x.hours} 小時${rankOf(x) ? `・${rankOf(x)}` : ""}</span></h3>
        <p class="wd-calc">${x.dim} 天 − 週末 ${x.weekend} 天${x.wkHol ? ` − 平日國定假日／補假 ${x.wkHol} 天` : ""} ＝ <b>${x.work} 天</b>。第一個上班日 ${md(x.first)}，最後一個 ${md(x.last)}。</p>
        <p class="wd-hol">${x.hol.length ? `放假日：${x.hol.map(h => `${md(h.d)}${h.name}`).join("、")}。${x.blocks.length ? `連假：${x.blocks.map(b => `<b>${mdY(b.s)}～${mdY(b.e)}</b> 共 ${b.len} 天`).join("；")}。` : ""}` : "沒有國定假日或補假。"}</p>
        <ul>
${MONTH_POINTS[x.m].map(t => `          <li>${t}</li>`).join("\n")}
        </ul>
      </article>`;

// ---------- 政府補假日：公司可以另外約定 ----------
// [原假日, 落在哪天, 政府補假日 key[], 影響]。補假日要和 TW_HOL 裡名稱含「補假」的日期完全一致。
const MAKEUP = [
  ["春節初一、初二", "2/6（六）、2/7（日）", ["2027-02-09", "2027-02-10"], "2 月多 1～2 天"],
  ["和平紀念日", "2/28（日）", ["2027-03-01"], "3 月多 1 天"],
  ["兒童節", "4/4（日）", ["2027-04-06"], "4 月多 1 天"],
  ["勞動節", "5/1（六）", ["2027-04-30"], "4 月多 1 天"],
  ["國慶日", "10/10（日）", ["2027-10-11"], "10 月多 1 天"],
  ["行憲紀念日", "12/25（六）", ["2027-12-24"], "12 月多 1 天"],
  ["2028 年元旦", "2028/1/1（六）", ["2027-12-31"], "12 月多 1 天"],
];
{ const a = MAKEUP.flatMap(r => r[2]).sort().join(), b = Object.keys(TW_HOL).filter(k => k.startsWith(String(YEAR)) && /補假/.test(TW_HOL[k])).sort().join();
  if (a !== b) throw new Error(`補假日不一致\n表格：${a}\ncalc.js：${b}`); }
const MAKEUP_DAYS = MAKEUP.flatMap(r => r[2]).length;
const SALARIES = [30900, 33000, 39000, 45600, 54000];

// ---------- 4. 總覽頁 ----------
const maxW = Math.max(...MONTHS.map(x => x.work)), minM = MONTHS.reduce((a, x) => x.work < a.work ? x : a);
const maxList = MONTHS.filter(x => x.work === maxW).map(x => x.m).join("、");
const overview = page({
  path: "/2027/workdays/",
  title: `2027 每月工作天數｜全年上班 ${TOTAL.work} 天、1～12 月一覽`,
  desc: `2027 年全年 ${TOTAL.work} 個工作天。1～12 月工作天數、標準工時、放假日與請假重點一頁看完，${minM.m} 月最少 ${minM.work} 天、${maxList} 月最多 ${maxW} 天，附公司補假不同天的算法與 Excel 公式。`,
  h1: `2027 每月工作天數<br>全年上班 ${TOTAL.work} 天`,
  crumbs: [["2027 每月工作天數", "/2027/workdays/"]],
  faq: [
    ["2027 年全年有幾個工作天？", `${TOTAL.work} 天。2027 年共 365 天，扣掉 ${TOTAL.weekend} 天週六日和 ${TOTAL.wkHol} 天落在平日的國定假日或補假，以週休二日、政府行政機關辦公日曆計算，標準工時 ${money(TOTAL.work * 8)} 小時。`],
    ["2027 年哪個月工作天最少、哪個月最多？", `最少的是 ${minM.m} 月，只有 ${minM.work} 個工作天，因為春節放假。最多的是 ${maxList} 月，各有 ${maxW} 天。`],
    ["2027 年有補班日嗎？", "沒有。2027 年政府行政機關全年沒有補班日，遇到週末的國定假日改用補假，所以不會多出週六上班日。"],
    ["2 月工作天比較少，月薪會變少嗎？", "不會。月薪制是按月計薪，月薪照常發。按時薪計酬的人，薪水是時薪 × 實際工時，才會跟著排班天數變動。"],
    ["2027 年 3/1 公司沒放假，合法嗎？", "可能合法。3/1 是政府機關的補假日。勞工的和平紀念日落在週日，依勞動基準法施行細則第 23 條之 1，補假日期由勞雇雙方協商，可以排在 3/1，也可以排在別的工作日，但一定要補。"],
    ["端午節可以跟公司換到別天放嗎？", "可以協商「調移」，但一定要經過勞工本人同意，明確約定和哪一個工作日對調，而且全年國定假日的天數不能減少（勞動部說明）。"],
    ["春節期間遇到發薪日，公司要提前發嗎？", "法律沒有規定要提前。發薪的日期和方法，依勞動基準法施行細則第 7 條是勞動契約應該約定的事項，提前還是延後要看勞動契約或工作規則。約定的日期沒照發，主管機關可以限期令雇主給付（勞動基準法第 27 條）。"],
    ["2027 年 12/31 放假，是補哪一天？", "補 2028 年 1 月 1 日的元旦。2028 年元旦是週六，政府機關提前在 12/31（五）補假，算 2028 年的國定假日。勞工的元旦補假日期，由勞雇雙方協商。"],
  ],
  body: `
  <div class="answer">2027 年全年共有 <b>${TOTAL.work} 個工作天</b>、標準工時 <b>${money(TOTAL.work * 8)} 小時</b>。365 天扣掉 ${TOTAL.weekend} 天週六日，再扣 ${TOTAL.wkHol} 天落在平日的國定假日與補假；全年沒有補班日。<b>${minM.m} 月最少（${minM.work} 天）</b>，${maxList} 月最多（各 ${maxW} 天）。</div>

  <nav class="jump-links" aria-label="本頁重點">
    <a href="#table">12 個月比較表</a><a href="#months">各月重點</a><a href="#makeup">公司補假不同天</a><a href="#pay">假日上班工資</a><a href="#excel">Excel 公式</a>
  </nav>

  <section>
    <h2 id="table">2027 年 1～12 月工作天數比較表</h2>
    <p class="note table-scroll-note">左右滑動查看完整表格。</p>
    <div class="tbl" tabindex="0" role="region" aria-label="2027 年 1～12 月工作天數比較表"><table>
      <thead><tr><th>月份</th><th>工作天數</th><th>標準工時</th><th>平日國定假日</th><th>時薪 ${WAGE} 元收入</th><th>當月節日</th></tr></thead>
      <tbody>
${MONTHS.map(x => `        <tr><td><a href="#m${x.m}">${x.m} 月</a></td><td class="num"><b>${x.work}</b></td><td class="num">${x.hours}</td><td class="num">${x.wkHol}</td><td class="num">${money(x.hours * WAGE)}</td><td>${x.hol.length ? [...new Set(x.hol.map(h => fest(h.name)))].join("、") : "—"}</td></tr>`).join("\n")}
        <tr><td><b>全年</b></td><td class="num"><b>${TOTAL.work}</b></td><td class="num">${money(TOTAL.work * 8)}</td><td class="num">${TOTAL.wkHol}</td><td class="num">${money(TOTAL.work * 8 * WAGE)}</td><td></td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">以政府行政機關辦公日曆、週休二日計算。時薪收入是舉例：用 2027 年最低時薪 ${WAGE} 元、每個工作天排 8 小時計算，還沒扣勞健保，也不含國定假日工資。「當月節日」包含落在週末的假日。</p>
  </section>

  <section>
    <h2 id="months">1～12 月重點：放假、請假與繳稅</h2>
    ${monthList}
    <div class="wd-list">
${MONTHS.map(monthCard).join("\n")}
    </div>
    <p class="note" style="margin-top:12px">各種稅費的完整期限整理在<a href="/2027/tax-calendar/">2027 繳稅行事曆</a>。</p>
  </section>

  <section>
    <h2 id="makeup">公司補假和政府不同天，工作天數怎麼算？</h2>
    <p>2027 年有 ${MAKEUP_DAYS} 天是政府機關的補假日。國定假日遇到例假或休息日，勞工也要補假，但日期由<b>勞雇雙方協商</b>（勞動基準法施行細則第 23 條之 1），不一定和政府同一天。所以公司當天照常上班，不等於違法，重點是有沒有另外約定一天補給你。</p>
    <p class="note table-scroll-note">左右滑動查看完整表格。</p>
    <div class="tbl" tabindex="0" role="region" aria-label="2027 年政府補假日與工作天數影響"><table>
      <thead><tr><th>假日</th><th>原本日期</th><th>政府補假日</th><th>公司那天照常上班時</th></tr></thead>
      <tbody>
${MAKEUP.map(([n, on, ks, eff]) => `        <tr><td>${n}</td><td>${on}</td><td><b>${ks.map(k => md(new Date(k + "T00:00"))).join("、")}</b></td><td>${eff}</td></tr>`).join("\n")}
      </tbody>
    </table></div>
    <p style="margin-top:12px">算自己公司的天數：先把上面那天加回來，再從<b>公司約定的補假日所在月份</b>扣 1 天。例如公司把勞動節補假約在 5/3（一），4 月就是 ${MONTHS[3].work + 1} 天、5 月是 ${MONTHS[4].work - 1} 天，全年總數不變。</p>
  </section>

  <section>
    <h2 id="pay">國定假日或補假日上班，薪水多多少？</h2>
    <p>經勞工同意在國定假日上班，工資要加倍發給（勞動基準法第 39 條）。月薪本來就包含當天的工資，所以是在月薪之外<b>再加發 1 日工資</b>，也就是月薪 ÷ 30。約定好的補假日，性質也是國定假日，那天被叫來上班一樣加倍。</p>
    <div class="tbl"><table>
      <thead><tr><th>月薪</th><th>上班 1 天（8 小時內）多領</th><th>上班 3 天多領</th></tr></thead>
      <tbody>
${SALARIES.map(s => { if (s % 30) throw new Error("月薪範例要能被 30 整除"); return `        <tr><td class="num">${money(s)} 元</td><td class="num">${money(s / 30)} 元</td><td class="num">${money(s / 10)} 元</td></tr>`; }).join("\n")}
      </tbody>
    </table></div>
    <p style="margin-top:12px">例如春節的小年夜、除夕、初三都落在平日，3 天都來上班，就看最右邊那一欄。當天超過 8 小時的部分另外依延長工時計算，可以用<a href="/tools/overtime/">加班費計算機</a>試算。</p>
  </section>

  <section>
    <h2 id="excel">用 Excel 一次算出 12 個月的工作天數</h2>
    <p>Excel 的 NETWORKDAYS 預設只扣週六日，不知道台灣的國定假日。先照<a href="/tools/workdays/">工作天數計算</a>頁的步驟，把平日國定假日貼到「假日」工作表。接著在 A2～A13 輸入 1～12，B2 貼上這個公式，再往下拉到 B13：</p>
    ${formula("fmonth", `=NETWORKDAYS(DATE(${YEAR},A2,1),EOMONTH(DATE(${YEAR},A2,1),0),假日!A:A)`)}
    <p style="margin-top:12px">算全年用這個，結果應該是 ${TOTAL.work}：</p>
    ${formula("fyear", `=NETWORKDAYS(DATE(${YEAR},1,1),DATE(${YEAR},12,31),假日!A:A)`)}
    <p class="note" style="margin-top:8px">公司補假日和政府不同時，只要改「假日」工作表裡的日期，12 個月會一起更新。</p>
  </section>

  <section>
    <h2>算完下一步</h2>
    <div class="related">
      <a href="/tools/workdays/">工作天數計算機<small>任選起訖日，扣掉週末與國定假日</small></a>
      <a href="/2027/qingjia/">2027 全年請假攻略<small>9 個連假、特休 3～14 天怎麼排</small></a>
      <a href="/2027/calendar/">2027 行事曆下載<small>A4 可列印 PDF、每月月曆與手機桌布</small></a>
    </div>
  </section>`,
});

// ---------- 5. 輸出：總覽＋12 個舊網址的轉址頁 ----------
const out = { "2027/workdays/index.html": overview };
MONTHS.forEach(x => { out[`2027/workdays/${x.mm}/index.html`] = redirectPage(`/2027/workdays/#m${x.m}`, `2027 年 ${x.m} 月工作天數`); });
for (const [f, html] of Object.entries(out)) {
  mkdirSync(f.replace(/index\.html$/, ""), { recursive: true });
  writeFileSync(f, html);
}

// sitemap：只留總覽，舊的單月網址拿掉（轉址頁不放進 sitemap）。
let sm = readFileSync("sitemap.xml", "utf8").replace(/\r\n/g, "\n");
sm = sm.replace(/  <url>\n    <loc>https:\/\/fangjiatw\.com\/2027\/workdays\/\d\d\/<\/loc>\n    <lastmod>[^<]*<\/lastmod>\n  <\/url>\n/g, "");
const OV = /(<loc>https:\/\/fangjiatw\.com\/2027\/workdays\/<\/loc>\n    <lastmod>)[^<]*/;
if (!OV.test(sm)) throw new Error("sitemap.xml 找不到 /2027/workdays/");
sm = sm.replace(OV, `$1${UPDATED}`);
writeFileSync("sitemap.xml", sm);

console.log(`workdays 2027：總覽 1 頁＋轉址 ${Object.keys(out).length - 1} 頁，全年 ${TOTAL.work} 個工作天`);
console.table(MONTHS.map(x => ({ 月: x.m, 總天數: x.dim, 週末: x.weekend, 平日國定假日: x.wkHol, 工作天: x.work, 工時: x.hours, 第一個上班日: md(x.first), 最後一個上班日: md(x.last) })));
