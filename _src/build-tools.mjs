// 產生 /tools/ 試算工具頁。執行：node _src/build-tools.mjs（在 repo 根目錄）
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { lifePages } from "./tools-life.mjs";
import { dailyPages } from "./tools-daily.mjs";
const require_ = createRequire(import.meta.url);
const { TW_HOL } = require_("../assets/tools/calc.js");

const SITE = "https://fangjiatw.com";
const UPDATED = "2026-11-01";
const HEADER = readFileSync(new URL("./header.html", import.meta.url), "utf8").trim(); // 與首頁一致的共用 Header
const FONT_LINKS = readFileSync(new URL("./font-links.html", import.meta.url), "utf8").trim();
const esc = s => s.replace(/"/g, "&quot;");

const pageJumps = {
  "/tools/income-tax/": ["綜所稅試算", "2027 報稅免稅額、扣除額一覽（115 年度）"],
  "/tools/take-home-pay/": ["薪資實領試算", "薪水會被扣哪些錢？"],
  "/tools/year-end-bonus/": ["年終獎金試算", "計算依據、資料來源與更新紀錄"],
  "/tools/severance/": ["資遣費試算", "月平均工資怎麼算？"],
  "/tools/pension/": ["勞退退休金試算", "計算依據與資料來源"],
  "/tools/labor-insurance-pension/": ["勞保老年年金試算", "計算依據與資料來源"],
};

function page({ path, title, h1, desc, crumb, faq = [], body, scripts = true, app, updated = UPDATED, disclaimer, mainClass = "", head = "", tail = "", category = "FinanceApplication", start = "開始試算", badges = ["免費・免註冊", "在你的瀏覽器裡計算"] }) {
  const url = SITE + path;
  if (pageJumps[path]) {
    const [calculator, guide] = pageJumps[path];
    body = body.replace(`<h2>${calculator}</h2>`, `<h2 id="calculator">${calculator}</h2>`)
      .replace(`<h2>${guide}</h2>`, `<h2 id="calculation-guide">${guide}</h2>`);
    if (!body.includes('id="calculator"') || !body.includes('id="calculation-guide"')) {
      throw new Error(`找不到 ${path} 的試算或說明標題`);
    }
  }
  // ---- 工具頁改版（2026-12-13）：分類色標題區、黏性本頁導覽、試算區加寬、寬螢幕左右兩欄 ----
  const isTool = path !== "/tools/";
  let toolHead = "", toolNav = "", gi = -1;
  if (isTool) {
    gi = TOOL_GROUPS.findIndex(([, p]) => p.includes(path));
    if (gi < 0) throw new Error(`${path} 不在 TOOL_GROUPS`);
    // 第一個試算表單所在的 section 標成 calc-sec（加寬），標題給 id="calculator"
    const fi = body.indexOf('<form class="tool'), si = body.lastIndexOf("<section>", fi);
    if (fi < 0 || si < 0) throw new Error(`${path} 找不到試算表單`);
    body = body.slice(0, si) + '<section class="calc-sec">' + body.slice(si + 9);
    if (!body.includes('id="calculator"')) body = body.replace(/(<section class="calc-sec">\s*)<h2>/, '$1<h2 id="calculator">');
    if (!body.includes('id="calculator"')) throw new Error(`${path} 試算區沒有 h2`);
    // 只有一個結果區、而且結果區在表單最後：輸入欄包進 .tool-in，寬螢幕時結果固定在右欄
    body = body.replace(/(<form class="tool"[^>]*>)([\s\S]*?)(\s*<div class="result"[^>]*><\/div>\s*<\/form>)/g, (m, open, inner, end) =>
      inner.includes('class="result') || inner.includes("<form") ? m
        : `${open.replace('class="tool"', 'class="tool two"')}\n      <div class="tool-in">${inner}\n      </div>${end}`);
    // 其他 h2 補 id，做成本頁導覽
    let n = 0;
    body = body.replace(/<h2>([^<]+)<\/h2>/g, (m, t) => `<h2 id="sec-${++n}">${t}</h2>`);
    const short = t => { t = t.replace(/（[^）]*）/g, "").replace(/？.*$/, "？").replace(/^用 Excel.*/, "Excel 公式").trim(); return t.length > 15 ? t.slice(0, 14) + "…" : t; };
    const items = [...body.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>/g)].map(([, id, t]) => [id, id === "calculator" ? start : short(t)]);
    if (faq.length) items.push(["faq", "常見問題"]);
    if ((TOOL_ART[path] || []).length) items.push(["related-reading", "相關文章"]);
    toolNav = `
  <nav class="tool-nav" aria-label="本頁導覽"><div class="tn-in">${items.map(([id, t]) => `<a href="#${id}">${t}</a>`).join("")}</div></nav>`;
    const t = TOOLS.find(x => x.path === path) || {};
    const [k, rest] = h1.split("<br>");
    toolHead = `
  <header class="tool-hero">
    <div class="crumb"><a href="/">放假日曆</a> › <a href="/tools/">試算工具</a> › ${crumb}</div>
    <div class="th-main">
      <span class="th-ico" aria-hidden="true">${HUB_ICON[gi]}</span>
      <div>
        <h1>${rest ? `<span class="th-k">${k}</span>${rest}` : h1}</h1>
        <div class="meta">更新日期：${(([y, m, d]) => `${+y} 年 ${+m} 月 ${+d} 日`)(updated.split("-"))}</div>
      </div>
    </div>
    <ul class="th-badges">${badges.map(x => `<li>${x}</li>`).join("")}${body.includes('class="formula"') ? "<li>附 Excel 公式</li>" : ""}${t.xls ? "<li>可下載 Excel 範本</li>" : ""}</ul>
    <span class="th-bg" aria-hidden="true">${HUB_ICON[gi]}</span>
  </header>`;
    mainClass = `tool-page g${gi + 1}${mainClass ? " " + mainClass : ""}`;
  }
  const graph = [
    { "@type": "WebPage", name: title, url, inLanguage: "zh-Hant-TW", dateModified: updated,
      publisher: { "@type": "Organization", name: "放假日曆", url: SITE + "/" } },
    ...(app ? [{ "@type": "WebApplication", name: app, url, applicationCategory: category, operatingSystem: "Any",
      inLanguage: "zh-Hant-TW", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "TWD" } }] : []),
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "放假日曆", item: SITE + "/" },
      ...(path === "/tools/" ? [{ "@type": "ListItem", position: 2, name: "試算工具", item: url }]
        : [{ "@type": "ListItem", position: 2, name: "試算工具", item: SITE + "/tools/" },
           { "@type": "ListItem", position: 3, name: crumb, item: url }]) ] },
  ];
  if (faq.length) graph.push({ "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
  const faqHtml = faq.length ? `
  <section class="faq">
    <h2${isTool ? ' id="faq"' : ""}>常見問題</h2>
${faq.map(([q, a], i) => `    <details${i === 0 ? " open" : ""}><summary>${q}</summary><p>${a}</p></details>`).join("\n")}
  </section>` : "";
  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="google-adsense-account" content="ca-pub-1876699539464325">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}｜放假日曆</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/og/${path.replace(/^\/|\/$/g, "").replace(/\//g, "-")}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${FONT_LINKS}
<link rel="stylesheet" href="/assets/site.css?v=13">
<link rel="stylesheet" href="/assets/tools/tools.css?v=15">${head ? "\n" + head : ""}
<script type="application/ld+json">
${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 1)}
</script>
</head>
<body>
${HEADER}

<main class="article${mainClass ? " " + mainClass : ""}">${isTool ? toolHead + toolNav : `
  <div>
    <div class="crumb"><a href="/">放假日曆</a> › ${path === "/tools/" ? "試算工具" : `<a href="/tools/">試算工具</a> › ${crumb}`}</div>
    <h1>${h1}</h1>
    <div class="meta">更新日期：${(([y, m, d]) => `${+y} 年 ${+m} 月 ${+d} 日`)(updated.split("-"))}</div>
  </div>${pageJumps[path] ? `
  <nav class="jump-links" aria-label="本頁導覽"><a href="#calculator">開始試算</a><a href="#calculation-guide">計算說明</a><a href="#related-reading">相關文章</a></nav>` : ""}`}
${body}${faqHtml}
${path === "/tools/" ? "" : related(path)}
</main>

<footer><a href="/about/">關於我們</a> · <a href="/privacy/">隱私權政策</a> · <a href="/disclosure/">聯盟連結揭露</a><br>放假日曆｜台灣生活資訊與免費試算工具。<br>${disclaimer || "本站試算結果僅供參考，實際金額以主管機關規定、公司制度及官方系統計算為準。"}</footer>
${scripts ? `<script src="/assets/tools/calc.js?v=19"></script>
<script src="/assets/tools/ui.js?v=30"></script>` : ""}${isTool ? `\n<script src="/assets/tools/fx.js?v=2" defer></script>` : ""}${tail ? "\n" + tail : ""}
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "4c058fe6d8d047d290cd5fe7c73a3d15"}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
`;
}

const TOOLS = [
  { path: "/tools/income-tax/", name: "所得稅試算", sub: "115 年度綜所稅，2027 年 5 月報稅用", pill: "報稅",
    ask: "想知道 2027 年 5 月報稅要繳多少？", cta: "115 年度綜所稅試算",
    xls: "fangjiatw-income-tax-115.xlsx", xlsName: "115年度綜所稅試算", xlsFor: "個人、家庭估算稅額與退補稅" },
  { path: "/tools/annual-leave/", name: "特休計算機", sub: "輸入到職日，算出今年有幾天特休", pill: "勞工",
    ask: "到職多久了？今年可以休幾天？", cta: "計算可休特休天數",
    xls: "fangjiatw-annual-leave.xlsx", xlsName: "員工特休計算表", xlsFor: "人資一次算多位員工的特休與未休工資" },
  { path: "/tools/overtime/", name: "加班費計算機", sub: "平日、休息日、國定假日加班費", pill: "勞工",
    ask: "平日、休息日加班到底能領多少？", cta: "計算加班費",
    xls: "fangjiatw-overtime.xlsx", xlsName: "加班費計算表", xlsFor: "逐筆記錄加班，自動加總當月加班費" },
  { path: "/tools/workdays/", name: "工作天數計算", sub: "扣掉國定假日＋Excel NETWORKDAYS 公式", pill: "Excel",
    ask: "扣掉國定假日，還有幾個工作天？", cta: "計算工作天數",
    xls: "fangjiatw-workdays.xlsx", xlsName: "工作天數計算表", xlsFor: "算交期、請款天數，內建台灣國定假日" },
  { path: "/tools/date/", name: "日期計算機", sub: "兩個日期差幾天、N 天／N 個工作天後是哪天", pill: "生活",
    ask: "距離過年還有幾天？", cta: "計算日期" },
  { path: "/tools/roc-year/", name: "民國西元換算", sub: "民國年次、年齡虛歲、生肖對照表", pill: "生活",
    ask: "民國 79 年次今年幾歲？", cta: "換算年份與年齡" },
  { path: "/tools/lunar/", name: "農曆國曆轉換", sub: "國曆農曆互查、農曆生日每年是哪天", pill: "生活",
    ask: "農曆生日今年是國曆幾號？", cta: "換算農曆國曆" },
  { path: "/tools/insurance/", name: "勞健保費計算機", sub: "勞保、健保、勞退每月扣多少", pill: "薪資",
    ask: "薪水每個月被扣多少勞健保？", cta: "計算勞健保費",
    xls: "fangjiatw-insurance-116.xlsx", xlsName: "116年勞健保勞退計算表", xlsFor: "人資一次算全公司的勞健保、勞退與人事成本" },
  { path: "/tools/take-home-pay/", name: "薪資實領計算", sub: "月薪扣完勞健保、所得稅實際入帳多少", pill: "薪資",
    ask: "月薪 4 萬，實際入帳多少？", cta: "計算實領薪資",
    xls: "fangjiatw-payroll-116.xlsx", xlsName: "116年薪資條試算表", xlsFor: "每月薪資條：應發、各項扣款與實領一次算好" },
  { path: "/tools/year-end-bonus/", name: "年終獎金計算", sub: "年終扣稅 5%、補充保費，實拿多少", pill: "薪資",
    ask: "年終 2 個月，實際入帳多少？", cta: "計算年終實拿" },
  { path: "/tools/severance/", name: "資遣費計算", sub: "新制、舊制、新舊制併用資遣費", pill: "勞工",
    ask: "被資遣了，可以拿多少？", cta: "計算資遣費",
    xls: "fangjiatw-severance.xlsx", xlsName: "資遣費計算表", xlsFor: "人資一次算多位員工的新舊制資遣費與預告期間" },
  { path: "/tools/pension/", name: "勞退退休金試算", sub: "勞退專戶退休時累積多少、月領多少", pill: "退休",
    ask: "退休時勞退專戶有多少錢？", cta: "試算勞退退休金",
    xls: "fangjiatw-pension.xlsx", xlsName: "勞退退休金試算表", xlsFor: "逐年列出提繳、收益與累積，比較自提效果" },
  { path: "/tools/labor-insurance-pension/", name: "勞保老年年金試算", sub: "勞保年金月領多少，加上勞退看退休月收入", pill: "退休",
    ask: "退休後勞保每個月可以領多少？", cta: "試算勞保老年年金",
    xls: "fangjiatw-labor-insurance-pension.xlsx", xlsName: "勞保老年年金試算表", xlsFor: "A/B 式擇優、提前延後、一次請領回本年數" },
  { path: "/tools/loan/", name: "房貸、信貸試算", sub: "每月還多少、總利息、寬限期", pill: "貸款",
    ask: "貸款 1,000 萬，每月要還多少？", cta: "試算每月還款" },
  { path: "/tools/interest/", name: "存款利息計算", sub: "定存、存本取息、零存整付利息", pill: "存款",
    ask: "定存一年可以拿多少利息？", cta: "計算存款利息" },
  { path: "/tools/split-bill/", name: "分帳計算機", sub: "聚餐均分、服務費、旅遊代墊誰該付誰", pill: "旅遊",
    ask: "出國大家輪流付錢，最後誰該給誰？", cta: "開始分帳" },
  { path: "/tools/invoice/", name: "統一發票對獎", sub: "輸入末 3 碼連續對獎、領獎期限", pill: "發票",
    ask: "這疊發票有沒有中獎？", cta: "開始對發票" },
  { path: "/tools/electricity/", name: "電費計算機", sub: "一度電多少錢、夏月、時間電價", pill: "帳單",
    ask: "這期電費為什麼這麼貴？", cta: "試算電費" },
  { path: "/tools/maternity-leave/", name: "產假計算機", sub: "產假 14 週休到哪天、陪產假期限", pill: "家庭",
    ask: "產假 14 週可以休到什麼時候？", cta: "排出產假" },
  { path: "/tools/currency/", name: "匯率換算", sub: "日圓、美元、韓元換台幣多少", pill: "旅遊",
    ask: "1 萬日圓是多少台幣？", cta: "換算匯率" },
  { path: "/tools/unit/", name: "單位換算", sub: "坪、台斤、吋等台灣常用單位", pill: "生活",
    ask: "30 坪是幾平方公尺？", cta: "換算單位" },
  { path: "/tools/zip-code/", name: "郵遞區號查詢", sub: "貼上地址查區號，附英文地名", pill: "寄件",
    ask: "這個地址的郵遞區號是多少？", cta: "查郵遞區號" },
  { path: "/tools/oil-price/", name: "油價與油錢計算", sub: "中油牌價、加滿和出遊要多少錢", pill: "開車",
    ask: "加滿一桶油要多少錢？", cta: "看油價、算油錢" },
  { path: "/tools/calculator/", name: "線上計算機", sub: "可改算式、含稅未稅、折扣", pill: "計算",
    ask: "含稅 1,050 元，未稅是多少？", cta: "打開計算機" },
  { path: "/tools/speed-test/", name: "網速測試", sub: "下載、上傳、延遲，看 4K 夠不夠", pill: "網路",
    ask: "家裡網路到底多快？", cta: "開始測速" },
  { path: "/tools/lucky-draw/", name: "線上抽籤", sub: "轉盤、尾牙抽獎、分組、排順序", pill: "活動",
    ask: "午餐吃什麼？尾牙誰中獎？", cta: "開始抽籤" },
  { path: "/tools/qr-code/", name: "QR code 產生器", sub: "網址、Wi-Fi、電話，不會過期", pill: "製作",
    ask: "想讓客人掃一下就連上 Wi-Fi？", cta: "製作 QR code" },
  { path: "/tools/bmi/", name: "BMI 計算機", sub: "台灣標準、健康體重是幾公斤", pill: "健康",
    ask: "我的身高，標準體重是幾公斤？", cta: "計算 BMI" },
  { path: "/tools/time-zone/", name: "時差換算", sub: "世界時間、日光節約、兩地換算", pill: "旅遊",
    ask: "美國現在幾點？和台灣差多久？", cta: "換算時差" },
  { path: "/tools/symbols/", name: "顏文字與特殊符號", sub: "打勾、箭頭、注音，點一下複製", pill: "文字",
    ask: "平方公尺和打勾符號怎麼打？", cta: "複製符號" },
  { path: "/tools/pdf/", name: "PDF 合併、圖片轉 PDF", sub: "檔案不上傳、沒有浮水印", pill: "文件",
    ask: "好幾個 PDF 怎麼合成一個？", cta: "處理 PDF" },
  { path: "/tools/image-converter/", name: "圖片轉檔", sub: "WebP、AI 圖片轉 JPG、PNG", pill: "圖片",
    ask: "ChatGPT 的圖打不開，怎麼轉成 JPG？", cta: "轉圖片格式" },
];
// 工具頁 → 相關文章（文章也要連回工具，見 2026/、2027/ 各頁的延伸閱讀）
const ART = {
  qingjia: ["/2027/qingjia/", "2027 全年請假攻略", "9 個連假、特休 3～14 天怎麼排"],
  chunjie: ["/2027/chunjie/", "2027 春節連假攻略", "請 5 天休 16 天，勞工補假與加班費"],
  landTax: ["/2026/land-value-tax/", "2026 地價稅試算與繳納", "公告地價、自用住宅 2‰、持分面積"],
  workdays2027: ["/2027/workdays/", "2027 每月工作天數", "1～12 月上班天數、標準工時、國定假日一覽"],
  severance: ["/news/severance-eligibility/", "離職拿得到資遣費嗎", "被資遣、自請離職、約滿、被解僱一次看"],
  unemployment: ["/news/unemployment-benefit/", "失業給付怎麼領", "資格、每月 60%、申請流程與提早就業獎助"],
  laborPension: ["/news/labor-pension-rules/", "勞退新制怎麼算", "雇主提繳 6%、自提省稅、60 歲月退或一次領"],
  laborOldAge: ["/news/labor-insurance-old-age/", "勞保老年年金怎麼算", "請領年齡、A 式 B 式、提前或延後領差多少"],
  yearEndRules: ["/news/year-end-bonus-rules/", "年終獎金是法定的嗎", "沒做滿一年、發放前離職、扣稅與補充保費"],
  yearEndCalc: ["/tools/year-end-bonus/", "年終獎金計算機", "預扣 5% 所得稅、二代健保補充保費，算年終實拿多少"],
  taxChanges: ["/news/2027-tax-filing-changes/", "2027 報稅新制", "基本生活費 22 萬、未成年子女免稅額加 5 成、勞保費列舉不設上限"],
  civilYearEnd: ["/news/2027-civil-servant-year-end-bonus/", "115 年軍公教年終 1.5 個月", "2027/1/27 發，未滿一年和曠職怎麼算"],
  yearEndRefund: ["/news/year-end-bonus-tax-refund/", "年終被扣 5% 稅，報稅會退嗎", "預扣怎麼抵、扣繳憑單何時拿、補充保費能不能抵"],
  minWage: ["/news/2027-minimum-wage/", "2027 最低工資調漲重點", "月薪 30,900、時薪 205，哪些錢可以算進去"],
  leaveRules: ["/news/leave-rules/", "病假事假婚假天數與工資", "病假未住院一年 30 日、事假 14 日、婚假增為 14 日"],
  leaveYearEnd: ["/news/annual-leave-year-end/", "特休沒休完怎麼辦", "年底結算、遞延與未休工資怎麼算"],
  restDay: ["/news/regular-leave-rest-day/", "例假和休息日差在哪", "一例一休規定，休息日上班工資怎麼加給"],
  overtimeComp: ["/news/overtime-comp-time/", "加班上限與補休規定", "一個月不得超過 46 小時，補休沒休完要換成加班費"],
  wagePayment: ["/news/wage-payment-rules/", "薪水晚發、亂扣怎麼辦", "發薪日、薪資明細與扣薪規定"],
  studentWork: ["/news/student-part-time-work/", "寒假打工注意事項", "2027 年時薪不得低於 205 元，勞保勞退與未成年工作限制"],
  laborInsRate: ["/news/2027-labor-insurance-rate/", "2027 勞保費率 13%", "分級表剩 10 級，勞工、雇主每月保費怎麼分攤"],
  parentalLeave: ["/news/2027-parental-leave-reform/", "2027 產假 14 週、陪產假 14 天", "育兒留停放寬到子女滿 9 歲前，新舊制怎麼銜接"],
  taxCal: ["/2027/tax-calendar/", "2027 繳稅繳費行事曆", "牌照稅 4 月、綜所稅與房屋稅 5 月、地價稅 11 月截止日"],
  festivals: ["/2027/festivals/", "2027 傳統節日與 24 節氣", "春節、元宵、端午、中秋與立春等節氣日期"],
  electionDay: ["/news/2026-election-day-leave/", "投票日放假嗎", "勞工放假規定與出勤工資怎麼算"],
};
const TOOL_ART = {
  "/tools/annual-leave/": ["leaveYearEnd", "leaveRules", "qingjia", "chunjie", "parentalLeave"], "/tools/overtime/": ["overtimeComp", "restDay", "minWage", "chunjie"], "/tools/workdays/": ["workdays2027", "qingjia", "electionDay"], "/tools/date/": ["workdays2027", "qingjia", "chunjie"], "/tools/roc-year/": ["festivals", "chunjie", "laborOldAge"], "/tools/lunar/": ["festivals", "chunjie", "qingjia"], "/tools/split-bill/": ["qingjia", "chunjie"],
  "/tools/income-tax/": ["taxChanges", "taxCal", "yearEndRefund", "yearEndCalc", "yearEndRules"], "/tools/take-home-pay/": ["wagePayment", "studentWork", "minWage", "taxChanges", "yearEndRules"], "/tools/year-end-bonus/": ["yearEndRefund", "civilYearEnd", "yearEndRules", "chunjie"], "/tools/insurance/": ["laborInsRate", "parentalLeave", "minWage", "studentWork"], "/tools/loan/": ["landTax", "taxCal"], "/tools/unit/": ["landTax"], "/tools/invoice/": ["taxCal", "taxChanges"], "/tools/electricity/": ["taxCal"], "/tools/maternity-leave/": ["parentalLeave", "leaveRules", "leaveYearEnd", "qingjia"],
  "/tools/currency/": ["qingjia", "chunjie"], "/tools/severance/": ["severance", "unemployment"],
  "/tools/pension/": ["laborPension", "laborOldAge"], "/tools/labor-insurance-pension/": ["laborOldAge", "laborPension"],
};
function related(path) {
  const arts = (TOOL_ART[path] || []).map(k => ART[k]);
  return (arts.length ? `
  <section>
    <h2 id="related-reading">相關文章</h2>
    <div class="related">
${arts.map(([u, n, d]) => `      <a href="${u}">${n}<small>${d}</small></a>`).join("\n")}
    </div>
  </section>` : "") + `
  <section>
    <h2>其他試算工具</h2>
    <div class="tool-groups">
${TOOL_GROUPS.map(([g, paths]) => {
  const items = paths.filter(u => u !== path).map(u => { const t = TOOLS.find(x => x.path === u); const [n, d] = t ? [t.name, t.sub] : EXTRA_LINKS[u]; return `          <a href="${u}">${n}<small>${d}</small></a>`; });
  return items.length ? `      <div class="tool-group">
        <h3>${g}</h3>
        <div class="tg-links">
${items.join("\n")}
        </div>
      </div>` : "";
}).filter(Boolean).join("\n")}
    </div>
  </section>`;
}
// 「其他試算工具」分組（每個工具頁共用，會排除目前這一頁）
const EXTRA_LINKS = {
  "/#planner": ["請假計算器", "輸入特休天數，排出最長連休"],
  "/2027/qingjia/": ["2027 全年請假攻略", "9 個連假一次排好"],
};
const TOOL_GROUPS = [
  ["旅遊與排假規劃", ["/#planner", "/2027/qingjia/", "/tools/workdays/", "/tools/date/", "/tools/roc-year/", "/tools/lunar/", "/tools/split-bill/", "/tools/currency/", "/tools/unit/"]],
  ["薪資與假別計算", ["/tools/annual-leave/", "/tools/maternity-leave/", "/tools/overtime/", "/tools/insurance/", "/tools/take-home-pay/", "/tools/year-end-bonus/"]],
  ["退休與離職試算", ["/tools/severance/", "/tools/pension/", "/tools/labor-insurance-pension/"]],
  ["稅務、帳單與存款", ["/tools/invoice/", "/tools/electricity/", "/tools/income-tax/", "/tools/loan/", "/tools/interest/"]],
  ["日常小工具", ["/tools/zip-code/", "/tools/oil-price/", "/tools/calculator/", "/tools/speed-test/", "/tools/lucky-draw/", "/tools/qr-code/", "/tools/bmi/", "/tools/time-zone/", "/tools/symbols/", "/tools/pdf/", "/tools/image-converter/"]],
];
// 新增工具時忘了放進分組，就會在這裡擋下來，避免連結默默消失
{ const grouped = TOOL_GROUPS.flatMap(([, p]) => p);
  const missing = TOOLS.map(t => t.path).filter(u => !grouped.includes(u));
  if (missing.length) throw new Error("TOOL_GROUPS 缺少：" + missing.join(", ")); }
// ---- 常見情境、白話判讀、算完下一步（薪資實領、年終、特休、加班費共用） ----
// fill：要帶入的欄位 {name: 值}；"@ago:N" 會在瀏覽器換成「今天往前 N 個月再多 1 天」的日期（確保已滿 N 個月）
// click：帶入前先點的按鈕（例如年終頁切回「依月數計算」）
const scen = (tool, items) => `
    <div class="scen" data-for="${tool}">
      <div class="scen-head"><b>常見情境</b><span>點一下帶入常見範例，也可直接改填你的實際數字</span></div>
      <div class="scen-btns" role="group" aria-label="常見情境範例">${items.map(([label, fill, click]) => `<button type="button" aria-pressed="false" data-fill='${JSON.stringify(fill)}'${click ? ` data-click='${click}'` : ""}>${label}</button>`).join("")}</div>
    </div>`;
const guide = (meaning, pitfalls, links) => `
    <div class="read-card">
      <div><h3>這筆結果代表什麼</h3><p>${meaning}</p></div>
      <div><h3>容易踩的坑</h3><ul>${pitfalls.map(x => `<li>${x}</li>`).join("")}</ul></div>
    </div>
    <div class="next-card">
      <h3>算完下一步</h3>
      <div class="next-links">${links.map(([u, n, d]) => `<a href="${u}"><b>${n} →</b><small>${d}</small></a>`).join("")}</div>
    </div>`;
const field = (name, label, attrs = "") => `<label class="field">${label}<input name="${name}" inputmode="numeric" ${attrs}></label>`;
const dl = (file, name, what) => `<div class="dl"><a href="/downloads/${file}" download="${name}">⬇ 下載 Excel 範本</a><span>${what}</span></div>`;
const formula = (id, text) => `<div class="formula"><code id="${id}">${text}</code><button type="button" class="copy" data-copy="${id}">複製</button></div>`;

// ---------------- 試算工具總覽 ----------------
// 五個分類的小圖示（順序同 TOOL_GROUPS）：行李箱、錢包、時鐘、計算機、小工具
const HUB_ICON = [
  `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/></svg>`,
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1z"/><path d="M4 7l11-3v3M16 13.5h.01"/></svg>`,
  `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>`,
  `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/></svg>`,
  `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><path d="M16.75 13.5v6.5M13.5 16.75H20"/></svg>`,
];
const hub = page({
  path: "/tools/", crumb: "試算工具",
  title: "生活計算工具｜報稅、薪資、退休金、房貸、匯率、郵遞區號一次搞定", updated: "2026-12-27",
  h1: "生活計算工具<br>報稅、薪資、房貸、匯率一次搞定",
  desc: "不用下載軟體、不用自己研究公式：綜所稅、特休、加班費、薪資實領、勞健保、資遣費、勞退與勞保年金、房貸、存款利息、匯率、單位換算、日期計算、統一發票對獎、電費、產假、分帳，還有郵遞區號、油價、QR code、抽籤、PDF 合併與圖片轉檔。每項工具都附說明。",
  body: `
  <div class="answer">不用下載軟體、不用自己研究公式，<b>輸入資料就能快速算出結果</b>。每項工具都附說明，薪資、稅務類另附 Excel 公式，其中 9 項另提供<b>免費 Excel 範本</b>下載。</div>

  <h2 class="hub-h">你想算什麼？</h2>
  <div class="hub-bar">
      <label class="hub-search"><span class="sr-only">搜尋工具</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="hubQ" placeholder="搜尋：年終、房貸、特休、日圓…" autocomplete="off"></label>
      <nav class="hub-chips" aria-label="工具分類">
${TOOL_GROUPS.map(([title], i) => `        <a href="#tool-group-${i + 1}" class="g${i + 1}">${HUB_ICON[i]}${title}</a>`).join("\n")}
        <a href="#excel-downloads" class="gx">Excel 範本</a>
      </nav>
  </div>
  <p class="hub-none" id="hubNone" hidden>找不到符合的工具，換個關鍵字試試，例如「薪水」「利息」「退休」。</p>

${TOOL_GROUPS.map(([title, paths], i) => `  <section id="tool-group-${i + 1}" class="hub-group g${i + 1}">
    <h2><span class="hub-ico">${HUB_ICON[i]}</span>${title}<small>${paths.filter(u => TOOLS.some(t => t.path === u)).length} 項</small></h2>
    <div class="toolgrid">
${paths.map(path => TOOLS.find(t => t.path === path)).filter(Boolean).map(t => `      <a href="${t.path}"><span class="pill">${t.pill}</span><b>${t.ask}</b><small>${t.sub}</small><span class="go">${t.cta} <i aria-hidden="true">→</i></span>${t.xls && t.pill !== "Excel" ? `<span class="xls" title="附 Excel 範本">Excel</span>` : ""}</a>`).join("\n")}
    </div>
  </section>`).join("\n")}

  <section id="excel-downloads">
    <h2>免費 Excel 試算範本，下載即可使用</h2>
    <p>公式都已經寫好，<span class="xl-key xl-in">黃底格子</span>填數字、<span class="xl-key xl-out">綠底格子</span>自動計算。適合人資、會計或需要一次算很多筆的人。</p>
    <div class="xl-grid">
${TOOLS.filter(t => t.xls).map(t => `      <div class="xl-card">
        <span class="xl-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 12l4 5M13 12l-4 5"/></svg></span>
        <b>${t.xlsName}</b>
        <small>${t.xlsFor}</small>
        <div class="xl-act"><a class="xl-dl" href="/downloads/${t.xls}" download="${t.xlsName}_放假日曆.xlsx"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>下載 .xlsx</a><a class="xl-web" href="${t.path}">線上試算</a></div>
      </div>`).join("\n")}
    </div>
  </section>


  <section>
    <h2>資料來源與更新紀錄</h2>
    <p>稅額依財政部公告的 115 年度免稅額、扣除額及課稅級距；特休與加班費依勞動基準法；國定假日依人事行政總處公布的辦公日曆表；匯率換算使用每日更新的國際市場參考匯率。規定更新時，我們會同步修正工具與 Excel 範本，並在各工具頁的「法規更新紀錄」註明修法日期、適用年度和官方連結。</p>
    <p class="note">所有計算都在你的瀏覽器裡完成，輸入的薪資、所得、存款等數字和選取的檔案不會傳到本站或任何第三方。例外有兩項：匯率換算頁會下載公開的參考匯率，網速測試頁會連到 Cloudflare 的測速伺服器。試算結果僅供參考，個人情況較複雜（例如有股利、海外所得或特殊排班）時，請以官方系統或專業人士的計算為準。</p>
  </section>`,
  scripts: false,
  mainClass: "tools-hub",
  head: `<link rel="stylesheet" href="/assets/tools/hub.css?v=3">`,
  tail: `<script src="/assets/tools/hub.js?v=3" defer></script>`,
});

