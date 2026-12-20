// 產生「2027 每月工作天數」：/2027/workdays/（總覽）＋ /2027/workdays/01/～12/（單月），並更新 sitemap.xml。
// 執行：node _src/build-workdays-2027.mjs（在 repo 根目錄）
// 假日資料直接用 assets/tools/calc.js 的 TW_HOL（和 /tools/workdays/ 同一份），
// 並在建置時和首頁 index.html 的 HOL 逐筆比對，兩邊不一致就中止，避免頁面數字和工具算出來的不同。
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require_ = createRequire(import.meta.url);
const { TW_HOL } = require_("../assets/tools/calc.js");

const SITE = "https://fangjiatw.com";
const YEAR = 2027;
const UPDATED = "2026-12-04";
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
const BLOCK_PAGE = [ // 連假裡出現這些假日名稱時，帶出對應攻略頁
  [/元旦補假/, "/2027/xingxian/", "年底行憲＋跨年連假攻略"], [/元旦/, "/2027/yuandan/", "元旦連假攻略"],
  [/春節|小年夜|除夕/, "/2027/chunjie/", "春節連假攻略"], [/和平紀念日/, "/2027/228/", "228 連假攻略"],
  [/兒童節|清明節/, "/2027/qingming/", "清明連假攻略"], [/勞動節/, "/2027/laodong/", "勞動節連假攻略"],
  [/國慶日/, "/2027/guoqing/", "國慶連假攻略"], [/光復節/, "/2027/guangfu/", "光復節連假攻略"], [/行憲紀念日/, "/2027/xingxian/", "行憲紀念日連假攻略"],
];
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
  const pages = [];
  hol.forEach(h => { const p = BLOCK_PAGE.find(([re]) => re.test(h.name)); if (p && !pages.some(x => x[0] === p[1]) && mb.some(b => h.d >= b.s && h.d <= b.e)) pages.push([p[1], p[2]]); });
  const r = { m, mm: pad(m), dim, weekend, wkHol, work: work.length, hours: work.length * 8, first: work[0], last: work.at(-1), hol, blocks: mb, pages,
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
<style>.wd-sum{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));margin:0}.wd-sum>div{background:var(--leave-soft);border-radius:10px;padding:10px 12px}.wd-sum dt{font-size:.8rem;color:var(--muted);font-weight:700}.wd-sum dd{margin:2px 0 0;font-weight:700;font-variant-numeric:tabular-nums}.wd-sum dd b{font-size:1.6rem;color:var(--leave)}.wd-calc{font-variant-numeric:tabular-nums}.mnav{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}.mnav a{flex:1 1 140px;min-height:44px;display:flex;align-items:center;justify-content:center;border:1px solid var(--rule);border-radius:8px;background:var(--sheet);color:var(--ink);text-decoration:none;font-weight:700;padding:8px 12px}.mnav a:hover{border-color:var(--leave);color:var(--leave)}.mlist{display:flex;flex-wrap:wrap;gap:6px}.mlist a{min-width:52px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--rule);border-radius:999px;background:var(--sheet);color:var(--ink);text-decoration:none;font-size:.9rem;padding:0 10px}.mlist a[aria-current="page"]{background:var(--leave);border-color:var(--leave);color:var(--on-brand,#fff);font-weight:700}</style>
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
const monthList = cur => `<nav class="mlist" aria-label="2027 各月份">${MONTHS.map(x => `<a href="/2027/workdays/${x.mm}/"${x.m === cur ? ' aria-current="page"' : ""}>${x.m} 月</a>`).join("")}</nav>`;
const holText = x => x.festW.length ? x.festW.join("、") : "";

// ---------- 每月專屬提醒 ----------
// 只放有根據的內容：站內已查證的文章（最低工資、勞保費率、勞動節補假、報稅）、法定的每年固定繳稅期間，
// 以及由假日資料推得出的請假組合。繳稅期間寫「依規定每年…，以繳款書為準」，遇假日順延等細節不另外推算。
const MONTH_NOTES = {
  1: [
    `<b>最低工資調整</b>：2027 年 1 月 1 日起月薪 30,900 元、時薪 205 元，1 月的薪水就要照新標準發。詳見 <a href="/news/2027-minimum-wage/">2027 最低工資調漲重點</a>。`,
    `<b>勞保費率調高</b>：1 月 1 日起勞保普通事故費率由 12.5% 調為 13%（含就業保險 1%），1 月起薪資單上的勞保自付額會變多。詳見 <a href="/news/2027-labor-insurance-rate/">2027 勞保費率</a>。`,
    `<b>寒假開始</b>：中小學 1/21（四）起放寒假，2/11 開學；有小孩的家庭可以看 <a href="/2027/hanjia/">2027 寒假日期與爸媽請假攻略</a>。`,
    `<b>年終獎金</b>：不少公司在 1～2 月發年終，單次達起扣標準要預扣 5% 所得稅，實拿多少可以用<a href="/tools/year-end-bonus/">年終獎金計算機</a>算。`,
  ],
  2: [
    `<b>春節連假</b>：2/4（四）小年夜放到 2/10（三），共 7 天，政府機關 2/11（四）恢復上班；再請 2/11、2/12 兩天，可以一路休到 2/14（日）。詳見 <a href="/2027/chunjie/">2027 春節連假攻略</a>。`,
    `<b>開工與開學</b>：依政府行政機關辦公日曆，2/11（四）恢復上班；民間企業的開工日依公司公告。家長也可以先確認孩子的開學日，提前安排接送。`,
    `<b>月薪不會因為工作天少而變少</b>：月薪制是按月計薪，2 月工作天比較少，月薪照常發；春節國定假日如果出勤，工資要加倍發給，可以用<a href="/tools/overtime/">加班費計算機</a>算。`,
    `<b>月底接 228 連假</b>：2/27（六）～3/1（一）連休 3 天，3/1 是補假，算在 3 月的工作天裡。`,
  ],
  3: [
    `<b>3/1（一）和平紀念日補假</b>：2/28 落在週日，政府機關改在 3/1 補假，2/27～3/1 連休 3 天；再請 3/2～3/5 四天，可以休到 3/7。詳見 <a href="/2027/228/">2027 228 連假攻略</a>。`,
    `<b>月中到月底沒有假</b>：3/2 起要一路上班到 4/2，想在清明連假前後請假的人，可以先跟主管排好。`,
    `<b>清明請假要提早說</b>：請 4/7～4/9 三天就能連休 9 天（4/3～4/11），四月初出國、賞櫻的人多。詳見 <a href="/2027/qingming/">2027 清明連假攻略</a>。`,
  ],
  4: [
    `<b>兒童節、清明連假</b>：4/3（六）～4/6（二）連休 4 天，其中 4/5、4/6 落在平日；再請 4/7～4/9，可以休到 4/11。`,
    `<b>4/30（五）勞動節補假只限政府機關</b>：勞動節 5/1 是週六，政府機關改在 4/30 補假；民間企業的勞工補假日期由勞雇雙方協商，不一定是 4/30。詳見 <a href="/2027/laodong/">2027 勞動節連假攻略</a>。`,
    `<b>使用牌照稅</b>：非營業用汽機車的使用牌照稅，依規定每年 4/1～4/30 繳納，實際期限以繳款書為準。`,
  ],
  5: [
    `<b>勞動節遇週六</b>：5/1 是週六，勞工依勞動基準法應另外補假，日期由勞雇雙方協商。所以民間企業 5 月的實際工作天數，可能因為補假而比本頁少 1 天。`,
    `<b>綜所稅申報</b>：5/1～5/31 申報 115 年度綜合所得稅，申報前可以先用<a href="/tools/income-tax/">所得稅試算</a>估算要繳或可退多少。`,
    `<b>房屋稅</b>：依規定每年 5/1～5/31 繳納，實際期限以繳款書為準。`,
  ],
  6: [
    `<b>端午節 6/9（三）只放 1 天</b>：請 6/7～6/8 或 6/10～6/11，可以連休 5 天；前後各請 2 天，可以從 6/5 休到 6/13，共 9 天。詳見 <a href="/2027/duanwu/">2027 端午節請假攻略</a>。`,
    `<b>上半年結算</b>：2027 年 1～6 月共 ${H1} 個工作天，標準工時 ${H1 * 8} 小時，可以拿來核對上半年的出勤與加班時數。`,
  ],
  7: [
    `<b>整個月沒有國定假日</b>：7 月和 8 月連續兩個月都沒有國定假日，想在暑假休長假，要靠特休；可以用<a href="/#planner">請假計算器</a>看全年怎麼排。`,
    `<b>公路使用養護安全管理費</b>（原汽車燃料使用費）：自用車和機車每年 7 月一次徵收，實際起訖日期以經徵機關公告為準。`,
    `<b>下半年開始</b>：2027 年 7～12 月共 ${H2} 個工作天，比上半年${H2 > H1 ? `多 ${H2 - H1}` : H2 < H1 ? `少 ${H1 - H2}` : "一樣多，"}${H2 === H1 ? "" : " 天"}。`,
  ],
  8: [
    `<b>沒有國定假日</b>：父親節 8/8 不是國定假日，不放假（2027 年剛好是週日）。`,
    `<b>7、8 月合計 ${MONTHS[6].work + MONTHS[7].work} 個工作天</b>：連續兩個月沒有國定假日；從 6/10 端午節後到 9/14，是全年最長沒有國定假日的一段，下一個假日是 9/15 中秋節。`,
  ],
  9: [
    `<b>兩個單日假</b>：中秋節 9/15（三）、教師節 9/28（二）都只放 1 天。`,
    `<b>教師節最划算</b>：請 9/27（一）一天，就能從 9/25（六）連休到 9/28（二），共 4 天；再加請 9/29～10/1，可以休到 10/3，共 9 天。`,
    `<b>中秋節</b>：請 9/13～9/14 或 9/16～9/17，可以連休 5 天；前後各請 2 天，可以從 9/11 休到 9/19，共 9 天。詳見 <a href="/2027/zhongqiu/">2027 中秋節請假攻略</a>。`,
  ],
  10: [
    `<b>兩個連假</b>：10/9（六）～10/11（一）國慶連假（10/11 補假），10/23（六）～10/25（一）光復節連假。詳見 <a href="/2027/guoqing/">國慶</a>、<a href="/2027/guangfu/">光復節</a>連假攻略。`,
    `<b>一次休 17 天</b>：請 10/12～10/15 和 10/18～10/22 共 9 天，可以從 10/9 一路休到 10/25；要看公司是否同意一次請這麼久。`,
    `<b>排程提醒</b>：10 月兩個週一放假，週一的例行會議、出貨排程要提前調整。`,
  ],
  11: [
    `<b>沒有國定假日</b>：11/1～11/30 整個月都要上班，下一個假日是 12/24（五）行憲紀念日補假；想在年底前休息，要靠特休。`,
    `<b>地價稅</b>：依規定每年 11/1～11/30 繳納，實際期限以繳款書為準；怎麼算可以參考 <a href="/2026/land-value-tax/">地價稅試算與繳納</a>。`,
    `<b>年底前檢查特休</b>：採曆年制的公司，特休多半在 12/31 結算，還沒休完的天數可以趁 11、12 月排掉；不確定還有幾天，可以用<a href="/tools/annual-leave/">特休計算機</a>算。`,
  ],
  12: [
    `<b>兩個平日補假</b>：12/24（五）行憲紀念日補假、12/31（五）元旦補假；請 12/27～12/30 四天，可以從 12/24 連休到 2028/1/2，共 10 天。詳見 <a href="/2027/xingxian/">年底連假攻略</a>。`,
    `<b>全年最後一個上班日是 12/30（四）</b>：依政府行政機關辦公日曆，12/30（四）是當年最後一個工作日，可作為年底結帳、交貨與請款的排程參考。實際期限以公司規定或合約約定為準。`,
    `<b>未休特休</b>：年度終結還沒休完的特休，雇主應發給工資；勞雇雙方也可以協商遞延到下一年度。`,
  ],
};

// ---------- 每月專屬內容（2026-12-02 補強）----------
// 來源：_src/news/drafts/adsense-workdays-months.md（寫手 2026-12-02），已依查證員報告 checker-2026-12-02-adsense-drafts.md 修正。
// html：單月頁「薪資與法規重點」段落；faq：接在自動產生的 FAQ 後面，並寫進 FAQPage JSON-LD。
// 金額例子都是舉例：1 日工資＝月薪 ÷ 30；時薪例子＝205 元 × 8 小時 × 當月工作天。
const MONTH_EXTRA = {
  1: { html: `
    <h3>1/1 元旦上班，月薪 33,000 元要多拿多少</h3>
    <p>元旦是 2027 年第一個國定假日，落在週五，勞工當天應該放假，工資照給。經勞工同意在元旦上班，勞動基準法第 39 條規定工資要加倍發給。月薪制的人，元旦那天的工資本來就含在月薪裡，所以「加倍」的意思是在月薪之外，再加發 1 日工資。舉例來說，月薪 33,000 元，1 日工資是 33,000 ÷ 30 ＝ 1,100 元（依前勞委會 96 年函，月薪制 1 日工資可用月薪 ÷ 30 推算）；元旦上班 8 小時，1 月薪資要多 1,100 元。超過 8 小時的部分另外依延長工時計算，可以用<a href="/tools/overtime/">加班費計算機</a>試算。</p>
    <p>2027 年 1 月只有元旦這 1 天平日國定假日，工作天是 20 天，比 3 月、7 月、8 月、11 月的 22 天少 2 天。按時薪計酬的人，薪水會直接跟著排班天數變動，下一個月的 2 月落差最大。</p>

    <h3>1 月底：公司要申報扣繳憑單</h3>
    <p>依所得稅法第 92 條，公司（扣繳義務人）要在每年 <b>1 月底前</b>，把上一年度替每位員工扣繳的稅款開具扣繳憑單，向國稅局申報，並在 <b>2 月 10 日前</b>把扣繳憑單交給員工。1 月如果遇到連續 3 日以上的國定假日，申報期限延到 2/5、填發期限延到 2/15。公司已經扣了稅、卻沒在期限內申報或填發，依第 114 條會被限期補報，並處 1,500 元以上、20,000 元以下罰鍰。員工這邊不用做什麼，2 月中前還沒拿到扣繳憑單，可以先問人資。這張憑單上的 115 年度薪資，就是 2027 年 5 月報稅要用的數字，報稅新規定可以看 <a href="/news/2027-tax-filing-changes/">2027 年 5 月報稅新制</a>。</p>

    <h3>軍公教年終 1/27 發</h3>
    <p>行政院核定的 115 年軍公教年終工作獎金是 1.5 個月，在 116 年（2027 年）1 月 27 日發給；軍職人員的發放日，國防部可以另外訂。在職未滿一年、考績丙等以下怎麼算，整理在 <a href="/news/2027-civil-servant-year-end-bonus/">115 年軍公教年終獎金</a>。民間公司不用比照，詳見<a href="/news/year-end-bonus-rules/">年終獎金規定</a>。</p>`,
    faq: [
      ["2027 年 1 月 1 日元旦上班，月薪制怎麼算？", "依勞動基準法第 39 條，經勞工同意上班，工資要加倍發給。月薪已經包含當天的工資，所以要在月薪之外再加發 1 日工資，也就是月薪 ÷ 30。例如月薪 33,000 元，就是多 1,100 元。"],
      ["扣繳憑單什麼時候會拿到？", "依所得稅法第 92 條，公司要在 1 月底前向國稅局申報，2 月 10 日前交給員工；1 月遇到連續 3 日以上國定假日時，分別延到 2/5 和 2/15。"],
      ["公司沒有給扣繳憑單，會被罰嗎？", "會。公司已經扣繳稅款，卻沒在期限內申報或填發扣繳憑單，依所得稅法第 114 條，除了限期補報或填發，還要處 1,500 元以上 20,000 元以下罰鍰。"],
    ] },
  2: { html: `
    <h3>勞工的春節：3 天平日國定假日、2 天要補假</h3>
    <p>2027 年勞工的春節國定假日共 5 天：小年夜 2/4（四）、除夕 2/5（五）、初一 2/6（六）、初二 2/7（日）、初三 2/8（一）。初一、初二落在週末，依勞動基準法施行細則第 23 條之 1，週休二日的勞工要在其他工作日另外補假，日期由勞雇雙方協商。政府機關把補假排在 2/9、2/10，公司可以跟著放，也可以另外約定。勞動部也說明，約定好的補假日，性質就是國定假日。</p>
    <p>春節期間經勞工同意上班，工資要加倍發給（勞動基準法第 39 條）。舉例：月薪 42,000 元的人，1 日工資是 1,400 元；小年夜、除夕、初三這 3 天都上班，2 月薪資要多 4,200 元。約定好的補假日如果也來上班，同樣加倍。</p>

    <h3>時薪制：2 月排班少，薪水差很多</h3>
    <p>月薪制的人，2 月月薪照常發。按時薪計酬的人就不一樣，薪水是時薪 × 實際工時。舉例：時薪 205 元（2027 年最低工資），每個工作天排 8 小時，1 月 20 個工作天可以領 32,800 元；2 月只有 15 個工作天，是 24,600 元，少了 8,200 元。打工族的權益，可以看<a href="/news/student-part-time-work/">寒假打工注意事項</a>。</p>

    <h3>2/28：今年房屋稅由誰繳，就看這天</h3>
    <p>房屋稅條例第 6 條之 1 規定，房屋稅以<b>每年 2 月的最後一天</b>為納稅義務基準日。2027 年 2 月只有 28 天，所以 2/28 那天登記的房屋所有人，要繳 5 月開徵的房屋稅。在 2 月底前後買賣房屋的人，可以在契約裡先講好這一期房屋稅怎麼分攤。2 月可先核對去年薪資和扣繳稅額，試算 5 月要繳還是退。公司符合免填發規定時，可以向公司索取憑單，詳見<a href="/news/year-end-bonus-tax-refund/#section-3">扣繳憑單怎麼查</a>。</p>`,
    faq: [
      ["春節期間遇到發薪日，公司要提前發嗎？", "法律沒有規定要提前。勞動基準法第 23 條要求工資定期發給；發薪的日期和方法，依施行細則第 7 條是勞動契約應該約定的事項。所以遇到春節是提前還是延後，要看勞動契約或工作規則。約定的日期沒照發，主管機關可以限期令雇主給付（第 27 條）。"],
      ["2027 年初一、初二遇到週末，勞工有補假嗎？", "有。依勞動基準法施行細則第 23 條之 1，國定假日遇到例假或休息日應該補假，日期由勞雇雙方協商，不一定是政府的 2/9、2/10。"],
      ["小年夜也是勞工的國定假日嗎？", "是。勞動部說明勞工每年有 16 天國定假日，包含小年夜、除夕和春節初一到初三。2027 年小年夜是 2/4（四），經同意上班，工資加倍發給。"],
    ] },
  3: { html: `
    <h3>3/1 是政府補假，勞工的補假不一定在這天</h3>
    <p>和平紀念日 2/28 落在週日。政府機關依辦公日曆在 3/1（一）補假，勞工的補假則依勞動基準法施行細則第 23 條之 1，由勞雇雙方協商，在其他工作日排定。所以同樣是 3/1，有的公司放假、有的照常上班，兩種都可能合法。重點是公司有沒有另外約定一天補休，而不是 3/1 有沒有放。</p>
    <p>如果公司和政府一樣，把 3/1 約定為補假日，當天被叫來上班，就等於在國定假日上班，工資要加倍。舉例：月薪 39,000 元，1 日工資 1,300 元，3/1 上班 8 小時，3 月薪資要多 1,300 元。</p>

    <h3>全年工作天最多的月份之一</h3>
    <p>3 月扣掉 3/1 後還有 22 個工作天，和 7 月、8 月、11 月並列全年最多。時薪 205 元、每個工作天排 8 小時，3 月可以領 36,080 元，比 2 月多 11,480 元。排班制的店家，3 月需要的人力也會明顯比 2 月多。</p>

    <h3>3/1 起完工的新房子，房屋稅併入下一期</h3>
    <p>房屋稅條例第 6 條之 1 規定，每年 3/1 到 6/30 之間新建、增建或改建完成的房屋，這段期間的房屋稅併入下一期課徵。剛交屋的人，如果房子是 3 月以後才完工，2027 年 5 月可能還不會收到這間房子的房屋稅單。</p>

    <h3>報稅前的準備月</h3>
    <p>扣繳憑單到 3 月應該都已經拿到了，綜合所得稅要到 5/1～5/31 才申報（所得稅法第 71 條）。3 月可以先把扣繳憑單、房租收據、醫藥費收據整理好。115 年度新增的扣除項目可以看 <a href="/news/2027-tax-filing-changes/">2027 年 5 月報稅新制</a>；年終被預扣的稅會不會退，可以看<a href="/news/year-end-bonus-tax-refund/">年終預扣稅報稅時會退嗎</a>。</p>`,
    faq: [
      ["2027 年 3/1 公司沒放假，合法嗎？", "可能合法。3/1 是政府機關的補假日。勞工的和平紀念日落在週日，依勞動基準法施行細則第 23 條之 1，補假日期由勞雇雙方協商，可以排在 3/1，也可以排在別的工作日，但一定要補。"],
      ["補假日被叫去上班，工資怎麼算？", "勞動部說明，約定好的補假日性質就是國定假日。經同意上班，工資依勞動基準法第 39 條加倍發給，月薪制的人在月薪之外加發 1 日工資。例如月薪 39,000 元，就是多 1,300 元。"],
      ["3 月才交屋的新房子，5 月要繳房屋稅嗎？", "依房屋稅條例第 6 條之 1，3/1～6/30 之間新建、增建或改建完成的房屋，這段期間的房屋稅併入下一期課徵。"],
    ] },
  4: { html: `
    <h3>兒童節、清明節：一天直接放，一天要補假</h3>
    <p>2027 年兒童節 4/4 是週日，清明節 4/5 是週一。對週休二日的勞工來說，清明節 4/5 當天就放假，兒童節則要另外補假（勞動基準法施行細則第 23 條之 1）。政府機關把兒童節補假排在 4/6（二），所以 4/3～4/6 連休 4 天。清明節經同意上班，工資加倍：月薪 48,000 元，1 日工資 1,600 元，4/5 上班 8 小時要多 1,600 元。</p>

    <h3>4/1～4/30：使用牌照稅</h3>
    <p>依使用牌照稅法第 10 條，使用牌照稅在<b>每年 4/1 起一個月內</b>一次徵收；營業用車輛則分兩次，在 4/1 和 10/1 起各一個月內，各繳一半。稅務機關會在開徵前把繳款書寄給車主，並公告各類車輛的稅額和徵稅起訖日期，實際繳納期間以繳款書為準。沒在繳款書的期限內繳清，依同法第 25 條要加徵滯納金：稅捐稽徵法第 20 條規定，每逾 3 天加徵 1%，逾 30 天還沒繳就移送強制執行。2027 年 4 月有 3 天平日放假（4/5、4/6、4/30），要臨櫃繳的話，記得避開這幾天。</p>

    <h3>4/30 勞動節補假只是政府的</h3>
    <p>勞動節 5/1 是週六，政府機關提前在 4/30（五）補假。勞工的補假日一樣由勞雇協商，所以 4 月的實際工作天數，可能因為公司補假排在哪天，而和本頁差 1 天。想接成長假，請假攻略頁的方案是請 4/26～4/29，連休 9 天，詳見 <a href="/2027/laodong/">2027 勞動節連假攻略</a>。</p>
    <p>4 月扣掉 3 天平日假後是 19 個工作天，比 3 月少 3 天，和 10 月並列全年第二少。時薪 205 元、每個工作天排 8 小時，4 月是 31,160 元，比 3 月少 4,920 元。</p>`,
    faq: [
      ["使用牌照稅晚繳會怎樣？", "依使用牌照稅法第 25 條加徵滯納金。稅捐稽徵法第 20 條規定，每逾 3 天加徵 1%，逾 30 天仍未繳納就移送強制執行。實際繳納期間以繳款書為準。"],
      ["2027 年清明節 4/5 上班，月薪制怎麼算？", "清明節是勞工的國定假日，經同意上班，工資加倍發給（勞動基準法第 39 條），也就是在月薪之外再加發 1 日工資。例如月薪 48,000 元，就是多 1,600 元。"],
      ["兒童節 4/4 是週日，勞工補哪一天？", "依勞動基準法施行細則第 23 條之 1，由勞雇雙方協商排定。政府機關是在 4/6（二）補假，公司可以跟著放，也可以另外約定別天。"],
    ] },
  5: { html: `
    <h3>5/1～5/31：申報 115 年度綜合所得稅</h3>
    <p>所得稅法第 71 條規定，每年 5/1～5/31 申報上一年度的綜合所得稅。2027 年 5 月申報的是 <a href="/news/2027-tax-filing-changes/">115 年度所得</a>，也就是 2026 年實際領到的薪水和年終；5/31 是週一，不要拖到最後一天才申報。要補稅的人要在申報前自行繳納，計算時可以減除已經被扣繳的稅款。全年所得沒超過免稅額加標準扣除額、原本可以免申報的人，如果想把被扣繳的稅退回來，仍然要申報。</p>
    <p>逾期的後果分成兩種。<b>沒繳</b>：國稅局核定、寄發繳款書後，沒在繳款書的期限內繳清，依所得稅法第 112 條加徵滯納金，稅捐稽徵法第 20 條規定每逾 3 天加徵 1%，逾 30 天移送強制執行，另外還要按日加計利息。<b>沒申報</b>：被國稅局查到有應課稅的所得，依第 110 條，除了補稅，還可以按補徵稅額處 3 倍以下罰鍰。可以先用<a href="/tools/income-tax/">所得稅試算</a>算算看是退稅還是補稅。</p>

    <h3>5/1～5/31：同一個月還有房屋稅</h3>
    <p>房屋稅條例第 6 條之 1 規定，房屋稅在<b>每年 5/1～5/31</b>一次徵收，課稅期間是上一年 7/1 到當年 6/30，由 2/28 那天登記的所有人繳納。沒在稅單的限繳日期內繳清，依第 18 條加徵滯納金，一樣是每逾 3 天加徵 1%。有房的上班族，5 月要同時準備所得稅和房屋稅兩筆錢。</p>

    <h3>勞動節：月薪 30,900 元的人</h3>
    <p>2027 年勞動節 5/1 是週六，週休二日的勞工要另外補假。約定的補假日如果被叫來上班，一樣加倍：月薪 30,900 元（2027 年最低工資）的人，1 日工資 1,030 元。5 月扣掉週末有 21 個工作天；公司如果把勞動節補假排在 5 月，就會變成 20 天。</p>`,
    faq: [
      ["2027 年 5 月申報的是哪一年的所得？", "115 年度，也就是 2026 年 1～12 月的所得。申報期間是 5/1～5/31（所得稅法第 71 條）。"],
      ["所得稅晚繳會被罰多少？", "國稅局核定、寄發繳款書後，沒在期限內繳清，依所得稅法第 112 條加徵滯納金。稅捐稽徵法第 20 條規定，每逾 3 天加徵 1%，逾 30 天移送強制執行，另外還要按日加計利息。"],
      ["房屋稅和所得稅都在 5 月，期限一樣嗎？", "法定期間都是 5/1～5/31（所得稅法第 71 條、房屋稅條例第 6 條之 1），但房屋稅實際的限繳日期，以稅單為準。"],
    ] },
  6: { html: `
    <h3>端午節 6/9 上班：月薪 54,000 元多拿 1,800 元</h3>
    <p>端午節 6/9 是週三，勞工和政府機關都只放這一天，沒有補假的問題。經勞工同意在端午節上班，工資加倍（勞動基準法第 39 條）。舉例：月薪 54,000 元，1 日工資 1,800 元，端午上班 8 小時，6 月薪資要多 1,800 元。</p>

    <h3>不想加倍、想換天放：調移要本人同意</h3>
    <p>有些公司會希望把端午節「換」到別天放，勞動部稱為「調移」。調移要符合幾個條件：一定要經過勞工本人同意，不能只靠公司公告；要明確約定端午節和哪一個工作日對調；而且全年國定假日的天數不能因此減少。調移之後，6/9 就是正常上班日，不用加倍；約定放假的那一天如果又被叫來上班，那天的工資就要加倍。</p>

    <h3>6/30：房屋稅的課稅期間到這天為止</h3>
    <p>5 月繳的房屋稅，課稅期間是上一年 7/1 到當年 6/30（房屋稅條例第 6 條之 1）。也就是說，2027 年 5 月那張稅單，算的是 2026/7/1～2027/6/30 這一年。</p>

    <h3>端午之後，下一個國定假日在 9 月</h3>
    <p>端午節之後，下一個國定假日是 9/15 中秋節，中間的 7 月、8 月整整兩個月沒有國定假日。6 月有 21 個工作天，和 5 月一樣；時薪 205 元、每天排 8 小時是 34,440 元，7 月會再多 1 天。端午只放 1 天，政府機關和週休二日的民間公司，6 月的工作天數都一樣。想在暑假出遊，可以參考<a href="/2027/qingjia/">請假攻略</a>裡端午前後各請 2 天、6/5～6/13 連休 9 天的排法，或者把特休留到 9 月中秋、教師節。全年還有幾天特休，可以用<a href="/tools/annual-leave/">特休計算機</a>算。</p>`,
    faq: [
      ["端午節可以跟公司換到別天放嗎？", "可以協商「調移」，但一定要經過勞工本人同意，明確約定和哪一個工作日對調，而且全年國定假日的天數不能減少（勞動部說明）。"],
      ["2027 年端午節上班，工資怎麼算？", "8 小時以內是工資加倍，月薪制的人在月薪之外加發 1 日工資（月薪 ÷ 30）。超過 8 小時的部分另外依延長工時計算，可以用加班費計算機試算。"],
    ] },
  7: { html: `
    <h3>7 月要繳的車輛費用：汽車燃料使用費改名了</h3>
    <p>以前每年 7 月繳的「汽車燃料使用費」，交通部在 115 年 5 月 21 日把相關辦法改名為《公路使用養護安全管理費徵收及分配辦法》。依辦法第 6 條，<b>自用車和機車在每年 7 月一次徵收</b>，營業車則是在 3、6、9、12 月分季徵收，7 月不是營業車的徵收月份。實際的開徵起訖日期和費額，由經徵機關在開徵前公告。機車也在 7 月徵收的範圍內，騎機車的人也要留意 7 月的繳費通知。</p>
    <p>沒有按時繳，經徵機關會先寄催繳通知書；過了催繳期限還是沒繳，依公路法第 75 條，欠繳金額累計達 900 元以上的，處 300 元以上 3,000 元以下罰鍰，並且停止辦理車輛異動或換發牌照。名稱改了，帳單長得可能也不一樣。看到「公路使用養護安全管理費」不用急著當成詐騙，但一樣要從監理機關的官方管道確認後再繳。</p>

    <h3>1 月到職的人，7 月有第一筆特休</h3>
    <p>勞動基準法第 38 條規定，在同一雇主繼續工作滿 6 個月，就有 3 天特休。2027 年 1 月到職的人，7 月就滿半年，滿 1 年時再有 7 天；雇主在勞工符合特休條件時，應該告知勞工排定特休。特休日期由勞工排定；雇主有企業經營上的急迫需求時，法條只允許雙方協商調整。</p>
    <p>7 月是下半年第一個月，有 22 個工作天，沒有國定假日。時薪 205 元、每個工作天排 8 小時是 36,080 元，比 6 月多 1,640 元，和 3 月、8 月、11 月並列全年最高。月薪制的人薪水不變，但沒有假可以接，休假只能靠特休。暑假想請長假的人，最好先跟主管和同事把日期講好。</p>`,
    faq: [
      ["2027 年還要繳汽車燃料使用費嗎？", "這筆費用已經改名為「公路使用養護安全管理費」（交通部 115 年 5 月 21 日修正發布）。依辦法第 6 條，自用車和機車在每年 7 月一次徵收，實際起訖日期以經徵機關公告為準。"],
      ["公路使用養護安全管理費沒繳會怎樣？", "經徵機關會先寄催繳通知書。屆期還是沒繳，依公路法第 75 條，欠繳累計達 900 元以上的，處 300～3,000 元罰鍰，並停止辦理車輛異動或換發牌照。"],
      ["7 月沒有國定假日，公司可以不讓我請特休嗎？", "特休日期由勞工排定（勞動基準法第 38 條）。雇主在企業經營上有急迫需求時，法條只允許雙方協商調整；勞工因個人因素，也可以提出協商。"],
    ] },
  8: { html: `
    <h3>8/31：今年地價稅由誰繳，就看這天</h3>
    <p>土地稅法第 40 條規定，地價稅以<b>每年 8/31</b>為納稅義務基準日，依地政機關的地價歸戶資料，核定 11 月要繳的當年地價稅。所以 8 月底前後過戶的土地，誰是 8/31 登記的所有權人，誰就會收到今年的地價稅單。2027 年 8/31 是週二。買賣房地的人，可以在契約裡約定這一期地價稅怎麼分攤，但稅單還是依 8/31 的登記寄出。</p>
    <p>想讓自住的房子適用自用住宅 2‰ 稅率，要在 9 月下旬的申請期限前提出（見 9 月），最晚 9/22 前送件。8 月剛買房、剛遷戶籍的人，可以趁 8 月先把文件準備好。地價稅怎麼算，可以看<a href="/2026/land-value-tax/">地價稅試算與繳納</a>。</p>

    <h3>父親節不放假，7、8 月合計 44 個工作天</h3>
    <p>8 月沒有任何國定假日，週一到週五都是上班日。8/8 父親節不在勞工的 16 天國定假日裡，不放假，當天上班也不用加倍。7、8 月各 22 個工作天，合計 44 天；端午後到中秋前，是全年最長、沒有國定假日的一段。特休不夠排長假的人，<a href="/2027/qingjia/">請假攻略</a>的方案是等到 9 月：中秋節前後各請 2 天（9/13～9/14、9/16～9/17），可以從 9/11 連休到 9/19。</p>
    <p>按時薪計酬、每個工作天排 8 小時的人，8 月和 7 月一樣是 36,080 元（時薪 205 元），兩個月合計 72,160 元；到了 9 月只有 20 天，是 32,800 元。8 月有 4 個週六、5 個週日（8/1 是週日），排班制的店家可以照這個數字安排週末人力。因為 7、8 月都沒有國定假日，也就沒有補假日期的差別，本頁的 22 天，政府機關和週休二日的民間公司都一樣。</p>`,
    faq: [
      ["8 月底賣房子，今年的地價稅誰繳？", "地價稅以 8/31 為納稅義務基準日（土地稅法第 40 條），稅單寄給 8/31 登記的土地所有權人。買賣雙方可以在契約裡另外約定怎麼分攤。"],
      ["2027 年父親節放假嗎？", "不放。8/8 父親節不在勞工的 16 天國定假日裡，2027 年剛好是週日。"],
    ] },
  9: { html: `
    <h3>9/22 前：自用住宅地價稅 2‰ 要申請</h3>
    <p>自用住宅用地的地價稅可以按 2‰ 計徵（土地稅法第 17 條），但要自己申請。第 41 條規定，要在<b>每年地價稅開徵 40 日前</b>提出申請；地價稅 11/1 開徵（第 40 條），往前推 40 天就是 <b>9/22</b>（2027 年是週三），實際期限以各縣市稅務局公告為準。逾期申請的，要從申請的下一年才開始適用；已經核定、用途沒變的，以後不用再申請。申請要附哪些文件，以戶籍或土地所在地稅務局的說明為準。</p>
    <p>適用 2‰ 的面積有上限：都市土地不超過 3 公畝的部分、非都市土地不超過 7 公畝的部分。土地所有權人和配偶、未成年的受扶養親屬，適用自用住宅稅率的以一處為限。房子改成出租或營業用，不再符合條件時，第 41 條也規定要馬上向稅務機關申報。</p>

    <h3>兩個平日單日假，上班各加發 1 日工資</h3>
    <p>中秋節 9/15（三）、教師節 9/28（二）都落在平日，勞工和政府機關一樣當天放假，沒有補假的問題。兩天都上班的話，以月薪 45,600 元為例，1 日工資 1,520 元，9 月薪資要多 3,040 元（勞動基準法第 39 條）。教師節也是勞工的國定假日，不是只有老師放假。</p>
    <p>9 月只有 20 個工作天，比 7、8 月各少 2 天。時薪 205 元、每個工作天排 8 小時的人，9 月是 32,800 元，比 8 月少 3,280 元。兩個假都在平日、不用補假，所以政府機關和週休二日的民間公司，9 月的工作天數都是 20 天。月中和月底各放一天，週間的例行會議、出貨排程，記得提前避開 9/15（三）和 9/28（二）。</p>`,
    faq: [
      ["自用住宅地價稅 2‰ 要什麼時候申請？", "依土地稅法第 41 條，要在地價稅開徵 40 日前申請。地價稅 11/1 開徵，所以期限是 9/22，以各縣市稅務局公告為準。逾期的話，要從下一年才開始適用。"],
      ["2027 年教師節勞工有放假嗎？", "有。教師節是勞工 16 天國定假日之一，2027 年是 9/28（二）；經同意上班，工資加倍發給。"],
      ["夫妻各有一間自住的房子，都能適用 2‰ 嗎？", "不能。土地稅法第 17 條規定，土地所有權人和配偶、未成年的受扶養親屬，適用自用住宅用地稅率的以一處為限。"],
    ] },
  10: { html: `
    <h3>國慶日遇週日、光復節在週一</h3>
    <p>2027 年國慶日 10/10 是週日，週休二日的勞工要另外補假，日期由勞雇協商；政府機關補在 10/11（一）。臺灣光復節 10/25 是週一，當天放假，不用補。也就是說，10 月有一個假要協商補假日、一個假當天直接放。兩個假都落在週一，所以政府機關 10 月有兩個 3 天連假（10/9～10/11、10/23～10/25），工作天剩 19 天，和 4 月並列全年第二少，僅次於 2 月的 15 天。</p>
    <p>光復節上班，工資加倍：月薪 36,600 元，1 日工資 1,220 元，10/25 上班 8 小時要多 1,220 元。國慶的補假日如果約定在 10/11，那天又被叫來上班，同樣再加發 1,220 元。公司如果把國慶補假排在 10 月以外的日子，10 月的工作天就會比本頁多 1 天。</p>

    <h3>10/1 起：營業用車的牌照稅第 2 期</h3>
    <p>使用牌照稅法第 10 條規定，營業用車輛的使用牌照稅分兩次平均徵收，第 2 次在 <b>10/1 起一個月內</b>繳納。營業用車輛的車主，4 月已經繳過一半，10 月要再繳另一半；自用車只有 4 月要繳。沒在繳款書的期限內繳清，依同法第 25 條和稅捐稽徵法第 20 條，每逾 3 天加徵 1% 滯納金，逾 30 天移送強制執行。</p>

    <h3>時薪制：10 月少 3 天</h3>
    <p>時薪 205 元、每個工作天排 8 小時，10 月 19 天是 31,160 元，和 4 月一樣，比 9 月少 1,640 元、比 11 月少 4,920 元。想一次休很長的人，<a href="/2027/qingjia/">請假攻略</a>有請 9 天、從 10/9 連休到 10/25 共 17 天的方案；能不能一次請這麼久，要看公司是否同意。</p>`,
    faq: [
      ["2027 年國慶日是週日，勞工一定是 10/11 補假嗎？", "不一定。10/11 是政府機關的補假日。勞工依勞動基準法施行細則第 23 條之 1，補假日期由勞雇雙方協商，但一定要補一天。"],
      ["營業用車的牌照稅 10 月也要繳？", "要。使用牌照稅法第 10 條規定，營業用車輛在 4/1 和 10/1 起各一個月內，平均分兩次繳。"],
    ] },
  11: { html: `
    <h3>11/1～11/30：地價稅</h3>
    <p>土地稅法第 40 條規定，地價稅在 <b>11/1 起一個月內</b>一次徵收，稅單寄給 8/31 那天登記的土地所有權人；2027 年 11/30 是週二，實際限繳日期以稅單為準。沒在稅單的限繳日期內繳清，依第 53 條加徵滯納金；稅捐稽徵法第 20 條規定每逾 3 天加徵 1%，逾 30 天移送強制執行。有自用住宅的人，可以核對稅單上是不是已經適用 2‰；還沒有的話，現在就可以申請，從下一年開始適用（第 41 條）。地價稅的算法和自用住宅條件，整理在<a href="/2026/land-value-tax/">地價稅試算與繳納</a>。</p>

    <h3>沒有國定假日：加班時數容易累積</h3>
    <p>11 月有 22 個工作天，是全年最多的月份之一，標準工時 176 小時（22 天 × 8 小時）。時薪 205 元、每個工作天排 8 小時是 36,080 元，比 10 月多 4,920 元。月薪制的人薪水不變，但年底趕進度，加班時數容易在這種月份累積。勞動基準法第 32 條規定，加班連同正常工時一天不得超過 12 小時，加班時數一個月原則上不得超過 46 小時；經工會或勞資會議同意，可以放寬到一個月 54 小時、每 3 個月 138 小時。加班如果換補休，補休期限最晚到特休年度的最後一天，詳見<a href="/news/overtime-comp-time/">加班上限與補休</a>。</p>

    <h3>特休剩幾天？11 月要開始排</h3>
    <p>11 月接不到連假，但這正好是排年底特休的時候。<a href="/2027/qingjia/">請假攻略</a>的年底方案是請 12/27～12/30 四天，從 12/24 連休到 2028/1/2，共 10 天。採曆年制的公司，沒休完的特休到 12/31 年度終結時，雇主要發給工資，或經雙方協商遞延到下一年度（勞動基準法第 38 條）。</p>`,
    faq: [
      ["地價稅晚繳會被罰多少？", "依土地稅法第 53 條加徵滯納金。稅捐稽徵法第 20 條規定，每逾 3 天加徵 1%，逾 30 天仍未繳納就移送強制執行。"],
      ["2027 年 11 月沒有假，特休可以怎麼排？", "11 月本身接不到國定假日。請假攻略的方案是把特休留到年底，請 12/27～12/30 四天，從 12/24 連休到 2028/1/2，共 10 天。"],
      ["11 月加班很多，一個月最多可以加幾小時？", "勞動基準法第 32 條規定，加班時數一個月原則上不得超過 46 小時；經工會同意，沒有工會的經勞資會議同意，可以到一個月 54 小時，但每 3 個月不得超過 138 小時。"],
    ] },
  12: { html: `
    <h3>行憲紀念日遇週六，12/31 是 2028 年的元旦補假</h3>
    <p>行憲紀念日 12/25 是週六，週休二日的勞工要另外補假，日期由勞雇協商；政府機關補在 12/24（五）。12/31（五）的放假，補的是 2028 年 1/1（六）的元旦，算 2028 年的國定假日，不是 2027 年的。所以 12 月政府機關有兩個平日放假，工作天剩 21 天。民間公司如果只補行憲紀念日、沒在 12/31 補元旦，12 月就是 22 天。兩個補假都在週五，年底最後兩週各少一個上班日，結帳和出貨排程要往前排。</p>
    <p>補假日上班，工資一樣加倍：月薪 57,000 元，1 日工資 1,900 元，約定的 12/24 補假日來上班 8 小時，要多 1,900 元。</p>

    <h3>12/31：特休、補休一起結算</h3>
    <p>採曆年制的公司，12/31 就是特休的「年度終結」。勞動基準法第 38 條規定，沒休完的特休，雇主應該發給工資；也可以經勞雇雙方協商遞延到下一年度，遞延的天數到下一年度終結還沒休，一樣要發給工資。依施行細則第 24 條之 1，未休特休的工資是未休天數 × 1 日工資；月薪制的 1 日工資，是年度終結前最近一個月的正常工作時間工資除以 30。</p>
    <p>加班換的補休，期限最晚也是特休年度的最後一天。過了期限還沒休完，雇主要依加班當天的工資計算標準發給工資，在約定的發薪日或期限屆滿後 30 日內發給（施行細則第 22 條之 2）。怎麼算、遞延要注意什麼，整理在<a href="/news/annual-leave-year-end/">特休沒休完怎麼辦</a>。</p>
    <p>年終實拿多少，可以用<a href="/tools/year-end-bonus/">年終獎金計算機</a>算；發放時被預扣的稅，隔年報稅時多退少補，詳見<a href="/news/year-end-bonus-tax-refund/">年終預扣稅報稅時會退嗎</a>。</p>`,
    faq: [
      ["2027 年 12/31 放假，是補哪一天？", "補 2028 年 1 月 1 日的元旦。2028 年元旦是週六，政府機關提前在 12/31（五）補假，算 2028 年的國定假日。勞工的元旦補假日期，由勞雇雙方協商。"],
      ["12/31 前沒休完的特休會不見嗎？", "不會。勞動基準法第 38 條規定，年度終結沒休完的特休，雇主應發給工資；勞雇雙方也可以協商遞延到下一年度，遞延的天數到下一年度終結還沒休，一樣要發給工資。"],
      ["加班換的補休，年底沒休完怎麼辦？", "補休期限最晚到特休年度的最後一天。期限到了還沒休完，雇主要依加班當天的工資計算標準發給工資（勞動基準法第 32 條之 1、施行細則第 22 條之 2）。"],
    ] },
};
{ const miss = MONTHS.filter(x => !MONTH_EXTRA[x.m]).map(x => x.m);
  if (miss.length) throw new Error("MONTH_EXTRA 缺少月份：" + miss.join(", ")); }

// ---------- 4. 單月頁 ----------
const monthPage = x => {
  const prev = x.m === 1 ? ["/2027/workdays/", "← 2027 全年總覽"] : [`/2027/workdays/${pad(x.m - 1)}/`, `← ${x.m - 1} 月工作天數`];
  const next = x.m === 12 ? ["/2027/workdays/", "2027 全年總覽 →"] : [`/2027/workdays/${pad(x.m + 1)}/`, `${x.m + 1} 月工作天數 →`];
  const calc = `${x.dim} 天 − 週末 ${x.weekend} 天${x.wkHol ? ` − 平日國定假日／補假 ${x.wkHol} 天` : ""} ＝ <b>${x.work} 個工作天</b>`;
  const start = `DATE(${YEAR},${x.m},1)`, end = `DATE(${YEAR},${x.m},${x.dim})`;
  const title = `2027 年 ${x.m} 月工作天數｜上班 ${x.work} 天、工時 ${x.hours} 小時`;
  const desc = `2027 年 ${x.m} 月共 ${x.dim} 天，扣掉 ${x.weekend} 天週末${x.wkHol ? `與 ${x.wkHol} 天平日國定假日（${holText(x)}）` : "，本月平日沒有國定假日"}，實際上班 ${x.work} 天、標準工時 ${x.hours} 小時。第一個上班日 ${md(x.first)}、最後一個 ${md(x.last)}，附 Excel 公式。`;
  const holRows = x.hol.map(h => `        <tr><td class="num">${md(h.d)}</td><td>${h.name}</td><td>${h.weekend ? "落在週末，不另外扣" : "<b>平日放假，扣 1 天</b>"}</td></tr>`).join("\n");
  const faq = [
    [`2027 年 ${x.m} 月有幾個工作天？`, `${x.work} 個工作天。${x.m} 月共 ${x.dim} 天，扣掉 ${x.weekend} 天週六日${x.wkHol ? `和 ${x.wkHol} 天落在平日的國定假日或補假（${holText(x)}）` : ""}，以週休二日計算，標準工時 ${x.hours} 小時。`],
    x.hol.length
      ? [`2027 年 ${x.m} 月有哪些國定假日？`, `${x.hol.map(h => `${md(h.d)} ${h.name}${h.weekend ? "（遇週末）" : ""}`).join("、")}。${x.wkHol ? `其中落在平日、會減少工作天的有 ${x.wkHol} 天。` : "都落在週末，不影響工作天數。"}`]
      : [`2027 年 ${x.m} 月有國定假日嗎？`, `沒有。2027 年 ${x.m} 月沒有國定假日或補假，工作天數只扣掉週六、週日，共 ${x.work} 天。`],
    [`2027 年 ${x.m} 月第一個和最後一個上班日是哪天？`, `第一個上班日是 ${md(x.first)}，最後一個上班日是 ${md(x.last)}，以政府行政機關辦公日曆、週休二日計算。`],
    ...MONTH_EXTRA[x.m].faq,
  ];
  const body = `
  <div class="answer">2027 年 ${x.m} 月共有 <b>${x.work} 個工作天</b>，標準工時 <b>${x.hours} 小時</b>（${x.work} 天 × 8 小時）。<br><span class="wd-calc">${calc}</span></div>


  <nav class="jump-links" aria-label="本月重點">
    <a href="#holidays">國定假日</a><a href="#monthly-notes">薪資與稅務</a><a href="#excel">Excel 公式</a><a href="#other-months">切換月份</a>
  </nav>

  <section>
    <h2>2027 年 ${x.m} 月工作天數一覽</h2>
    <dl class="wd-sum">
      <div><dt>工作天數</dt><dd><b>${x.work}</b> 天</dd></div>
      <div><dt>標準工時</dt><dd><b>${x.hours}</b> 小時</dd></div>
      <div><dt>週六日</dt><dd>${x.weekend} 天</dd></div>
      <div><dt>平日國定假日／補假</dt><dd>${x.wkHol} 天</dd></div>
      <div><dt>第一個上班日</dt><dd>${md(x.first)}</dd></div>
      <div><dt>最後一個上班日</dt><dd>${md(x.last)}</dd></div>
    </dl>
  </section>

  <section id="holidays">
    <h2>2027 年 ${x.m} 月國定假日與連假</h2>
${x.hol.length ? `    <div class="tbl"><table>
      <thead><tr><th>日期</th><th>假日</th><th>對工作天數的影響</th></tr></thead>
      <tbody>
${holRows}
      </tbody>
    </table></div>
${x.blocks.length ? `    <p style="margin-top:12px">本月的連假：${x.blocks.map(b => `<b>${mdY(b.s)}～${mdY(b.e)}</b> 連休 ${b.len} 天（${b.names.join("、")}）`).join("；")}。</p>` : `    <p style="margin-top:12px">本月的國定假日都是單日放假，沒有 3 天以上的連假。</p>`}` : `    <p>2027 年 ${x.m} 月<b>沒有國定假日或補假</b>，工作天數只扣掉週六、週日：${x.dim} − ${x.weekend} ＝ ${x.work} 天。</p>`}
${x.pages.length ? `    <div class="related">\n${x.pages.map(([u, n]) => `      <a href="${u}">${n}<small>怎麼請假最划算、要請哪幾天</small></a>`).join("\n")}\n    </div>` : `    <p class="note">想在 ${x.m} 月安排休假，可以用<a href="/#planner">請假計算器</a>看全年哪幾個連假最划算。</p>`}
  </section>

  <section>
    <h2>2027 年 ${x.m} 月上班族要注意的事</h2>
    <p>${(() => {
      const more = MONTHS.filter(y => y.work > x.work).length, same = MONTHS.filter(y => y.work === x.work && y.m !== x.m).map(y => `${y.m} 月`);
      const rank = more === 0 ? "全年工作天最多的月份" : more === MONTHS.length - 1 - same.length ? "全年工作天最少的月份" : `全年第 ${more + 1} 多`;
      const p = x.m > 1 ? MONTHS[x.m - 2] : null, n = x.m < 12 ? MONTHS[x.m] : null;
      const cmp = (y, w) => y ? `${w}（${y.m} 月，${y.work} 天）${y.work === x.work ? "一樣多" : y.work > x.work ? `少 ${y.work - x.work} 天` : `多 ${x.work - y.work} 天`}` : "";
      return `${x.m} 月的 ${x.work} 個工作天是${rank}${same.length ? `（和 ${same.join("、")}並列）` : ""}，${[cmp(p, "比上個月"), cmp(n, "比下個月")].filter(Boolean).join("、")}。`;
    })()}</p>
    <ul>
${MONTH_NOTES[x.m].map(t => `      <li>${t}</li>`).join("\n")}
    </ul>
  </section>

  <section id="monthly-notes">
    <h2>2027 年 ${x.m} 月薪資、稅務與法規重點</h2>${MONTH_EXTRA[x.m].html}
  </section>

  <section>
    <h2>人資與排程實用資訊</h2>
    <ul>
      <li><b>本月起訖上班日</b>：${md(x.first)} 開始、${md(x.last)} 結束，排薪資結算、交期時可以直接對照。</li>
      <li><b>月薪制換算</b>：月薪制勞工的平日每小時工資額，是用「月薪 ÷ 30 ÷ 8」換算，不會因為這個月工作天數多寡而變；加班費可以用<a href="/tools/overtime/">加班費計算機</a>算。</li>
      ${x.wkHol ? `<li><b>排班提醒</b>：政府機關本月有 ${x.wkHol} 天平日國定假日或補假。民間企業的補假日由勞雇雙方協商；原排定的國定假日經同意出勤，工資要加倍發給。</li>` : `<li><b>排班提醒</b>：政府機關本月沒有平日國定假日或補假。民間排班請另外核對公司約定的補假日；其他區間可用<a href="/tools/workdays/">工作天數計算機</a>。</li>`}
    </ul>
    <h3 id="excel" style="margin:12px 0 6px">Excel 公式</h3>
    <p>用 Excel 算 2027 年 ${x.m} 月工作天數。已經照<a href="/tools/workdays/">工作天數計算</a>頁做好「假日」工作表的話：</p>
    ${formula(`f${x.mm}a`, `=NETWORKDAYS(${start},${end},假日!A:A)`)}
    <p style="margin-top:12px">不想另外建假日表，也可以用 NETWORKDAYS 算出扣週末的天數，再減掉本月平日國定假日的 ${x.wkHol} 天：</p>
    ${formula(`f${x.mm}b`, `=NETWORKDAYS(${start},${end})${x.wkHol ? `-${x.wkHol}` : ""}`)}
    <p class="note" style="margin-top:8px">兩個公式算出來都是 ${x.work}。第二種只適用本月，換月份要改減掉的天數。</p>
  </section>

  <section id="other-months">
    <h2>看其他月份</h2>
    <div class="mnav"><a href="${prev[0]}">${prev[1]}</a><a href="${next[0]}">${next[1]}</a></div>
    <div style="margin-top:10px">${monthList(x.m)}</div>
  </section>

  <section>
    <h2>相關工具</h2>
    <div class="related">
      <a href="/tools/workdays/">工作天數計算機<small>任選起訖日，扣掉週末與國定假日</small></a>
      <a href="/tools/overtime/">加班費計算機<small>平日、休息日、國定假日加班費</small></a>
      <a href="/2027/qingjia/">2027 全年請假攻略<small>9 個連假怎麼請最划算</small></a>
    </div>
  </section>`;
  return page({ path: `/2027/workdays/${x.mm}/`, title, desc, h1: `2027 年 ${x.m} 月工作天數<br>上班 ${x.work} 天、<span style="white-space:nowrap">標準工時 ${x.hours} 小時</span>`,
    crumbs: [["2027 每月工作天數", "/2027/workdays/"], [`${x.m} 月`, `/2027/workdays/${x.mm}/`]], body, faq });
};

// ---------- 5. 總覽頁 ----------
const maxM = MONTHS.reduce((a, x) => x.work > a.work ? x : a), minM = MONTHS.reduce((a, x) => x.work < a.work ? x : a);
const overview = page({
  path: "/2027/workdays/",
  title: `2027 每月工作天數｜全年上班 ${TOTAL.work} 天、1～12 月一覽`,
  desc: `2027 年全年 365 天，扣掉 ${TOTAL.weekend} 天週末與 ${TOTAL.wkHol} 天平日國定假日，共 ${TOTAL.work} 個工作天。1～12 月工作天數、標準工時、國定假日一覽，${maxM.m} 月最多 ${maxM.work} 天、${minM.m} 月最少 ${minM.work} 天，附 Excel 公式。`,
  h1: `2027 每月工作天數<br>全年上班 ${TOTAL.work} 天`,
  crumbs: [["2027 每月工作天數", "/2027/workdays/"]],
  faq: [
    ["2027 年全年有幾個工作天？", `${TOTAL.work} 天。2027 年共 365 天，扣掉 ${TOTAL.weekend} 天週六日和 ${TOTAL.wkHol} 天落在平日的國定假日或補假，以週休二日、政府行政機關辦公日曆計算，標準工時 ${TOTAL.work * 8} 小時。`],
    ["2027 年哪個月工作天最少？", `${minM.m} 月，只有 ${minM.work} 個工作天${minM.festW.length ? `，因為${minM.festW.join("、")}放假` : ""}。工作天最多的是 ${maxM.m} 月，有 ${maxM.work} 天。`],
    ["2027 年有補班日嗎？", "沒有。2027 年政府行政機關全年沒有補班日，遇到週末的國定假日改用補假，所以每個月的工作天數只會比平日天數少，不會多出週六上班日。"],
  ],
  body: `
  <div class="answer">2027 年全年共有 <b>${TOTAL.work} 個工作天</b>、標準工時 <b>${TOTAL.work * 8} 小時</b>。365 天扣掉 ${TOTAL.weekend} 天週六日，再扣 ${TOTAL.wkHol} 天落在平日的國定假日與補假；全年沒有補班日。</div>

  <section>
    <h2>各月份明細</h2>
    ${monthList(0)}
  </section>

  <section>
    <h2>2027 年 1～12 月工作天數比較表</h2>
    <p class="note table-scroll-note">左右滑動查看完整表格。</p>
    <div class="tbl" tabindex="0" role="region" aria-label="2027 年 1～12 月工作天數比較表"><table>
      <thead><tr><th>月份</th><th>總天數</th><th>週末</th><th>平日國定假日</th><th>工作天數</th><th>當月節日</th></tr></thead>
      <tbody>
${MONTHS.map(x => `        <tr><td><a href="/2027/workdays/${x.mm}/">${x.m} 月</a></td><td class="num">${x.dim}</td><td class="num">${x.weekend}</td><td class="num">${x.wkHol}</td><td class="num"><b>${x.work}</b></td><td>${x.hol.length ? [...new Set(x.hol.map(h => fest(h.name)))].join("、") : "—"}</td></tr>`).join("\n")}
        <tr><td><b>全年</b></td><td class="num">${TOTAL.dim}</td><td class="num">${TOTAL.weekend}</td><td class="num">${TOTAL.wkHol}</td><td class="num"><b>${TOTAL.work}</b></td><td></td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">以政府行政機關辦公日曆、週休二日計算。「當月節日」包含落在週末的假日；平日國定假日只算落在週一到週五、會減少工作天的。點月份可以看該月的上班日、國定假日明細與 Excel 公式。</p>
  </section>

  <section>
    <h2>用 Excel 算全年工作天數</h2>
    <p>Excel 的 NETWORKDAYS 預設只扣週六日，不知道台灣的國定假日。先照<a href="/tools/workdays/">工作天數計算</a>頁的步驟，把平日國定假日貼到「假日」工作表，再用：</p>
    ${formula("fyear", `=NETWORKDAYS(DATE(${YEAR},1,1),DATE(${YEAR},12,31),假日!A:A)`)}
    <p style="margin-top:12px">算出來應該是 ${TOTAL.work}。要算某個月，把開始、結束日改成該月的 1 號和最後一天；每個月份頁都有可以直接複製的公式。</p>
  </section>

  <section>
    <h2>算完下一步</h2>
    <div class="related">
      <a href="/tools/workdays/">工作天數計算機<small>任選起訖日，扣掉週末與國定假日</small></a>
      <a href="/2027/qingjia/">2027 全年請假攻略<small>9 個連假、特休 3～14 天怎麼排</small></a>
    </div>
  </section>`,
});

// ---------- 6. 輸出 ----------
const out = { "2027/workdays/index.html": overview };
MONTHS.forEach(x => { out[`2027/workdays/${x.mm}/index.html`] = monthPage(x); });
for (const [f, html] of Object.entries(out)) {
  mkdirSync(f.replace(/index\.html$/, ""), { recursive: true });
  writeFileSync(f, html);
}

// sitemap：13 頁都已在 sitemap 時，只原地更新 lastmod（不動其他網址的順序）；
// 少了任何一頁才拿掉舊的 /2027/workdays/ 網址，再把 13 頁加到最後。
let sm = readFileSync("sitemap.xml", "utf8").replace(/\r\n/g, "\n");
const urls = ["/2027/workdays/", ...MONTHS.map(x => `/2027/workdays/${x.mm}/`)];
if (urls.every(u => sm.includes(`<loc>${SITE}${u}</loc>`))) {
  for (const u of urls) sm = sm.replace(new RegExp(`(<loc>${(SITE + u).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}</loc>\\n    <lastmod>)[^<]*`), `$1${UPDATED}`);
} else {
  sm = sm.replace(/  <url>\n    <loc>https:\/\/fangjiatw\.com\/2027\/workdays\/[^<]*<\/loc>\n    <lastmod>[^<]*<\/lastmod>\n  <\/url>\n/g, "");
  sm = sm.replace("</urlset>", urls.map(u => `  <url>\n    <loc>${SITE}${u}</loc>\n    <lastmod>${UPDATED}</lastmod>\n  </url>\n`).join("") + "</urlset>");
}
writeFileSync("sitemap.xml", sm);

console.log(`workdays 2027：${Object.keys(out).length} 頁，全年 ${TOTAL.work} 個工作天`);
console.table(MONTHS.map(x => ({ 月: x.m, 總天數: x.dim, 週末: x.weekend, 平日國定假日: x.wkHol, 工作天: x.work, 工時: x.hours, 第一個上班日: md(x.first), 最後一個上班日: md(x.last) })));