// ---------------- 所得稅 ----------------
const taxFaq = [
  ["2027 年什麼時候報稅？", "2027 年 5 月 1 日到 5 月 31 日，申報的是 115 年度（2026 年）的所得。實際日期以財政部公告為準；期限最後一天遇到假日會順延。"],
  ["115 年度免稅額是多少？", "每人 10.1 萬元；本人、配偶或受扶養直系尊親屬年滿 70 歲為 15.15 萬元。另依 2026 年 8 月三讀的所得稅法修正，扶養未成年子女的免稅額也提高為每人 15.15 萬元。"],
  ["單身上班族年薪多少以下不用繳稅？", "單身、只有薪資所得、用標準扣除額時，年薪 46.4 萬元以下不用繳稅；如果是全家無自有房屋的租屋族，還可以減除實際支付的房租（最多 18 萬元），年房租達 18 萬元時，年薪 64.4 萬元以下不用繳稅。"],
  ["夫妻要合併還是分開計稅？", "夫妻要合併申報，但稅額可以選擇薪資分開計稅或各類所得分開計稅。報稅系統會自動比較，幫你選最省的方式；本試算也會比較這幾種方式，顯示最省的結果。"],
  ["試算結果和實際報稅不一樣？", "本試算只計算薪資、其他所得和常見的免稅額、扣除額，沒有包含股利、儲蓄投資特別扣除額、教育學費、最低稅負制等項目。實際稅額請以財政部報稅系統為準。"],
  ["116 年度（2028 年報稅）免稅額會調整嗎？", "不會。財政部 2026 年 12 月 1 日公告，116 年度物價累計上漲 1.87%，未達所得稅法規定的 3%，免稅額、標準扣除額、薪資和身心障礙特別扣除額、課稅級距都維持 115 年度的金額。"],
];
const tax = page({
  path: "/tools/income-tax/", crumb: "所得稅試算",
  title: "2027 報稅試算｜5 月申報時間、115 年度免稅額、扣除額、級距一覽",
  h1: "2027 報稅試算<br>免稅額、扣除額、<span style=\"white-space:nowrap\">級距一覽</span>",
  desc: "依最新所得稅免稅額、標準／列舉扣除額與稅率級距試算應納稅額或退稅金額，報稅季前快速掌握全年稅負。",
  faq: taxFaq, app: "115 年度綜所稅試算", updated: "2026-12-04",
  body: `
  <div class="answer">2027 年報稅時間是 <b>5 月 1 日～5 月 31 日</b>，申報的是 <b>115 年度（2026 年）</b>所得。免稅額 <b>10.1 萬</b>、標準扣除額 <b>13.6 萬</b>、薪資特別扣除額 <b>22.7 萬</b>，未成年子女免稅額提高到 <b>15.15 萬</b>；單身租屋族年薪 <b>64.4 萬</b>以下不用繳稅。</div>

  <section>
    <h2>綜所稅試算</h2>
    <form class="tool" data-tool="tax" autocomplete="off">
      <div class="seg" role="group" aria-label="申報身分"><button type="button" data-v="0" aria-pressed="true">單身</button><button type="button" data-v="1" aria-pressed="false">已婚</button></div>
      <fieldset>
        <legend>本人</legend>
        <div class="fields">
          ${field("selfSalary", "全年薪資（元）", 'placeholder="例如 600000"')}
          ${field("selfOther", "其他所得（利息、租金等）")}
        </div>
        <label class="check"><input type="checkbox" name="selfSenior">年滿 70 歲</label>
        <label class="check"><input type="checkbox" name="selfDisabled">領有身心障礙證明</label>
      </fieldset>
      <fieldset data-spouse hidden>
        <legend>配偶</legend>
        <div class="fields">
          ${field("spSalary", "全年薪資（元）")}
          ${field("spOther", "其他所得")}
        </div>
        <label class="check"><input type="checkbox" name="spSenior">年滿 70 歲</label>
        <label class="check"><input type="checkbox" name="spDisabled">領有身心障礙證明</label>
      </fieldset>
      <fieldset>
        <legend>扶養與扣除</legend>
        <div class="fields">
          ${field("minors", "未成年子女（人）")}
          ${field("preschool", "其中 6 歲以下（人）")}
          ${field("adults", "其他扶養親屬（人）")}
          ${field("seniorDeps", "扶養 70 歲以上父母、祖父母（人）")}
          ${field("disabledDeps", "受扶養者有身心障礙證明（人）")}
          ${field("ltc", "符合長期照顧需要（人）")}
          ${field("itemized", "列舉扣除額合計（沒有就空白）")}
          ${field("withheld", "已被扣繳的稅款（選填）")}
          ${field("rent", "全年房租（全家無自有房屋才填）")}
        </div>
      </fieldset>
      <div class="result" id="taxOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">本試算未包含股利、儲蓄投資、教育學費、最低稅負制等項目。基本生活費依財政部公告的 115 年度每人 22 萬元計算，只會影響扶養人數多、扣除額少的家庭（詳見下方說明）。計算都在你的瀏覽器裡完成，輸入的數字不會傳到本站。</p>
  </section>


  <section>
    <h2>2027 報稅免稅額、扣除額一覽（115 年度）</h2>
    <div class="tbl"><table>
      <thead><tr><th>項目</th><th>115 年度</th><th>114 年度</th></tr></thead>
      <tbody>
        <tr><td>免稅額</td><td class="num">101,000</td><td class="num">97,000</td></tr>
        <tr><td>免稅額：本人、配偶或受扶養直系尊親屬年滿 70 歲</td><td class="num">151,500</td><td class="num">145,500</td></tr>
        <tr><td>免稅額：受扶養未成年子女（2026/8 修法）</td><td class="num">151,500</td><td class="num">97,000</td></tr>
        <tr><td>標準扣除額（單身／有配偶）</td><td class="num">136,000／272,000</td><td class="num">131,000／262,000</td></tr>
        <tr><td>薪資所得特別扣除額</td><td class="num">227,000</td><td class="num">218,000</td></tr>
        <tr><td>身心障礙特別扣除額</td><td class="num">227,000</td><td class="num">218,000</td></tr>
        <tr><td>幼兒學前特別扣除額</td><td class="num">第 1 名 150,000，第 2 名起 225,000</td><td class="num">同左</td></tr>
        <tr><td>長期照顧特別扣除額</td><td class="num">180,000</td><td class="num">180,000</td></tr>
        <tr><td>房屋租金支出特別扣除額</td><td class="num">實際房租，每戶上限 180,000</td><td class="num">同左</td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">幼兒學前特別扣除額已取消排富。長期照顧與房屋租金支出特別扣除額仍有排富條件，包括適用稅率 20% 以上、選擇股利按 28% 分開計稅，或基本所得額超過 750 萬元；本工具只判斷稅率條件。</p>
  </section>

  <section>
    <h2>法規更新紀錄</h2>
    <div class="tbl"><table>
      <thead><tr><th>日期</th><th>內容</th><th>適用</th></tr></thead>
      <tbody>
        <tr><td class="num">2025/11/27</td><td>財政部公告 115 年度免稅額、標準扣除額、薪資及身障特別扣除額、課稅級距調高（物價上漲 4.13%）</td><td>115 年度</td></tr>
        <tr><td class="num">2026/8/21</td><td>所得稅法修正三讀：受扶養未成年子女免稅額提高 50% 為 151,500 元；勞保、農保等社會保險費不再受每人 2.4 萬元保險費列舉扣除上限限制</td><td>115 年度起</td></tr>
        <tr><td class="num">2026/12/1</td><td>財政部公告 115 年度每人基本生活所需費用 220,000 元（較 114 年度增加 7,000 元）</td><td>115 年度</td></tr>
        <tr><td class="num">2026/12/1</td><td>財政部公告 116 年度免稅額、扣除額及課稅級距不調整（物價累計上漲 1.87%，未達 3%）</td><td>116 年度</td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">官方來源：<a href="https://www.mof.gov.tw/singlehtml/384fb3077bb349ea973e7fc6f13b6974?cntId=34b463dc8f1b49f29d440d92a6fd5139" rel="nofollow">財政部 115 年度公告</a>、<a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=G0340003&amp;flno=17">所得稅法第 17 條</a>、<a href="https://www.mof.gov.tw/singlehtml/384fb3077bb349ea973e7fc6f13b6974?cntId=eaa048b49f3e42b6a31f9851fc907866" rel="nofollow">115 年度基本生活費公告</a>、<a href="https://www.mof.gov.tw/singlehtml/384fb3077bb349ea973e7fc6f13b6974?cntId=96d53b8c8d8b4d16954e5d2ffb460107" rel="nofollow">116 年度金額公告</a>。</p>
  </section>

  <section>
    <h2>房屋租金支出特別扣除額：誰可以扣、能扣多少？</h2>
    <p><b>能扣多少</b>：實際支付的房租，每一申報戶全年最多 18 萬元。年房租 12 萬元就扣 12 萬元，不是一律扣 18 萬。</p>
    <p><b>適用條件</b>：本人、配偶或受扶養直系親屬在國內租屋<b>自住</b>，不是做營業或執行業務使用；而且本人、配偶及受扶養直系親屬在國內<b>沒有自有房屋</b>。</p>
    <p><b>不適用</b>：適用稅率 20% 以上、選擇股利分開計稅，或基本所得額超過 750 萬元。有自有房屋的人原則上不能扣，但因工作、就學、就醫需要異地租屋等少數情況例外，申報前請看財政部說明。</p>
  </section>

  <section>
    <h2>基本生活費差額是什麼？會影響我嗎？</h2>
    <p>政府每年公告「每人基本生活所需費用」。如果全家人數 × 基本生活費，比免稅額、一般扣除額和部分特別扣除額的合計還多，差額可以再從所得中減除。</p>
    <p>財政部 2026 年 12 月 1 日公告，<b>115 年度每人基本生活費為 22 萬元</b>，比 114 年度多 7,000 元，2027 年 5 月申報 115 年度所得稅時適用。比較時不算薪資所得特別扣除額和財產交易損失。</p>
    <p>舉例：夫妻加 2 個已上小學的孩子、用標準扣除額。基本生活費 4 × 22 萬 = 88 萬；免稅額 10.1 萬 × 2 + 15.15 萬 × 2 = 50.5 萬，加標準扣除額 27.2 萬，合計 77.7 萬。差額 <b>10.3 萬元</b>可以再從所得中減除。多數單身或雙薪小家庭用不到這項，<b>扶養人數多、扣除額少的家庭</b>才會受影響。</p>
  </section>

  <section>
    <h2>2027 報稅課稅級距（115 年度）</h2>
    <div class="tbl"><table>
      <thead><tr><th>綜合所得淨額</th><th>稅率</th><th>累進差額</th></tr></thead>
      <tbody>
        <tr><td class="num">0～610,000</td><td class="num">5%</td><td class="num">0</td></tr>
        <tr><td class="num">610,001～1,380,000</td><td class="num">12%</td><td class="num">42,700</td></tr>
        <tr><td class="num">1,380,001～2,770,000</td><td class="num">20%</td><td class="num">153,100</td></tr>
        <tr><td class="num">2,770,001～5,190,000</td><td class="num">30%</td><td class="num">430,100</td></tr>
        <tr><td class="num">5,190,001 以上</td><td class="num">40%</td><td class="num">949,100</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">應納稅額 ＝ 綜合所得淨額 × 稅率 − 累進差額。例如淨額 80 萬元：800,000 × 12% − 42,700 ＝ 53,300 元。</p>
  </section>

  <section>
    <h2>用 Excel 算綜所稅</h2>
    ${dl("fangjiatw-income-tax-115.xlsx", "115年度綜所稅試算_放假日曆.xlsx", "公式都已寫好，填入薪資和扶養人數就會算出稅額。")}
    <p>把綜合所得淨額放在 A2，這條公式會自動套用正確級距：</p>
    ${formula("taxFormula", "=MAX(A2*{0.05,0.12,0.2,0.3,0.4}-{0,42700,153100,430100,949100},0)")}
    <p style="margin-top:12px"><b>原理</b>：公式同時用 5 個級距去算「淨額 × 稅率 − 累進差額」，正確的那一級一定是最大值，所以取 MAX 就好，不用寫一長串 IF。</p>
    <p>綜合所得淨額可以這樣算（單身、標準扣除額，薪資在 B2）：</p>
    ${formula("netFormula", "=MAX(B2-101000-136000-MIN(B2,227000),0)")}
    <p style="margin-top:12px">年終獎金被預扣的 5% 所得稅，也會在報稅時一起結算，可以先用<a href="/tools/year-end-bonus/">年終獎金計算機</a>算預扣多少；每月實際入帳看<a href="/tools/take-home-pay/">薪資實領計算</a>。</p>
  </section>`,
});

// ---------------- 特休 ----------------
const leaveFaq = [
  ["到職滿半年有特休嗎？", "有。依勞基法第 38 條，工作滿 6 個月未滿 1 年有 3 天特休。"],
  ["特休天數怎麼算？", "滿 6 個月 3 天、滿 1 年 7 天、滿 2 年 10 天、滿 3 年 14 天、滿 5 年 15 天；滿 10 年起每多 1 年加 1 天，最多 30 天。"],
  ["特休沒休完怎麼辦？", "年度終結或離職時沒休完的特休，雇主應該發給工資；也可以經勞雇雙方協商，遞延到下一個年度休，遞延的天數到下一年度結束仍沒休完，就要發給工資。"],
  ["公司用曆年制算特休合法嗎？", "可以。勞基法允許雇主用曆年制、會計年度等方式計算，但給的天數不能少於週年制。本工具以法定的週年制計算。"],
];
const leave = page({
  path: "/tools/annual-leave/", crumb: "特休計算機",
  title: "特休計算機｜輸入到職日算出今年有幾天特休",
  h1: "特休計算機<br>輸入到職日，算出今年幾天特休",
  desc: "輸入到職日期，快速查詢法定特別休假天數與排假時程，搭配連假請假攻略，把特休排得更划算。",
  faq: leaveFaq, app: "特休計算機",
  body: `
  <div class="answer">依勞基法，工作滿 <b>6 個月有 3 天</b>特休、<b>滿 1 年 7 天</b>、滿 2 年 10 天，<b>滿 3 年 14 天</b>、滿 5 年 15 天，之後每多一年加一天，<b>最多 30 天</b>。</div>

  <section>
    <h2>特休天數計算</h2>
${scen("leave", [["到職滿半年", {"hire": "@ago:6", "asOf": "", "used": ""}], ["年資滿 1 年", {"hire": "@ago:12", "asOf": "", "used": ""}], ["年資滿 3 年", {"hire": "@ago:36", "asOf": "", "used": ""}]])}
    <form class="tool" data-tool="leave" autocomplete="off">
      <div class="fields">
        <label class="field">到職日<input type="date" name="hire" min="1970-01-01"></label>
        <label class="field">計算日（預設今天）<input type="date" name="asOf"></label>
        ${field("used", "今年已休（天，選填）")}
        ${field("salary", "月薪（選填，算未休工資）")}
      </div>
      <div class="result" id="leaveOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">本工具以法定週年制計算；公司若採曆年制，天數分配會不同，但全年合計不得少於週年制。</p>
    ${guide("特休天數依年資級距計算：滿 6 個月 3 天、滿 1 年 7 天、滿 2 年 10 天、滿 3 年 14 天。除了天數，也要留意<b>這些特休要在什麼期間休完</b>：週年制以到職週年為一個年度，曆年制以 1/1～12/31 為一個年度，公司採哪一種會影響可休期間。", ["年度終結還沒休完的特休，雇主應該發給工資；勞雇雙方也可以協商遞延到下一年度，但遞延後到下一年度終結仍沒休，一樣要折算工資。", "公司採曆年制時，第一年常按比例給，天數看起來比週年制少，但長期合計不能少於法定天數。", "排班制、部分工時的特休算法可能不同，請以勞動契約和公司規定為準。"], [["/#planner", "請假攻略計算器", "輸入特休天數，排出 2027 最長連假"], ["/2027/qingjia/", "2027 全年請假攻略", "9 個連假怎麼請最划算"]])}
  </section>

  <section>
    <h2>知道特休天數之後</h2>
    <p>特休請在連假旁邊最划算。2027 年請 5 天特休，春節就能連休 16 天。用<a href="/#planner">請假計算器</a>輸入你的特休天數，自動排出全年最長的連假。</p>
  </section>


  <section>
    <h2>勞基法特休天數表</h2>
    <div class="tbl"><table>
      <thead><tr><th>年資</th><th>特休天數</th></tr></thead>
      <tbody>
        <tr><td>6 個月以上，未滿 1 年</td><td class="num">3 天</td></tr>
        <tr><td>1 年以上，未滿 2 年</td><td class="num">7 天</td></tr>
        <tr><td>2 年以上，未滿 3 年</td><td class="num">10 天</td></tr>
        <tr><td>3 年以上，未滿 5 年</td><td class="num">每年 14 天</td></tr>
        <tr><td>5 年以上，未滿 10 年</td><td class="num">每年 15 天</td></tr>
        <tr><td>10 年以上</td><td class="num">每 1 年加 1 天，最多 30 天</td></tr>
      </tbody>
    </table></div>
  </section>

  <section>
    <h2>週年制和曆年制差在哪？</h2>
    <p><b>週年制</b>是勞基法的基本算法：以到職日為準，每滿一個週年取得一次特休。例如 2025/7/1 到職，2026/1/1 滿半年取得 3 天、2026/7/1 滿 1 年取得 7 天。</p>
    <p><b>曆年制</b>是很多公司為了方便管理，改用每年 1/1 一起計算。常見做法是把每個週年的特休，依落在各年度的天數比例分配。同一個例子，2026 年會分到 3 天 ＋ 7 天的一半 ＝ 6.5 天，剩下的 3.5 天算在 2027 年。</p>
    <p>兩種制度短期內每年的天數不同，但<b>長期合計不能少於週年制</b>。上方工具輸入到職日後，會列出近幾年兩種制度的天數比較。</p>
  </section>

  <section>
    <h2>特休沒休完，可以換錢嗎？</h2>
    <p>可以。年度結束或離職時還沒休完的特休，<b>雇主應該發給工資</b>。依勞基法施行細則，一日工資是以<b>年度終結或離職前最近一個月「正常工作時間」所得的工資 ÷ 30</b> 計算。</p>
    <p>「正常工作時間工資」包含本薪和每月固定發給的津貼（例如職務加給），但不含加班費，也不含年終獎金、三節獎金這類非經常性給與。本工具用你輸入的月薪 ÷ 30 估算，若有固定津貼，請一起加進月薪。</p>
    <p>另外，勞雇雙方也可以協商把沒休完的特休<b>遞延到下一年度</b>；遞延的天數到下一年度結束還沒休完，一樣要發給工資。</p>
  </section>

  <section>
    <h2>用 Excel 算年資和特休</h2>
    ${dl("fangjiatw-annual-leave.xlsx", "員工特休計算表_放假日曆.xlsx", "人資適用：一次填入多位員工的到職日，自動算出特休、下次增加日和未休工資。")}
    <p>到職日在 A2，B2 先算出年資（滿幾個月）：</p>
    ${formula("monthFormula", '=DATEDIF(A2,TODAY(),"M")')}
    <p style="margin-top:12px">C2 依年資換算成特休天數：</p>
    ${formula("leaveDaysFormula", "=IF(B2<6,0,IF(B2<12,3,IF(B2<24,7,IF(B2<36,10,IF(B2<60,14,IF(B2<120,15,MIN(30,6+INT(B2/12))))))))")}
    <p style="margin-top:12px">滿 10 年以後，特休 ＝ 15 ＋（年資 − 9），也就是「6 ＋ 年資」，最多 30 天，所以最後一段寫成 MIN(30, 6 + 年資)。</p>
    <p>你剛才輸入的到職日，換成 Excel 算年資（滿幾年）是：</p>
    ${formula("leaveFormula", '=DATEDIF(DATE(2020,1,1),TODAY(),"Y")')}
  </section>`,
});

// ---------------- 加班費 ----------------
const otFaq = [
  ["加班費的時薪怎麼算？", "月薪制的平日每小時工資，一般以月薪 ÷ 30 ÷ 8，也就是月薪 ÷ 240 計算。月薪應包含經常性給與，例如固定發放的津貼。"],
  ["平日加班費怎麼算？", "平日加班前 2 小時，每小時給時薪的 1⅓ 倍；第 3、4 小時給 1⅔ 倍。平日加班一天最多 4 小時。"],
  ["休息日加班費怎麼算？", "休息日（通常是週六）出勤，前 2 小時每小時給 1⅓ 倍，第 3 到 8 小時給 1⅔ 倍，第 9 到 12 小時給 2⅔ 倍，按實際工作時數計算。"],
  ["國定假日上班怎麼算？", "國定假日出勤，工作 8 小時以內，月薪制勞工要再加發 1 日工資；超過 8 小時的部分，按平日加班的 1⅓、1⅔ 倍計算。"],
  ["加班可以換補休嗎？", "可以，但要由勞工自己選擇，雇主不能強制。補休期限由勞雇雙方協商，期限到了還沒休完，雇主要依加班當時的標準發給加班費。"],
  ["月薪 36,000 元，加班一小時多少錢？", "時薪是 36,000 ÷ 240 ＝ 150 元。平日加班第 1、2 小時每小時 200 元（150 × 1⅓），第 3、4 小時每小時 250 元（150 × 1⅔）。"],
  ["月薪 36,000 元，休息日加班 8 小時多少錢？", "前 2 小時 2 × 200 ＝ 400 元，第 3 到 8 小時 6 × 250 ＝ 1,500 元，合計 1,900 元。"],
];
const overtime = page({
  path: "/tools/overtime/", crumb: "加班費計算機",
  title: "加班費計算機｜平日、休息日、國定假日加班費試算",
  h1: "加班費計算機<br>平日、休息日、國定假日一次算",
  desc: "依《勞動基準法》計算平日、休息日與國定假日加班費倍率與金額，輸入月薪就會自動換算時薪，快速算出應領加班費。",
  faq: otFaq, app: "加班費計算機",
  body: `
  <div class="answer">時薪 ＝（月薪＋固定津貼）÷ 240。<b>平日加班</b>前 2 小時 1⅓ 倍、再 2 小時 1⅔ 倍；<b>休息日</b>前 2 小時 1⅓ 倍、3～8 小時 1⅔ 倍、9～12 小時 2⅔ 倍；<b>國定假日</b>出勤加發 1 日工資。</div>

  <section>
    <h2>加班費試算</h2>
${scen("overtime", [["平日加班 2 小時（月薪 4.5 萬）", {"allow": "", "wdH": "2", "wdN": "1", "rdH": "", "rdN": "1", "hdH": "", "hdN": "1", "salary": "45000"}], ["休息日加班 4 小時（月薪 5 萬）", {"allow": "", "wdH": "", "wdN": "1", "rdH": "4", "rdN": "1", "hdH": "", "hdN": "1", "salary": "50000"}], ["國定假日出勤 8 小時（月薪 4.5 萬）", {"allow": "", "wdH": "", "wdN": "1", "rdH": "", "rdN": "1", "hdH": "8", "hdN": "1", "salary": "45000"}]])}
    <form class="tool" data-tool="overtime" autocomplete="off">
      <div class="fields">${field("salary", "月薪（本薪，元）", 'placeholder="例如 36000"')}${field("allow", "每月固定津貼（選填）")}</div>
      <fieldset>
        <legend>平日加班（正常工作日下班後）</legend>
        <div class="fields">${field("wdH", "每次幾小時（最多 4）")}${field("wdN", "幾次", 'value="1"')}</div>
      </fieldset>
      <fieldset>
        <legend>休息日加班（依公司排班，常見是週六）</legend>
        <div class="fields">${field("rdH", "每次幾小時（最多 12）")}${field("rdN", "幾次", 'value="1"')}</div>
      </fieldset>
      <fieldset>
        <legend>國定假日出勤</legend>
        <div class="fields">${field("hdH", "每次幾小時（最多 12）")}${field("hdN", "幾次", 'value="1"')}</div>
      </fieldset>
      <div class="result" id="otOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">本工具適用一般月薪制勞工；變形工時、責任制或排班制行業規定不同，請以勞動契約及勞動部說明為準。</p>
    ${guide("工具會先把月薪（加上固定津貼）÷ 240，換算成<b>平日每小時工資額</b>，再依加班日別乘上倍率：平日前 2 小時 1⅓ 倍、再 2 小時 1⅔ 倍；休息日前 2 小時 1⅓ 倍、第 3 小時起 1⅔ 倍；國定假日出勤另外加發一日工資。", ["換算時薪用的是經常性給與（本薪＋固定津貼），年終、三節獎金這類非經常性給與不算進去。", "休息日加班依<b>實際工作時數</b>計算；2018 年修法後，已經取消「做 1 小時算 4 小時」的規定。", "想換補休要由勞工選擇、雇主同意，依加班時數換算補休時數；補休期限到了還沒休完，雇主要依加班當日的標準發給加班費。"], [["/tools/workdays/", "工作天數計算", "這個月有幾個工作天，扣掉國定假日"], ["/tools/take-home-pay/", "薪資實領計算", "把加班費加進來，看這個月實領多少"]])}
  </section>

  <section>
    <h2>實際算一次：月薪 36,000 元</h2>
    <p>時薪 ＝ 36,000 ÷ 240 ＝ <b>150 元</b>。</p>
    <div class="tbl"><table>
      <thead><tr><th>情況</th><th>計算過程</th><th>加班費</th></tr></thead>
      <tbody>
        <tr><td>平日加班 3 小時</td><td class="num">2 × 150 × 1⅓ ＋ 1 × 150 × 1⅔ ＝ 400 ＋ 250</td><td class="num">650 元</td></tr>
        <tr><td>休息日加班 8 小時</td><td class="num">2 × 150 × 1⅓ ＋ 6 × 150 × 1⅔ ＝ 400 ＋ 1,500</td><td class="num">1,900 元</td></tr>
        <tr><td>國定假日上班 8 小時</td><td class="num">加發 1 日工資 ＝ 150 × 8</td><td class="num">1,200 元</td></tr>
        <tr><td>國定假日上班 10 小時</td><td class="num">1,200 ＋ 2 × 150 × 1⅓ ＝ 1,200 ＋ 400</td><td class="num">1,600 元</td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">國定假日的 1,200 元是月薪以外「另外加發」的金額；那天原本的薪水已經包含在月薪裡。</p>
  </section>


  <section>
    <h2>時薪要用哪些薪水來算？</h2>
    <p>加班費的時薪是「平日每小時工資額」，計算基礎是<b>正常工作時間的工資</b>，也就是本薪加上<b>每月固定發給的津貼</b>，例如職務加給、固定的伙食津貼、全勤獎金等經常性給與。</p>
    <p><b>不算進去的</b>：年終獎金、三節獎金、績效紅利這類非經常性給與，以及加班費本身。</p>
    <p>所以如果你的薪資單上有固定津貼，請填進上方的「每月固定津貼」，算出的時薪和加班費才會正確。</p>
  </section>

  <section>
    <h2>工作日、休息日、例假、國定假日怎麼分？</h2>
    <div class="tbl"><table>
      <thead><tr><th>類型</th><th>是什麼</th><th>出勤怎麼算</th></tr></thead>
      <tbody>
        <tr><td>工作日</td><td>正常上班的日子</td><td>下班後加班，按平日加班計算</td></tr>
        <tr><td>休息日</td><td>每 7 天中的 1 天，由公司排定（常見是週六）</td><td>可以請勞工出勤，按休息日加班計算</td></tr>
        <tr><td>例假</td><td>每 7 天中的另 1 天，由公司排定（常見是週日）</td><td>原則上不能叫勞工上班，只有天災、事變等特殊情況例外</td></tr>
        <tr><td>國定假日</td><td>勞基法規定的紀念日、節日與勞動節</td><td>出勤加發 1 日工資</td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">休息日和例假<b>不一定是週六、週日</b>，要看公司的排班。輪班、排班制的人請依自己的班表判斷。</p>
  </section>

  <section>
    <h2>加班費倍率一覽</h2>
    <div class="tbl"><table>
      <thead><tr><th>情況</th><th>時數</th><th>每小時給</th></tr></thead>
      <tbody>
        <tr><td>平日加班</td><td class="num">第 1～2 小時</td><td class="num">時薪 × 1⅓</td></tr>
        <tr><td>平日加班</td><td class="num">第 3～4 小時</td><td class="num">時薪 × 1⅔</td></tr>
        <tr><td>休息日加班</td><td class="num">第 1～2 小時</td><td class="num">時薪 × 1⅓</td></tr>
        <tr><td>休息日加班</td><td class="num">第 3～8 小時</td><td class="num">時薪 × 1⅔</td></tr>
        <tr><td>休息日加班</td><td class="num">第 9～12 小時</td><td class="num">時薪 × 2⅔</td></tr>
        <tr><td>國定假日出勤</td><td class="num">8 小時以內</td><td class="num">加發 1 日工資</td></tr>
        <tr><td>國定假日出勤</td><td class="num">超過 8 小時</td><td class="num">同平日加班</td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">例假（通常是週日）除天災、事變等特殊情況外，雇主不得要求勞工出勤。</p>
  </section>

  <section>
    <h2>國定假日上班，要特別注意補假</h2>
    <p>國定假日遇到週末時，政府機關會在週五或週一補假，但<b>民間企業的補假日期由勞雇雙方協商</b>，不一定和政府相同。公司安排的補假日如果要上班，視同國定假日出勤。2027 年各連假的補假日期，可以看<a href="/#calendar">全年行事曆</a>。</p>
  </section>

  <section>
    <h2>用 Excel 算加班費</h2>
    ${dl("fangjiatw-overtime.xlsx", "加班費計算表_放假日曆.xlsx", "每次加班記一列，自動算出每筆加班費和當月合計，附國定假日清單。")}
    <p>時薪在 A2、平日加班時數在 B2：</p>
    ${formula("wdFormula", "=A2*(MIN(B2,2)*4/3+MAX(MIN(B2,4)-2,0)*5/3)")}
    <p style="margin-top:12px">休息日加班時數在 C2：</p>
    ${formula("rdFormula", "=A2*(MIN(C2,2)*4/3+MAX(MIN(C2,8)-2,0)*5/3+MAX(MIN(C2,12)-8,0)*8/3)")}
    <p style="margin-top:12px"><b>原理</b>：MIN 和 MAX 把時數切成幾段，每段乘上自己的倍率再加總。例如 MAX(MIN(B2,4)-2,0) 就是「第 3、4 小時有幾小時」。</p>
  </section>`,
});

// ---------------- 工作天數 ----------------
const wdCount = (a, b) => require_("../assets/tools/calc.js").workdays(new Date(a + "T00:00"), new Date(b + "T00:00")).workdays;
const lastDay = (y, m) => new Date(y, m, 0).getDate();
const yearEndRows = [
  ...["2026-11-01", "2026-11-16", "2026-12-01", "2026-12-16"].map(s => [s, "2026-12-31", s.endsWith("-01") ? wdCount(s, `2026-${s.slice(5, 7)}-${lastDay(2026, +s.slice(5, 7))}`) : null]),
  ...Array.from({ length: 12 }, (_, i) => { const m = String(i + 1).padStart(2, "0"); return [`2027-${m}-01`, "2027-12-31", wdCount(`2027-${m}-01`, `2027-${m}-${lastDay(2027, i + 1)}`)]; }),
].map(([s, e, mon]) => `        <tr><td class="num">${s.replace(/-/g, "/")}</td><td class="num"><b>${wdCount(s, e)}</b></td><td class="num">${mon ?? "—"}</td></tr>`).join("\n");
const wdFaq = [
  ["NETWORKDAYS 會把開始和結束那天算進去嗎？", "會。NETWORKDAYS 計算的天數包含開始日和結束日；WORKDAY 則是從開始日的下一個工作天開始數。"],
  ["2026、2027 年有補班日嗎？", "沒有。2026、2027 年政府行政機關辦公日曆表都沒有補班日，所以只要扣掉週末和平日放假的國定假日、補假就好。"],
  ["一週只休週日，怎麼算工作天？", "用 NETWORKDAYS.INTL，週末參數填 \"0000001\"（從週一到週日，1 代表休息），公式為 =NETWORKDAYS.INTL(A2,B2,\"0000001\",假日!A:A)。"],
  ["民間企業的國定假日跟政府一樣嗎？", "國定假日本身相同，但遇到週末時，民間企業的補假日期由勞雇雙方協商，不一定和政府機關相同。請依公司公告調整假日清單。"],
  ["2026 年到年底還剩幾個工作天？", `從 11 月 1 日算到 12 月 31 日有 ${wdCount("2026-11-01", "2026-12-31")} 個工作天，從 12 月 1 日算起有 ${wdCount("2026-12-01", "2026-12-31")} 個（12/25 行憲紀念日放假已扣除）。想從今天算，按本頁計算機的「今天到年底」就會自動帶入日期。`],
  ["2027 年每個月有幾個工作天？", `2027 年全年 ${wdCount("2027-01-01", "2027-12-31")} 個工作天。工作天最少的是 2 月（春節）只有 ${wdCount("2027-02-01", "2027-02-28")} 個，最多的 3、7、8、11 月各 22 個；各月從 1 日算到年底還剩幾個工作天，請看本頁的對照表。`],
];
const workdays = page({
  path: "/tools/workdays/", crumb: "工作天數計算",
  title: "工作天數計算機｜扣掉週末與國定假日＋Excel 公式",
  h1: "工作天數計算<br>扣掉國定假日＋Excel 公式",
  desc: "計算指定區間內的實際上班天數，自動排除週末與國定假日，並提供 Excel NETWORKDAYS 相關公式參考，排程與對帳更省事。",
  faq: wdFaq, app: "工作天數計算機", updated: "2026-11-10",
  body: `
  <div class="answer">依人事行政總處公布的辦公日曆表，2026 年共有 <b>245 個</b>工作天，2027 年共有 <b>244 個</b>（扣除週末、國定假日與補假，兩年都沒有補班日）。下面的工具能算任兩個日期之間的工作天數，也附上可直接貼進 Excel 的<b>台灣假日清單</b>。</div>

  <section>
    <h2>工作天數計算</h2>
    <form class="tool" data-tool="workdays" autocomplete="off">
      <fieldset>
        <legend>兩個日期之間有幾個工作天？</legend>
        <div class="fields">
          <label class="field">開始日<input type="date" name="from" value="2027-01-01"></label>
          <label class="field">結束日<input type="date" name="to" value="2027-01-31"></label>
        </div>
        <div class="quick" role="group" aria-label="快速帶入日期"><span>快速帶入：</span><button type="button" class="copy" data-range="month">今天到本月底</button><button type="button" class="copy" data-range="year">今天到年底</button><button type="button" class="copy" data-range="next">今天到明年底</button></div>
      </fieldset>
      <fieldset>
        <legend>公司的休假規則（選填）</legend>
        <label class="check"><input type="checkbox" name="sixDay">只休週日（週六要上班）</label>
        <label class="field">公司額外放假日（例如公司紀念日、民間補假日），一行一個或用逗號分隔，格式 2027/3/15
          <textarea name="extra" rows="2" style="font:inherit;font-size:1rem;color:var(--ink);background:var(--paper);border:1px solid var(--rule);border-radius:6px;padding:9px 10px;width:100%;box-sizing:border-box"></textarea></label>
      </fieldset>
      <div class="result" id="wdOut" aria-live="polite"></div>
      <fieldset>
        <legend>N 個工作天後是哪一天？</legend>
        <div class="fields">
          <label class="field">起始日<input type="date" name="start" value="2027-02-01"></label>
          ${field("n", "幾個工作天", 'value="10"')}
        </div>
      </fieldset>
      <div class="result" id="addOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">以人事行政總處辦公日曆表計算，涵蓋 2026～2027 年。民間企業的補假日期可能不同，可以用上方「公司額外放假日」自行加入。</p>
  </section>

  <section>
    <h2>到年底還剩幾個工作天？</h2>
    <p>想直接看每個月有幾個工作天、第一個和最後一個上班日，請看 <a href="/2027/workdays/">2027 每月工作天數一覽</a>（1～12 月各有獨立頁面與 Excel 公式）。</p>
    <p>從表格左邊的日期（含當天）算到當年 12 月 31 日，已扣除週末、國定假日與補假，以週休二日計算。要從今天算，按上方計算機的「<b>今天到年底</b>」就好。</p>
    <div class="tbl"><table>
      <thead><tr><th>起算日</th><th>到年底剩</th><th>當月工作天</th></tr></thead>
      <tbody>
${yearEndRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">2026 年 12 月有 ${wdCount("2026-12-01", "2026-12-31")} 個工作天（12/25 行憲紀念日放假）；2027 年 12 月有 ${wdCount("2027-12-01", "2027-12-31")} 個（12/24 行憲紀念日補假、12/31 元旦補假）。算專案剩餘天數、年底結案或請款時可以先參考，公司補假日期不同時再用計算機調整。</p>
  </section>

  <section>
    <h2>2026、2027 年國定假日與補假完整清單</h2>
    <p>以下是本工具和 Excel 範本共用的同一份假日資料。資料來源：<a href="https://www.dgpa.gov.tw/" rel="nofollow">行政院人事行政總處</a>「中華民國 115 年、116 年政府行政機關辦公日曆表」，最後同步日期：2026 年 11 月 1 日。</p>
    <div class="tbl"><table>
      <thead><tr><th>日期</th><th>星期</th><th>名稱</th></tr></thead>
      <tbody>
${Object.entries(TW_HOL).sort().map(([k, n]) => { const d = new Date(k + "T00:00"); return `        <tr><td class="num">${k.replace(/-/g, "/")}</td><td>${"日一二三四五六"[d.getDay()]}</td><td${n.includes("補假") ? ' class="mk"' : ""}>${n}</td></tr>`; }).join("\n")}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">落在週末的假日也列出來供參考；計算工作天數時，週末本來就會扣掉。想看月曆形式，請到 <a href="/#calendar">2027 全年行事曆</a>。</p>
  </section>


  <section>
    <h2>用 Excel 算工作天數（扣台灣國定假日）</h2>
    ${dl("fangjiatw-workdays.xlsx", "工作天數計算表_放假日曆.xlsx", "已內建 2026～2027 台灣國定假日清單，填入日期就能算，週休二日和單休都有。")}
    <p style="margin-top:12px">想自己做的話，照下面三步：</p>
    <p><b>第 1 步</b>：在 Excel 新增一個工作表，命名為「假日」，把下面的清單複製貼到 A 欄。清單只列出<b>平日</b>放假的國定假日和補假（週末本來就會被扣掉）。</p>
    <div class="formula"><textarea id="holList" aria-label="台灣國定假日清單，可複製到 Excel" class="field" rows="6" readonly style="flex:1;min-width:0;font-family:var(--f-num);font-size:.9rem;background:var(--paper);color:var(--ink);border:1px solid var(--rule);border-radius:6px;padding:9px 10px"></textarea><button type="button" class="copy" data-copy="holList">複製清單</button></div>
    <p style="margin-top:12px"><b>第 2 步</b>：開始日在 A2、結束日在 B2，計算工作天數：</p>
    ${formula("nwFormula", "=NETWORKDAYS(A2,B2,假日!A:A)")}
    <p style="margin-top:12px"><b>第 3 步</b>：想知道 A2 之後第 10 個工作天是哪天，用 WORKDAY：</p>
    ${formula("wkFormula", "=WORKDAY(A2,10,假日!A:A)")}
    <p style="margin-top:12px">如果公司是<b>單休</b>（只休週日），改用 NETWORKDAYS.INTL，第三個參數的 7 個數字依序代表週一到週日，1 是休息：</p>
    ${formula("intlFormula", '=NETWORKDAYS.INTL(A2,B2,"0000001",假日!A:A)')}
  </section>

  <section>
    <h2>為什麼不能只用 NETWORKDAYS？</h2>
    <p>NETWORKDAYS 預設只會扣掉週六、週日，<b>不知道台灣的國定假日</b>。像 2027 年 2 月有春節，如果不加假日清單，會多算 5 個工作天，算交期、請款天數就會出錯。</p>
    <p>另外，以前有補班日的年份，NETWORKDAYS 無法把「週六要上班」加回來，要另外處理。好消息是 <b>2026、2027 年都沒有補班日</b>，照上面的做法就能算準。</p>
  </section>`,
});

// ---------------- 日期計算機 ----------------
const DC = require_("../assets/tools/calc.js");
const dD = s => new Date(s + "T00:00");
const dSlash = d => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
const dWk = d => "日一二三四五六"[d.getDay()];
const eveKey = Object.keys(TW_HOL).find(k => k.startsWith("2027") && TW_HOL[k] === "除夕");
const exNewYear = DC.dateDiff(dD("2027-01-01"), dD(eveKey));
// 2027/2/1（春節前）起算：工作天和日曆天差多少
const wdExRows = [3, 5, 10, 15, 20].map(n => {
  const w = DC.dateAdd(dD("2027-02-01"), n, "workday"), c = DC.dateAdd(dD("2027-02-01"), n, "day");
  return `        <tr><td class="num">${n}</td><td class="num">${dSlash(c)}（${dWk(c)}）</td><td class="num"><b>${dSlash(w)}（${dWk(w)}）</b></td><td class="num">${DC.dateDiff(c, w).days}</td></tr>`;
}).join("\n");
const exIncl = DC.dateAdd(dD("2027-03-08"), 7, "workday", { inclusive: true }), exExcl = DC.dateAdd(dD("2027-03-08"), 7, "workday");
const exMonthEnd = DC.dateAdd(dD("2027-01-31"), 1, "month"), exLeap = DC.dateAdd(dD("2028-01-31"), 1, "month");
const dateFaq = [
  ["兩個日期相差幾天怎麼算？", "用結束日減開始日，例如 3/1 到 3/7 相差 6 天，這是不含開始日的算法，和 Excel 的 =B2-A2 相同。如果開始那天也要算進去（例如活動、請假從 3/1 到 3/7 共幾天），要再加 1，也就是 7 天。"],
  ["「7 天內」包含今天嗎？", "看是哪種期限。法律上的期間依民法第 120 條，以日定期間的始日不算入，從隔天開始數；公司規定、活動辦法或購物鑑賞期則依各自的條文或公告。本頁的「起始日當天算第 1 天」可以切換兩種算法比較。"],
  ["N 個工作天後是哪一天，會扣掉國定假日嗎？", "會。選「工作天」時，週六、週日和 2026～2027 年政府行政機關的國定假日、補假都會跳過，起始日當天不算，和 Excel 的 WORKDAY 相同。這兩年沒有補班日。民間企業的補假日期可能不同，可以到工作天數計算頁加入公司放假日。"],
  ["1 月 31 日加一個月是幾號？", `${dSlash(exMonthEnd)}。加月數時，如果目標月份沒有同一天，就取那個月的最後一天（閏年是 ${exLeap.getMonth() + 1}/${exLeap.getDate()}），和 Excel 的 EDATE 函數相同。`],
  ["期限的最後一天遇到週末或國定假日怎麼辦？", "很多規定會順延。民法第 122 條規定期間末日是星期日、紀念日或其他休息日時，以休息日的次日代替；行政程序法第 48 條也有類似規定。本頁算出的日期如果是假日，會另外顯示下一個上班日。實際期限仍以各機關、公司公告為準。"],
  ["Excel 兩個日期相減，為什麼顯示成一個日期？", "因為儲存格沿用了日期格式。把結果儲存格的格式改成「通用格式」或「數值」，就會顯示天數。"],
];
const datePage = page({
  path: "/tools/date/", crumb: "日期計算機",
  title: "日期計算機｜兩個日期差幾天、N 天後、N 個工作天後是哪天",
  h1: "日期計算機<br>差幾天、N 個工作天後是哪天",
  desc: "輸入兩個日期，算出相差幾天、含頭尾天數、幾週幾天與幾年幾個月；也能算 N 天後、N 個月後、N 個工作天後是哪一天，自動扣除週末與台灣國定假日，附 Excel 公式。",
  faq: dateFaq, app: "日期計算機", updated: "2026-12-19",
  body: `
  <div class="answer">兩個日期相差幾天＝<b>結束日 − 開始日</b>（不含開始日）；開始那天也要算的話再 <b>+1</b>。例如 2027/1/1 到 2027 除夕 ${dSlash(dD(eveKey))} 相差 <b>${exNewYear.days} 天</b>，含頭尾是 ${exNewYear.inclusive} 天。下面兩個計算機分別算「差幾天」和「N 天／N 個工作天後是哪天」，工作天會自動跳過週末與 2026～2027 年國定假日。</div>

  <section>
    <h2>日期計算機</h2>
    ${scen("datediff", [["到下一個國定假日", { from: "@today", to: "@hol:" }], ["到除夕", { from: "@today", to: "@hol:除夕" }], ["到今年底", { from: "@today", to: "@yearEnd" }], ["今年已經過了幾天", { from: "@yearStart", to: "@today" }]])}
    <form class="tool" data-tool="datediff" autocomplete="off">
      <fieldset>
        <legend>兩個日期相差幾天？</legend>
        <div class="fields">
          <label class="field">開始日<input type="date" name="from" value="2027-01-01" min="1900-01-01" max="2200-12-31"></label>
          <label class="field">結束日<input type="date" name="to" value="${eveKey}" min="1900-01-01" max="2200-12-31"></label>
        </div>
        <p style="margin:8px 0 0"><button type="button" class="copy" data-swap>⇄ 對調開始日和結束日</button></p>
      </fieldset>
      <div class="result" id="ddOut" aria-live="polite"></div>
    </form>

    <h3 style="margin-top:28px">N 天後、N 個工作天後是哪一天？</h3>
    ${scen("dateadd", [["30 天後", { start: "@today", dir: "1", n: 30, unit: "day", inclusive: false }], ["90 天後", { start: "@today", dir: "1", n: 90, unit: "day", inclusive: false }], ["10 個工作天後", { start: "@today", dir: "1", n: 10, unit: "workday", inclusive: false }], ["7 個工作天內（含今天）", { start: "@today", dir: "1", n: 7, unit: "workday", inclusive: true }], ["3 個月後", { start: "@today", dir: "1", n: 3, unit: "month" }], ["往前 30 天", { start: "@today", dir: "-1", n: 30, unit: "day", inclusive: false }]])}
    <form class="tool" data-tool="dateadd" autocomplete="off">
      <fieldset>
        <legend>從哪天開始，往後或往前算多久？</legend>
        <div class="fields">
          <label class="field">起始日<input type="date" name="start" value="2027-02-01" min="1900-01-01" max="2200-12-31"></label>
          <label class="field">方向<select name="dir"><option value="1">之後</option><option value="-1">往前</option></select></label>
          ${field("n", "數字", 'value="10"')}
          <label class="field">單位<select name="unit"><option value="day">天（日曆天）</option><option value="workday" selected>工作天</option><option value="week">週</option><option value="month">個月</option><option value="year">年</option></select></label>
        </div>
        <label class="check" id="daIncl"><input type="checkbox" name="inclusive">起始日當天算第 1 天（例如「含今天 7 天內」）</label>
      </fieldset>
      <div class="result" id="daOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">工作天以人事行政總處辦公日曆表計算（週休二日，涵蓋 2026～2027 年）。要加入公司額外放假日或只休週日，請用<a href="/tools/workdays/">工作天數計算</a>。</p>
    ${guide("「相差幾天」是結束日減開始日，不含開始那天；「含頭尾」再加 1，適合算活動、請假、出差共幾天。「N 個工作天後」從起始日的下一個上班日開始數，遇到週末和國定假日會跳過，所以遇到春節可能比日曆天晚一個多星期。",
      ["住宿算「晚」用相減就好：3/1 入住、3/4 退房是 3 晚，不是 4 天。", "「7 天內」各家定義不同：法律期間通常不含當天，公司或店家的規定要看條文。", "1/31 加 1 個月會落在 2 月底，不會跳到 3 月；連續加月數時要從原始日期算，不要一個月一個月疊加。", "國定假日資料只到 2027 年底，跨到 2028 年的工作天只扣週末，結果要再核對。"],
      [["/tools/workdays/", "工作天數計算", "加入公司放假日、單休，算區間內有幾個上班日"], ["/2027/qingjia/", "2027 全年請假攻略", "知道還剩幾天後，排連假最划算的請法"]])}
  </section>

  <section>
    <h2>「差幾天」要不要含頭尾？</h2>
    <p>同樣是 3/1 到 3/7，答案可能是 6 天，也可能是 7 天，差別在開始那天算不算：</p>
    <div class="tbl"><table>
      <thead><tr><th>情境</th><th>算法</th><th>3/1 → 3/7</th></tr></thead>
      <tbody>
        <tr><td>倒數幾天、距離某天還有多久</td><td>相減（不含開始日）</td><td class="num">6 天</td></tr>
        <tr><td>住飯店幾晚</td><td>相減（入住日到退房日）</td><td class="num">6 晚</td></tr>
        <tr><td>活動、請假、出差共幾天</td><td>含頭尾（相減 +1）</td><td class="num">7 天</td></tr>
        <tr><td>法律上的期間（例如 10 日內）</td><td>始日不算入（民法第 120 條）</td><td class="num">從 3/2 起算</td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">算年資、年齡這類「幾年幾個月」，本頁的年月日換算和 Excel DATEDIF 的月數相同：日期還沒到同一天，就不滿一個月。</p>
  </section>

  <section>
    <h2>N 個工作天和 N 天差多少？</h2>
    <p>以 2027 年 2 月 1 日（春節前）為起始日，往後數幾天：遇到春節連假，工作天會比日曆天晚很多。</p>
    <div class="tbl"><table>
      <thead><tr><th>往後數</th><th>N 天後（日曆天）</th><th>N 個工作天後</th><th>晚幾天</th></tr></thead>
      <tbody>
${wdExRows}
      </tbody>
    </table></div>
    <p>「含當天」也會影響結果：2027/3/8（週一）起算 7 個工作天，不含當天是 ${dSlash(exExcl)}（${dWk(exExcl)}），把 3/8 當第 1 天就是 ${dSlash(exIncl)}（${dWk(exIncl)}）。合約或公文寫「N 個工作天內」時，記得先確認從哪天開始數。</p>
  </section>

  <section>
    <h2>用 Excel 算日期（差幾天、N 天後、N 個工作天後）</h2>
    <p>開始日放 A2、結束日放 B2：</p>
    <p><b>相差幾天</b>（結果儲存格要設成「通用格式」，不然會顯示成日期）：</p>
    ${formula("dfDays", "=B2-A2")}
    <p style="margin-top:12px"><b>含頭尾天數</b>：</p>
    ${formula("dfIncl", "=B2-A2+1")}
    <p style="margin-top:12px"><b>幾年幾個月幾天</b>（A2 要早於 B2，否則 DATEDIF 會出現 #NUM!）：</p>
    ${formula("dfYmd", '=DATEDIF(A2,B2,"Y")&"年"&DATEDIF(A2,B2,"YM")&"個月"&(B2-EDATE(A2,DATEDIF(A2,B2,"M")))&"天"')}
    <p class="note" style="margin-top:6px">天數不用 DATEDIF 的 "MD" 參數，因為微軟官方說明它有已知問題，月底日期可能算錯；改用 EDATE 補回月數後再相減。</p>
    <p style="margin-top:12px"><b>30 天後、3 個月後</b>：</p>
    ${formula("dfAdd", "=A2+30")}
    ${formula("dfEdate", "=EDATE(A2,3)")}
    <p style="margin-top:12px"><b>10 個工作天後、往前 10 個工作天</b>（先照<a href="/tools/workdays/">工作天數計算</a>頁的第 1 步，把台灣國定假日貼到「假日」工作表）：</p>
    ${formula("dfWork", "=WORKDAY(A2,10,假日!A:A)")}
    ${formula("dfWorkBack", "=WORKDAY(A2,-10,假日!A:A)")}
    <p style="margin-top:12px"><b>距離今天還有幾天、換成民國年</b>：</p>
    ${formula("dfToday", "=B2-TODAY()")}
    ${formula("dfRoc", '=YEAR(A2)-1911&"/"&MONTH(A2)&"/"&DAY(A2)')}
  </section>

  <section>
    <h2>計算依據</h2>
    <ul>
      <li>日期相減、加減天數與週數：以日曆天計算，閏年 2 月 29 日會自動算進去。</li>
      <li>加減月數、年數：目標月份沒有同一天時取月底，和 Excel EDATE 相同。</li>
      <li>工作天：週休二日，扣除行政院人事行政總處「115 年、116 年政府行政機關辦公日曆表」的國定假日與補假，和<a href="/tools/workdays/">工作天數計算</a>共用同一份假日資料，假日清單也列在那一頁。</li>
      <li>期間與期限的法律規定：民法第 120 條（始日不算入）、第 122 條（末日遇休息日順延），可在<a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=B0000001" rel="nofollow">全國法規資料庫</a>查閱。</li>
    </ul>
  </section>`,
});

// ---------------- 民國西元換算、年齡、生肖 ----------------
const RY = 2027;   // 對照表的年齡以這一年計算（頁面上可切換 2026～2028）
const rocMd = d => `${d.getMonth() + 1}/${d.getDate()}`;
const ryRows = Array.from({ length: RY - 1911 }, (_, i) => RY - i).map(y => {
  const r = DC.toRoc(y), sf = DC.springFestival(y);
  return `        <tr data-y="${y}"><td class="num">${y}</td><td class="num">${r.roc} 年次</td><td class="num ry-full">${RY - y}</td><td class="num ry-nom">${RY - y + 1}</td><td>${DC.ganzhi(y)}・${DC.zodiac(y)}</td><td class="num">${rocMd(sf)}</td></tr>`;
}).join("\n");
const zyRows = [..."鼠牛虎兔龍蛇馬羊猴雞狗豬"].map((a, i) => {
  const ys = []; for (let y = 1936 + i; y <= 2031; y += 12) ys.push(y);
  return `        <tr><td><b>${a}</b></td><td>${ys.map(y => `${y}<small>（${DC.toRoc(y).roc}）</small>`).join("、")}</td></tr>`;
}).join("\n");
const lcRows = Array.from({ length: 12 }, (_, i) => 2020 + i).map(y => {
  const sf = DC.springFestival(y), lc = DC.lichun(y), early = lc < sf;
  const a = new Date(early ? lc : sf), b = new Date(early ? sf : lc); b.setDate(b.getDate() - 1);
  const gap = Math.round((b - a) / 864e5) + 1;
  return `        <tr><td class="num">${y}（${DC.toRoc(y).roc}）</td><td>${DC.zodiac(y)}</td><td class="num">${rocMd(sf)}</td><td class="num">${rocMd(lc)}</td><td>${early ? `${rocMd(a)}～${rocMd(b)} 出生：春節算${DC.zodiac(y - 1)}、立春算${DC.zodiac(y)}` : `${rocMd(a)}～${rocMd(b)} 出生：春節算${DC.zodiac(y)}、立春算${DC.zodiac(y - 1)}`}（${gap} 天）</td></tr>`;
}).join("\n");
const rySf = DC.springFestival(RY), ryLc = DC.lichun(RY);
const rocFaq = [
  ["民國年怎麼換算成西元年？", `民國年加 1911 就是西元年，例如民國 79 年是 1990 年；反過來西元年減 1911 就是民國年，例如 ${RY} 年是民國 ${RY - 1911} 年。1911 年以前要寫「民國前」，1911 年是民國前 1 年，沒有民國 0 年。`],
  [`民國 79 年次，${RY} 年幾歲？`, `${RY} 年生日過後是 ${RY - 1990} 足歲，還沒過生日是 ${RY - 1991} 歲；虛歲是 ${RY - 1990 + 1} 歲（過了農曆春節才算）。79 年次就是民國 79 年（1990 年）出生。`],
  ["足歲、實歲、虛歲差在哪裡？", "足歲（也叫實歲、週歲）是出生時 0 歲、每過一次生日加 1 歲，法律文件、入學、勞保請領年齡都用足歲。虛歲是傳統算法，出生就算 1 歲、每過一次農曆春節再加 1 歲，所以虛歲通常比足歲多 1～2 歲。"],
  ["1 月、2 月出生的人，生肖要算哪一年？", `生肖跟著農曆年走，一般以農曆正月初一（春節）分界：春節以前出生的人，屬前一年的生肖。例如 ${RY} 年春節是 ${rocMd(rySf)}，${RY} 年 1 月 1 日到 ${rocMd(new Date(rySf.getTime() - 864e5))} 出生屬${DC.zodiac(RY - 1)}，${rocMd(rySf)} 起屬${DC.zodiac(RY)}。命理、紫微斗數、八字多以立春（${RY} 年是 ${rocMd(ryLc)}）分界，兩種算法在立春和春節之間出生的人會不一樣。`],
  [`${RY} 年是什麼年？`, `${RY} 年是民國 ${RY - 1911} 年，干支${DC.ganzhi(RY)}年，屬${DC.zodiac(RY)}。${DC.zodiac(RY)}年從 ${RY} 年 ${rocMd(rySf)}（春節）開始，到 ${RY + 1} 年 ${rocMd(new Date(DC.springFestival(RY + 1).getTime() - 864e5))}（除夕）結束。`],
  ["2 月 29 日出生的人，平年什麼時候滿歲？", "本頁和 Excel DATEDIF 的算法相同：平年沒有 2 月 29 日，滿歲的日子算 3 月 1 日，閏年才是 2 月 29 日。慶生日期可以自己選 2/28 或 3/1，不影響足歲的計算。"],
  ["小孩幾年次可以上小學？", "國小入學以當年 9 月 1 日滿 6 足歲為準，也就是 9 月 1 日（含）以前出生的孩子，滿 6 歲那年 9 月入學；9 月 2 日以後出生要再晚一年。用上面的年齡計算輸入生日，會顯示入學學年度。"],
];
const rocPage = page({
  path: "/tools/roc-year/", crumb: "民國西元換算",
  title: `民國西元換算｜年齡、虛歲、生肖對照表（${RY} 民國 ${RY - 1911} 年）`,
  h1: "民國西元換算<br>年齡、虛歲、生肖一次查",
  desc: `民國年＋1911＝西元年。輸入年份或生日，馬上換算民國、西元、民國前，算出足歲、虛歲、幾年次、生肖與干支（以農曆春節分界，附立春），另有民國 1～${RY - 1911} 年年齡生肖對照表與 Excel 公式。`,
  faq: rocFaq, app: "民國西元換算", updated: "2026-12-19",
  body: `
  <div class="answer"><b>民國年 ＋ 1911 ＝ 西元年</b>，西元年 − 1911 ＝ 民國年。${RY} 年是<b>民國 ${RY - 1911} 年</b>，干支${DC.ganzhi(RY)}、屬<b>${DC.zodiac(RY)}</b>，${DC.zodiac(RY)}年從 ${RY} 年 ${rocMd(rySf)} 春節開始。輸入生日還能算出足歲、虛歲、幾年次與生肖；1、2 月出生的人，生肖以農曆春節分界。</div>

  <section>
    <h2>民國西元換算</h2>
    ${scen("rocyear", [[`民國 ${RY - 1911} 年`, { cal: "roc", y: RY - 1911 }], ["民國 79 年", { cal: "roc", y: 79 }], ["西元 2000 年", { cal: "ad", y: 2000 }], ["民國前 1 年", { cal: "pre", y: 1 }]])}
    <form class="tool" data-tool="rocyear" autocomplete="off">
      <fieldset>
        <legend>輸入年份，換算民國、西元與生肖</legend>
        <div class="fields">
          <label class="field">年制<select name="cal"><option value="roc">民國</option><option value="ad">西元</option><option value="pre">民國前</option></select></label>
          ${field("y", "年份", `value="${RY - 1911}"`)}
        </div>
      </fieldset>
      <div class="result" id="ryOut" aria-live="polite"></div>
    </form>

    <h3 id="age-calc" style="margin-top:28px">輸入生日，算足歲、虛歲、幾年次與生肖</h3>
    ${scen("rocage", [["民國 79 年 5 月 10 日", { cal: "roc", by: 79, bm: 5, bd: 10, ref: "@today" }], ["春節前出生（1990/1/20）", { cal: "ad", by: 1990, bm: 1, bd: 20, ref: "@today" }], ["立春後、春節前（2024/2/6）", { cal: "ad", by: 2024, bm: 2, bd: 6, ref: "@today" }], ["2 月 29 日出生", { cal: "ad", by: 2000, bm: 2, bd: 29, ref: "@today" }], ["今年要上小學嗎（2020/9/2）", { cal: "ad", by: 2020, bm: 9, bd: 2, ref: "@today" }]])}
    <form class="tool" data-tool="rocage" autocomplete="off">
      <fieldset>
        <legend>生日（民國或西元都可以）</legend>
        <div class="fields">
          <label class="field">年制<select name="cal"><option value="roc">民國</option><option value="ad">西元</option></select></label>
          ${field("by", "出生年", 'value="79"')}
          ${field("bm", "月", 'value="5"')}
          ${field("bd", "日", 'value="10"')}
          <label class="field">算到哪一天<input type="date" name="ref" min="1900-01-01" max="2200-12-31"></label>
        </div>
        <p class="note" style="margin:8px 0 0">「算到哪一天」預設是今天，改成其他日期可以查那天幾歲（例如報名截止日）。</p>
      </fieldset>
      <div class="result" id="raOut" aria-live="polite"></div>
    </form>
    ${guide("「足歲」是滿幾歲，填表、入學、勞保和退休年齡都用這個；「虛歲」是傳統算法，出生就 1 歲、每過一次農曆春節加 1 歲。「幾年次」就是出生那年的民國年。生肖跟著農曆年，1、2 月出生的人要先看出生日在不在春節前。",
      ["1、2 月出生的人，直接用國曆年份查生肖，有一半機率會查錯，要看那年春節是哪天。", "民國前沒有 0 年：1911 年是民國前 1 年，1912 年才是民國 1 年。", "虛歲有兩種說法：嚴格的以農曆春節加歲，簡化的用「今年 − 出生年 + 1」，1、2 月時兩者可能差 1 歲。", "命理、八字以立春分界，和一般說的生肖不一定相同；本頁兩種都列出來。"],
      [["/tools/date/", "日期計算機", "兩個日期差幾天、幾年幾個月"], ["/tools/labor-insurance-pension/", "勞保老年年金試算", "依出生年次查幾歲可以請領勞保年金"], ["/2027/festivals/", "2027 傳統節日與 24 節氣", "春節、立春等日期一覽"]])}
  </section>

  <section>
    <h2>民國年次、年齡、生肖對照表（${RY} 年）</h2>
    <p>從民國 1 年到民國 ${RY - 1911} 年。「足歲」是 <b><span class="ry-th">${RY}</span> 年生日當天以後</b>的年齡，生日前要減 1；「虛歲」以 <span class="ry-th">${RY}</span> 年 <span id="rySf">${rocMd(rySf)}</span> 春節以後計算。生肖欄是那一個農曆年的生肖，<b>在「春節」那天以前出生的人屬前一年</b>。</p>
    <div class="seg" role="group" aria-label="年齡以哪一年計算" id="rySeg">${[RY - 1, RY, RY + 1].map(y => `<button type="button" data-ty="${y}" aria-pressed="${y === RY}">${y} 年幾歲</button>`).join("")}</div>
    <div class="tbl" style="margin-top:12px"><table id="ryTable">
      <thead><tr><th>西元</th><th>民國年次</th><th><span class="ry-th">${RY}</span> 足歲</th><th><span class="ry-th">${RY}</span> 虛歲</th><th>干支・生肖</th><th>春節（生肖開始）</th></tr></thead>
      <tbody>
${ryRows}
      </tbody>
    </table></div>
  </section>

  <section>
    <h2>十二生肖年份表（民國年次）</h2>
    <p>括號是民國年次。表上是農曆年的年份，1、2 月出生的人請對照上表的春節日期。</p>
    <div class="tbl"><table>
      <thead><tr><th>生肖</th><th>出生年（民國年次）</th></tr></thead>
      <tbody>
${zyRows}
      </tbody>
    </table></div>
  </section>

  <section>
    <h2>生肖要看春節還是立春？</h2>
    <p>一般說的「屬什麼」以<b>農曆正月初一（春節）</b>換生肖，戶政、學校、親友間的習慣都是這樣；命理上排八字、紫微斗數則以<b>立春</b>為一年的開始。立春固定在國曆 2 月 3～5 日左右，春節則在 1 月 21 日到 2 月 20 日之間移動，所以在兩者之間出生的人，兩種算法的生肖會差一年：</p>
    <div class="tbl"><table>
      <thead><tr><th>年（民國）</th><th>生肖</th><th>春節</th><th>立春</th><th>兩種算法不同的出生日</th></tr></thead>
      <tbody>
${lcRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">立春是太陽到達黃經 315 度的時刻，在立春當天出生的人，命理上還要看出生時間是在交節之前或之後。</p>
  </section>

  <section>
    <h2>足歲、實歲、虛歲怎麼算？</h2>
    <div class="tbl"><table>
      <thead><tr><th>說法</th><th>算法</th><th>民國 79 年 5 月 10 日出生，${RY} 年 3 月時</th></tr></thead>
      <tbody>
        <tr><td>足歲（實歲、週歲）</td><td>出生 0 歲，每過一次生日加 1 歲</td><td class="num">${RY - 1991} 歲</td></tr>
        <tr><td>虛歲（傳統）</td><td>出生就 1 歲，每過一次農曆春節加 1 歲</td><td class="num">${RY - 1990 + 1} 歲</td></tr>
        <tr><td>虛歲（簡化）</td><td>今年 − 出生年 ＋ 1</td><td class="num">${RY - 1990 + 1} 歲</td></tr>
      </tbody>
    </table></div>
    <p>法律上的年齡依民法第 124 條「自出生之日起算」，也就是足歲；成年（18 歲）、國小入學、勞保老年年金的請領年齡都用足歲。虛歲多用在傳統習俗，例如做壽、命理。兩種虛歲算法只在國曆 1 月 1 日到春節之間可能不同。</p>
  </section>

  <section>
    <h2>用 Excel 換算民國年、算年齡和生肖</h2>
    <p>日期放在 A2（例如 1990/5/10）：</p>
    <p><b>西元日期換成民國日期文字</b>（例如 79/5/10）：</p>
    ${formula("ryRoc", '=YEAR(A2)-1911&"/"&MONTH(A2)&"/"&DAY(A2)')}
    <p style="margin-top:12px"><b>民國年、月、日分別在 B2、C2、D2，換成西元日期</b>：</p>
    ${formula("ryDate", "=DATE(B2+1911,C2,D2)")}
    <p style="margin-top:12px"><b>到今天的足歲</b>：</p>
    ${formula("ryAge", '=DATEDIF(A2,TODAY(),"Y")')}
    <p style="margin-top:12px"><b>幾年次</b>：</p>
    ${formula("ryNth", "=YEAR(A2)-1911")}
    <p style="margin-top:12px"><b>生肖、干支</b>（以國曆年計算，1、2 月春節前出生要自己減一年）：</p>
    ${formula("ryZod", '=MID("鼠牛虎兔龍蛇馬羊猴雞狗豬",MOD(YEAR(A2)-4,12)+1,1)')}
    ${formula("ryGz", '=MID("甲乙丙丁戊己庚辛壬癸",MOD(YEAR(A2)-4,10)+1,1)&MID("子丑寅卯辰巳午未申酉戌亥",MOD(YEAR(A2)-4,12)+1,1)')}
    <p class="note" style="margin-top:6px">Excel 沒有內建農曆，要精確到春節分界，需要另外建一張各年春節日期的表再查表。</p>
  </section>

  <section>
    <h2>計算依據與資料來源</h2>
    <ul>
      <li>民國紀元：民國元年為西元 1912 年，民國年 ＝ 西元年 − 1911；1911 年以前稱民國前，沒有民國 0 年。</li>
      <li>足歲：民法第 124 條，年齡自出生之日起算；2 月 29 日出生者平年以 3 月 1 日滿歲，和 Excel DATEDIF 相同。</li>
      <li>春節與立春日期（1900～2100 年）：以天文算法計算朔日與太陽黃經（東八區），並抽查 21 個容易差一天的年份，和香港天文台「公曆與農曆日期對照表」（例如 <a href="https://www.hko.gov.hk/tc/gts/time/calendar/text/files/T${RY}c.txt" rel="nofollow">${RY} 年</a>）一致。</li>
      <li>國小入學：依各縣市國小新生入學公告，當年 9 月 1 日（含）以前出生、滿 6 足歲的孩子入學，例如 115 學年度是 108 年 9 月 2 日到 109 年 9 月 1 日出生。</li>
      <li>所有計算都在你的瀏覽器裡完成，輸入的生日不會傳到本站。</li>
    </ul>
    <div class="tbl"><table>
      <thead><tr><th>日期</th><th>更新內容</th></tr></thead>
      <tbody>
        <tr><td>2026/12/19</td><td>上線：民國西元換算、足歲虛歲、幾年次、生肖與干支（春節分界附立春）、國小入學年、民國 1～${RY - 1911} 年對照表、十二生肖年份表與 Excel 公式</td></tr>
      </tbody>
    </table></div>
  </section>`,
});

// ---------------- 勞健保 ----------------
const INS = require_("../assets/tools/calc.js");
const sampleRows = [30900, 32000, 36000, 40000, 45000, 50000, 60000, 80000, 100000].map(s => {
  const r = INS.laborIns({ salary: s });
  return `        <tr><td class="num">${s.toLocaleString()}</td><td class="num">${(r.li.emp + r.ei.emp).toLocaleString()}</td><td class="num">${r.nhi.emp.toLocaleString()}</td><td class="num">${r.pen.er.toLocaleString()}</td><td class="num">${(r.li.emp + r.ei.emp + r.nhi.emp).toLocaleString()}</td></tr>`;
}).join("\n");
const insSelf = r => r.li.emp + r.ei.emp + r.nhi.emp, nf = v => v.toLocaleString();
const ex36 = INS.laborIns({ salary: 36000 }), ex309 = INS.laborIns({ salary: 30900 }), ex333 = INS.laborIns({ salary: 33300 });
const lo295 = [INS.laborIns({ salary: 29500, year: 115 }), INS.laborIns({ salary: 29500 })], top458 = [INS.laborIns({ salary: 45800, year: 115 }), INS.laborIns({ salary: 45800 })];
const insFaq = [
  ["2027 年勞保費率是多少？", "2027 年 1 月 1 日起，勞保普通事故保險費率 12%，加上就業保險費率 1%，合計 13%，已經到勞工保險條例規定的上限（2026 年是 12.5%）。勞工負擔 20%、雇主 70%、政府 10%。"],
  ["2027 年勞健保比 2026 年多扣多少？", `勞保費率從 12.5% 調到 13%，健保費率維持 5.17%。投保薪資最高級 45,800 元的人，勞保加就保自付從 ${nf(top458[0].li.emp + top458[0].ei.emp)} 元變成 ${nf(top458[1].li.emp + top458[1].ei.emp)} 元。月薪 30,900 元以下的人，因為勞保、健保、勞退的第 1 級都從 29,500 元調到 30,900 元，多得比較明顯：例如月薪 29,500 元，勞健保自付從 ${nf(insSelf(lo295[0]))} 元變成 ${nf(insSelf(lo295[1]))} 元。`],
  ["月薪 36,000 元，勞健保要扣多少？", `勞保投保級距 36,300 元，勞保加就保自付 ${nf(ex36.li.emp + ex36.ei.emp)} 元；健保投保級距 36,300 元，本人自付 ${nf(ex36.nhi.emp)} 元。合計每月約扣 ${nf(insSelf(ex36))} 元，不含勞退自提。`],
  ["月薪超過 45,800 元，勞保費會一直增加嗎？", "不會。勞保投保薪資最高 45,800 元，月薪超過 43,900 元就按最高級距計算；但健保最高到 313,000 元、勞退提繳工資最高到 150,000 元，會隨薪水增加。"],
  ["健保眷屬要另外付錢嗎？", "要。每多 1 位眷屬，就多 1 份本人的健保費，最多算 3 口；超過 3 口的眷屬不用再加錢。"],
  ["勞退自提划算嗎？", "勞退自提最多 6%，會存進你的勞退個人專戶，而且自提金額可以從當年度薪資所得中全數減除，等於少繳一些所得稅；缺點是要到 60 歲才能領出來。"],
];
const insurance = page({
  path: "/tools/insurance/", crumb: "勞健保費計算機",
  title: "勞健保費計算機｜勞保、健保、勞退自提每月扣多少",
  h1: "勞健保費計算機<br>薪水每個月被扣多少？",
  desc: "依最新投保級距試算每月勞保費、健保費與勞退個人／雇主提繳金額，適合上班族核對薪資單與人資估算成本。",
  faq: insFaq, app: "勞健保費計算機", updated: "2026-12-20",
  body: `
  <div class="answer">2027 年 1 月 1 日起，最低工資 <b>30,900 元</b>，勞保＋就保費率調為 <b>13%</b>（原 12.5%，你付 20%），健保費率維持 <b>5.17%</b>（你付 30%），公司另外幫你提繳 <b>6% 勞退</b>。月薪 3 萬出頭，每月勞健保自付大約 <b>${nf(insSelf(ex309))}～${nf(insSelf(ex333))} 元</b>。</div>

  <section>
    <h2>勞健保費試算</h2>
    <form class="tool" data-tool="insurance" autocomplete="off">
      <div class="fields">
        ${field("salary", "月薪（含固定津貼，元）", 'placeholder="例如 36000"')}
        <label class="field">健保眷屬人數<select name="deps"><option value="0">0（只有本人）</option><option value="1">1 人</option><option value="2">2 人</option><option value="3">3 人以上</option></select></label>
        <label class="field">勞退自提<select name="selfPct">${[0,1,2,3,4,5,6].map(v => `<option value="${v}">${v}%</option>`).join("")}</select></label>
      </div>
      <label class="check"><input type="checkbox" name="noEI">不適用就業保險（例如年滿 65 歲、已領勞保老年給付、外籍人士）</label>
      <div class="result" id="insOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">依勞保局、健保署公告的 116 年（2027 年）1 月 1 日起投保級距與費率計算，並列出和 2026 年相比的差額，適用一般全職受僱勞工。職災保險費由公司全額負擔，未列入。計算都在你的瀏覽器裡完成。</p>
  </section>


  <section>
    <h2>常見月薪的勞健保自付額</h2>
    <div class="tbl"><table>
      <thead><tr><th>月薪</th><th>勞保＋就保自付</th><th>健保自付（本人）</th><th>公司提繳勞退</th><th>每月自付合計</th></tr></thead>
      <tbody>
${sampleRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">每多 1 位健保眷屬，健保自付再加 1 份本人金額（最多加 3 份）。</p>
  </section>

  <section>
    <h2>勞健保費怎麼算？</h2>
    <p><b>第 1 步：找投保級距</b>。把月薪（含固定津貼、全勤獎金等經常性給與）對到分級表，<b>往上取最接近的級距</b>。例如月薪 36,000 元，勞保、健保都落在 36,300 元這一級。</p>
    <p><b>第 2 步：乘上費率和負擔比例</b>：</p>
    <div class="tbl"><table>
      <thead><tr><th>項目</th><th>費率</th><th>你付</th><th>公司付</th><th>級距上限</th></tr></thead>
      <tbody>
        <tr><td>勞保（普通事故）</td><td class="num">12%</td><td class="num">20%</td><td class="num">70%</td><td class="num">45,800</td></tr>
        <tr><td>就業保險</td><td class="num">1%</td><td class="num">20%</td><td class="num">70%</td><td class="num">45,800</td></tr>
        <tr><td>健保</td><td class="num">5.17%</td><td class="num">30% ×（1＋眷屬數）</td><td class="num">60% × 1.56</td><td class="num">313,000</td></tr>
        <tr><td>勞退</td><td class="num">6%</td><td class="num">自提 0～6%</td><td class="num">6%</td><td class="num">150,000</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">以月薪 36,000 元為例：勞保 36,300 × 12% × 20% ≈ ${nf(ex36.li.emp)} 元，就保 36,300 × 1% × 20% ≈ ${nf(ex36.ei.emp)} 元，健保 36,300 × 5.17% × 30% ≈ ${nf(ex36.nhi.emp)} 元，<b>合計 ${nf(insSelf(ex36))} 元</b>。</p>
    <p class="note">公司的健保負擔乘以 1.56，是因為要幫員工的「平均眷口數 0.56 人」一起付。</p>
  </section>

  <section>
    <h2>2027 年勞保投保薪資分級表</h2>
    <div class="tbl"><table>
      <thead><tr><th>等級</th><th>月薪資總額</th><th>月投保薪資</th></tr></thead>
      <tbody>
${INS.INS116.li.map(([cap, g], i, a) => `        <tr><td>第 ${i + 1} 級</td><td class="num">${i === 0 ? "30,900 以下" : `${(a[i - 1][0] + 1).toLocaleString()}${cap === Infinity ? " 以上" : "～" + cap.toLocaleString()}`}</td><td class="num">${g.toLocaleString()}</td></tr>`).join("\n")}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">注意第 10 級：月薪 43,901 元以上就直接按 45,800 元投保。2027 年配合最低工資調整，第 1 級從 29,500 元改為 30,900 元，原本 30,300 元這一級刪除，從 11 級變成 10 級（費率調整見<a href="/news/2027-labor-insurance-rate/">2027 勞保費率調整</a>）。來源：<a href="https://www.bli.gov.tw/0005475.html" rel="nofollow">勞保局勞工保險投保薪資分級表</a>（116 年 1 月 1 日施行）、<a href="https://www.nhi.gov.tw/ch/cp-20789-fd959-2576-1.html" rel="nofollow">健保署保險費負擔金額表（116.1.1 生效）</a>。</p>
  </section>

  <section>
    <h2>報稅時，勞健保費可以扣除</h2>
    <p>你自己繳的勞保、就保、健保費，報稅時可以列入「保險費列舉扣除額」。健保費沒有上限；2026 年修法後，勞保等社會保險費也不再受每人 2.4 萬元的限制。勞退自提則是直接從薪資所得中減除。想知道明年要繳多少稅，可以用<a href="/tools/income-tax/">所得稅試算</a>。</p>
  </section>

  <section>
    <h2>用 Excel 算勞健保</h2>
    ${dl("fangjiatw-insurance-116.xlsx", "116年勞健保勞退計算表_放假日曆.xlsx", "內建 116 年（2027）勞保、健保、勞退三張官方級距表，輸入員工月薪和眷屬人數，自動算出每人自付額與公司成本。")}
    <p>級距表放在「級距」工作表，月薪在 B2 時，健保投保金額可以用「往上找最接近級距」的公式：</p>
    ${formula("nhiGradeFormula", "=INDEX(級距!C:C,MATCH(TRUE,INDEX(級距!C2:C58>=B2,0),0)+1)")}
    <p style="margin-top:12px">勞保自付（含就保）：</p>
    ${formula("liFormula", "=ROUND(C2*12%*20%,0)+ROUND(C2*1%*20%,0)")}
    <p style="margin-top:12px">C2 是勞保投保薪資。勞保和就保要<b>分開四捨五入</b>再相加，才會和勞保局的分擔金額表一致。</p>
  </section>`,
});

// ---------------- 薪資實領 ----------------
const payRows = [30900, 33000, 36000, 40000, 45000, 50000, 60000, 80000].map(s => {
  const r = INS.netPay({ salary: s });
  return `        <tr><td class="num">${s.toLocaleString()}</td><td class="num">${(r.ins.li.emp + r.ins.ei.emp).toLocaleString()}</td><td class="num">${r.ins.nhi.emp.toLocaleString()}</td><td class="num">${r.net.toLocaleString()}</td></tr>`;
}).join("\n");
const ex40 = INS.netPay({ salary: 40000 });
const payFaq = [
  ["月薪 40,000 元，實領多少？", `沒有眷屬、沒有勞退自提時，每月扣勞保＋就保 ${(ex40.ins.li.emp + ex40.ins.ei.emp).toLocaleString()} 元、健保 ${ex40.ins.nhi.emp.toLocaleString()} 元，實領約 ${ex40.net.toLocaleString()} 元；月薪未達起扣標準，不會預扣所得稅。`],
  ["薪水多少才會被預扣所得稅？", "有填免稅額申報表、按扣繳稅額表扣繳時，2027 年月薪 90,501 元以上（116 年度扣繳稅額表，和 2026 年相同）（無配偶及受扶養親屬）才開始預扣，扶養人數越多起扣點越高。選擇按 5% 扣繳時，5% 稅額超過 2,000 元，也就是月薪超過約 4 萬元就會扣。"],
  ["年終獎金會被扣稅嗎？", "單次發放達 90,501 元以上，公司要先預扣 5% 所得稅；未達就不扣。另外，今年獎金累計超過健保投保金額 4 倍的部分，還要扣 2.11% 二代健保補充保費。"],
  ["加班費要扣稅嗎？", "依法給付的加班費，每月 46 小時以內免稅，不會預扣所得稅，也不用計入勞健保投保薪資。"],
  ["預扣的所得稅可以退嗎？", "可以。預扣只是先繳，隔年 5 月申報綜所稅時（2027 年扣的稅在 2028 年 5 月申報）會和實際應納稅額比較，扣多了就退稅、扣少了就補稅。"],
];
const takeHome = page({
  path: "/tools/take-home-pay/", crumb: "薪資實領計算",
  title: "薪資實領計算機｜月薪扣勞健保、所得稅實際入帳試算",
  h1: "薪資實領計算<br>月薪扣完之後，實際入帳多少？",
  desc: "輸入月薪與扶養條件，快速試算扣掉勞保、健保、勞退與所得稅後的每月實領薪資，幫你掌握實際入帳金額與薪資結構。",
  faq: payFaq, app: "薪資實領計算機", updated: "2026-12-20",
  body: `
  <div class="answer">實領 ＝ 月薪＋加班費＋獎金 −（勞保＋就保＋健保＋勞退自提）− 所得稅預扣 − 補充保費。月薪 4 萬、沒有眷屬，<b>每月約實領 ${ex40.net.toLocaleString()} 元</b>；這個例子採 <b>2027 年（116 年）一般全職受僱者</b>的保險級距與費率，並假設依扣繳稅額表估算。</div>

  <section>
    <h2>薪資實領試算</h2>
${scen("pay", [["新鮮人月薪 3.5 萬", {"overtime": "", "bonus": "", "bonusYTD": "", "deps": "0", "selfPct": "0", "taxMethod": "table", "taxManual": "", "other": "", "noEI": false, "salary": "35000"}], ["一般上班族 5 萬", {"overtime": "", "bonus": "", "bonusYTD": "", "deps": "0", "selfPct": "0", "taxMethod": "table", "taxManual": "", "other": "", "noEI": false, "salary": "50000"}], ["進階薪資 8 萬", {"overtime": "", "bonus": "", "bonusYTD": "", "deps": "0", "selfPct": "0", "taxMethod": "table", "taxManual": "", "other": "", "noEI": false, "salary": "80000"}]])}
    <form class="tool" data-tool="pay" autocomplete="off">
      <fieldset>
        <legend>本月應發</legend>
        <div class="fields">
          ${field("salary", "月薪（本薪＋固定津貼）", 'placeholder="例如 40000"')}
          ${field("overtime", "加班費（選填）")}
          ${field("bonus", "本月獎金（選填，如年終）")}
          ${field("bonusYTD", "今年之前已領獎金（選填）")}
        </div>
      </fieldset>
      <fieldset>
        <legend>扣款設定</legend>
        <div class="fields">
          <label class="field">健保眷屬人數<select name="deps"><option value="0">0（只有本人）</option><option value="1">1 人</option><option value="2">2 人</option><option value="3">3 人以上</option></select></label>
          <label class="field">勞退自提<select name="selfPct">${[0,1,2,3,4,5,6].map(v => `<option value="${v}">${v}%</option>`).join("")}</select></label>
          <label class="field">所得稅預扣方式<select name="taxMethod"><option value="table">依扣繳稅額表（有填免稅額申報表）</option><option value="five">按月薪 5% 扣繳</option></select></label>
          <span id="taxManualWrap" hidden>${field("taxManual", "薪資單上的所得稅（元）")}</span>
          ${field("other", "其他扣款（福利金、伙食費等）")}
        </div>
        <label class="check"><input type="checkbox" name="noEI">不適用就業保險（例如超過 65 歲或不符就保資格）</label>
      </fieldset>
      <div class="result" id="payOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">依 2027 年（116 年）勞健保級距與費率、財政部 116 年度薪資扣繳規定計算，適用一般全職受僱勞工。計算都在你的瀏覽器裡完成。</p>
    ${guide("實領是應發薪資扣掉<b>你自己負擔</b>的勞保、就保、健保、勞退自提（有選才扣）和所得稅預扣後，真正匯進戶頭的金額。雇主負擔的保費和勞退 6% 不會從薪水扣。伙食津貼在免稅額度內不計入薪資所得；加班費、獎金另外計算，填在上方欄位就會一起算進來。", ["勞退自提會讓當月實領變少，但自提的金額可以從當年度綜合所得總額中全數扣除，等於延後課稅。", "勞健保是依「投保薪資級距」計算，不一定等於月薪：例如月薪 40,000 元的投保薪資是 40,100 元。", "薪資單上的所得稅是預扣，不是最後稅額，隔年 5 月報稅時多退少補。"], [["/tools/year-end-bonus/", "年終獎金計算", "年終扣 5% 稅、補充保費後實拿多少"], ["/tools/insurance/", "勞健保費計算機", "看投保級距、雇主負擔與勞退提繳"]])}
  </section>


  <section>
    <h2>常見月薪實領對照表</h2>
    <p class="note table-scroll-note">左右滑動查看完整表格。</p>
    <div class="tbl" tabindex="0" role="region" aria-label="常見月薪實領對照表"><table>
      <thead><tr><th>月薪</th><th>勞保＋就保</th><th>健保（本人）</th><th>實領</th></tr></thead>
      <tbody>
${payRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">沒有眷屬、沒有勞退自提、依扣繳稅額表（月薪未達起扣標準不預扣）的情況。勞退 6% 由公司另外提繳，不從薪水扣。</p>
  </section>

  <section>
    <h2>薪水會被扣哪些錢？</h2>
    <div class="tbl"><table>
      <thead><tr><th>項目</th><th>怎麼算</th><th>可以少扣嗎？</th></tr></thead>
      <tbody>
        <tr><td>勞保＋就保</td><td>投保薪資 × 13% × 20%（2027 年起；2026 年為 12.5%）</td><td>不行，依薪資對應級距</td></tr>
        <tr><td>健保</td><td>投保金額 × 5.17% × 30% ×（1＋眷屬數）</td><td>眷屬可以改依附有工作的家人投保</td></tr>
        <tr><td>勞退自提</td><td>自己選 0～6%</td><td>可以，自提是自願的</td></tr>
        <tr><td>所得稅預扣</td><td>依扣繳稅額表或 5%</td><td>報稅時多退少補</td></tr>
        <tr><td>補充保費</td><td>獎金超過投保金額 4 倍的部分 × 2.11%</td><td>依規定扣取</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">勞健保的細節，可以用<a href="/tools/insurance/">勞健保費計算機</a>看公司負擔和級距；想知道全年稅額，用<a href="/tools/income-tax/">所得稅試算</a>。</p>
  </section>

  <section>
    <h2>所得稅預扣：稅額表和 5% 差在哪？</h2>
    <p><b>依扣繳稅額表</b>：到職時有填「免稅額申報表」的人適用，大多數上班族屬於這種。2026 年無配偶及受扶養親屬者，<b>月薪 90,501 元以上</b>才開始預扣；扶養人數越多，起扣點越高。實際金額請看薪資單或財政部公告的扣繳稅額表。</p>
    <p><b>按 5% 扣繳</b>：沒填免稅額申報表，或自己選擇時適用，按月薪的 5% 預扣；算出來不超過 2,000 元就免扣，所以<b>月薪約 4 萬元以下不會扣</b>。</p>
    <p>兩種都只是「預扣」。如果每月被扣太多，發放年度的隔年申報時可退回差額；如果太少，報稅時要補繳。</p>
  </section>

  <section>
    <h2>年終獎金會扣多少？</h2>
    <p>以月薪 45,000 元（健保投保金額 45,800 元）、當年第一筆獎金為年終 20 萬元為例：</p>
    <p><b>所得稅預扣</b>：20 萬 ≥ 90,501 元，扣 5% ＝ <b>10,000 元</b>。</p>
    <p><b>二代健保補充保費</b>：投保金額 4 倍 ＝ 183,200 元，超過的 16,800 元 × 2.11% ＝ <b>354 元</b>。</p>
    <p>所以年終入帳約 189,646 元。上方工具填入「本月獎金」就能自動算；只想算年終，可以用<a href="/tools/year-end-bonus/">年終獎金計算機</a>，還能依月數、在職月數換算。</p>
  </section>

  <section>
    <h2>用 Excel 做薪資條</h2>
    ${dl("fangjiatw-payroll-116.xlsx", "116年薪資條試算表_放假日曆.xlsx", "每位員工一列：填入月薪、加班費、獎金和扣款設定，自動算出勞健保、預扣稅、補充保費與實領，內建 116 年（2027）級距表。")}
    <p>月薪在 B2，按 5% 扣繳的所得稅（不超過 2,000 免扣）：</p>
    ${formula("fiveFormula", "=IF(ROUND(B2*5%,0)>2000,ROUND(B2*5%,0),0)")}
    <p style="margin-top:12px">獎金在 C2、健保投保金額在 D2，補充保費（假設今年第一次領獎金）：</p>
    ${formula("suppFormula", "=ROUND(MAX(0,C2-4*D2)*2.11%,0)")}
  </section>`,
});

// ---------------- 年終獎金 ----------------
const bonusSal = [30000, 35000, 40000, 45000, 50000, 60000, 80000];
const bonusRows = bonusSal.map(s => {
  const td = m => {
    const { net, tax, supp } = INS.yearEndBonus({ salary: s, months: m });
    return `<td class="num"><button type="button" class="yb-pick" data-months="${m}" aria-label="帶入月薪 ${s.toLocaleString()}、年終 ${m} 個月，實拿 ${net.toLocaleString()} 元">${net.toLocaleString()}${tax + supp ? `<br><small>扣 ${(tax + supp).toLocaleString()}</small>` : ""}</button></td>`;
  };
  return `        <tr data-salary="${s}"><td class="num">${s.toLocaleString()}</td>${td(2)}${td(2.5)}${td(3)}</tr>`;
}).join("\n");
const yb45 = INS.yearEndBonus({ salary: 45000, amount: 200000 });
const bonusFaq = [
  ["年終獎金多少要扣稅？", "單次發放達 90,501 元以上，公司要先預扣 5% 所得稅，例如 10 萬元扣 5,000 元；未達 90,501 元不預扣。這是 116 年度（2027 年發放）的起扣標準，和 115 年度相同；預扣的稅報稅時多退少補。"],
  ["年終獎金要扣二代健保嗎？", "今年（發放當年 1 月到 12 月）領的獎金累計超過健保投保金額 4 倍的部分，要扣 2.11% 補充保費。例如投保金額 45,800 元，4 倍是 183,200 元，年終 20 萬元要對超過的 16,800 元扣 354 元。"],
  ["年終拆成兩次發，可以少扣嗎？", "所得稅：每次未達 90,501 元就不會預扣，但這只是不先扣，報稅時年終一樣算進全年所得，該繳的稅不會變少。補充保費：看的是全年累計，拆開發也一樣會扣。"],
  ["公司一定要發年終獎金嗎？", "勞基法第 29 條只規定事業單位有盈餘時，對全年工作無過失的勞工應給獎金或分配紅利，沒有規定金額或月數。發多少、未滿一年怎麼算，看勞動契約、工作規則或公司慣例。"],
  ["年終獎金會算進平均工資嗎？", "要看給付性質。福利性質的獎金通常不列入平均工資，屬於勞務報酬的獎金則可能列入。"],
];
const bonusPage = page({
  path: "/tools/year-end-bonus/", crumb: "年終獎金計算", updated: "2026-12-20",
  title: "年終獎金計算機｜扣稅 5%、二代健保補充保費實拿試算",
  h1: "年終獎金計算機<br>扣稅與二代健保，<span style=\"white-space:nowrap\">實拿試算</span>",
  desc: "年終獎金實拿多少？輸入年終金額與薪資條件，試算所得稅扣繳、補充保費與實際入帳金額，年底領獎金前先算清楚。",
  faq: bonusFaq, app: "年終獎金計算機",
  body: `
  <div class="answer">本工具依 <b>116 年度（2027 年發放）</b>規定試算。單次發放達 <b>90,501 元</b>會預扣 <b>5% 所得稅</b>。當年獎金累計超過<b>健保投保金額 4 倍</b>的部分，會扣 <b>2.11% 補充保費</b>。例如月薪 45,000 元、當年第一筆獎金為年終 20 萬元，<b>實拿 ${yb45.net.toLocaleString()} 元</b>。</div>

  <section>
    <h2>年終獎金試算</h2>
${scen("bonus", [["年終 1 個月（月薪 4.5 萬基準）", {"worked": "12", "amount": "", "ytd": "", "grade": "", "salary": "45000", "months": "1"}, "[data-yb-mode=\"months\"]"], ["年終 1.5 個月（月薪 5 萬基準）", {"worked": "12", "amount": "", "ytd": "", "grade": "", "salary": "50000", "months": "1.5"}, "[data-yb-mode=\"months\"]"], ["年終 3 個月（月薪 6 萬基準）", {"worked": "12", "amount": "", "ytd": "", "grade": "", "salary": "60000", "months": "3"}, "[data-yb-mode=\"months\"]"]])}
    <form class="tool yb-tool" data-tool="bonus" autocomplete="off">
      <div class="yb-grid">
        <div class="yb-inputs">
          <fieldset>
            <legend>年終怎麼算</legend>
            <div class="seg yb-mode" role="group" aria-label="年終計算方式">
              <button type="button" data-yb-mode="months" aria-pressed="true">依月數計算</button>
              <button type="button" data-yb-mode="amount" aria-pressed="false">直接輸入金額</button>
            </div>
            <div class="fields">
              ${field("salary", "月薪（本薪＋固定津貼）", 'placeholder="例如 45000"')}
              <div class="field yb-wide" data-yb-group="months">
                <label class="field">年終幾個月<input name="months" inputmode="decimal" placeholder="例如 2.5"></label>
                <div class="yb-presets" role="group" aria-label="常用年終月數">${[1, 2, 2.5, 3, 6].map(m => `<button type="button" data-yb-m="${m}">${m} 個月</button>`).join("")}</div>
              </div>
              <label class="field" data-yb-group="months">今年工作幾個月<select name="worked">${[12,11,10,9,8,7,6,5,4,3,2,1].map(v => `<option value="${v}">${v === 12 ? "做滿一年" : v + " 個月（按比例）"}</option>`).join("")}</select></label>
              <label class="field" data-yb-group="amount" hidden>年終總金額（元）<input name="amount" inputmode="numeric" placeholder="例如 200000"></label>
            </div>
          </fieldset>
          <fieldset>
            <legend>補充保費（選填）</legend>
            <div class="fields">
              ${field("ytd", "今年已經領過的獎金", 'placeholder="預設 0"')}
              ${field("grade", "健保投保金額（不填就依月薪換算）", 'placeholder="依 2027 年級距"')}
            </div>
          </fieldset>
        </div>
        <div class="yb-side">
          <div class="result" id="bonusOut" aria-live="polite"></div>
          <p class="note">依 116 年度財政部扣繳規定與健保署補充保費規定計算，適用一般受僱勞工。「按比例」是常見算法，實際以公司規定為準。計算都在你的瀏覽器裡完成。</p>
        </div>
      </div>
    </form>
    ${guide("年終實拿 ＝ 年終金額 − 所得稅預扣 − 補充保費。所得稅看<b>單次發放金額</b>有沒有達到起扣標準（116 年度 90,501 元，和 115 年度相同，達到就扣 5%）；補充保費看<b>今年累計領的獎金</b>有沒有超過健保投保金額 4 倍，不是看單次金額。所以同樣的年終，一次發或分次發，預扣的金額可能不一樣。", ["預扣的 5% 不是最後稅負，隔年 5 月報稅時年終會併入綜合所得結算，扣多退、扣少補。", "分次發放可能每次都沒達到起扣標準而不預扣，但全年所得不變，報稅時一樣要繳。", "補充保費是全年累計：今年已經領過三節獎金，年終可能被扣更多。實際金額以公司的薪資單和扣繳憑單為準。"], [["/tools/income-tax/", "所得稅試算", "算全年稅額，看年終會不會讓你多繳"], ["/tools/take-home-pay/", "薪資實領計算", "每月薪水扣完勞健保、所得稅剩多少"]])}
  </section>

  <section>
    <h2>年終實拿對照表</h2>
    <p class="note table-scroll-note">左右滑動查看完整表格。</p>
    <div class="tbl" tabindex="0" role="region" aria-label="年終實拿對照表"><table id="ybRefTable">
      <thead><tr><th>月薪</th><th>2 個月</th><th>2.5 個月</th><th>3 個月</th></tr></thead>
      <tbody>
${bonusRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">點任一格，就會把月薪和月數帶入上方計算機。欄位是年終月數。年終 1 個月的話，月薪 90,500 元以下都不會被扣，實拿就是 1 個月薪水。年終 ＝ 月薪 × 月數，今年第一次領獎金、健保投保金額依月薪對應 2027 年級距。數字是實拿金額，下方小字是預扣的所得稅。這些情況都沒超過健保投保金額 4 倍，不扣補充保費；其他月數或金額請用上方工具計算。</p>
  </section>

  <section>
    <h2>年終扣稅：為什麼有人扣、有人不扣？</h2>
    <p>年終獎金屬於「非每月給付的薪資」，不併入當月薪水計算，而是<b>每次發放時單獨看金額</b>：達到薪資所得扣繳稅額表的起扣標準（116 年度無配偶及受扶養親屬者為 <b>90,501 元</b>，和 115 年度相同），公司就要按發放金額扣 <b>5%</b>；沒達到就不扣。</p>
    <div class="tbl"><table>
      <thead><tr><th>年終金額</th><th>預扣所得稅</th></tr></thead>
      <tbody>
        <tr><td class="num">80,000 元</td><td class="num">0（未達 90,501）</td></tr>
        <tr><td class="num">90,500 元</td><td class="num">0（未達 90,501）</td></tr>
        <tr><td class="num">90,501 元</td><td class="num">4,525 元</td></tr>
        <tr><td class="num">100,000 元</td><td class="num">5,000 元</td></tr>
        <tr><td class="num">200,000 元</td><td class="num">10,000 元</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">預扣的 5% 不是最後要繳的稅。隔年 5 月報稅時，年終會併入全年薪資所得計算，扣多了退回來、扣少了補繳。年終沒被預扣，也不代表不用繳稅。想知道全年稅額，可以用<a href="/tools/income-tax/">所得稅試算</a>。</p>
  </section>

  <section>
    <h2>二代健保補充保費怎麼算？</h2>
    <p>健保署的算法是：每次發獎金時，把<b>今年（1 月到 12 月）累計的獎金</b>和<b>發放當月健保投保金額的 4 倍</b>比較，超過的部分扣 2.11%；但每次最多只就這次發的獎金計算，不會重複扣。</p>
    <p>以健保署的例子：投保金額 38,200 元，4 倍是 152,800 元。2 月領年終 18 萬元，超過 27,200 元，扣 574 元；6 月再領端午獎金 1 萬元（當時投保金額 40,100 元），累計已經超過，1 萬元全額扣 211 元。</p>
    <div class="yb-callout"><b>實務提醒：</b>年終通常在 1、2 月發，這時是新的一年剛開始，「今年已領獎金」通常是 0。去年領過的三節獎金不會算進來。</div>
    <p class="note">月薪越高，健保投保金額越高，4 倍的門檻也越高。年終 4 個月以內、而且今年沒領過其他獎金的人，大多不用扣補充保費。</p>
  </section>

  <section>
    <h2>公司一定要發年終嗎？未滿一年怎麼算？</h2>
    <p>勞基法第 29 條規定，事業單位在營業年度結算<b>有盈餘</b>時，對全年工作沒有過失的勞工，應給獎金或分配紅利。法律沒有規定要發幾個月，也沒有規定未滿一年怎麼算。</p>
    <p>實務上常見的做法是依當年在職月數按比例發放，例如年中到職、做了 6 個月，年終 2 個月就發 1 個月。實際怎麼算，請看勞動契約、工作規則或公司過去的慣例。法律細節看<a href="/news/year-end-bonus-rules/">年終獎金是法定的嗎？</a></p>
    <p>福利性質的年終獎金通常不列入平均工資。若發放辦法約定的是勞務報酬，仍可能影響<a href="/tools/severance/">資遣費</a>。可先核對契約與薪資明細。</p>
  </section>

  <section>
    <h2>用 Excel 算年終實拿</h2>
    <p>年終金額在 A2、健保投保金額在 B2、今年已領獎金在 C2。預扣所得稅：</p>
    ${formula("ybTaxFormula", "=IF(A2>=90501,ROUND(A2*5%,0),0)")}
    <p style="margin-top:12px">補充保費：</p>
    ${formula("ybSuppFormula", "=ROUND(MIN(A2,MAX(0,C2+A2-4*B2))*2.11%,0)")}
    <p style="margin-top:12px">實拿 ＝ A2 − 預扣所得稅 − 補充保費。整間公司的薪資條可以下載<a href="/tools/take-home-pay/">薪資實領計算</a>頁的 Excel 範本。</p>
  </section>

  <section>
    <h2>計算依據、資料來源與更新紀錄</h2>
    <ul>
      <li><a href="https://www.etax.nat.gov.tw/etwmain/tax-info/understanding/tax-q-and-a/national/individual-income-tax/withheld-rule/rule/n3x6znM" rel="noopener">財政部稅務入口網：給付獎金、補助費等非每月給付薪資應如何辦理扣繳？</a>（5% 扣繳規定）</li>
      <li><a href="https://www.ntbca.gov.tw/singlehtml/a15c33c827e4470c9263930ab2087812?cntId=822c27718d4c4cb8beaf536773e81dca" rel="noopener">財政部中區國稅局：116 年度薪資所得扣繳稅額表</a>（財政部 2026/12/9 發布，起扣標準 90,501 元）</li>
      <li><a href="https://www.nhi.gov.tw/ch/cp-20789-fd959-2576-1.html" rel="noopener">健保署保險費負擔金額表（116.1.1 生效）</a>（第 1 級 30,900 元）</li>
      <li><a href="https://www.mof.gov.tw/singlehtml/384fb3077bb349ea973e7fc6f13b6974?cntId=1d6facbaae674fb7b1e15161df56768e" rel="noopener">財政部：年終獎金，領多少要先扣稅？</a></li>
      <li><a href="https://www.nhi.gov.tw/ch/cp-2489-1e757-3151-1.html" rel="noopener">健保署二代健保實例說明：獎金</a>（費基與 2.11% 計算方式）</li>
      <li><a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=L0060001&flno=31" rel="noopener">全民健康保險法第 31 條</a>（全年累計逾當月投保金額 4 倍部分之獎金）</li>
      <li><a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0030001&flno=29" rel="noopener">勞動基準法第 29 條</a>、<a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0030002&flno=10" rel="noopener">勞動基準法施行細則第 10 條</a></li>
    </ul>
    <div class="tbl"><table>
      <thead><tr><th>更新日期</th><th>內容</th></tr></thead>
      <tbody>
        <tr><td>2026/11/25</td><td style="white-space:normal">上線：依 115 年起扣標準 90,501 元、補充保費率 2.11%、115 年健保投保金額分級表計算。116 年起扣標準與健保分級表公告後更新。</td></tr>
        <tr><td>2026/12/20</td><td style="white-space:normal">改用 116 年度（2027 年發放）規定：起扣標準 90,501 元（財政部 2026/12/9 公告，和 115 年度相同）、健保 116 年投保金額分級表（第 1 級 30,900 元）；補充保費率 2.11% 不變。</td></tr>
      </tbody>
    </table></div>
  </section>`,
});

// ---------------- 資遣費 ----------------
const D_ = (y, m, d) => new Date(y, m - 1, d);
const sevYears = [1, 2, 3, 5, 10, 12, 20];
const sevRows = sevYears.map(y => {
  const a = INS.severance({ hire: D_(2000, 1, 1), leave: D_(2000 + y, 1, 0), avg: 40000, scheme: "new" }).amount;
  const b = INS.severance({ hire: D_(2000, 1, 1), leave: D_(2000 + y, 1, 0), avg: 40000, scheme: "old" }).amount;
  return `        <tr><td>${y} 年</td><td class="num">${a.toLocaleString()}</td><td class="num">${b.toLocaleString()}</td></tr>`;
}).join("\n");
const molNew = INS.severance({ hire: D_(2023, 1, 1), leave: D_(2026, 7, 15), avg: 30000, scheme: "new" }).amount;
const molOld = INS.severance({ hire: D_(2023, 1, 1), leave: D_(2026, 7, 15), avg: 30000, scheme: "old" }).amount;
const sevFaq = [
  ["資遣費怎麼算？", "新制每滿 1 年給 0.5 個月平均工資，未滿 1 年按比例計算，最多 6 個月；舊制每滿 1 年給 1 個月平均工資，沒有上限。2005 年 7 月 1 日以後到職的人都是新制。"],
  ["平均工資包含哪些？", "離職前 6 個月內的工資總額，包括本薪、固定津貼、加班費、全勤獎金等經常性給與；年終獎金、三節獎金這類非經常性給與不算。"],
  ["新制資遣費最多可以拿多少？", "最多 6 個月平均工資。新制每年 0.5 個月，所以年資滿 12 年就到上限，之後年資再多也是 6 個月。"],
  ["資遣費什麼時候要發？", "公司要在勞動契約終止後 30 日內發給資遣費。另外要提前預告：年資 3 個月以上未滿 1 年 10 天、1 年以上未滿 3 年 20 天、3 年以上 30 天；沒有預告的話，要給付預告期間的工資。"],
  ["資遣費要繳稅嗎？", "資遣費屬於退職所得。2026、2027 年（115、116 年度）一次領取時，206,000 元 × 退職服務年資以內免稅，大多數人的資遣費都在免稅範圍內。"],
  ["被資遣可以領失業給付嗎？", "可以。被資遣屬於非自願離職，請公司開立非自願離職證明，到就業服務站辦理求職登記，符合加保年資等條件就能申請失業給付。"],
];
const severancePage = page({
  path: "/tools/severance/", crumb: "資遣費計算", updated: "2026-12-20",
  title: "資遣費計算機｜新制、舊制資遣費怎麼算（2026）",
  h1: "資遣費計算<br>被資遣了，可以拿多少？",
  desc: "2026 資遣費計算機：輸入到職日、離職日與月平均工資，依勞基法及勞工退休金條例算出新制、舊制或新舊制併用的資遣費，附預告期間、退職所得免稅額與 Excel 範本。",
  faq: sevFaq, app: "資遣費計算機",
  body: `
  <div class="answer">新制資遣費 ＝ 月平均工資 × 年資 × 0.5，<b>最多 6 個月</b>；舊制 ＝ 月平均工資 × 年資，沒有上限。月平均工資 4 萬、年資 3 年，新制資遣費是 <b>60,000 元</b>。2005 年 7 月 1 日以後到職的人都適用新制。</div>

  <section>
    <h2>資遣費試算</h2>
    <form class="tool" data-tool="severance" autocomplete="off">
      <div class="fields">
        <label class="field">到職日<input type="date" name="hire" min="1970-01-01"></label>
        <label class="field">離職日（最後工作日）<input type="date" name="leave" min="1970-01-01"></label>
        ${field("avg", "月平均工資（離職前 6 個月平均）", 'placeholder="例如 40000"')}
        <label class="field">適用制度<select name="scheme"><option value="new">新制（2005/7/1 後到職，或選新制且結清舊年資）</option><option value="mixed">新舊制併用（選新制並保留舊制年資）</option><option value="old">舊制（一直沒有改選新制）</option></select></label>
        <span id="switchWrap" hidden><label class="field">改選新制的日期<input type="date" name="switchDate" value="2005-07-01" min="2005-07-01"></label></span>
      </div>
      <label class="check"><input type="checkbox" name="noNotice">公司當天才預告資遣（一併估算預告工資）</label>
      <div id="noticeWrap" hidden>
        ${field("noticeDaily", "最近一個月正常工時換算的日薪", 'placeholder="月薪制可用正常工時月薪 ÷ 30"')}
        <p class="note">試算會和日平均工資比較，採較高者。若已提前預告幾天，只需補不足的天數。</p>
      </div>
      <div class="result" id="sevOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">依勞動基準法第 16、17 條及勞工退休金條例第 11、12 條計算，年資算到離職日當天。計算都在你的瀏覽器裡完成。</p>
  </section>


  <section>
    <h2>新制和舊制差在哪？</h2>
    <div class="tbl"><table>
      <thead><tr><th></th><th>新制（勞退條例）</th><th>舊制（勞基法）</th></tr></thead>
      <tbody>
        <tr><td>適用對象</td><td>2005/7/1 以後到職，或改選新制後的年資</td><td>2005/7/1 以前到職、沒有改選新制</td></tr>
        <tr><td>每滿 1 年</td><td>0.5 個月平均工資</td><td>1 個月平均工資</td></tr>
        <tr><td>未滿 1 年</td><td>按比例（月、日都算）</td><td>按比例，未滿 1 個月以 1 個月計</td></tr>
        <tr><td>上限</td><td>最多 6 個月</td><td>沒有上限</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">2005 年 7 月 1 日以前到職、後來改選新制的人，如果保留了舊制年資，要分兩段算：改制前的年資用舊制，改制後的年資用新制，再加起來。上方工具選「新舊制併用」就會自動分段。</p>
  </section>

  <section>
    <h2>月平均工資 4 萬元，資遣費對照表</h2>
    <div class="tbl"><table>
      <thead><tr><th>年資</th><th>新制</th><th>舊制</th></tr></thead>
      <tbody>
${sevRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">新制年資滿 12 年就達到 6 個月上限（240,000 元），之後不再增加。</p>
  </section>

  <section>
    <h2>年資有零頭怎麼算？</h2>
    <p>以勞動部的範例：月平均工資 30,000 元，年資 3 年 6 個月 15 天。</p>
    <p><b>新制</b>：零頭的 15 天換算成 15/30 個月，30,000 × 1/2 × [3 + (6 + 15/30) ÷ 12] ≈ <b>${molNew.toLocaleString()} 元</b>。</p>
    <p><b>舊制</b>：未滿 1 個月的 15 天當作 1 個月，30,000 × [3 + (6 + 1) ÷ 12] ≈ <b>${molOld.toLocaleString()} 元</b>。</p>
    <p>上方工具用同樣的方法換算，結果和勞動部範例一致。</p>
  </section>

  <section>
    <h2>月平均工資怎麼算？</h2>
    <p>月平均工資可用離職前 <b>6 個月</b>的工資總額除以 6 估算。可列入的包括本薪、固定津貼、加班費等因工作獲得的報酬。獎金是否列入，要看實際給付性質，詳見<a href="/news/year-end-bonus-rules/">年終獎金與平均工資</a>。</p>
    <p>例如 6 個月本薪各 40,000 元，其中 2 個月各有 3,000 元加班費：(240,000 + 6,000) ÷ 6 ＝ 41,000 元。</p>
  </section>

  <section>
    <h2>預告期間和謀職假</h2>
    <div class="tbl"><table>
      <thead><tr><th>年資</th><th>公司要提前幾天預告</th></tr></thead>
      <tbody>
        <tr><td>未滿 3 個月</td><td>不用預告</td></tr>
        <tr><td>3 個月以上未滿 1 年</td><td>10 天</td></tr>
        <tr><td>1 年以上未滿 3 年</td><td>20 天</td></tr>
        <tr><td>3 年以上</td><td>30 天</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">公司未依法預告，要補足不足天數的預告工資。依<a href="https://www.mol.gov.tw/1607/28690/2282/2326/2288/82265/post">勞動部說明</a>，應比較最近一個月正常工時換算的 1 日工資與日平均工資，取較高者。預告期間內可請有薪謀職假，每星期不超過 2 日的工作時間。</p>
  </section>

  <section>
    <h2>被資遣時要注意的事</h2>
    <p><b>30 天內發給</b>：資遣費要在勞動契約終止後 30 日內發給。</p>
    <p><b>非自願離職證明</b>：請公司開立，之後申請失業給付會用到。</p>
    <p><b>特休未休工資</b>：還沒休完的特休，公司要折算工資，可以用<a href="/tools/annual-leave/">特休計算機</a>算剩幾天。</p>
    <p><b>稅</b>：資遣費屬於退職所得，2026、2027 年（115、116 年度，財政部公告 116 年度不調整）一次領取時，<b>206,000 元 × 退職服務年資</b>以內免稅；超過的部分到 414,000 元 × 年資之間半數課稅，再超過的全數課稅。退職服務年資的零頭未滿 6 個月算半年、滿 6 個月算 1 年。新制資遣費最多 6 個月，大多數人都在免稅範圍內。</p>
  </section>

  <section>
    <h2>用 Excel 算資遣費</h2>
    ${dl("fangjiatw-severance.xlsx", "資遣費計算表_放假日曆.xlsx", "每位員工一列：填入到職日、離職日、月平均工資和適用制度，自動算出新舊制年資、資遣費、預告天數與預告期間工資。")}
    <p>到職日在 B2、離職日在 C2、月平均工資在 D2，新制資遣費（先算滿幾個月，再把零頭天數換成 /30 個月）：</p>
    ${formula("sevFormula", "=ROUND(D2*MIN(6,(DATEDIF(B2,C2+1,\"m\")+(C2+1-EDATE(B2,DATEDIF(B2,C2+1,\"m\")))/30)/12*0.5),0)")}
    <p style="margin-top:12px">C2+1 是因為年資要算到離職日當天。範本裡用的是更完整的寫法，月底到職等特殊日期也能正確計算。</p>
  </section>`,
});

// ---------------- 勞退退休金 ----------------
const penEx = INS.pension({ age: 30, claimAge: 65, salary: 40000, growth: 1.44, ret: 3 });
const penEx6 = INS.pension({ age: 30, claimAge: 65, salary: 40000, growth: 1.44, ret: 3, selfPct: 6 });
const molEx = INS.pension({ age: 25, claimAge: 65, salary: 30000, growth: 1.44, ret: 6.09 });
const molEx6 = INS.pension({ age: 25, claimAge: 65, salary: 30000, growth: 1.44, ret: 6.09, selfPct: 6 });
const wan = v => (Math.round(v / 1000) / 10).toLocaleString();
const penRows = [[25, 35000], [30, 40000], [35, 50000], [40, 60000], [45, 50000]].map(([a, s]) => {
  const x = INS.pension({ age: a, claimAge: 65, salary: s, growth: 1.44, ret: 3 }), y = INS.pension({ age: a, claimAge: 65, salary: s, growth: 1.44, ret: 3, selfPct: 6 });
  return `        <tr><td>${a} 歲・月薪 ${s.toLocaleString()}</td><td class="num">${wan(x.total)} 萬<br><small>月領 ${x.monthly.toLocaleString()}</small></td><td class="num">${wan(y.total)} 萬<br><small>月領 ${y.monthly.toLocaleString()}</small></td></tr>`;
}).join("\n");
const lifeRows = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70].map(a => {
  const T = INS.penLife(a), fct = INS.annuityFactor(T, INS.PEN.rate);
  return `        <tr><td>${a} 歲</td><td class="num">約 ${T} 年</td><td class="num">${fct.toFixed(9)}</td><td class="num">${Math.round(1e6 / fct / 12).toLocaleString()}</td></tr>`;
}).join("\n");
const g40 = INS.laborIns({ salary: 40000 }).pen.grade, self40 = Math.round(g40 * 0.06) * 12;
const penFaq = [
  ["勞退幾歲可以領？", "年滿 60 歲才可以請領。年滿 60 歲且提繳年資滿 15 年，可以選月退休金或一次領；未滿 15 年只能一次領。也可以延後請領，專戶會繼續累積收益。"],
  ["勞退月退休金可以領多久？", "勞退月退休金不是終身俸，是用專戶金額依平均餘命分期發給，專戶領完就停止。例如 60 歲請領，依平均餘命估算給付期間約 23 年；65 歲請領約 19 年。這只是估算，並非保證領到幾歲，利率調整時月退金額也會重新計算。如果提早過世，專戶剩下的錢由遺屬或指定請領人領回。"],
  ["勞退自提划算嗎？", "自提的錢可以從當年度薪資所得中全額減除，稅率越高省越多；專戶收益也有最低保證，不低於當地銀行 2 年期定存利率。缺點是原則上年滿 60 歲才能請領，短期需要用錢的人要考慮。"],
  ["公司可以拒絕我自提嗎？", "2026 年 8 月 1 日起，勞工申請自提或停止自提，雇主不得拒絕；雇主不配合時，勞工可以直接向勞保局申請。"],
  ["勞退和勞保老年年金一樣嗎？", "不一樣。勞退是雇主每月提繳到你個人專戶的錢，領完就沒有；勞保老年年金是勞保給付，可以領到終身。退休後兩筆可以同時領。"],
  ["怎麼查自己的勞退專戶有多少錢？", "可以用勞保局 e 化服務系統、勞動保障卡，或勞保局的行動 App 查詢個人專戶累積金額。查到後填入上方工具，試算會更準確。"],
];
const pensionPage = page({
  path: "/tools/pension/", crumb: "勞退退休金試算", updated: "2026-12-20",
  title: "勞退退休金試算｜退休時專戶有多少、月領多少（2026）",
  h1: "勞退退休金試算<br>退休時勞退專戶有多少錢？",
  desc: "2026 勞退新制退休金試算：輸入年齡、月薪與自提比例，估算 60～70 歲請領時個人專戶累積金額與月退休金，依勞保局公告的平均餘命與年金現值公式計算，附 Excel 範本。",
  faq: penFaq, app: "勞退退休金試算",
  body: `
  <div class="answer">雇主每月提繳月薪的 <b>6%</b> 到你的勞退個人專戶，60 歲起可以請領。30 歲、月薪 4 萬、每年調薪 1.44%、報酬率 3%，65 歲時約累積 <b>${wan(penEx.total)} 萬元</b>，月領約 <b>${penEx.monthly.toLocaleString()} 元</b>；如果自提 6%，約 ${wan(penEx6.total)} 萬元、月領 ${penEx6.monthly.toLocaleString()} 元。3% 是模擬用的年化報酬率，不是勞退基金保證報酬。</div>

  <section>
    <h2>勞退退休金試算</h2>
    <form class="tool" data-tool="pension" autocomplete="off">
      <fieldset>
        <legend>你的資料</legend>
        <div class="fields">
          ${field("age", "目前年齡", 'placeholder="例如 30"')}
          <label class="field">預計請領年齡<select name="claimAge">${Array.from({ length: 11 }, (_, i) => 60 + i).map(v => `<option value="${v}"${v === 65 ? " selected" : ""}>${v} 歲</option>`).join("")}</select></label>
          ${field("salary", "目前月薪", 'placeholder="例如 40000"')}
          ${field("balance", "專戶目前累積金額（選填）")}
          ${field("years", "已提繳年資（選填，年）")}
        </div>
        <details><summary>勞退是用「月提繳工資」計算，不是實際月薪</summary>
          <p class="note">月薪會對照勞工退休金月提繳分級表，取大於或等於月薪的那一級，所以可能和實際月薪不同。例如月薪 40,000 元，月提繳工資是 40,100 元；月薪超過 147,900 元，以最高 150,000 元計。116 年（2027）1 月 1 日起適用的級距：</p>
          <p class="note">${INS.INS116.pension.map(v => v.toLocaleString()).join("、")}</p>
        </details>
      </fieldset>
      <fieldset>
        <legend>提繳與假設</legend>
        <div class="fields">
          <label class="field">自提比例<select name="selfPct">${[0, 1, 2, 3, 4, 5, 6].map(v => `<option value="${v}">${v}%</option>`).join("")}</select></label>
          <label class="field">雇主提繳<select name="erPct">${[6, 7, 8, 9, 10].map(v => `<option value="${v}">${v}%${v === 6 ? "（法定最低）" : ""}</option>`).join("")}</select></label>
          <label class="field">薪資年成長率（%）<input name="growth" inputmode="decimal" value="1.44"></label>
          <label class="field">投資報酬率（%／年）<input name="ret" inputmode="decimal" value="3"></label>
        </div>
      </fieldset>
      <div><button type="button" class="copy" id="penReset" style="padding:6px 14px">重設</button></div>
      <div class="result" id="penOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">薪資成長率預設 1.44% 是勞動部試算表提供的經常性薪資年化成長率；報酬率預設 3% 是模擬用的年化報酬率，不是勞退基金保證報酬，也不代表未來實際收益，可以自行調整。月提繳工資依 116 年（2027）勞工退休金月提繳分級表，最高 150,000 元。計算都在你的瀏覽器裡完成。</p>
    <p style="margin-top:12px">勞退之外，勞保老年年金是另一筆終身的退休收入。用<a href="/tools/labor-insurance-pension/">勞保老年年金試算</a>，可以把兩筆加起來，看退休後每月大約有多少收入。</p>
  </section>


  <section>
    <h2>65 歲退休，勞退專戶大約有多少？</h2>
    <div class="tbl"><table>
      <thead><tr><th>開始年齡・目前月薪</th><th>只有雇主提繳 6%</th><th>再自提 6%</th></tr></thead>
      <tbody>
${penRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">假設薪資每年成長 1.44%、投資報酬率 3%、65 歲請領、專戶目前為 0。月領是 65 歲請領的月退休金，領 19 年。</p>
    <p style="margin-top:12px">用勞動部的試算範例對照：25 歲工作到 65 歲、提繳工資 3 萬元、報酬率 6.09%，只有雇主提繳約 433 萬元、自提 6% 約 866 萬元。本工具用同樣條件算出 ${wan(molEx.total)} 萬元和 ${wan(molEx6.total)} 萬元，結果一致。</p>
  </section>

  <section>
    <h2>月退休金怎麼算？</h2>
    <p>勞保局的公式是：<b>月退休金 ＝ 專戶金額 ÷ 期初年金現值因子 ÷ 12</b>。年金現值因子由兩個數字決定：</p>
    <p><b>平均餘命</b>：依內政部 111 年全國簡易生命表，請領年齡對應的平均餘命，四捨五入到整數年。</p>
    <p><b>利率</b>：1.1473%，是勞退新制基金 110～112 年平均保證收益率。</p>
    <p>勞保局範例：60 歲請領、專戶 200 萬元，因子 20.239737682，月退休金 2,000,000 ÷ 20.239737682 ÷ 12 ≈ <b>8,235 元</b>。本工具用同一公式計算。</p>
    <p class="note table-scroll-note">左右滑動查看完整表格。</p>
    <div class="tbl" tabindex="0" role="region" aria-label="各年齡月退休金比較"><table>
      <thead><tr><th>請領年齡</th><th>平均餘命（預計給付期間）</th><th>期初年金現值因子</th><th>專戶每 100 萬月領</th></tr></thead>
      <tbody>
${lifeRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">平均餘命和利率自 113 年 4 月 1 日起適用，勞保局至少每 3 年檢討一次。平均餘命只是用來估算給付期間，<b>並非保證可以領到幾歲</b>；月退休金每季發給，專戶領完即停止，利率調整時會依專戶剩餘金額重新計算。</p>
  </section>

  <section>
    <h2>月領還是一次領？</h2>
    <div class="tbl"><table>
      <thead><tr><th></th><th>月退休金</th><th>一次退休金</th></tr></thead>
      <tbody>
        <tr><td>資格</td><td>年滿 60 歲，且提繳年資滿 15 年</td><td>年滿 60 歲，年資不限</td></tr>
        <tr><td>領多久</td><td>依平均餘命估算給付期間，專戶領完即停止，不是終身</td><td>一次領完</td></tr>
        <tr><td>總共領多少</td><td>專戶金額加上給付期間的收益</td><td>請領當時的專戶金額</td></tr>
        <tr><td>剩下的錢</td><td>留在專戶繼續有收益，過世後由遺屬或指定請領人領回</td><td>自己管理</td></tr>
        <tr><td>風險</td><td>活得比估算期間久，專戶會領完</td><td>花太快、投資虧損或被借走，就沒有後續收入</td></tr>
        <tr><td>適合</td><td>怕一次花掉、想要固定現金流的人</td><td>有明確用途或自己會理財的人</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px"><b>選錯可以改一次</b>：2026 年 2 月 27 日起，選擇月退休金的人，在月退休金<b>首次撥付入帳之日起 30 日內</b>，可以申請改為一次退休金，以一次為限（勞工退休金條例施行細則第 33 條之 1）。勞保局會把專戶金額扣掉已撥付的部分，一次補發差額。</p>
    <p>越晚請領，平均餘命越短，每月領得越多，而且延後期間專戶還會繼續累積收益；但如果需要早點用錢，60 歲就可以開始領。上方工具可以切換請領年齡比較。</p>
  </section>

  <section>
    <h2>勞退自提划算嗎？</h2>
    <p><b>節稅</b>：自提的錢可以從當年度薪資所得中全額減除。月薪 4 萬（月提繳工資 ${g40.toLocaleString()} 元）自提 6%，一年 ${self40.toLocaleString()} 元可以從薪資所得中減除；如果原本有應納稅額、減除前後都在 12% 級距，大約少繳 ${Math.round(self40 * 0.12).toLocaleString()} 元。實際節稅效果取決於你的所得和適用稅率，免稅或稅率 5% 的人省得比較少。</p>
    <p><b>保證收益</b>：專戶收益不低於當地銀行 2 年期定存利率，不足的部分由國庫補足。</p>
    <p><b>缺點</b>：自提的原則上年滿 60 歲才能請領，中途不能提出來。</p>
    <p><b>2026 年 8 月 1 日起，勞工申請自提或停止自提，雇主不得拒絕</b>；雇主不配合時可以直接向勞保局申請。每月自提會從薪水扣，可以用<a href="/tools/take-home-pay/">薪資實領計算</a>看實際入帳的變化。</p>
  </section>

  <section>
    <h2>計算依據與資料來源</h2>
    <div class="tbl"><table>
      <thead><tr><th>項目</th><th>依據</th></tr></thead>
      <tbody>
        <tr><td>雇主提繳 6%、自提 0～6%、請領資格</td><td><a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0030020" rel="noopener">勞工退休金條例</a></td></tr>
        <tr><td>月提繳工資級距</td><td>勞保局勞工退休金月提繳分級表（116 年 1 月 1 日起適用）</td></tr>
        <tr><td>月退休金公式、利率 1.1473%</td><td><a href="https://www.bli.gov.tw/0018437.html" rel="noopener">勞保局「月退休金計算基礎」</a>（113 年 4 月 1 日起適用）</td></tr>
        <tr><td>平均餘命</td><td>內政部 111 年全國簡易生命表，經勞保局四捨五入到整數年</td></tr>
        <tr><td>最低保證收益</td><td>勞工退休金條例第 23 條：不低於當地銀行 2 年期定存利率</td></tr>
        <tr><td>月退改一次領（30 天）</td><td>勞工退休金條例施行細則第 33 條之 1</td></tr>
      </tbody>
    </table></div>
    <h3 style="margin-top:16px">更新紀錄</h3>
    <div class="tbl"><table>
      <thead><tr><th>更新日期</th><th>內容</th><th>適用</th></tr></thead>
      <tbody>
        <tr><td>2026/11/01</td><td>上線：115 年月提繳級距、勞保局 113 年 4 月起的平均餘命與利率；納入 2026/2/27 月退改一次領、2026/8/1 雇主不得拒絕自提</td><td>2026 年</td></tr>
        <tr><td>2026/12/20</td><td>改用 116 年月提繳分級表（第 26 級從 30,300 元改為 30,900 元）</td><td>2027 年</td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">勞保局公告新的平均餘命或利率、或月提繳級距調整時，我們會更新公式並在這裡記錄。</p>
  </section>

  <section>
    <h2>用 Excel 試算勞退</h2>
    ${dl("fangjiatw-pension.xlsx", "勞退退休金試算表_放假日曆.xlsx", "填入年齡、月薪、自提比例和報酬率，逐年列出月提繳工資、雇主提繳、自提和年底累積，最後算出月退休金。內建 116 年（2027）月提繳分級表與勞保局平均餘命表。")}
    <p>專戶金額在 B2、請領時的平均餘命在 B3，月退休金：</p>
    ${formula("penFormula", "=ROUND(B2/((1-(1+1.1473%)^-B3)/(12*((1+1.1473%)^(1/12)-1))*(1+1.1473%)^(1/12))/12,0)")}
    <p style="margin-top:12px">例如 B2 填 2000000、B3 填 23，會得到勞保局範例的 8,235 元。</p>
  </section>`,
});

// ---------------- 勞保老年年金 ----------------
const LO = INS.laborOldAge;
const loEx = LO({ birth: 51, age: 65, years: 30, avg: 45800, claimAge: 65 });
const loEarly = LO({ birth: 51, age: 60, years: 30, avg: 45800, claimAge: 60 });
const loLate = LO({ birth: 51, age: 70, years: 30, avg: 45800, claimAge: 70 });
const loAgeRows = [["46 年次以前", 46], ["47 年次", 47], ["48 年次", 48], ["49 年次", 49], ["50 年次", 50], ["51 年次以後", 51]].map(([t, b]) => {
  const g = INS.legalAge(b);
  return `        <tr><td>${t}</td><td class="num">${g} 歲</td><td class="num">${g - 5} 歲（減給 20%）</td></tr>`;
}).join("\n");
const loAdjRows = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70].map(c => {
  const a = LO({ birth: 51, age: c, years: 30, avg: 45800, claimAge: c }), b = LO({ birth: 51, age: c, years: 25, avg: 36300, claimAge: c });
  const pct = Math.round(a.adj * 100);
  return `        <tr><td>${c} 歲${c === 65 ? "（法定）" : ""}</td><td class="num">${pct > 0 ? "+" : ""}${pct}%</td><td class="num">${a.monthly.toLocaleString()}</td><td class="num">${b.monthly.toLocaleString()}</td></tr>`;
}).join("\n");
const loSampleRows = [[30900, 15], [36300, 20], [40100, 25], [45800, 30], [45800, 35], [45800, 40]].map(([g, y]) => {
  const r = LO({ birth: 51, age: 65, years: y, avg: g, claimAge: 65 });
  return `        <tr><td class="num">${g.toLocaleString()}</td><td class="num">${y} 年</td><td class="num">${r.A.toLocaleString()}</td><td class="num">${r.B.toLocaleString()}</td><td class="num"><b>${r.monthly.toLocaleString()}</b></td></tr>`;
}).join("\n");
const loOne = LO({ birth: 54, age: 65, years: 35, avg: 45800, oneAvg: 45800, after60: 5, claimAge: 65, pre98: true });
const loOneAt60 = LO({ birth: 54, age: 60, years: 30, avg: 45800, oneAvg: 45800, claimAge: 60, pre98: true });
const loLump = LO({ birth: 51, age: 65, years: 10, avg: 40100, claimAge: 65 });
const loPen = INS.pension({ age: 35, claimAge: 65, salary: 45000, growth: 1.44, ret: 3 });
const loMix = LO({ birth: 80, age: 35, years: 10, salary: 45000, claimAge: 65, working: true });
const loFaq = [
  ["勞保老年年金幾歲可以領？", "依出生年次決定：46 年次以前 60 歲，47 年次 61 歲，之後每晚 1 個年次加 1 歲，51 年次以後要滿 65 歲。年資滿 15 年可以提前最多 5 年請領，每提前 1 年減給 4%。"],
  ["勞保老年年金怎麼算？", "有兩個公式擇優發給：A 式是平均月投保薪資 × 年資 × 0.775% ＋ 3,000 元，B 式是平均月投保薪資 × 年資 × 1.55%。平均月投保薪資取加保期間最高 60 個月的平均。例如投保 45,800 元、年資 30 年，B 式每月約 21,297 元。"],
  ["勞保年資未滿 15 年可以領年金嗎？", "不能領年金，但到了法定請領年齡可以領老年一次金：平均月投保薪資 × 年資，每滿 1 年給 1 個月。例如投保 40,100 元、年資 10 年，約 40.1 萬元。老年一次金不能提前請領。"],
  ["勞保年金提前領還是延後領比較好？", "提前 1 年減 4%、延後 1 年加 4%，最多各 5 年，而且是終身適用。提前領每月較少但多領幾年，延後領每月較多但少領幾年，沒有一定比較好，要看健康狀況、退休後的現金需求和其他收入。"],
  ["勞保年金和勞退可以一起領嗎？", "可以。勞保老年年金是勞保給付，勞退是雇主提繳到個人專戶的退休金，兩筆互不影響，符合條件就可以同時請領。勞保年金可以領到終身，勞退月退休金是專戶領完為止。"],
  ["勞保年金會隨物價調整嗎？", "會。依勞工保險條例第 65-4 條，消費者物價指數累計成長率達正負 5% 時，年金給付金額依成長率調整。本工具算的是依公式計算的金額，不含日後的物價調整。"],
];
const laborInsPensionPage = page({
  path: "/tools/labor-insurance-pension/", crumb: "勞保老年年金試算", updated: "2026-12-20",
  title: "勞保老年年金試算｜幾歲可以領、月領多少、加上勞退退休月收入（2026）",
  h1: "勞保老年年金試算<br>退休後勞保每月可以領多少？",
  desc: "2026 勞保老年年金試算：輸入出生年次、勞保年資與投保薪資，依勞工保險條例 A、B 式擇優計算月領金額，含提前減給、延後增給、老年一次金與一次請領比較，再加上勞退月退休金估算退休後每月收入，附 Excel 範本。",
  faq: loFaq, app: "勞保老年年金試算",
  body: `
  <div class="answer">勞保老年年金 ≈ <b>平均月投保薪資 × 年資 × 1.55%</b>（另一個公式是 × 0.775% ＋ 3,000 元，兩者擇優）。51 年次以後要滿 <b>65 歲</b>才能領全額。投保 45,800 元、年資 30 年，65 歲請領每月約 <b>${loEx.monthly.toLocaleString()} 元</b>；提前到 60 歲領約 ${loEarly.monthly.toLocaleString()} 元，延後到 70 歲領約 ${loLate.monthly.toLocaleString()} 元，而且是領到終身。</div>

  <section>
    <h2>勞保老年年金試算</h2>
    <p>填入出生年次、勞保年資和月薪，就能算出勞保年金每月領多少。再填勞退專戶，可以一起看到退休後每個月大約有多少收入。</p>
    <form class="tool" data-tool="labor-old-age" autocomplete="off">
      <fieldset>
        <legend>勞保資料</legend>
        <div class="fields">
          ${field("birth", "出生年次（民國）", 'placeholder="例如 79"')}
          ${field("age", "目前年齡", 'placeholder="例如 36"')}
          <label class="field">目前勞保年資（年）<input name="years" inputmode="decimal" placeholder="例如 12.5"></label>
          ${field("salary", "目前月薪", 'placeholder="例如 45000"')}
          ${field("avg", "平均月投保薪資（選填）", 'placeholder="不知道就留空"')}
          <label class="field">預計請領年齡<select name="claimAge">${Array.from({ length: 21 }, (_, i) => 50 + i).map(v => `<option value="${v}"${v === 65 ? " selected" : ""}>${v} 歲</option>`).join("")}</select></label>
        </div>
        <label class="check"><input type="checkbox" name="working" checked> 會持續工作、加保到請領年齡（年資會一路累積）</label>
        <label class="check"><input type="checkbox" name="pre98"> 民國 98 年 1 月 1 日前已有勞保年資</label>
        <div id="loOnceInputs" hidden>
          <div class="fields">
            ${field("oneAvg", "一次請領用的平均月投保薪資", 'placeholder="退保當月起前 3 年平均"')}
            <label class="field">目前已累積的逾 60 歲勞保年資（年）<input name="after60" inputmode="decimal" placeholder="沒有可留空"></label>
          </div>
          <p class="note">工具試算一般一次請領的年齡與總年資條件。女性年滿 55 歲退職、同一投保單位年資或特殊工作等其他資格，請查<a href="https://www.bli.gov.tw/0004856.html">勞保局請領資格</a>。</p>
        </div>
        <details><summary>平均月投保薪資是什麼？不知道怎麼填？</summary>
          <p class="note">勞保年金用的是「加保期間最高 60 個月的月投保薪資平均」，不是實際月薪。留空的話，本工具用目前月薪對照 116 年（2027）勞保投保薪資分級表推算，月薪 43,901 元以上都以最高 45,800 元計。如果年輕時投保薪資比較低、最近 5 年才調高，這樣推算會接近實際；可以登入勞保局 e 化服務系統查詢投保紀錄後自行填入。</p>
        </details>
      </fieldset>
      <fieldset>
        <legend>加上勞退（選填）</legend>
        <div class="fields">
          ${field("penBalance", "勞退專戶目前累積")}
          ${field("penYears", "勞退已提繳年資（年）")}
          <label class="field">勞退自提比例<select name="selfPct">${[0, 1, 2, 3, 4, 5, 6].map(v => `<option value="${v}">${v}%</option>`).join("")}</select></label>
        </div>
        <p class="note">勞退依雇主提繳 6%、薪資年成長 1.44%、模擬報酬率 3% 估算，詳細試算請用<a href="/tools/pension/">勞退退休金試算</a>。</p>
      </fieldset>
      <div><button type="button" class="copy" id="loReset" style="padding:6px 14px">重設</button></div>
      <div class="result" id="loOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">依勞工保險條例第 58～59 條計算，投保薪資依 116 年（2027）勞保投保薪資分級表（最高 45,800 元）。結果是依公式計算的估算值，不含日後物價調整，實際金額以勞保局核定為準。計算都在你的瀏覽器裡完成。</p>
  </section>


  <section>
    <h2>勞保老年年金幾歲可以領？</h2>
    <p>法定請領年齡依出生年次逐步提高，<b>51 年次以後都是 65 歲</b>。勞保年資滿 15 年，可以提前最多 5 年請領，但每提前 1 年少領 4%。</p>
    <div class="tbl"><table>
      <thead><tr><th>出生年次（民國）</th><th>全額請領年齡</th><th>最早可提前請領</th></tr></thead>
      <tbody>
${loAgeRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">請領時要已經離職退保。依勞工保險條例第 58 條，請領年齡自 98 年起為 60 歲，第 10 年起提高 1 歲，之後每 2 年提高 1 歲，到 65 歲為止。</p>
  </section>

  <section>
    <h2>勞保老年年金怎麼算？A 式和 B 式</h2>
    <p>勞保局會用兩個公式計算，<b>哪個高就發哪個</b>：</p>
    <p><b>A 式</b>：平均月投保薪資 × 年資 × 0.775% ＋ 3,000 元</p>
    <p><b>B 式</b>：平均月投保薪資 × 年資 × 1.55%</p>
    <p>兩式在「平均月投保薪資 × 年資」約 387,097 元時打平，低於這個數字 A 式較高。2027 年最低投保薪資 30,900 元、年資 15 年就有 463,500 元，所以<b>大多數人是 B 式比較高</b>；投保薪資偏低的部分工時者，或早年投保薪資低的人，才可能適用 A 式。</p>
    <p class="note table-scroll-note">左右滑動查看完整表格。</p>
    <div class="tbl" tabindex="0" role="region" aria-label="勞保老年年金怎麼算？A 式和 B 式"><table>
      <thead><tr><th>平均月投保薪資</th><th>年資</th><th>A 式</th><th>B 式</th><th>每月領</th></tr></thead>
      <tbody>
${loSampleRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">以 65 歲（法定年齡）請領計算。年資未滿 1 年的部分按加保月數比例計算。</p>
  </section>

  <section>
    <h2>提前領還是延後領？差多少</h2>
    <p>以 51 年次、法定請領年齡 65 歲為例，提前或延後請領的增減比例<b>會跟著你一輩子</b>，不是只有前幾年：</p>
    <p class="note table-scroll-note">左右滑動查看完整表格。</p>
    <div class="tbl" tabindex="0" role="region" aria-label="提前及延後請領年金比較"><table>
      <thead><tr><th>請領年齡</th><th>增減給</th><th>投保 45,800・年資 30 年</th><th>投保 36,300・年資 25 年</th></tr></thead>
      <tbody>
${loAdjRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">假設請領前已經退保、年資不再增加。如果延後期間繼續工作加保，年資也會增加，金額會比表上更高。</p>
    <p style="margin-top:12px">提前領的好處是早幾年開始有收入，延後領則是每月領得多。哪個比較好沒有標準答案，要看你的健康狀況、退休後的現金需求，以及有沒有勞退、存款等其他收入可以先用。</p>
  </section>

  <section>
    <h2>年資未滿 15 年：老年一次金</h2>
    <p>勞保年資未滿 15 年、也無法併計國保年資請領年金者，到了法定請領年齡可以請領<b>老年一次金</b>：平均月投保薪資 × 年資，每滿 1 年給 1 個月。例如投保 40,100 元、年資 10 年，約 <b>${loLump.lump.toLocaleString()} 元</b>。老年一次金不能提前請領。</p>
    <p>如果勞保年資未滿 15 年，但併計國保年資後滿 15 年，年滿 65 歲時也能請領勞保老年年金，兩種保險按各自的年資計算。本站工具只用勞保年資試算。</p>
  </section>

  <section>
    <h2>月領還是一次領？（民國 98 年 1 月 1 日前已有勞保年資）</h2>
    <p>民國 98 年 1 月 1 日制度施行前已有勞保年資、符合<a href="https://www.bli.gov.tw/0004856.html">勞保局退職年齡或年資條件</a>的人，可以選擇<b>一次請領老年給付</b>：年資前 15 年每年 1 個月，超過 15 年的部分每年 2 個月，最高 45 個月；60 歲以後的年資最多再算 5 年，合計最高 50 個月。一次請領的平均月投保薪資取退保當月起前 3 年平均。</p>
    <p class="note table-scroll-note">左右滑動查看完整表格。</p>
    <div class="tbl" tabindex="0" role="region" aria-label="月領還是一次領？（民國 98 年 1 月 1 日前已有勞保年資）"><table>
      <thead><tr><th>例子：54 年次、投保 45,800 元</th><th>月領年金</th><th>一次請領</th><th>回本年數</th></tr></thead>
      <tbody>
        <tr><td>60 歲退休、年資 30 年</td><td class="num">${loOneAt60.monthly.toLocaleString()}<br><small>提前 5 年，減給 20%</small></td><td class="num">${(loOneAt60.oneTime / 10000).toLocaleString()} 萬<br><small>${loOneAt60.months} 個月</small></td><td class="num">約 ${loOneAt60.breakEven.toFixed(1)} 年</td></tr>
        <tr><td>工作到 65 歲、年資 35 年</td><td class="num">${loOne.monthly.toLocaleString()}</td><td class="num">${(loOne.oneTime / 10000).toLocaleString()} 萬<br><small>${loOne.months} 個月</small></td><td class="num">約 ${loOne.breakEven.toFixed(1)} 年</td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">回本年數 ＝ 一次請領金額 ÷ 每年領的年金，不計物價調整和利息。</p>
    <p style="margin-top:12px">月領的年金是<b>終身給付</b>，活得越久領越多，還會隨物價調整；一次領則是馬上拿到一筆錢，可以自己運用。選擇後就不能更改，建議先想清楚自己的現金需求再決定。</p>
  </section>

  <section>
    <h2>勞保年金加勞退：退休後每月收入</h2>
    <p>退休後的固定收入，通常有兩筆：勞保老年年金和勞退退休金，兩筆可以同時領。例如 80 年次、35 歲、月薪 45,000 元、目前勞保年資 10 年，工作到 65 歲：</p>
    <div class="tbl"><table>
      <thead><tr><th></th><th>每月約</th><th>領多久</th></tr></thead>
      <tbody>
        <tr><td>勞保老年年金</td><td class="num">${loMix.monthly.toLocaleString()}</td><td>終身</td></tr>
        <tr><td>勞退月退休金（只有雇主提繳 6%）</td><td class="num">${loPen.monthly.toLocaleString()}</td><td>依平均餘命估算約 ${loPen.T} 年，專戶領完為止</td></tr>
        <tr><td class="sum"><b>合計</b></td><td class="num"><b>${(loMix.monthly + loPen.monthly).toLocaleString()}</b></td><td></td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">勞退假設勞退專戶目前為 0、薪資年成長 1.44%、模擬報酬率 3%（不是保證報酬）。勞保年資從 10 年累積到 40 年。</p>
  </section>

  <section>
    <h2>勞保和勞退有什麼不同？</h2>
    <div class="tbl"><table>
      <thead><tr><th></th><th>勞保老年年金</th><th>勞退（新制）</th></tr></thead>
      <tbody>
        <tr><td>錢從哪裡來</td><td>勞保保費（勞工、雇主、政府分擔）</td><td>雇主每月提繳 6%，加上個人自提</td></tr>
        <tr><td>幾歲可以領</td><td>依出生年次 60～65 歲，可提前 5 年</td><td>60 歲</td></tr>
        <tr><td>月領條件</td><td>勞保年資滿 15 年</td><td>提繳年資滿 15 年</td></tr>
        <tr><td>金額怎麼決定</td><td>平均月投保薪資與勞保年資，依 A 式、B 式擇優</td><td>個人專戶累積的本金和收益</td></tr>
        <tr><td>領多久</td><td>終身</td><td>專戶領完為止</td></tr>
        <tr><td>物價調整</td><td>物價指數累計漲跌 5% 時調整</td><td>無</td></tr>
      </tbody>
    </table></div>
  </section>

  <section>
    <h2>計算依據與資料來源</h2>
    <div class="tbl"><table>
      <thead><tr><th>項目</th><th>依據</th></tr></thead>
      <tbody>
        <tr><td>請領資格、法定請領年齡</td><td><a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0050001&amp;flno=58" rel="noopener">勞工保險條例第 58 條</a></td></tr>
        <tr><td>A 式、B 式擇優</td><td><a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0050001&amp;flno=58-1" rel="noopener">勞工保險條例第 58-1 條</a></td></tr>
        <tr><td>延後增給、提前減給 4%</td><td><a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0050001&amp;flno=58-2" rel="noopener">勞工保險條例第 58-2 條</a></td></tr>
        <tr><td>老年一次金、一次請領給付月數</td><td><a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0050001&amp;flno=59" rel="noopener">勞工保險條例第 59 條</a></td></tr>
        <tr><td>平均月投保薪資</td><td><a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0050001&amp;flno=19" rel="noopener">勞工保險條例第 19 條</a></td></tr>
        <tr><td>物價調整</td><td><a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=N0050001&amp;flno=65-4" rel="noopener">勞工保險條例第 65-4 條</a></td></tr>
        <tr><td>投保薪資級距</td><td>勞保局勞工保險投保薪資分級表（116 年 1 月 1 日起適用，最高 45,800 元）</td></tr>
      </tbody>
    </table></div>
    <h3 style="margin-top:16px">更新紀錄</h3>
    <div class="tbl"><table>
      <thead><tr><th>更新日期</th><th>內容</th><th>適用</th></tr></thead>
      <tbody>
        <tr><td>2026/11/01</td><td>上線：依勞工保險條例第 58～59 條、115 年投保薪資分級表；51 年次以後法定請領年齡 65 歲</td><td>2026 年</td></tr>
        <tr><td>2026/12/20</td><td>改用 116 年投保薪資分級表（第 1 級 30,900 元，最高仍為 45,800 元）</td><td>2027 年</td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">勞工保險條例修法或投保薪資級距調整時，我們會更新公式並在這裡記錄。</p>
  </section>

  <section>
    <h2>用 Excel 試算勞保年金</h2>
    ${dl("fangjiatw-labor-insurance-pension.xlsx", "勞保老年年金試算表_放假日曆.xlsx", "可比較 A、B 式、提前或延後領、老年一次金。試算一次請領時，另填退保當月起前 3 年平均。")}
    <p>平均月投保薪資在 B2、年資在 B3、增減給比例在 B4（提前 2 年填 -8%，延後 1 年填 4%），每月年金：</p>
    ${formula("loFormula", "=ROUND(MAX(B2*B3*0.775%+3000,B2*B3*1.55%)*(1+B4),0)")}
    <p style="margin-top:12px">例如 B2 填 45800、B3 填 30、B4 填 0，會得到 ${loEx.monthly.toLocaleString()} 元。</p>
  </section>`,
});

// ---------------- 貸款試算 ----------------
const NEW = "2026-11-03";
const lnEx = INS.loan({ amount: 10e6, rate: 2.2, years: 30 });
const lnExP = INS.loan({ amount: 10e6, rate: 2.2, years: 30, method: "principal" });
const lnExG = INS.loan({ amount: 10e6, rate: 2.2, years: 30, grace: 3 });
const lnChg = INS.loan({ amount: 10e6, rate: 2.2, years: 30, changes: [{ from: 13, rate: 2.5 }, { from: 25, rate: 2.8 }] });
const lnRed = INS.loan({ amount: 10e6, rate: 2.2, years: 30, prepay: { month: 60, amount: 1e6, mode: "reduce" } });
const lnSh = INS.loan({ amount: 10e6, rate: 2.2, years: 30, prepay: { month: 60, amount: 1e6, mode: "shorten" } });
const yms = m => `${Math.floor(m / 12)} 年${m % 12 ? ` ${m % 12} 個月` : ""}`;
const n0 = v => Math.round(v).toLocaleString();
const lnRows = [300, 500, 800, 1000, 1500, 2000].map(w => `        <tr><td>${w.toLocaleString()} 萬</td>${[20, 30, 40].map(y => `<td class="num">${n0(INS.loan({ amount: w * 1e4, rate: 2.2, years: y }).firstPay)}</td>`).join("")}</tr>`).join("\n");
const capRows = [40000, 60000, 80000, 100000, 150000].map(inc => `        <tr><td>${inc.toLocaleString()}</td><td class="num">${n0(inc / 3)}</td><td class="num">約 ${n0(INS.loanCap(inc / 3, 2.2, 30) / 1e4)} 萬</td></tr>`).join("\n");
const aprOf = (rate, fee, y) => { const x = INS.loan({ amount: 6e5, rate, years: y }); return { apr: INS.loanApr({ amount: 6e5, rows: x.rows, upfront: fee }), total: x.total + fee }; };
const aprRows = [2, 3, 5, 7].map(y => { const a = aprOf(3, 3000, y), b = aprOf(2.5, 9000, y), win = a.total < b.total ? "A" : "B";
  return `        <tr><td>${y} 年</td><td class="num">${a.apr.toFixed(2)}%<br><small>${n0(a.total)}</small></td><td class="num">${b.apr.toFixed(2)}%<br><small>${n0(b.total)}</small></td><td>${win} 銀行</td></tr>`; }).join("\n");
const loanFaq = [
  ["本息平均攤還和本金平均攤還哪個比較划算？", "本金平均攤還的總利息比較少，因為本金還得比較快；但前期每月要繳的錢比較多。本息平均攤還每月金額固定、前期壓力小，是多數人選的方式。總利息相差多少，可以在上方工具切換比較。"],
  ["貸款 30 年、寬限期 3 年，是總共還幾年？", "總共 30 年。貸款年限包含寬限期，前 3 年只繳利息，後 27 年攤還本金和利息，所以寬限期結束後的月付金會比沒有寬限期時高。"],
  ["寬限期要不要用？", "寬限期內只繳利息、本金不會減少，之後要用比較短的時間還完本金，月付金會明顯變高，總利息也比較多。除非前幾年確實有資金壓力，否則不建議為了月付金低而使用。另外，依央行選擇性信用管制，名下已有房屋者的購屋貸款（含第 2 戶以上）、高價住宅貸款、公司法人購屋貸款等不得有寬限期，能不能申請要先問銀行。"],
  ["提前還款要選縮短年限還是降低月付金？", "縮短年限（月付金不變）省下的利息比較多；降低月付金（年限不變）每月負擔比較輕。以貸款 1,000 萬、2.2%、30 年，第 5 年底提前還 100 萬為例，縮短年限約省 " + n0(lnEx.totalInt - lnSh.totalInt) + " 元利息，降低月付金約省 " + n0(lnEx.totalInt - lnRed.totalInt) + " 元。提前還款前要先確認有沒有違約金。"],
  ["房貸月付金占收入多少比較安全？", "一般可以先把房貸月付金控制在家庭月收入的三分之一以內，但這只是初步參考，不是銀行核貸標準，也不代表符合比例就一定貸得到。實際負擔能力還要考慮其他貸款、生活支出、扶養費用和緊急預備金。"],
  ["信貸怎麼比較哪一家比較便宜？", "不要只看名目利率。信貸常有開辦費、帳戶管理費等費用，各家銀行收取方式也不同，比較時要看總費用年百分率和總還款金額。費用越高、貸款期間越短，利率低的方案越可能反而比較貴。上方工具填入費用，就會算出總費用年百分率。"],
  ["利率調整後月付金會變嗎？", "會。房貸多是機動利率，跟著銀行指數利率調整，月付金會依當時的剩餘本金和剩餘期數重新計算。上方工具的「利率變動」可以填入最多 3 次調整，看月付金和總利息會增加多少。"],
];
const loanPage = page({
  path: "/tools/loan/", crumb: "貸款試算", updated: NEW,
  title: "房貸計算機｜每月還多少、總利息、寬限期、提前還款試算（本息、本金攤還）",
  h1: "房貸、信貸試算<br>每月要還多少？總利息多少？",
  desc: "房貸、信貸計算機：輸入貸款金額、年利率、年限與寬限期，算出本息或本金平均攤還的每月還款、總利息；可試算利率變動、提前還款（縮短年限或降低月付金），並計算信貸總費用年百分率，附逐月明細與 CSV 下載。",
  faq: loanFaq, app: "貸款計算機",
  disclaimer: "本工具試算結果僅供財務規劃參考，實際貸款利率、還款金額、相關費用及還款方式，應以金融機構核貸條件與正式貸款契約為準。本工具不考慮逾期費用及其他未輸入的費用。",
  body: `
  <div class="answer">貸款 1,000 萬、年利率 2.2%、30 年，本息平均攤還每月約 <b>${n0(lnEx.firstPay)} 元</b>，30 年總利息約 <b>${n0(lnEx.totalInt / 1e4)} 萬元</b>。改用本金平均攤還，總利息約 ${n0(lnExP.totalInt / 1e4)} 萬元，但第 1 個月要繳 ${n0(lnExP.firstPay)} 元。</div>

  <section>
    <h2>貸款試算</h2>
    <form class="tool" data-tool="loan" autocomplete="off" novalidate>
      <div class="fields">
        <label class="field">貸款金額（萬元）<input name="amount" inputmode="decimal" placeholder="例如 1000"></label>
        <label class="field">年利率（%）<input name="rate" inputmode="decimal" placeholder="例如 2.2"></label>
        <label class="field">貸款總年限（年，含寬限期）<input name="years" inputmode="decimal" value="30"></label>
        <label class="field">寬限期（年，沒有填 0）<input name="grace" inputmode="decimal" value="0"></label>
        <label class="field">還款方式<select name="method"><option value="pmt">本息平均攤還（每月金額固定）</option><option value="principal">本金平均攤還（每月本金固定）</option></select></label>
      </div>
      <p class="note" style="margin:0">貸款總年限包含寬限期。例如貸款 30 年、寬限期 3 年，代表前 3 年只繳利息，後 27 年攤還本金及利息。</p>
      <details>
        <summary>利率變動（選填）</summary>
        <p class="note">從第幾個月（期）起改用新利率，最多 3 次。例如第 13 個月起 2.5%、第 25 個月起 2.8%。</p>
        <div class="fields">
          <label class="field">第幾個月起<input name="c1m" inputmode="numeric" placeholder="例如 13"></label>
          <label class="field">新年利率（%）<input name="c1r" inputmode="decimal" placeholder="例如 2.5"></label>
          <label class="field">第幾個月起<input name="c2m" inputmode="numeric"></label>
          <label class="field">新年利率（%）<input name="c2r" inputmode="decimal"></label>
          <label class="field">第幾個月起<input name="c3m" inputmode="numeric"></label>
          <label class="field">新年利率（%）<input name="c3r" inputmode="decimal"></label>
        </div>
      </details>
      <details>
        <summary>提前還款（選填）</summary>
        <p class="note">繳完第幾期後提前還一筆本金，會同時比較「縮短年限」和「降低月付金」兩種方式。</p>
        <div class="fields">
          <label class="field">繳完第幾期後<input name="pm" inputmode="numeric" placeholder="例如 60"></label>
          <label class="field">提前還款金額（萬元）<input name="pa" inputmode="decimal" placeholder="例如 100"></label>
          <label class="field">違約金（提前還款金額的 %，沒有填 0）<input name="pen" inputmode="decimal" placeholder="例如 1"></label>
        </div>
      </details>
      <details>
        <summary>貸款費用（選填，算總費用年百分率）</summary>
        <p class="note">撥款時一次收取的費用，以及每月另外收取的費用。</p>
        <div class="fields">
          <label class="field">開辦費（元）<input name="fee1" inputmode="numeric" placeholder="例如 5000"></label>
          <label class="field">帳戶管理費（元）<input name="fee2" inputmode="numeric"></label>
          <label class="field">其他一次性費用（元）<input name="fee3" inputmode="numeric"></label>
          <label class="field">每月費用（元）<input name="feeM" inputmode="numeric"></label>
        </div>
      </details>
      <div class="result" id="loanOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">利率請填銀行核貸的年利率，以月利率＝年利率 ÷ 12 計算；年限以月為單位，例如 2.5 年 ＝ 30 期。零利率會直接以本金 ÷ 期數計算。計算都在你的瀏覽器裡完成。</p>
  </section>


  <section>
    <h2>房貸每月還多少？金額對照表</h2>
    <p>以年利率 2.2%、本息平均攤還、沒有寬限期為例（單位：元／月）：</p>
    <div class="tbl"><table>
      <thead><tr><th>貸款金額</th><th>20 年</th><th>30 年</th><th>40 年</th></tr></thead>
      <tbody>
${lnRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">2.2% 只是舉例，實際利率依銀行、貸款方案和個人條件而定，請把你的利率填進上方工具計算。</p>
  </section>

  <section>
    <h2>本息平均攤還和本金平均攤還差在哪？</h2>
    <div class="tbl"><table>
      <thead><tr><th></th><th>本息平均攤還</th><th>本金平均攤還</th></tr></thead>
      <tbody>
        <tr><td>每月還款</td><td>每月固定</td><td>第 1 個月最高，之後逐月減少</td></tr>
        <tr><td>前期壓力</td><td>較小</td><td>較大</td></tr>
        <tr><td>總利息</td><td>較多</td><td>較少</td></tr>
        <tr><td>1,000 萬・2.2%・30 年</td><td>每月 ${n0(lnEx.firstPay)}，總利息 ${n0(lnEx.totalInt / 1e4)} 萬</td><td>首月 ${n0(lnExP.firstPay)}、末月 ${n0(lnExP.lastPay)}，總利息 ${n0(lnExP.totalInt / 1e4)} 萬</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">本息平均攤還前期繳的錢大多是利息，本金減少得慢。以上面的例子，第 1 期繳 ${n0(lnEx.firstPay)} 元，其中利息 ${n0(lnEx.rows[0].int)} 元、本金只有 ${n0(lnEx.rows[0].prin)} 元。本金平均攤還每月固定還一樣多的本金，本金減少得快，所以總利息比較少。</p>
  </section>

  <section>
    <h2>寬限期是什麼？用了會多付多少？</h2>
    <p>寬限期內每月只繳利息、不還本金。<b>貸款總年限包含寬限期</b>：貸款 30 年、寬限期 3 年，是前 3 年只繳利息，後 27 年攤還本金和利息，不是寬限期結束後再還 30 年。以 1,000 萬、2.2% 為例：</p>
    <dl class="kv" style="max-width:520px">
      <dt>前 3 年每月（只繳利息）</dt><dd>${n0(lnExG.gracePay)} 元</dd>
      <dt>第 4 年起每月（27 年攤還）</dt><dd>${n0(lnExG.firstPay)} 元</dd>
      <dt>總利息</dt><dd>${n0(lnExG.totalInt)} 元</dd>
      <dt>不用寬限期：每月</dt><dd>${n0(lnEx.firstPay)} 元</dd>
      <dt>不用寬限期：總利息</dt><dd>${n0(lnEx.totalInt)} 元</dd>
    </dl>
    <p style="margin-top:12px">寬限期結束後，月付金從 ${n0(lnExG.gracePay)} 元跳到 ${n0(lnExG.firstPay)} 元，比不用寬限期還高，總利息也多了 ${n0(lnExG.totalInt - lnEx.totalInt)} 元。申請前要先確認寬限期後的月付金負擔得起。</p>
    <p class="note">不是所有房貸都能申請寬限期。依<a href="https://www.law.cbc.gov.tw/Law/ShowAll?LawID=LA03B026002&amp;LawDataType=1" rel="noopener">中央銀行對金融機構辦理不動產抵押貸款業務規定</a>（選擇性信用管制），名下已有房屋者的購屋貸款（含第 2 戶以上）、高價住宅貸款和公司法人購屋貸款，都不得有寬限期；有換屋需求、承諾在撥款後一定期間內出售原有房屋的人，可以向銀行申請例外。規定可能調整，能不能申請請以銀行說明為準。</p>
  </section>

  <section>
    <h2>利率變動，月付金會增加多少？</h2>
    <p>房貸多是機動利率，利率調整時，銀行會用當時的剩餘本金和剩餘期數重新計算月付金。以 1,000 萬、30 年、本息平均攤還為例：</p>
    <div class="tbl"><table>
      <thead><tr><th>期間</th><th>年利率</th><th>每月還款</th></tr></thead>
      <tbody>
        <tr><td>第 1～12 個月</td><td class="num">2.2%</td><td class="num">${n0(lnChg.rows[0].pay)}</td></tr>
        <tr><td>第 13～24 個月</td><td class="num">2.5%</td><td class="num">${n0(lnChg.rows[12].pay)}</td></tr>
        <tr><td>第 25 個月起</td><td class="num">2.8%</td><td class="num">${n0(lnChg.rows[24].pay)}</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">利率從 2.2% 升到 2.8%，每月多繳約 ${n0(lnChg.rows[24].pay - lnChg.rows[0].pay)} 元，30 年總利息從 ${n0(lnEx.totalInt / 1e4)} 萬增加到約 ${n0(lnChg.totalInt / 1e4)} 萬。打開上方工具的「利率變動」就能用自己的條件試算。</p>
  </section>

  <section>
    <h2>提前還款：縮短年限還是降低月付金？</h2>
    <p>貸款 1,000 萬、2.2%、30 年，繳完第 60 期（第 5 年底）後提前還 100 萬：</p>
    <div class="tbl"><table>
      <thead><tr><th></th><th>不提前還</th><th>縮短年限<br><small>月付金不變</small></th><th>降低月付金<br><small>年限不變</small></th></tr></thead>
      <tbody>
        <tr><td>第 61 期起每月</td><td class="num">${n0(lnEx.firstPay)}</td><td class="num">${n0(lnSh.rows[60].pay)}</td><td class="num">${n0(lnRed.rows[60].pay)}</td></tr>
        <tr><td>還清時間</td><td class="num">30 年</td><td class="num">${yms(lnSh.months)}</td><td class="num">30 年</td></tr>
        <tr><td>總利息</td><td class="num">${n0(lnEx.totalInt)}</td><td class="num">${n0(lnSh.totalInt)}</td><td class="num">${n0(lnRed.totalInt)}</td></tr>
        <tr><td>省下利息</td><td class="num">－</td><td class="num"><b>${n0(lnEx.totalInt - lnSh.totalInt)}</b></td><td class="num"><b>${n0(lnEx.totalInt - lnRed.totalInt)}</b></td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px"><b>縮短年限</b>省下的利息比較多，提早約 ${yms(360 - lnSh.months)} 還完；<b>降低月付金</b>每月少繳約 ${n0(lnEx.firstPay - lnRed.rows[60].pay)} 元，適合想保留每月現金流的人。</p>
    <p class="note">部分房貸、信貸在綁約期間內提前清償要付違約金，常見依提前還款金額的一定比例計算。提前還款前請先看貸款契約，並向銀行確認可以選哪一種方式。</p>
  </section>

  <section>
    <h2>信貸怎麼比較？看總費用年百分率</h2>
    <p>名目利率不等於實際借款成本。信貸常有開辦費、帳戶管理費等費用，各家銀行的收取方式也不同。例如同樣借 60 萬：</p>
    <div class="tbl"><table>
      <thead><tr><th>貸款年限</th><th>A 銀行<br><small>利率 3%・開辦費 3,000</small></th><th>B 銀行<br><small>利率 2.5%・開辦費 9,000</small></th><th>總還款較少</th></tr></thead>
      <tbody>
${aprRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">上排是總費用年百分率，下排是總還款金額（本金＋利息＋費用）。</p>
    <p style="margin-top:12px">B 銀行利率比較低，但開辦費多 6,000 元。借的時間短，利息差距不夠抵銷費用，A 銀行反而比較便宜；借得越久，低利率的效果越明顯。所以比較貸款方案時，要同時看<b>總費用年百分率</b>和<b>總還款金額</b>。</p>
    <p>總費用年百分率不是把費用直接加到利率上，而是用實際拿到的錢（貸款金額扣掉前期費用）和每期還款的現金流，算出相當於多少年利率，計算方式可參考<a href="https://www.cpc.ey.gov.tw/" rel="noopener">行政院消費者保護會</a>的說明。上方工具在「貸款費用」填入金額就會自動計算。</p>
  </section>

  <section>
    <h2>月收入多少可以貸多少？</h2>
    <p>一般可以先把房貸月付金控制在家庭月收入的三分之一以內。以這個比例、年利率 2.2%、30 年本息平均攤還推算：</p>
    <div class="tbl"><table>
      <thead><tr><th>家庭月收入</th><th>月付金（1/3）</th><th>約可貸金額</th></tr></thead>
      <tbody>
${capRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">三分之一只是初步參考，不是銀行核貸標準，也不代表符合比例就一定能取得貸款。實際負擔能力還要考慮其他貸款、家庭生活支出、扶養費用和緊急預備金；可貸金額則要看房屋鑑價、貸款成數、信用紀錄和負債比，以銀行核貸為準。</p>
  </section>

  <section>
    <h2>用 Excel 算月付金</h2>
    <p>上方試算結果可以按「下載逐月明細 CSV」，用 Excel 開啟就有每一期的本金、利息和剩餘本金。自己用公式算的話，貸款金額在 B1、年利率在 B2（填 2.2%）、年限在 B3，本息平均攤還每月還款：</p>
    ${formula("pmtFormula", "=PMT(B2/12,B3*12,-B1)")}
    <p style="margin-top:12px">全期總利息（本息平均攤還）：</p>
    ${formula("ipmtFormula", "=PMT(B2/12,B3*12,-B1)*B3*12-B1")}
    <p style="margin-top:12px">第 n 個月的利息和本金可以用 <code>IPMT</code>、<code>PPMT</code>，例如第 1 個月利息 <code>=IPMT(B2/12,1,B3*12,-B1)</code>。年利率填 0 時 PMT 會直接用本金 ÷ 期數。</p>
  </section>

  <section>
    <h2>計算依據與更新紀錄</h2>
    <p>本息平均攤還依年金現值公式：月付金 ＝ 剩餘本金 × 月利率 ÷ [1 −（1 ＋ 月利率）^−剩餘期數]，與 Excel PMT 函數相同；本金平均攤還每月本金 ＝ 剩餘本金 ÷ 剩餘期數，利息依剩餘本金計算。利率變動或提前還款（降低月付金）時，以當時的剩餘本金和剩餘期數重新計算；縮短年限則維持原月付金，重新計算還款期數。總費用年百分率以撥款淨額與每期還款的內部報酬率換算成年利率。</p>
    <div class="tbl"><table>
      <thead><tr><th>更新日期</th><th>內容</th></tr></thead>
      <tbody>
        <tr><td>2026/11/03</td><td>上線：本息平均攤還、本金平均攤還、寬限期、逐年還款明細</td></tr>
        <tr><td>2026/11/03</td><td>新增利率變動、提前還款（縮短年限／降低月付金）、貸款費用與總費用年百分率、逐月明細、本金利息比例圖、剩餘本金走勢圖、CSV 下載與複製結果；補充寬限期年限說明、央行寬限期限制與輸入檢查</td></tr>
      </tbody>
    </table></div>
  </section>`,
});

// ---------------- 存款利息 ----------------
const dpEx = INS.deposit({ amount: 1e6, rate: 1.7, months: 12 });
const dpExP = INS.deposit({ amount: 1e6, rate: 1.7, months: 12, mode: "payout" });
const dpExM = INS.deposit({ amount: 10000, rate: 1.7, months: 12, mode: "monthly" });
const dpExME = INS.deposit({ amount: 10000, rate: 1.7, months: 12, mode: "monthly", timing: "end" });
const nhiRows = [19999, 20000, 30000, 50000].map(v => `        <tr><td class="num">${v.toLocaleString()}</td><td class="num">${(v >= INS.DEP.nhiMin ? Math.round(v * INS.DEP.nhi) : 0).toLocaleString()}</td></tr>`).join("\n");
const dpRows = [100000, 500000, 1000000, 3000000].map(a => `        <tr><td>${(a / 1e4).toLocaleString()} 萬</td>${[1, 1.5, 2].map(r => `<td class="num">${INS.deposit({ amount: a, rate: r, months: 12 }).interest.toLocaleString()}</td>`).join("")}</tr>`).join("\n");
const depFaq = [
  ["定存利息怎麼算？", "整存整付按月複利：本利和 ＝ 本金 ×（1 ＋ 年利率 ÷ 12）^月數。存本取息每月領息、本金不變：每月利息 ＝ 本金 × 年利率 ÷ 12。100 萬元、年利率 1.7%、存 1 年，整存整付利息約 " + dpEx.interest.toLocaleString() + " 元，存本取息每月約 " + dpExP.monthlyPay.toLocaleString() + " 元。"],
  ["存款利息要繳稅嗎？", "要併入綜合所得申報。納稅義務人、合併申報的配偶及受扶養親屬，符合規定的存款利息等所得，全年合計最高可扣除 27 萬元（儲蓄投資特別扣除額）；這是全戶合計的額度，不是每個帳戶各有 27 萬，超過部分仍要依規定計稅。"],
  ["定存利息會被扣二代健保嗎？", "單次給付的利息達 2 萬元，銀行會以這次利息的全額扣 2.11% 補充保費，例如 2 萬元扣 422 元；未達 2 萬元不扣。27 萬元儲蓄投資特別扣除額是所得稅的規定，不代表二代健保也有 27 萬元免扣額度。存本取息每月領息，每次金額較小，比較不容易達到門檻。"],
  ["定存利息超過 2 萬元一定會被扣 10% 稅嗎？", "境內居住個人的一般銀行存款利息，原則上每次給付超過 2 萬元時，按給付總額扣繳 10% 所得稅；辦理儲蓄免扣證並向銀行登記的人，在登記額度內可以免扣繳。扣繳只是預繳，實際稅負以綜合所得稅申報結果為準。"],
  ["機動利率和固定利率怎麼選？", "固定利率在存款期間不變；機動利率會跟著銀行牌告利率調整。預期利率會上升時選機動比較有利，預期會下降時選固定可以鎖住利率。"],
  ["定存提前解約會怎樣？", "定期存款提前解約時，通常依銀行約定的提前解約規則，以實際存款期間適用的利率及一定比例計算利息；未滿一個月是否計息、如何計算，依各銀行契約為準。"],
  ["零存整付月初存和月底存差多少？", "月初存入的每一筆都從當月開始計息，月底存入則少算一個月利息。每月存 1 萬元、年利率 1.7%、存 1 年，月初存入利息約 " + dpExM.interest.toLocaleString() + " 元，月底存入約 " + dpExME.interest.toLocaleString() + " 元。"],
];
const depositPage = page({
  path: "/tools/interest/", crumb: "利息計算", updated: "2026-11-04",
  title: "定存利息計算機｜整存整付、存本取息、零存整付利息怎麼算",
  h1: "存款利息計算<br>定存一年可以拿多少利息？",
  desc: "定存利息計算機：輸入存款金額、年利率與期間，算出整存整付、存本取息、零存整付的利息與本利和，並提醒二代健保補充保費、利息扣繳與 27 萬儲蓄投資特別扣除額，附 Excel FV 公式。",
  faq: depFaq, app: "存款利息計算機",
  disclaimer: "本工具試算結果僅供參考，實際利息、補充保費及扣繳稅額，應以金融機構計算及稅務、健保主管機關規定為準。",
  body: `
  <div class="answer">100 萬元、年利率 1.7%、存 1 年：<b>整存整付</b>到期利息約 <b>${dpEx.interest.toLocaleString()} 元</b>；<b>存本取息</b>每月領約 <b>${dpExP.monthlyPay.toLocaleString()} 元</b>。每月月初存 1 萬元<b>零存整付</b> 1 年，利息約 ${dpExM.interest.toLocaleString()} 元。</div>

  <section>
    <h2>存款利息試算</h2>
    <form class="tool" data-tool="deposit" autocomplete="off">
      <div class="fields">
        <label class="field">存款方式<select name="mode"><option value="compound">整存整付（到期領本金＋利息）</option><option value="payout">存本取息（每月領利息）</option><option value="monthly">零存整付（每月存固定金額）</option></select></label>
        <label class="field" id="depAmtLabel">存款金額（元）<input name="amount" inputmode="numeric" placeholder="例如 1000000"></label>
        <label class="field">年利率（%）<input name="rate" inputmode="decimal" placeholder="例如 1.7"></label>
        <label class="field">存款期間（月）<input name="months" inputmode="numeric" value="12"></label>
        <span id="depTiming" hidden><label class="field">每月存入時間<select name="timing"><option value="begin">每月月初存入</option><option value="end">每月月底存入</option></select></label></span>
      </div>
      <div class="result" id="depOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">年利率請填銀行牌告的定存或活存利率。本工具採月利率（年利率 ÷ 12）估算，整存整付、零存整付按月複利；實際銀行利息可能因計息天數、存入日期、利率調整及金額進位規則而不同。計算都在你的瀏覽器裡完成。</p>
  </section>


  <section>
    <h2>定存 1 年利息對照表</h2>
    <p>整存整付、存 12 個月（單位：元）：</p>
    <div class="tbl"><table>
      <thead><tr><th>存款金額</th><th>年利率 1%</th><th>1.5%</th><th>2%</th></tr></thead>
      <tbody>
${dpRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">利率只是舉例，各銀行、各期別的利率不同，也會隨央行調整利率而變動。</p>
  </section>

  <section>
    <h2>整存整付、存本取息、零存整付差在哪？</h2>
    <div class="tbl"><table>
      <thead><tr><th>方式</th><th>怎麼存</th><th>怎麼領息</th><th>適合</th></tr></thead>
      <tbody>
        <tr><td>整存整付</td><td>一次存入</td><td>利息每月滾入本金（複利），到期一次領</td><td>短期用不到的錢，想多賺一點複利</td></tr>
        <tr><td>存本取息</td><td>一次存入</td><td>每月領利息，本金到期領回</td><td>退休族、想每月有固定收入</td></tr>
        <tr><td>零存整付</td><td>每月存固定金額</td><td>按月複利，到期一次領；月初存入比月底存入多一個月利息</td><td>小資族強迫儲蓄</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">同樣金額、利率和期間，整存整付因為利息會再生利息，總利息比存本取息多一點。</p>
  </section>

  <section>
    <h2>利息的稅和二代健保</h2>
    <p>利息會碰到三種不同的制度：報稅時的扣除額、領息時的二代健保補充保費，以及領息時的扣繳所得稅。三者門檻和算法都不一樣，不能互相抵用。</p>
    <h3 style="margin:16px 0 8px">1. 儲蓄投資特別扣除額 27 萬元（報稅時）</h3>
    <p>存款利息要併入綜合所得。納稅義務人、合併申報的配偶及受扶養親屬，符合規定的存款利息等所得，<b>全年合計</b>最高可扣除 27 萬元；不是每個銀行帳戶各有 27 萬，也不是所有利息都適用，超過部分仍要依個人所得稅規定計算。以年利率 1.7% 估算，全戶存款大約 1,500 多萬元，利息才會超過 27 萬。郵局存簿儲金本金 100 萬元以內的利息依法免稅，不用計入。報稅時可以用<a href="/tools/income-tax/">所得稅試算</a>估算稅額。</p>
    <h3 style="margin:16px 0 8px">2. 二代健保補充保費 2.11%（領息時）</h3>
    <p>單次給付的利息達 2 萬元，銀行會以<b>這次利息的全額</b>扣 2.11%，不是只算超過 2 萬元的部分：</p>
    <div class="tbl"><table>
      <thead><tr><th>單次利息（元）</th><th>補充保費（元）</th></tr></thead>
      <tbody>
${nhiRows}
      </tbody>
    </table></div>
    <p style="margin-top:12px">27 萬元儲蓄投資特別扣除額是所得稅的規定，<b>不代表二代健保也有 27 萬元免扣額度</b>，兩者是不同制度。</p>
    <h3 style="margin:16px 0 8px">3. 扣繳所得稅 10%（領息時）</h3>
    <p>境內居住個人的一般銀行存款利息，原則上每次給付超過 2 萬元時，按給付總額扣繳 10% 所得稅。符合條件、向國稅局申請<a href="https://www.etax.nat.gov.tw/etwmain/tax-info/understanding/tax-q-and-a/national/individual-income-tax/other-and-consolidation/koV3Vg9" rel="noopener">儲蓄免扣證</a>並向銀行登記的人，在登記額度內可以免扣繳。扣繳只是預繳，實際年度稅負仍以綜合所得稅申報結果為準，扣多了會在報稅時退回。</p>
  </section>

  <section>
    <h2>用 Excel 算利息</h2>
    <p>本金在 B1、年利率在 B2（填 1.7%）、月數在 B3，整存整付到期利息：</p>
    ${formula("fvFormula", "=ROUND(FV(B2/12,B3,0,-B1)-B1,0)")}
    <p style="margin-top:12px">零存整付（B1 改填每月存入金額），每月<b>月初</b>存入的到期本利和（最後的 1 代表期初存入）：</p>
    ${formula("fvmFormula", "=ROUND(FV(B2/12,B3,-B1,0,1),0)")}
    <p style="margin-top:12px">每月<b>月底</b>存入，最後一個參數改成 0：</p>
    ${formula("fvmeFormula", "=ROUND(FV(B2/12,B3,-B1,0,0),0)")}
    <p style="margin-top:12px">存本取息每月利息：<code>=ROUND(B1*B2/12,0)</code>。</p>
  </section>

  <section>
    <h2>計算依據與更新紀錄</h2>
    <p>以月利率＝年利率 ÷ 12 計算。整存整付與零存整付按月複利（零存整付可選月初或月底存入），存本取息每月以本金計息。二代健保補充保費費率 2.11%、單次給付達 2 萬元以全額計收，依<a href="https://www.nhi.gov.tw/" rel="noopener">衛福部中央健康保險署</a>規定；儲蓄投資特別扣除額 27 萬元依所得稅法第 17 條；利息扣繳 10% 依各類所得扣繳率標準，儲蓄免扣證依<a href="https://www.etax.nat.gov.tw/etwmain/tax-info/understanding/tax-q-and-a/national/individual-income-tax/other-and-consolidation/koV3Vg9" rel="noopener">財政部稅務入口網</a>說明。</p>
    <div class="tbl"><table>
      <thead><tr><th>更新日期</th><th>內容</th></tr></thead>
      <tbody>
        <tr><td>2026/11/03</td><td>上線：整存整付、存本取息、零存整付；二代健保補充保費與扣繳提醒</td></tr>
        <tr><td>2026/11/04</td><td>零存整付新增月初／月底存入選項與對應 Excel 公式；補充二代健保全額計收對照表、儲蓄免扣證、27 萬元扣除額適用範圍、計息假設與提前解約說明</td></tr>
      </tbody>
    </table></div>
  </section>`,
});

// ---------------- 匯率換算 ----------------
const CUR = [["JPY", "日圓"], ["USD", "美元"], ["KRW", "韓元"], ["EUR", "歐元"], ["CNY", "人民幣"], ["HKD", "港幣"], ["THB", "泰銖"], ["VND", "越南盾"], ["SGD", "新加坡幣"], ["GBP", "英鎊"], ["AUD", "澳幣"], ["CAD", "加幣"], ["NZD", "紐西蘭幣"], ["MYR", "馬來西亞令吉"], ["PHP", "菲律賓披索"], ["IDR", "印尼盾"], ["CHF", "瑞士法郎"]];
// 台灣最常換的 8 種放在「常用幣別」，其他預設收合
const FX_COMMON = ["JPY", "USD", "KRW", "THB", "EUR", "HKD", "CNY", "SGD"];
const fxCurCard = ([c, n]) => `          <label class="fx-cur"><input type="radio" name="cur" value="${c}"${c === "JPY" ? " checked" : ""}><span><b>${n}</b><small>${c}</small></span></label>`;
const fxFaq = [
  ["這裡的匯率和銀行一樣嗎？", "不一樣。預設帶入的是國際市場參考匯率（中間價，每天更新一次），不是任何銀行的牌告。銀行換匯會再加上買賣價差，要精準換算，請把匯率類型改成「銀行現金」或「銀行即期」，填入銀行牌告匯率。"],
  ["銀行的買入、賣出匯率要看哪一個？", "站在銀行的角度看：你拿台幣去買外幣，看銀行的「賣出」匯率；你把外幣換回台幣，看銀行的「買入」匯率。賣出匯率比較高、買入比較低，中間的差價就是換匯成本。"],
  ["現金匯率和即期匯率差在哪？", "現金匯率是換實體鈔票用的，銀行要負擔運鈔、保管成本，價差比較大；即期匯率用在外幣帳戶之間轉帳，價差比較小。只有要拿現金出國時才需要用現金匯率。"],
  ["怎麼比較哪一家銀行換匯比較划算？", "用頁面上的「銀行換匯成本比較」，填入要換的外幣金額和各家銀行的牌告匯率、手續費，就會算出各家需要付多少台幣、哪一家最划算。只比匯率不夠，有些銀行或通路另外收手續費。"],
  ["出國刷卡還是換現金比較划算？", "看你的卡。刷卡用發卡組織的匯率結算，再加上國外交易手續費，常見合計約 1.5%，但不同銀行、發卡組織和卡別可能不同，有海外回饋的卡可以抵銷；換現金則要承擔現金匯率的價差。用頁面上的「刷卡和換現金比較」填入自己的手續費率和回饋，就能算出哪個便宜。"],
  ["在海外網站用台幣結帳，還會收國外交易手續費嗎？", "可能會。國外交易手續費看的是交易的收單機構在不在國外，不只看幣別，有些海外網站即使用新台幣結帳，仍會被視為國外交易而收費，實際以發卡銀行規定為準。"],
  ["DCC 動態貨幣轉換是什麼？", "DCC 是在國外刷卡時，店家直接幫你換成台幣結帳。看起來清楚，但匯率通常比較差，而且仍可能被收國外交易手續費。店家詢問時，選擇用當地貨幣付款通常比較划算。"],
];
const fxPage = page({
  path: "/tools/currency/", crumb: "匯率換算", updated: "2026-11-25",
  title: "匯率換算｜日圓、美元、韓元換台幣多少，銀行換匯、刷卡成本比較",
  h1: "匯率換算<br>日圓、美元、韓元換台幣多少？",
  desc: "匯率換算工具：日圓、美元、韓元、歐元等 17 種外幣與新台幣互換，可選市場參考、銀行現金或即期匯率；比較各家銀行換匯成本、刷卡和換現金哪個划算，並顯示參考匯率實際更新時間。",
  faq: fxFaq, app: "匯率換算",
  disclaimer: "本工具試算結果僅供參考。市場參考匯率不是銀行牌告，實際換匯金額、手續費與刷卡入帳金額，以銀行及發卡機構公告為準。",
  body: `
  <div class="answer">選擇幣別、輸入金額，就會換算成新台幣，也可以反過來算台幣能換多少外幣。預設用<b>市場參考匯率</b>初步估算；到銀行換匯時，買外幣看銀行的<b>「賣出」</b>匯率，換回台幣看<b>「買入」</b>匯率，可以改選「銀行現金」或「銀行即期」填入牌告匯率。</div>

  <section>
    <h2>外幣、台幣換算</h2>
    <div class="note" id="fxStatus" style="border:1px solid var(--rule);border-radius:8px;padding:10px 12px;margin-bottom:12px;line-height:1.7">正在取得參考匯率…</div>
    <form class="tool fx-tool" data-tool="fx" autocomplete="off" novalidate>
      <fieldset>
        <legend>選擇幣別</legend>
        <div class="fx-cur-head">常用幣別</div>
        <div class="fx-cur-grid">
${CUR.filter(([c]) => FX_COMMON.includes(c)).sort((a, b) => FX_COMMON.indexOf(a[0]) - FX_COMMON.indexOf(b[0])).map(fxCurCard).join("\n")}
        </div>
        <div class="fx-cur-head" id="fxMoreHead" hidden>其他幣別</div>
        <div class="fx-cur-grid" id="fxMore" hidden>
${CUR.filter(([c]) => !FX_COMMON.includes(c)).map(fxCurCard).join("\n")}
        </div>
        <button type="button" class="fx-more-btn" id="fxMoreBtn" aria-expanded="false" aria-controls="fxMore">展開全部 ${CUR.length} 種幣別</button>
      </fieldset>
      <fieldset>
        <legend>換算方向</legend>
        <input type="hidden" name="dir" value="to-twd">
        <div class="fx-dir">
          <span class="fx-dir-txt" id="fxDirTxt">日圓 → 新台幣</span>
          <button type="button" class="fx-swap" id="fxSwap"><span aria-hidden="true">⇄ </span>切換方向</button>
        </div>
      </fieldset>
      <div class="fields">
        <label class="field"><span id="fxAmtLabel">金額</span><input name="amount" inputmode="decimal" value="10000"></label>
        <label class="field">匯率類型<select name="kind"><option value="market">市場參考</option><option value="cash">銀行現金（自行輸入）</option><option value="spot">銀行即期（自行輸入）</option></select></label>
        <div class="field fx-rate-field">
          <label class="field"><span id="fxRateLabel">匯率（1 外幣 ＝ ? 新台幣）</span><input name="rate" inputmode="decimal"></label>
          <div class="fx-rate-tools"><button type="button" class="copy" id="fxRateReset" hidden>改回參考匯率</button><span class="note" id="fxKindNote"></span></div>
        </div>
      </div>
      <div class="result fx-result" id="fxOut"></div>
      <p class="sr-only" id="fxLive" aria-live="polite"></p>
    </form>
    <p class="note" style="margin-top:8px">頁面只會向匯率資料來源下載公開匯率，你輸入的金額和銀行匯率只存在你的瀏覽器裡，不會傳出去。</p>
  </section>


  <section>
    <h2>銀行換匯成本比較</h2>
    <p>同樣換 1,000 美元，各家銀行的牌告匯率和手續費都不一樣。填入你查到的匯率，看哪一家最划算（幣別依上方選擇）：</p>
    <form class="tool" data-tool="fxcmp" autocomplete="off" novalidate>
      <div class="fields">
        <label class="field">我要<select name="act"><option value="buy">用台幣買外幣（看銀行賣出）</option><option value="sell">把外幣換回台幣（看銀行買入）</option></select></label>
        <label class="field">外幣金額（<span data-cur>日圓</span>）<input name="amt" inputmode="decimal" placeholder="例如 1000"></label>
      </div>
      <div class="fields">
        <label class="field">銀行名稱<input name="n1" placeholder="銀行 A"></label>
        <label class="field"><span id="fxCmpRateHead">賣出匯率</span><input name="r1" inputmode="decimal" placeholder="例如 32.5"></label>
        <label class="field">手續費（元）<input name="f1" inputmode="decimal" placeholder="0"></label>
      </div>
      <div class="fields">
        <label class="field">銀行名稱<input name="n2" placeholder="銀行 B"></label>
        <label class="field">匯率<input name="r2" inputmode="decimal" placeholder="例如 32.35"></label>
        <label class="field">手續費（元）<input name="f2" inputmode="decimal" placeholder="0"></label>
      </div>
      <div class="fields">
        <label class="field">銀行名稱<input name="n3" placeholder="銀行 C"></label>
        <label class="field">匯率<input name="r3" inputmode="decimal"></label>
        <label class="field">手續費（元）<input name="f3" inputmode="decimal" placeholder="0"></label>
      </div>
      <div class="result" id="fxCmpOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">例如換 1,000 美元現金：銀行 A 現金賣出 32.50 要付 32,500 元，銀行 B 現金賣出 32.35 要付 32,350 元，選銀行 B 省 150 元。數字只是舉例，請填各銀行官網當下的牌告。</p>
  </section>

  <section>
    <h2>刷卡和換現金比較</h2>
    <p>出國刷卡用發卡組織的匯率結算，再加上國外交易手續費；換現金則要付現金匯率的價差。填入你的卡片條件比較看看（幣別依上方選擇）：</p>
    <form class="tool" data-tool="fxcard" autocomplete="off" novalidate>
      <div class="fields">
        <label class="field">消費金額（<span data-cur>日圓</span>）<input name="amt" inputmode="decimal" placeholder="例如 50000"></label>
        <label class="field">刷卡匯率（留空＝市場參考）<input name="crate" inputmode="decimal"></label>
        <label class="field">國外交易手續費（%）<input name="fee" inputmode="decimal" value="1.5"></label>
        <label class="field">海外消費回饋（%）<input name="back" inputmode="decimal" value="0"></label>
        <label class="field">銀行現金賣出匯率<input name="cash" inputmode="decimal" placeholder="填入要比較的現金匯率"></label>
      </div>
      <div class="result" id="fxCardOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>銀行匯率怎麼看？</h2>
    <div class="tbl"><table>
      <thead><tr><th></th><th>銀行買入</th><th>銀行賣出</th></tr></thead>
      <tbody>
        <tr><td>什麼時候用</td><td>你把外幣換回台幣</td><td>你用台幣買外幣</td></tr>
        <tr><td>數字</td><td>比較低</td><td>比較高</td></tr>
        <tr><td>現金</td><td colspan="2">換實體鈔票，價差較大</td></tr>
        <tr><td>即期</td><td colspan="2">外幣帳戶之間轉帳，價差較小</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">例如出國前要換日圓現金，看的是銀行的「現金賣出」匯率；把旅行剩下的日圓換回台幣，看的是「現金買入」匯率。一買一賣之間的價差，就是換匯的成本。</p>
    <p><b>市場參考匯率不等於銀行匯率</b>：本頁自動帶入的是國際市場的中間價，介於銀行買入和賣出之間，只適合初步估算。實際換匯請用銀行牌告。</p>
  </section>

  <section>
    <h2>出國換匯怎麼比較省？</h2>
    <p><b>先比價</b>：各銀行的牌告匯率和手續費不同，可以先在銀行官網查詢，再用上面的比較工具算出差多少。部分銀行的線上結匯、外幣帳戶提供比臨櫃更好的匯率。</p>
    <p><b>刷卡看總成本</b>：國外交易手續費常見合計約 1.5%（包含發卡組織和發卡銀行收取的費用），但不同銀行、發卡組織及卡別可能不同。另外要注意：</p>
    <ul>
      <li>國外交易手續費不一定只限外幣交易，有些海外網站用新台幣結帳，仍可能被視為國外交易而收費。</li>
      <li>店家問要不要用台幣結帳時（DCC 動態貨幣轉換），匯率通常比較差，選當地貨幣付款通常比較划算。</li>
      <li>有海外回饋的卡片可以抵銷手續費，上方工具可以填入自己的費率和回饋比較。</li>
    </ul>
    <p><b>只換需要的量</b>：現金買賣價差大，旅行回來剩太多外幣，換回台幣時又要再付一次價差。</p>
    <p>規劃連假出國，可以先看 <a href="/2027/qingjia/">2027 全年請假攻略</a>，搭配特休排出最長的假期。</p>
  </section>

  <section>
    <h2>用 Excel 或 Google 試算表換算</h2>
    <p>外幣金額在 A2、匯率（1 外幣 ＝ ? 台幣）在 B2，換成台幣：</p>
    ${formula("fxFormula", "=A2*B2")}
    <p style="margin-top:12px">中間計算不要先四捨五入，避免連續換算累積誤差；最後要顯示時再依幣別處理小數：</p>
    <div class="tbl"><table>
      <thead><tr><th>情境</th><th>建議顯示</th><th>公式</th></tr></thead>
      <tbody>
        <tr><td>外幣換台幣</td><td>小數 2 位（付款時通常取整數）</td><td><code>=ROUND(A2*B2,2)</code></td></tr>
        <tr><td>台幣換美元、歐元等</td><td>小數 2 位</td><td><code>=ROUND(A2/B2,2)</code></td></tr>
        <tr><td>台幣換日圓、韓元</td><td>整數</td><td><code>=ROUND(A2/B2,0)</code></td></tr>
        <tr><td>比較匯率差距</td><td>保留更多位數</td><td><code>=A2*B2</code>（不取整）</td></tr>
      </tbody>
    </table></div>
    <p style="margin-top:12px">Google 試算表可以直接抓參考匯率，例如日圓換台幣：</p>
    ${formula("gfFormula", "=A2*GOOGLEFINANCE(\"CURRENCY:JPYTWD\")")}
  </section>

  <section>
    <h2>資料來源與更新紀錄</h2>
    <p>市場參考匯率由 <a href="https://www.exchangerate-api.com" rel="noopener">ExchangeRate-API</a> 提供，每天更新一次，頁面上方會顯示這份資料實際的最後更新時間和下次預計更新時間；資料超過 48 小時沒有更新，或暫時連不上資料來源時，會標示提醒並使用上次成功取得的資料。這不是任何銀行的牌告匯率，實際換匯請以銀行公告為準。頁面標題下方的「更新日期」是本頁內容的更新日期，不是匯率的日期。</p>
    <div class="tbl"><table>
      <thead><tr><th>更新日期</th><th>內容</th></tr></thead>
      <tbody>
        <tr><td>2026/11/03</td><td>上線：17 種外幣與新台幣互換，可自行填入銀行牌告匯率</td></tr>
        <tr><td>2026/11/04</td><td>顯示參考匯率實際更新時間與資料狀態（過期、連線失敗提醒）；新增匯率類型（市場參考、銀行現金、銀行即期）、銀行換匯成本比較、刷卡和換現金比較、複製換算結果；依幣別處理小數位數；補充國外交易手續費與 DCC 說明</td></tr>
        <tr><td>2026/11/25</td><td style="white-space:normal">改版：常用幣別卡片（其他幣別可展開）、一鍵切換換算方向、可直接修改匯率並改回參考匯率、常用面額點選帶入、複製金額</td></tr>
      </tbody>
    </table></div>
  </section>`,
});

// ---------------- 單位換算 ----------------
const U = INS.UNITS, cv = INS.convertUnit, r2 = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString();
const M2 = "平方公尺（m²）";
const pingRows = [10, 15, 20, 25, 30, 35, 40, 50, 60].map(p => `        <tr><td>${p} 坪</td><td class="num">${r2(cv("area", p, "坪", M2))}</td></tr>`).join("\n");
const sqmRows = [30, 50, 66, 80, 100, 120, 150].map(m => `        <tr><td>${m} 平方公尺</td><td class="num">${r2(cv("area", m, M2, "坪"))}</td></tr>`).join("\n");
const landRows = [["1 分", "分（土地）"], ["1 甲", "甲"], ["1 公頃", "公頃（ha）"], ["1 英畝", "英畝（acre）"]].map(([l, u]) => `        <tr><td>${l}</td><td class="num">${r2(cv("area", 1, u, "坪"), 1)}</td><td class="num">${r2(cv("area", 1, u, M2), 1)}</td></tr>`).join("\n");
const jinRows = [0.5, 1, 2, 3, 5, 10].map(j => `        <tr><td>${j} 台斤</td><td class="num">${r2(cv("weight", j, "台斤", "公斤（kg）"), 3)}</td><td class="num">${r2(cv("weight", j, "台斤", "台兩"), 1)}</td></tr>`).join("\n");
const qianRows = [1, 5, 10, 37.5].map(q => `        <tr><td>${q} 台錢</td><td class="num">${r2(cv("weight", q, "台錢", "公克（g）"), 3)}</td><td class="num">${r2(cv("weight", q, "台錢", "台兩"), 3)}</td></tr>`).join("\n");
const lbRows = [1, 2, 5, 10, 50].map(l => `        <tr><td>${l} 磅</td><td class="num">${r2(cv("weight", l, "磅（lb）", "公斤（kg）"), 3)}</td></tr>`).join("\n");
const chiRows = [[1, "台寸"], [1, "台尺"], [3, "台尺"], [6, "台尺"], [10, "台尺"]].map(([n, u]) => `        <tr><td>${n} ${u}</td><td class="num">${r2(cv("length", n, u, "公分（cm）"), 2)}</td></tr>`).join("\n");
const inchRows = [13, 15.6, 24, 27, 32, 43, 55, 65, 75].map(i => `        <tr><td>${i} 吋</td><td class="num">${r2(cv("length", i, "英吋（in）", "公分（cm）"), 1)}</td><td class="num">${r2(i * 2.54 * 16 / Math.sqrt(337), 1)} × ${r2(i * 2.54 * 9 / Math.sqrt(337), 1)}</td></tr>`).join("\n");
const volRows = [["1 公升", "公升（L）"], ["1 杯", "杯（240 ml）"], ["1 大匙", "大匙（湯匙）"], ["1 小匙", "小匙（茶匙）"], ["1 美制加侖", "美制加侖（gal）"], ["1 台斗", "台斗"]].map(([l, u]) => `        <tr><td>${l}</td><td class="num">${r2(cv("volume", 1, u, "cc"), 1)} cc</td></tr>`).join("\n");
const diskRows = [["256 GB", 256, "GB", "GiB"], ["512 GB", 512, "GB", "GiB"], ["1 TB", 1, "TB", "GiB"], ["2 TB", 2, "TB", "GiB"], ["4 TB", 4, "TB", "TiB"]].map(([l, n, a, b]) => `        <tr><td>${l}</td><td class="num">${r2(cv("data", n, a, b), 1)} ${b}</td></tr>`).join("\n");
const qb = (label, v) => `<button type="button" class="copy" data-unit="${v}" style="padding:8px 12px">${label}</button>`;
const unitFaq = [
  ["1 坪等於幾平方公尺？", "1 坪 ＝ 400/121 平方公尺，約 3.3058 平方公尺；1 平方公尺約 0.3025 坪。換算時用「平方公尺 × 0.3025」就能快速得到坪數。"],
  ["1 甲幾坪？1 分地幾坪？", "1 甲 ＝ 2,934 坪，約 9,699.17 平方公尺（0.97 公頃）；1 分 ＝ 1/10 甲 ＝ 293.4 坪，約 969.92 平方公尺。農地買賣常用甲、分，但地政登記使用平方公尺。"],
  ["1 台斤是幾公斤？", "1 台斤 ＝ 600 公克 ＝ 0.6 公斤，1 台斤 ＝ 16 台兩，1 台兩 ＝ 37.5 公克。中國大陸的「斤」是 500 公克，和台斤不同。"],
  ["1 台錢是幾公克？", "1 台錢 ＝ 3.75 公克，10 台錢 ＝ 1 台兩 ＝ 37.5 公克。銀樓買賣黃金常用台錢計價。"],
  ["1 台尺是幾公分？", "1 台尺 ＝ 10/33 公尺，約 30.30 公分；1 台寸 ＝ 1/10 台尺，約 3.03 公分。裝潢、木工、系統櫃常用台尺報價。"],
  ["1 公升是幾 cc？", "1 公升 ＝ 1,000 毫升 ＝ 1,000 cc，cc（立方公分）和毫升是一樣的。料理常用的 1 大匙 ＝ 15 cc、1 小匙 ＝ 5 cc。"],
  ["1 磅是幾公斤？", "1 磅 ＝ 453.59237 公克，約 0.4536 公斤；1 公斤約 2.2046 磅。1 盎司 ＝ 1/16 磅，約 28.35 公克。"],
  ["1 TB 硬碟為什麼電腦只顯示 931 GB？", "硬碟廠商用 1,000 進位，1 TB ＝ 1,000,000,000,000 Byte；Windows 用 1,024 進位計算，卻仍標成 GB，其實是 GiB。1 TB ÷ 1,024³ ≈ 931 GiB，容量沒有變少，只是算法不同。"],
  ["電視 55 吋是多大？", "電視、螢幕的吋數是螢幕可視區域的對角線長度，不包含邊框。1 吋 ＝ 2.54 公分，55 吋約 139.7 公分；16:9 的 55 吋電視，畫面寬約 121.8 公分、高約 68.5 公分，機身還要再加上邊框。"],
  ["攝氏、華氏、克氏怎麼換算？", "°F ＝ °C × 9/5 ＋ 32，°C ＝（°F − 32）× 5/9，K ＝ °C ＋ 273.15。例如體溫 37°C 約 98.6°F，美國天氣預報的 77°F 是 25°C。"],
];
const unitPage = page({
  path: "/tools/unit/", crumb: "單位換算", updated: "2026-11-04",
  title: "單位換算器｜坪數、台斤、台尺、吋、公分、公斤、容量、溫度快速換算",
  h1: "單位換算<br>坪數、台斤、台尺、吋、容量快速換算",
  desc: "免費線上單位換算工具，支援坪數、平方公尺、甲、台斤、台錢、公斤、台尺、吋、公分、cc、公升、溫度與資料容量（GB、GiB）換算。輸入數值即可同時看到所有單位，適合買房、買菜、裝潢與日常生活使用。",
  faq: unitFaq, app: "單位換算器",
  body: `
  <div class="answer"><b>1 坪 ≈ 3.3058 平方公尺</b>（1 平方公尺 ≈ 0.3025 坪）；<b>1 台斤 ＝ 600 公克</b> ＝ 16 台兩；<b>1 台尺 ≈ 30.30 公分</b>；<b>1 吋 ＝ 2.54 公分</b>；<b>1 公升 ＝ 1,000 cc</b>。選擇類別、輸入數值，就會同時換算成所有常用單位。</div>

  <section>
    <h2>單位換算</h2>
    <form class="tool" data-tool="unit" autocomplete="off" novalidate>
      <div class="fields">
        <label class="field">類別<select name="cat">${Object.entries(U).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></label>
        <label class="field">數值<input name="v" inputmode="decimal" value="30"></label>
        <label class="field">從<select name="from"></select></label>
        <label class="field">換成<select name="to"></select></label>
        <label class="field">顯示位數<select name="prec"><option value="auto">自動</option><option value="2">小數點後 2 位</option><option value="4">小數點後 4 位</option><option value="6">小數點後 6 位</option></select></label>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="copy" id="unitSwap" style="padding:8px 12px">⇄ 對調單位</button>
        <button type="button" class="copy" id="unitClear" style="padding:8px 12px">清除數值</button>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center" id="unitHist"></div>
      <div class="result" id="unitOut" aria-live="polite"></div>
    </form>
    <p class="note" style="margin-top:8px">「顯示位數」只影響畫面顯示，計算時一律使用完整精度，不會先四捨五入再換算。</p>
  </section>

  <section>
    <h2>常用換算快速入口</h2>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${qb("30 坪等於幾平方公尺？", `area|坪|${M2}|30`)}
      ${qb("100 平方公尺等於幾坪？", `area|${M2}|坪|100`)}
      ${qb("1 甲等於幾坪？", "area|甲|坪|1")}
      ${qb("1 台斤等於幾公斤？", "weight|台斤|公斤（kg）|1")}
      ${qb("1 台錢等於幾公克？", "weight|台錢|公克（g）|1")}
      ${qb("1 台尺等於幾公分？", "length|台尺|公分（cm）|1")}
      ${qb("55 吋等於幾公分？", "length|英吋（in）|公分（cm）|55")}
      ${qb("1 公升等於幾 cc？", "volume|公升（L）|cc|1")}
      ${qb("1 磅等於幾公斤？", "weight|磅（lb）|公斤（kg）|1")}
      ${qb("1 TB 等於幾 GiB？", "data|TB|GiB|1")}
      ${qb("37°C 等於幾 °F？", "temp|攝氏（°C）|華氏（°F）|37")}
    </div>
  </section>


  <section>
    <h2>坪數換算：1 坪幾平方公尺？</h2>
    <div class="tbl"><table>
      <thead><tr><th>坪</th><th>平方公尺</th></tr></thead>
      <tbody>
${pingRows}
      </tbody>
    </table></div>
    <div class="tbl" style="margin-top:12px"><table>
      <thead><tr><th>平方公尺</th><th>坪</th></tr></thead>
      <tbody>
${sqmRows}
      </tbody>
    </table></div>
    <p style="margin-top:12px">1 坪是邊長 6 台尺的正方形，1 台尺 ＝ 10/33 公尺，所以 1 坪 ＝（60/33）² ＝ 400/121 平方公尺。買房看的權狀坪數包含主建物、附屬建物和公共設施持分，室內實際使用的坪數會比較小。</p>
  </section>

  <section>
    <h2>土地面積：1 甲幾坪？</h2>
    <div class="tbl"><table>
      <thead><tr><th>單位</th><th>坪</th><th>平方公尺</th></tr></thead>
      <tbody>
${landRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">1 甲 ＝ 10 分 ＝ 2,934 坪。農地買賣常用甲、分，地政登記則使用平方公尺。</p>
  </section>

  <section>
    <h2>重量：台斤、台兩、台錢、公斤、磅</h2>
    <div class="tbl"><table>
      <thead><tr><th>台斤</th><th>公斤</th><th>台兩</th></tr></thead>
      <tbody>
${jinRows}
      </tbody>
    </table></div>
    <p style="margin-top:12px">1 台斤 ＝ 16 台兩 ＝ 600 公克，1 台兩 ＝ 10 台錢 ＝ 37.5 公克。中國大陸的「斤」是 500 公克，和台斤不同。</p>
    <h3 style="margin:16px 0 8px">黃金常用的台錢</h3>
    <div class="tbl"><table>
      <thead><tr><th>台錢</th><th>公克</th><th>台兩</th></tr></thead>
      <tbody>
${qianRows}
      </tbody>
    </table></div>
    <h3 style="margin:16px 0 8px">國外商品常用的磅</h3>
    <div class="tbl"><table>
      <thead><tr><th>磅</th><th>公斤</th></tr></thead>
      <tbody>
${lbRows}
      </tbody>
    </table></div>
  </section>

  <section>
    <h2>長度：台尺、台寸、公分</h2>
    <div class="tbl"><table>
      <thead><tr><th>台尺／台寸</th><th>公分</th></tr></thead>
      <tbody>
${chiRows}
      </tbody>
    </table></div>
    <p style="margin-top:12px">1 台尺 ＝ 10 台寸 ＝ 10/33 公尺，約 30.30 公分。裝潢、木工和系統櫃常用台尺報價，例如「衣櫃寬 6 尺」約 181.8 公分。</p>
  </section>

  <section>
    <h2>螢幕吋數換算公分</h2>
    <div class="tbl"><table>
      <thead><tr><th>吋數（對角線）</th><th>公分</th><th>16:9 畫面寬 × 高（公分）</th></tr></thead>
      <tbody>
${inchRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">螢幕吋數是可視畫面的對角線長度，<b>不包含邊框</b>，實際機身會比表中的寬、高再大一些，買電視櫃前請看產品規格的機身尺寸。</p>
  </section>

  <section>
    <h2>容量：公升、cc、大匙、小匙</h2>
    <div class="tbl"><table>
      <thead><tr><th>單位</th><th>cc（毫升）</th></tr></thead>
      <tbody>
${volRows}
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">1 cc ＝ 1 毫升。量杯的「1 杯」各地定義不同，台灣食譜常用 240 毫升，美制量杯約 236.6 毫升；台斗、台升是傳統容量單位，1 台升 ＝ 2401/1331 公升（約 1.804 公升）。</p>
  </section>

  <section>
    <h2>資料容量：GB 和 GiB 差在哪？</h2>
    <div class="tbl"><table>
      <thead><tr><th>十進位（硬碟廠商）</th><th>二進位（作業系統）</th></tr></thead>
      <tbody>
        <tr><td>1 KB ＝ 1,000 Byte</td><td>1 KiB ＝ 1,024 Byte</td></tr>
        <tr><td>1 MB ＝ 1,000 KB</td><td>1 MiB ＝ 1,024 KiB</td></tr>
        <tr><td>1 GB ＝ 1,000 MB</td><td>1 GiB ＝ 1,024 MiB</td></tr>
        <tr><td>1 TB ＝ 1,000 GB</td><td>1 TiB ＝ 1,024 GiB</td></tr>
      </tbody>
    </table></div>
    <div class="tbl" style="margin-top:12px"><table>
      <thead><tr><th>標示容量</th><th>電腦上大約顯示</th></tr></thead>
      <tbody>
${diskRows}
      </tbody>
    </table></div>
    <p style="margin-top:12px">硬碟、隨身碟廠商用 1,000 進位標示容量；Windows 用 1,024 進位計算，卻仍寫成「GB」，所以 1 TB 硬碟在電腦上看起來只有約 931 GB。容量其實沒有變少，只是計算方式不同。</p>
  </section>

  <section>
    <h2>用 Excel 換算單位</h2>
    <p>平方公尺在 A2，換成坪：</p>
    ${formula("pingFormula", "=A2*121/400")}
    <p style="margin-top:12px">台斤在 A2，換成公斤：<code>=A2*0.6</code>；公斤換台斤：<code>=A2/0.6</code>；台錢換公克：<code>=A2*3.75</code>。英制單位可以用 Excel 內建的 CONVERT，例如吋換公分、磅換公斤：</p>
    ${formula("convFormula", "=CONVERT(A2,\"in\",\"cm\")")}
    ${formula("lbFormula", "=CONVERT(A2,\"lbm\",\"kg\")")}
    <p style="margin-top:12px">溫度：攝氏換華氏 <code>=A2*9/5+32</code>，或 <code>=CONVERT(A2,"C","F")</code>；攝氏換克氏 <code>=A2+273.15</code>。資料容量：TB 換 GiB <code>=A2*10^12/1024^3</code>。</p>
    <p class="note">要顯示固定小數位時，在最後一步再加 ROUND，例如 <code>=ROUND(A2*121/400,2)</code>。</p>
  </section>

  <section>
    <h2>換算依據、資料來源與更新紀錄</h2>
    <p>1 坪 ＝ 400/121 平方公尺、1 甲 ＝ 2,934 坪、1 台尺 ＝ 10/33 公尺、1 台斤 ＝ 600 公克、1 台兩 ＝ 37.5 公克、1 台錢 ＝ 3.75 公克；英制單位依國際定義（1 吋 ＝ 2.54 公分、1 磅 ＝ 453.59237 公克、1 美制加侖 ＝ 3.785411784 公升）；資料容量依 IEC 二進位字首（KiB、MiB…）。</p>
    <p><b>法定單位和民間慣用單位</b>：依<a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=J0170001" rel="noopener">度量衡法</a>第 10 條，法定度量衡單位以國際單位制（SI）為準；第 13 條規定交易或證明使用度量衡單位時，應使用法定度量衡單位。台斤、台兩、台錢、坪、甲、台尺等是民間慣用單位，本頁提供換算方便日常參考，正式交易、契約和登記請以公克、平方公尺等法定單位為準。</p>
    <ul>
      <li><a href="https://www.bsmi.gov.tw/" rel="noopener">經濟部標準檢驗局</a>：度量衡及法定計量單位</li>
      <li><a href="https://www.bipm.org/en/measurement-units" rel="noopener">國際度量衡局（BIPM）</a>：國際單位制（SI）</li>
      <li><a href="https://www.nist.gov/pml/special-publication-811" rel="noopener">美國國家標準與技術研究院（NIST）SP 811</a>：英制與 SI 換算係數</li>
    </ul>
    <div class="tbl"><table>
      <thead><tr><th>更新日期</th><th>內容</th></tr></thead>
      <tbody>
        <tr><td>2026/11/03</td><td>上線：面積、重量、長度、容量、溫度換算</td></tr>
        <tr><td>2026/11/04</td><td>新增台寸、公噸、英畝、cc、台升、台斗、大匙、小匙、克氏溫度與資料容量（KB／KiB 等）；換算結果顯示算式並同時列出所有單位；新增顯示位數、清除、複製、最近換算紀錄與常用換算入口；補充土地、台錢、台尺、容量、資料容量對照表、螢幕不含邊框說明、法定單位說明與官方資料來源</td></tr>
      </tbody>
    </table></div>
  </section>`,
});

// ---------------- 農曆國曆轉換 ----------------
const LY = 2027;   // 對照表預設年份（頁面上可切換前後一年）
const lmd = d => `${d.getMonth() + 1}/${d.getDate()}`;
const lymd = d => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
const WK = "日一二三四五六";
const lwk = d => `${lmd(d)}（${WK[d.getDay()]}）`;
const lunarTable = y => DC.lunarMonths(y).map(m => {
  const end = new Date(m.start); end.setDate(end.getDate() + m.len - 1);
  const mid = new Date(m.start); mid.setDate(mid.getDate() + 14);
  return `        <tr><td>${DC.lunarMonthName(m.month, m.leap)}</td><td class="num">${m.start.getFullYear() !== y ? m.start.getFullYear() + "/" : ""}${lwk(m.start)}</td><td class="num">${mid.getFullYear() !== y ? mid.getFullYear() + "/" : ""}${lwk(mid)}</td><td class="num">${end.getFullYear() !== y ? end.getFullYear() + "/" : ""}${lmd(end)}</td><td>${m.len === 30 ? "大月 30 天" : "小月 29 天"}</td></tr>`;
}).join("\n");
// 傳統節日：[名稱, 農曆月, 日]；除夕是十二月最後一天，另外算
const FEST = [["春節", 1, 1], ["元宵", 1, 15], ["端午", 5, 5], ["七夕", 7, 7], ["中元", 7, 15], ["中秋", 8, 15], ["重陽", 9, 9]];
const eveOf = y => { const sf = DC.springFestival(y + 1); return new Date(sf.getFullYear(), sf.getMonth(), sf.getDate() - 1); };
const festRows = [2026, 2027, 2028, 2029, 2030].map(y => `        <tr><td class="num">${y}（${y - 1911}）</td>${FEST.map(([, m, d]) => `<td class="num">${lwk(DC.fromLunar(y, m, false, d))}</td>`).join("")}<td class="num">${eveOf(y).getFullYear()}/${lwk(eveOf(y))}</td></tr>`).join("\n");
// 端午、中秋和行事曆（TW_HOL）對得上，避免兩邊資料不一致
for (const [k, name] of Object.entries(DC.TW_HOL)) {
  const r = DC.toLunar(new Date(k + "T00:00"));
  const want = { "端午節": [5, 5], "中秋節": [8, 15], "春節 初一": [1, 1] }[name];
  if (want && !(r.month === want[0] && r.day === want[1] && !r.leap)) throw new Error(`${k} ${name} 換成農曆是 ${r.label}`);
}
const leapRows = [];
for (let y = 2001; y <= 2050; y++) {
  const m = DC.lunarMonths(y).find(x => x.leap); if (!m) continue;
  const end = new Date(m.start); end.setDate(end.getDate() + m.len - 1);
  leapRows.push(`        <tr><td class="num">${y}（${y - 1911}）</td><td>${DC.lunarMonthName(m.month, true)}</td><td class="num">${lymd(m.start)}～${lmd(end)}</td><td>${m.len} 天</td></tr>`);
}
const lyLeap = DC.leapMonthOf(LY), nextLeapY = (() => { let y = LY; while (!DC.leapMonthOf(y)) y++; return y; })();
const lyEve = eveOf(LY - 1), mz = DC.fromLunar(LY, 8, false, 15), dw = DC.fromLunar(LY, 5, false, 5);
// 範例：農曆八月三十，在小月的年份沒有三十
const smallAug = (() => { for (let y = LY; ; y++) { const m = DC.lunarMonths(y).find(x => x.month === 8 && !x.leap); if (m.len === 29) return y; } })();
const lunarFaq = [
  ["農曆生日怎麼換算成國曆？", `用上面的「農曆生日每年是哪天」輸入農曆的月和日，就會列出今年起 10 年的國曆日期。農曆一年大約比國曆少 11 天，又每 2～3 年多一個閏月，所以同一個農曆生日，每年的國曆日期都不一樣，前後可以差到將近一個月。`],
  ["農曆生日是三十，但今年那個月只有 29 天怎麼辦？", `農曆的月有大月 30 天、小月 29 天，小月沒有三十。例如 ${smallAug} 年農曆八月是小月，八月三十生日的人那年沒有三十，一般就在當月最後一天（廿九）過，也有人在隔天九月初一過，依家裡習慣。本頁遇到這種情況會改列廿九，並標出來。`],
  ["閏月出生的人，生日怎麼過？", `閏月是在某個月後面多加的一個月，名稱和前一個月相同，例如 2025 年有閏六月。閏月出生的人，大多數年份沒有閏月，一般就在同名的月份（例如六月）過生日；遇到又有同一個閏月的年份，有人選閏月那天過，依家裡習慣。本頁的農曆生日表以同名的月份列出。`],
  [`${LY} 年有閏月嗎？`, lyLeap ? `${LY} 年（農曆${DC.ganzhi(LY)}年）有閏${DC.lunarMonthName(lyLeap, false)}。` : `沒有。${LY} 年（農曆${DC.ganzhi(LY)}年）從 ${LY} 年 ${lmd(DC.springFestival(LY))} 春節到 ${LY + 1} 年 ${lmd(eveOf(LY))} 除夕共 12 個月。下一次閏月是 ${nextLeapY} 年的閏${DC.lunarMonthName(DC.leapMonthOf(nextLeapY), false)}。`],
  ["什麼是大月、小月？為什麼每年不一樣？", "農曆的每個月從新月（朔）那天開始，兩次新月平均相隔約 29.53 天，所以一個月有時 30 天（大月）、有時 29 天（小月）。哪個月大、哪個月小是依每年實際的天文時刻決定的，沒有固定規則，同一個月今年是大月，明年可能是小月。"],
  ["閏月是怎麼來的？", "12 個農曆月大約 354 天，比一年的季節（約 365.24 天）少 11 天左右。為了讓農曆月份不要和季節脫節，大約每 19 年要加 7 個閏月。加在哪裡由節氣決定：一個月裡如果沒有「中氣」（雨水、春分、穀雨等 12 個節氣），那個月就是閏月。"],
  ["為什麼有些地方查到的農曆日期差一天？", "新月的時刻剛好接近午夜時，用不同的時區或不同精確度的算法，初一就可能落在前一天或後一天。台灣、香港、中國大陸都用東八區（UTC+8）計算，結果相同；本頁 1901～2100 年的每一天都和香港天文台的對照表比對過。有些手機或程式內建的農曆用的算法不同，像 2027 年春節就可能顯示成 2/7，實際是 2/6。"],
];
const lunarPage = page({
  path: "/tools/lunar/", crumb: "農曆國曆轉換",
  title: `農曆國曆轉換｜農曆生日查詢、${LY} 農曆對照表（1900～2100）`,
  h1: "農曆國曆轉換<br>農曆生日今年是幾月幾號",
  desc: `國曆查農曆、農曆查國曆，支援閏月與大小月；輸入農曆生日，一次列出未來 10 年的國曆日期。附 ${LY} 年農曆每月初一對照表、春節端午中秋等傳統節日日期與近年閏月一覽，1900～2100 年資料已和香港天文台逐日比對。`,
  faq: lunarFaq, app: "農曆國曆轉換", updated: "2026-12-20",
  body: `
  <div class="answer">${LY} 年（民國 ${LY - 1911} 年）是農曆<b>${DC.ganzhi(LY)}年、屬${DC.zodiac(LY)}</b>，正月初一（春節）是國曆 <b>${lwk(DC.springFestival(LY))}</b>，除夕是 ${LY + 1} 年 ${lwk(eveOf(LY))}。${LY} 年${lyLeap ? `有閏${DC.lunarMonthName(lyLeap, false)}` : `<b>沒有閏月</b>，下一次閏月是 ${nextLeapY} 年閏${DC.lunarMonthName(DC.leapMonthOf(nextLeapY), false)}`}。端午節（五月初五）是 ${lwk(dw)}，中秋節（八月十五）是 ${lwk(mz)}。下面可以查任何一天的農曆，或把農曆生日換成每年的國曆日期。</div>

  <section>
    <h2>國曆查農曆</h2>
    ${scen("solar2lunar", [["今天", { d: "@today" }], [`${LY} 春節`, { d: DC.key(DC.springFestival(LY)) }], [`${LY} 中秋`, { d: DC.key(mz) }], ["2025 閏六月", { d: "2025-07-25" }]])}
    <form class="tool" data-tool="solar2lunar" autocomplete="off">
      <fieldset>
        <legend>選國曆日期，查農曆幾月幾日</legend>
        <div class="fields">
          <label class="field">國曆日期<input type="date" name="d" min="1900-01-31" max="2100-12-31" required></label>
        </div>
        <p class="note" style="margin:8px 0 0">可以查 1900/1/31（1900 年正月初一）到 2100/12/31。</p>
      </fieldset>
      <div class="result" id="slOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>農曆查國曆</h2>
    ${scen("lunar2solar", [[`${LY} 端午（五月初五）`, { cal: "ad", y: LY, m: 5, leap: false, dd: 5 }], [`${LY} 中秋（八月十五）`, { cal: "ad", y: LY, m: 8, leap: false, dd: 15 }], [`${LY} 元宵（正月十五）`, { cal: "ad", y: LY, m: 1, leap: false, dd: 15 }], ["2025 閏六月初一", { cal: "ad", y: 2025, m: 6, leap: true, dd: 1 }]])}
    <form class="tool" data-tool="lunar2solar" autocomplete="off">
      <fieldset>
        <legend>輸入農曆年、月、日</legend>
        <div class="fields">
          <label class="field">年制<select name="cal"><option value="roc">民國</option><option value="ad">西元</option></select></label>
          ${field("y", "農曆年", `value="${LY - 1911}"`)}
          <label class="field">月<select name="m">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${i === 7 ? " selected" : ""}>${DC.lunarMonthName(i + 1, false)}</option>`).join("")}</select></label>
          <label class="field">日<select name="dd">${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}"${i === 14 ? " selected" : ""}>${DC.lunarDayName(i + 1)}</option>`).join("")}</select></label>
          <label class="check"><input type="checkbox" name="leap">閏月</label>
        </div>
        <p class="note" style="margin:8px 0 0">農曆年以正月初一所在的年份計算：例如民國 ${LY - 1911} 年（${LY} 年）十二月的日子，國曆已經是 ${LY + 1} 年 1～2 月。</p>
      </fieldset>
      <div class="result" id="lsOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2 id="birthday">農曆生日每年是哪天</h2>
    ${scen("lunarbday", [["農曆正月初一", { m: 1, dd: 1 }], ["農曆八月十五", { m: 8, dd: 15 }], ["農曆十二月三十", { m: 12, dd: 30 }], ["農曆八月三十", { m: 8, dd: 30 }]])}
    <form class="tool" data-tool="lunarbday" autocomplete="off">
      <fieldset>
        <legend>輸入農曆生日，列出未來 10 年的國曆日期</legend>
        <div class="fields">
          <label class="field">農曆月<select name="m">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}"${i === 4 ? " selected" : ""}>${DC.lunarMonthName(i + 1, false)}</option>`).join("")}</select></label>
          <label class="field">日<select name="dd">${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}"${i === 9 ? " selected" : ""}>${DC.lunarDayName(i + 1)}</option>`).join("")}</select></label>
        </div>
        <p class="note" style="margin:8px 0 0">閏月出生的人，請選同名的月份（例如閏六月選六月）。</p>
      </fieldset>
      <div class="result" id="lbOut" aria-live="polite"></div>
    </form>
    ${guide("農曆日期是跟著月亮走的：每個月從新月那天開始算初一，十五前後是滿月。農曆一年比國曆少 11 天左右，所以同一個農曆日期，每年的國曆日期會往前移，每隔 2～3 年遇到閏月再往後跳回來。",
      ["農曆十二月的日子，國曆通常已經是下一年的 1、2 月，查的時候年份要選「正月初一所在的那一年」。", "小月沒有三十：農曆生日或忌日是三十的人，遇到小月一般在廿九過。", "除夕不一定是十二月三十，十二月是小月的年份，除夕是十二月廿九（例如 2026 年除夕是 2/16，那天是廿九）。", "閏月和前一個月同名，例如閏六月跟在六月後面；節日（端午、中秋等）都在不閏的那個月過。"],
      [["/tools/roc-year/", "民國西元換算", "幾年次、足歲虛歲、生肖以春節分界"], ["/2027/festivals/", `${LY} 傳統節日與 24 節氣`, "春節、元宵、端午、中秋與立春等節氣"], ["/tools/date/", "日期計算機", "距離中秋、過年還有幾天"]])}
  </section>

  <section>
    <h2>農曆每月初一對照表</h2>
    <p>每個農曆月的初一、十五是國曆哪天，以及這個月是大月還是小月。初一、十五也是很多人拜拜的日子。</p>
    <div class="seg" role="group" aria-label="選擇農曆年" id="lmSeg">${[LY - 1, LY, LY + 1].map(y => `<button type="button" data-ly="${y}" aria-pressed="${y === LY}">${y}（${DC.ganzhi(y)}${DC.zodiac(y)}年）</button>`).join("")}</div>
${[LY - 1, LY, LY + 1].map(y => `    <div class="tbl lm-year" data-ly="${y}" style="margin-top:12px"${y === LY ? "" : " hidden"}><table>
      <caption style="caption-side:top;text-align:left;font-weight:700;padding:0 0 6px">${y} 年（民國 ${y - 1911} 年）農曆${DC.ganzhi(y)}年${DC.leapMonthOf(y) ? `，有閏${DC.lunarMonthName(DC.leapMonthOf(y), false)}` : "，沒有閏月"}</caption>
      <thead><tr><th>農曆月</th><th>初一（國曆）</th><th>十五</th><th>月底</th><th>大小月</th></tr></thead>
      <tbody>
${lunarTable(y)}
      </tbody>
    </table></div>`).join("\n")}
  </section>

  <section>
    <h2>傳統節日國曆日期（2026～2030）</h2>
    <p>傳統節日都是農曆固定日期，換成國曆每年不同。括號是民國年；除夕是農曆十二月的最後一天，國曆在下一年。國定假日的放假與補假請看<a href="/2027/festivals/">${LY} 傳統節日與節氣</a>和各節日攻略。</p>
    <div class="tbl"><table>
      <thead><tr><th>年（民國）</th><th>春節<br><small>正月初一</small></th><th>元宵<br><small>正月十五</small></th><th>端午<br><small>五月初五</small></th><th>七夕<br><small>七月初七</small></th><th>中元<br><small>七月十五</small></th><th>中秋<br><small>八月十五</small></th><th>重陽<br><small>九月初九</small></th><th>除夕<br><small>十二月最後一天</small></th></tr></thead>
      <tbody>
${festRows}
      </tbody>
    </table></div>
  </section>

  <section>
    <h2>近年閏月一覽（2001～2050）</h2>
    <p>大約每 19 年有 7 個閏月，平均 2～3 年一次。閏月跟在同名的月份後面，例如閏六月在六月之後。</p>
    <div class="tbl"><table>
      <thead><tr><th>年（民國）</th><th>閏月</th><th>國曆期間</th><th>天數</th></tr></thead>
      <tbody>
${leapRows.join("\n")}
      </tbody>
    </table></div>
  </section>

  <section>
    <h2>農曆月份的別名</h2>
    <div class="tbl"><table>
      <thead><tr><th>農曆月</th><th>常見別名</th><th>農曆月</th><th>常見別名</th></tr></thead>
      <tbody>
        <tr><td>正月（一月）</td><td>元月、端月</td><td>七月</td><td>鬼月、巧月</td></tr>
        <tr><td>二月</td><td>花月</td><td>八月</td><td>桂月</td></tr>
        <tr><td>三月</td><td>桃月</td><td>九月</td><td>菊月</td></tr>
        <tr><td>四月</td><td>梅月</td><td>十月</td><td>陽月</td></tr>
        <tr><td>五月</td><td>榴月、蒲月</td><td>十一月</td><td>冬月</td></tr>
        <tr><td>六月</td><td>荔月</td><td>十二月</td><td>臘月</td></tr>
      </tbody>
    </table></div>
    <p class="note" style="margin-top:8px">日期的叫法：一到十日是「初一」到「初十」，二十一到二十九日是「廿一」到「廿九」，三十日寫「三十」。</p>
  </section>

  <section>
    <h2>計算依據與資料來源</h2>
    <ul>
      <li>農曆規則：每個月從朔（新月）所在的那天開始；含冬至的月是十一月；兩個冬至之間有 13 個月時，第一個沒有中氣的月是閏月。一律以東八區（UTC+8）計算，1929 年以前用北京地方平時。</li>
      <li>朔和節氣的時刻：依 Meeus《Astronomical Algorithms》天文算法計算，涵蓋 1900～2100 年。</li>
      <li>驗證：1901～2100 年共 73,000 多天，每一天都和香港天文台「公曆與農曆日期對照表」（例如 <a href="https://www.hko.gov.hk/tc/gts/time/calendar/text/files/T${LY}c.txt" rel="nofollow">${LY} 年</a>）比對，全部一致；國曆換農曆再換回來也都回到同一天。其中 1906、1917、1922 年早年曆書的算法和現代不同（1906 年四月初一、1917 年閏二月、1922 年閏五月），本頁照官方表。</li>
      <li>月份別名是民間常見說法，各地不完全相同。</li>
      <li>所有計算都在你的瀏覽器裡完成，輸入的日期不會傳到本站。</li>
    </ul>
    <div class="tbl"><table>
      <thead><tr><th>日期</th><th>更新內容</th></tr></thead>
      <tbody>
        <tr><td>2026/12/20</td><td>上線：國曆查農曆、農曆查國曆（含閏月）、農曆生日未來 10 年、${LY - 1}～${LY + 1} 年每月初一對照表、2026～2030 傳統節日、2001～2050 閏月一覽</td></tr>
      </tbody>
    </table></div>
  </section>`,
});

// ---------------- 分帳計算機（聚餐、旅遊）----------------
{
  const C = require_("../assets/tools/calc.js");
  const ex = C.splitEven({ total: 2680, svc: 10, people: 4 });
  const exB = C.splitEven({ total: 6000, svc: 10, people: 6, free: 1 });
  if (ex.each !== 737 || exB.each !== 1320) throw new Error("分帳範例數字和頁面文字不符");
}
const splitFaq = [
  ["聚餐的服務費 10% 要怎麼分？", "均分時把服務費加進總額再除以人數，例如 2,680 元加 10% 服務費是 2,948 元，4 個人每人 737 元。各點各的時候，服務費依每個人的消費金額比例分攤，點得多的人服務費也付得多。"],
  ["壽星免費，其他人要付多少？", "把整筆帳（含服務費）除以「人數 − 壽星人數」。例如 6 個人吃 6,000 元加 10% 服務費共 6,600 元，壽星 1 位不用付，其他 5 人每人 1,320 元。"],
  ["除不盡的零頭怎麼辦？", "選「剛好湊齊」時，總額除不盡的零頭由前面幾個人各多付 1 元，收到的錢剛好等於帳單。選「每人湊整到 10／50／100 元」時，每人無條件進位，多收的錢可以給結帳的人當找零，或留作下次聚餐的公基金。"],
  ["出國旅遊大家輪流付錢，最後怎麼結算？", "把每一筆花費記下金額、誰付的、哪些人要分攤，本工具會算出每個人總共多付或少付多少，再列出誰該轉給誰多少錢。不用一筆一筆還，轉帳次數最多是「人數 − 1」筆。"],
  ["有人沒參加某個行程，費用怎麼算？", "在那筆花費的「分攤」取消勾選沒參加的人，那筆錢就只由有參加的人平分。例如只有兩個人去的門票，只勾那兩個人。"],
  ["小孩、不喝酒的人可以少付嗎？", "旅遊分帳可以把成員設成「半份」，小孩就只分攤一半；家長帶小孩可以合成一位設 1.5 份，一家兩口當一組設 2 份，轉帳時由家長一起付。聚餐有人不喝酒，可以用「各點各的」，把酒錢記在喝酒的人名下。"],
  ["日圓、韓元等外幣花費怎麼記？", "先選外幣並填匯率（1 外幣等於多少台幣），每筆花費再選台幣或外幣，結算一律換成台幣。刷卡的花費，用信用卡帳單上的台幣金額直接記成台幣最準，因為已含匯差和海外交易手續費。"],
  ["輸入的資料會被上傳嗎？", "不會。所有計算都在你的瀏覽器裡完成；旅遊明細只存在這台裝置的瀏覽器，方便旅途中隔天繼續記，換手機或換瀏覽器看不到。按「清空重來」就會刪除。"],
];
const splitPage = page({
  path: "/tools/split-bill/", crumb: "分帳計算機",
  title: "分帳計算機｜聚餐均分、服務費、壽星免付、旅遊代墊誰該付誰",
  h1: "分帳計算機<br>聚餐均分、旅遊代墊一次算清",
  desc: "聚餐分帳含服務費 10%、壽星免付、每人湊整到 10 元，也能各點各的加共享菜；出國旅遊輪流代墊，記下每筆誰付、誰分攤，自動算出誰該轉給誰多少錢，支援日圓等外幣與小孩半份，結果可複製貼到 LINE。",
  faq: splitFaq, app: "分帳計算機", updated: "2026-12-20",
  body: `
  <div class="answer">聚餐均分：<b>每人＝消費金額 ×（1＋服務費）÷ 要付錢的人數</b>。例如 4 個人吃火鍋 2,680 元、加 10% 服務費共 2,948 元，每人 <b>737 元</b>；壽星免費的話，除以「人數 − 壽星」。出國旅遊大家輪流付錢，用下面的旅遊分帳把每筆記下來，最後會列出<b>誰該轉給誰多少錢</b>，轉帳最多只要「人數 − 1」筆。</div>

  <section>
    <h2>聚餐分帳計算機</h2>
    <p>大家一起吃飯、唱歌、團購，輸入帳單金額就知道每人要付多少。有人點得特別多，就切到「各點各的」。</p>
    ${scen("splitmeal", [["4 人火鍋 2,680＋10%", { total: 2680, svc: 10, people: 4, free: 0, discount: 0, round: "exact" }, 'button[data-mode="even"]'], ["6 人慶生，壽星免費", { total: 6000, svc: 10, people: 6, free: 1, discount: 0, round: "exact" }, 'button[data-mode="even"]'], ["8 人聚餐，每人湊整到 100", { total: 5000, svc: 10, people: 8, free: 0, discount: 0, round: "100" }, 'button[data-mode="even"]'], ["12 人尾牙，折價券 500", { total: 15800, svc: 10, people: 12, free: 0, discount: 500, round: "10" }, 'button[data-mode="even"]']])}
    <form class="tool" data-tool="splitmeal" autocomplete="off">
      <fieldset>
        <legend>這一餐怎麼分？</legend>
        <div class="seg" role="group" aria-label="分帳方式"><button type="button" data-mode="even" aria-pressed="true">大家均分</button><button type="button" data-mode="items" aria-pressed="false">各點各的＋共享菜</button></div>
        <input type="hidden" name="mode" value="even">
        <div class="fields" data-show="even">
          ${field("total", "消費金額（元）", 'value="2680"')}
          ${field("people", "總人數", 'value="4"')}
          ${field("free", "壽星（免付）人數", 'value="0"')}
          <label class="field">尾數<select name="round"><option value="exact">剛好湊齊</option><option value="1">每人進位到 1 元</option><option value="10">每人湊整到 10 元</option><option value="50">每人湊整到 50 元</option><option value="100">每人湊整到 100 元</option></select></label>
        </div>
        <div data-show="items" hidden>
          <div class="sm-rows" id="smRows"></div>
          <p style="margin:8px 0 0"><button type="button" class="copy" data-sm="add">＋ 新增一個人</button></p>
          <div class="fields" style="margin-top:10px">${field("shared", "共享菜、白飯、鍋底（大家平分，元）", 'value="600"')}</div>
        </div>
        <div class="fields">
          <label class="field">服務費（%）<input name="svc" inputmode="decimal" value="10"></label>
          ${field("discount", "折價券、優惠折抵（元）", 'value="0"')}
        </div>
      </fieldset>
      <div class="result" id="smOut" aria-live="polite"></div>
    </form>
    ${guide("均分是把整張帳單（含服務費、扣掉折抵）平均分給要付錢的人；各點各的則是每人付自己點的，加上共享菜的平均分，服務費和折抵再依金額比例攤，所以點得多的人服務費也多。",
      ["服務費一般是按折扣前的消費金額收，折價券是在服務費算好後才扣；店家算法不同時，直接填帳單上的「應付總額」、服務費填 0 最準。", "壽星免費時，壽星那份是其他人平分，記得把壽星算進總人數。", "湊整到 10 元以上，每人會多付一點；多收的錢先講好給誰（結帳的人或公基金），比較不會尷尬。"],
      [["/tools/currency/", "匯率換算", "出國聚餐用日圓、韓元結帳，先換成台幣"], ["/2027/qingjia/", "2027 全年請假攻略", "揪團出遊前，先排好連假怎麼請"]])}

    <h2>旅遊分帳：誰該付誰多少</h2>
    <p>出國或國內旅遊大家輪流付錢時，把每筆花費記下來：多少錢、誰付的、哪些人要分攤。最後會算出每個人多付或少付多少，並列出最少的轉帳方式。明細會存在這台裝置，旅途中隔天打開還在。</p>
    <form class="tool st-trip" data-tool="splittrip" autocomplete="off">
      <fieldset>
        <legend>1. 一起出遊的人</legend>
        <div class="st-mems" id="stMem"></div>
        <p style="margin:0"><button type="button" class="copy" data-st="addm">＋ 新增成員</button></p>
        <p class="note" style="margin:0">份數：小孩可以設「半份」，帶一個小孩的家長設「1.5 份」，一家兩口當一組設「2 份」。</p>
      </fieldset>
      <fieldset>
        <legend>2. 有外幣花費嗎？（選填）</legend>
        <div class="fields">
          <label class="field">外幣<select name="cur"><option value="">沒有，全部台幣</option><option value="JPY">日圓 JPY</option><option value="KRW">韓元 KRW</option><option value="USD">美元 USD</option><option value="EUR">歐元 EUR</option><option value="THB">泰銖 THB</option><option value="HKD">港幣 HKD</option><option value="CNY">人民幣 CNY</option><option value="SGD">新加坡幣 SGD</option><option value="VND">越南盾 VND</option><option value="GBP">英鎊 GBP</option><option value="AUD">澳幣 AUD</option></select></label>
          <label class="field" id="stRateF" hidden>匯率（1 外幣＝多少台幣）<input name="rate" inputmode="decimal" placeholder="例如 0.21"></label>
        </div>
        <p class="note" id="stRateNote" style="margin:0" hidden>匯率填你換錢或刷卡時的實際匯率，不知道可以先看<a href="/tools/currency/">匯率換算</a>的參考匯率。</p>
      </fieldset>
      <fieldset>
        <legend>3. 花費明細</legend>
        <div class="st-exps" id="stExp"></div>
        <p class="st-acts" style="margin:0"><button type="button" class="copy" data-st="adde">＋ 新增一筆花費</button><button type="button" class="copy" data-st="demo">載入範例（東京 3 組 5 天）</button><button type="button" class="copy" data-st="reset">清空重來</button></p>
      </fieldset>
      <div class="result" id="stOut" aria-live="polite"></div>
    </form>
    ${guide("「已付」是這個人實際掏錢付的總額，「應分攤」是他該負擔的份；已付比應分攤多的人等著收錢，少的人要付錢。轉帳清單是讓欠最多的人先付給被欠最多的人，所以不用照每筆花費一筆一筆還。",
      ["每筆都要記「誰付的」，現金和刷卡都算；公基金付的錢，可以新增一位叫「公基金」的成員、份數不用分攤（不勾他）。", "刷卡的花費，用帳單上的台幣金額記成台幣最準，已經含匯差和海外交易手續費。", "沒參加的行程要取消勾選，不然那個人會被算進去。", "結算金額四捨五入到元，總和一定對得起來；換手機前先按「複製結算結果」傳到群組。"],
      [["/tools/currency/", "匯率換算", "查日圓、韓元參考匯率，算刷卡手續費"], ["/2027/qingjia/", "2027 全年請假攻略", "9 個連假怎麼請，出國天數最划算"]])}
  </section>

  <section>
    <h2>分帳方式怎麼選？</h2>
    <div class="tbl"><table>
      <thead><tr><th>方式</th><th>怎麼算</th><th>適合</th></tr></thead>
      <tbody>
        <tr><td>大家均分（AA）</td><td>總額 ÷ 人數</td><td>合菜、火鍋、桌菜，大家點的差不多</td></tr>
        <tr><td>壽星免費</td><td>總額 ÷（人數 − 壽星）</td><td>慶生聚餐</td></tr>
        <tr><td>各點各的＋共享菜</td><td>自己點的 ＋ 共享菜 ÷ 人數，服務費依比例</td><td>套餐、個人飲料酒水差很多</td></tr>
        <tr><td>依份數分攤</td><td>總額 × 自己的份數 ÷ 全部份數</td><td>家庭出遊（小孩半份）、情侶一組</td></tr>
        <tr><td>輪流代墊再結算</td><td>每人已付 − 應分攤，再互相轉帳</td><td>多天旅遊，大家輪流付住宿、交通、餐費</td></tr>
      </tbody>
    </table></div>
  </section>

  <section>
    <h2>出國旅遊記帳，這樣做最不容易吵架</h2>
    <ul>
      <li><b>出發前先講好：</b>哪些費用大家分（住宿、交通、共同餐費），哪些各付各的（購物、伴手禮、自己加點的酒）。</li>
      <li><b>每筆當天記：</b>付完錢馬上記金額和誰付的，收據拍照。隔幾天才回想，最容易漏掉小額的計程車、便利商店。</li>
      <li><b>外幣用實際匯率：</b>付現就用換錢時的匯率；刷卡的等帳單出來，用台幣金額記，海外刷卡通常還有約 1.5% 的國外交易服務費。</li>
      <li><b>機票、住宿先付的人也要記：</b>出發前就付掉的訂金、機票，最容易在結算時忘記。</li>
      <li><b>回國一週內結清：</b>把結算結果複製貼到群組，大家照清單轉帳，拖越久越難算。</li>
    </ul>
  </section>

  <section>
    <h2>用 Excel 算分帳</h2>
    <p>聚餐均分：A1 填消費金額、B1 填服務費（例如 10%）、C1 填人數，每人無條件進位到元：</p>
    ${formula("fxSplit1", "=ROUNDUP(A1*(1+B1)/C1,0)")}
    <p>每人湊整到 10 元，把最後的 0 換成 -1；湊整到 100 元用 -2：</p>
    ${formula("fxSplit2", "=ROUNDUP(A1*(1+B1)/C1,-1)")}
    <p>旅遊記帳：A 欄項目、B 欄台幣金額、C 欄付款人，D～G 欄每人一欄（有分攤填 1），H 欄 <code>=SUM(D2:G2)</code> 是分攤人數。第一個人（名字在 D1）的已付和應分攤：</p>
    ${formula("fxSplit3", "=SUMIF($C$2:$C$100,D$1,$B$2:$B$100)")}
    ${formula("fxSplit4", "=SUMPRODUCT($B$2:$B$100,D$2:D$100/($H$2:$H$100+($H$2:$H$100=0)))")}
    <p class="note">已付減應分攤就是差額：正數等著收錢，負數要付錢。第二條公式的 <code>+($H$2:$H$100=0)</code> 是避免空白列除以 0。</p>
  </section>

  <section>
    <h2>計算依據與更新紀錄</h2>
    <ul>
      <li>服務費＝消費金額 × 服務費 %，四捨五入到元；折抵在服務費之後扣除。</li>
      <li>除不盡的零頭用最大餘數法分配：每人先取整數，剩下的 1 元依小數大小（相同時依順序）分給前面的人，總和剛好等於帳單。</li>
      <li>旅遊結算：每筆花費換成台幣後，依分攤成員的份數比例分配；每人已付、應分攤都四捨五入到元並保證總和一致，再由欠最多的人先付給被欠最多的人，轉帳筆數最多為「人數 − 1」。</li>
      <li>匯率由你自行輸入，本頁不提供即時匯率；結果僅供朋友間分帳參考。</li>
      <li>所有計算都在你的瀏覽器裡完成，旅遊明細只存在這台裝置的瀏覽器（localStorage），不會傳到本站。</li>
    </ul>
    <div class="tbl"><table>
      <thead><tr><th>日期</th><th>更新內容</th></tr></thead>
      <tbody>
        <tr><td>2026/12/20</td><td>上線：聚餐均分（服務費、壽星免付、湊整）、各點各的＋共享菜、旅遊多人代墊結算（外幣、半份、轉帳清單）</td></tr>
      </tbody>
    </table></div>
  </section>`,
});

const out = { ...lifePages({ page, scen, guide, field, formula }), ...dailyPages({ page }), "tools/split-bill/index.html": splitPage, "tools/year-end-bonus/index.html": bonusPage, "tools/loan/index.html": loanPage, "tools/interest/index.html": depositPage, "tools/currency/index.html": fxPage, "tools/unit/index.html": unitPage, "tools/labor-insurance-pension/index.html": laborInsPensionPage, "tools/index.html": hub, "tools/insurance/index.html": insurance, "tools/take-home-pay/index.html": takeHome, "tools/severance/index.html": severancePage, "tools/pension/index.html": pensionPage, "tools/income-tax/index.html": tax, "tools/annual-leave/index.html": leave, "tools/overtime/index.html": overtime, "tools/workdays/index.html": workdays, "tools/date/index.html": datePage, "tools/roc-year/index.html": rocPage, "tools/lunar/index.html": lunarPage };
for (const [f, html] of Object.entries(out)) {
  mkdirSync(f.replace(/\/[^/]+$/, ""), { recursive: true });
  writeFileSync(f, html);
  console.log("wrote", f);
}

// 首頁「生活試算工具」區塊：依 TOOLS 產生，寫進 index.html 的 tools:start／tools:end 之間
// 首頁分 3 類：桌機 3 欄並排（每類一欄），手機上下排
const GROUPS = [
  ["薪資與勞工", ["/tools/take-home-pay/", "/tools/year-end-bonus/", "/tools/insurance/", "/tools/overtime/", "/tools/annual-leave/", "/tools/maternity-leave/", "/tools/severance/", "/tools/workdays/"]],
  ["退休與財務", ["/tools/labor-insurance-pension/", "/tools/pension/", "/tools/loan/", "/tools/interest/", "/tools/income-tax/"]],
  ["旅遊與生活", ["/tools/invoice/", "/tools/electricity/", "/tools/date/", "/tools/roc-year/", "/tools/lunar/", "/tools/split-bill/", "/tools/currency/", "/tools/unit/"]],
  ["日常小工具", ["/tools/zip-code/", "/tools/oil-price/", "/tools/calculator/", "/tools/speed-test/", "/tools/lucky-draw/", "/tools/qr-code/", "/tools/bmi/", "/tools/time-zone/", "/tools/symbols/", "/tools/pdf/", "/tools/image-converter/"]],
];
{
  const byPath = Object.fromEntries(TOOLS.map(t => [t.path, t]));
  const missing = TOOLS.filter(t => !GROUPS.some(([, ps]) => ps.includes(t.path)));
  if (missing.length) throw new Error("首頁工具分類缺少：" + missing.map(t => t.path).join(", "));
  // 首頁卡片的圖示字（每個工具一個字，放在綠色方塊裡）
  const GLYPH = { "/tools/take-home-pay/": "薪", "/tools/year-end-bonus/": "獎", "/tools/insurance/": "保", "/tools/overtime/": "加", "/tools/annual-leave/": "休", "/tools/severance/": "遣",
    "/tools/income-tax/": "稅", "/tools/workdays/": "日", "/tools/date/": "曆", "/tools/roc-year/": "歲", "/tools/lunar/": "農", "/tools/split-bill/": "分", "/tools/pension/": "退", "/tools/labor-insurance-pension/": "年", "/tools/loan/": "貸",
    "/tools/interest/": "息", "/tools/currency/": "匯", "/tools/unit/": "量", "/tools/invoice/": "票", "/tools/electricity/": "電", "/tools/maternity-leave/": "孕",
    "/tools/zip-code/": "郵", "/tools/oil-price/": "油", "/tools/calculator/": "算", "/tools/speed-test/": "速", "/tools/lucky-draw/": "抽", "/tools/qr-code/": "碼", "/tools/bmi/": "身", "/tools/time-zone/": "時", "/tools/symbols/": "符", "/tools/pdf/": "檔", "/tools/image-converter/": "圖" };
  const noGlyph = TOOLS.filter(t => !GLYPH[t.path]);
  if (noGlyph.length) throw new Error("首頁工具圖示字缺少：" + noGlyph.map(t => t.path).join(", "));
  const block = `  <!-- tools:start -->
  <section id="tools" aria-labelledby="toolsTitle">
    <div class="sec-head">
      <div class="eyebrow">LIFE TOOLS</div>
      <h2 id="toolsTitle">免費生活試算工具</h2>
      <p>報稅、薪水、退休、貸款等生活大小事，輸入數字就能快速算出結果，還有郵遞區號、油價、抽籤等日常小工具，每頁都附說明。<a class="more" href="/tools/">看全部工具 →</a></p>
    </div>
    <div class="tool-groups">
${GROUPS.map(([g, ps], gi) => `      <div class="tool-group${gi > 2 ? " tool-wide" : ""}">
        <div class="tg-head"><h3>${g}</h3><a class="more" href="/tools/" aria-label="查看全部生活試算工具">查看全部 →</a></div>
        <div class="tool-grid">
${ps.map(p => `          <a class="tool-card" href="${p}"><span class="ti" aria-hidden="true">${GLYPH[p]}</span><b>${byPath[p].name}</b><small>${byPath[p].sub}</small></a>`).join("\n")}${gi === GROUPS.length - 1 ? `
          <a class="tool-card tool-all" href="/tools/"><span class="ti" aria-hidden="true">＋</span><b>全部 ${TOOLS.length} 個工具</b><small>還有免費 Excel 試算範本可以下載</small></a>` : ""}
        </div>
      </div>`).join("\n")}
    </div>
  </section>
  <!-- tools:end -->`;
  const home = readFileSync("index.html", "utf8");
  const next = home.replace(/  <!-- tools:start -->[\s\S]*?<!-- tools:end -->/, () => block);
  if (next === home && !home.includes(block)) throw new Error("index.html 找不到 tools:start／tools:end 標記");
  writeFileSync("index.html", next);
  console.log("wrote index.html (tools block)");
}
