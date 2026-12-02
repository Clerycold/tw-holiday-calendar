// Generates /travel/（旅遊住宿專區）from _src/travel/*.html. Run from the repo root: node _src/build-travel.mjs
// _src/travel/drafts/ 是草稿區，預設不讀；查證後把檔案搬到 _src/travel/ 才算發布。格式見 _src/travel/README.md。
// 本機預覽草稿：node _src/build-travel.mjs --drafts（草稿頁會加 noindex、不進 sitemap、總覽頁標「草稿」）。
//   預覽完一定要再跑一次不帶參數的 build，把草稿頁從 travel/ 清掉，才能 commit。
// 也會更新 sitemap.xml 的 /travel/ 網址（只收已發布的文章）。
import fs from "node:fs";

const HEADER = fs.readFileSync(new URL("./header.html", import.meta.url), "utf8").trim();
const SITE = "https://fangjiatw.com";
const SRC = "_src/travel";
const DRAFTS = process.argv.includes("--drafts");
const CATS = ["連假規劃", "目的地攻略", "訂房技巧"];
const CAT_NOTE = {
  "連假規劃": "依國定假日排行程：哪幾天出發最順、什麼時候該訂房。",
  "目的地攻略": "熱門地區怎麼住、怎麼去，避開人潮的實用整理。",
  "訂房技巧": "訂房時機、取消規定、價格比較這些出發前要先知道的事。",
};
const HUB_UPDATED = "2026-12-02";   // 總覽頁本身（介紹文字、既有攻略區塊）最後修改日；改了總覽頁內容就更新這個日期
// 總覽頁「既有住宿攻略」區塊：站內已上線、不由這支產生的頁面
const GUIDES = [
  ["/2027/chunjie-stay/", "2027 春節國內住宿攻略", "8 大熱門區域比較、錯峰訂房建議"],
  ["/concert/", "演唱會住宿攻略", "全台場館周邊住宿與散場交通"],
];

const zh = d => { const [y, m, dd] = d.split("-").map(Number); return `${y} 年 ${m} 月 ${dd} 日`; };
const slash = d => d.replace(/-/g, "/");
const esc = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const strip = s => s.replace(/<[^>]+>/g, "");

// 站內頁面的標題從該頁 <title> 讀（「主標｜副標｜放假日曆」），頁面改名時這裡自動跟上
function pageInfo(url, articles) {
  const t = url.match(/^\/travel\/([a-z0-9-]+)\/$/);
  if (t) { const a = articles.find(o => o.slug === t[1]); return a && [a.short, a.cat]; }
  const f = url.replace(/^\//, "") + "index.html";
  if (!/^\/([a-z0-9-]+\/)*$/.test(url) || !fs.existsSync(f)) return null;
  const parts = fs.readFileSync(f, "utf8").match(/<title>([^<]+)/)[1].split("｜").map(s => s.trim()).filter(s => s !== "放假日曆");
  return [parts[0], parts[1] || ""];
}

// ---- 讀檔與檢查 ----
function parse(file, draft) {
  const raw = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: 開頭要有 --- 包住的欄位區`);
  const a = { draft, file, raw, slug: file.replace(/^.*[\\/]/, "").replace(/\.html$/, ""), body: m[2].trim(), sources: [], faq: [], related: [] };
  let list = null;
  for (const line of m[1].split("\n")) {
    if (!line.trim()) continue;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && list) { a[list].push(item[1].split(/\s*\|\s*/)); continue; }
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) throw new Error(`${file}: 看不懂這行：${line}`);
    list = null;
    if (["sources", "faq"].includes(kv[1])) list = kv[1];
    else if (kv[1] === "related") a.related = kv[2].split(/[,，\s]+/).filter(Boolean);
    else a[kv[1]] = kv[2].trim();
  }
  return a;
}

function check(a, all) {
  const err = [];
  if (!/^[a-z0-9-]+$/.test(a.slug)) err.push("檔名只能用小寫英數和 -");
  for (const k of ["title", "short", "desc", "cat", "published", "verified", "answer"]) if (!a[k]) err.push(`缺少 ${k}`);
  if (a.cat && !CATS.includes(a.cat)) err.push(`cat 只能是 ${CATS.join("、")}`);
  for (const k of ["published", "verified"]) if (a[k] && !/^20\d\d-\d\d-\d\d$/.test(a[k])) err.push(`${k} 要寫成 YYYY-MM-DD`);
  if (a.verified < a.published) err.push("verified 不能早於 published");
  if (a.desc && (a.desc.length < 40 || a.desc.length > 160)) err.push(`desc 要 40～160 字（現在 ${a.desc.length}）`);
  if (!a.sources.length) err.push("至少要有一個資料來源");
  for (const s of a.sources) if (s.length !== 2 || !/^https:\/\//.test(s[1])) err.push(`來源格式要是「名稱 | https://…」：${s.join(" | ")}`);
  for (const q of a.faq) if (q.length !== 2) err.push(`FAQ 格式要是「問題 | 答案」：${q.join(" | ")}`);
  for (const u of a.related) {
    if (!/^\/.*\/$/.test(u)) err.push(`related 要寫站內網址，以 / 開頭和結尾：${u}`);
    else if (u === `/travel/${a.slug}/`) err.push(`related 不能連到自己：${u}`);
    else if (!pageInfo(u, all)) err.push(`related 找不到站內頁面：${u}`);
  }
  if (/TODO|待查|\?\?/.test(a.raw)) err.push("文中還有 TODO／待查／?? 記號");
  if (err.length) throw new Error(`${a.file}:\n  - ${err.join("\n  - ")}`);
}

const list = dir => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(".html")).map(f => `${dir}/${f}`) : [];
const POSTS = [...list(SRC).map(f => parse(f, false)), ...(DRAFTS ? list(`${SRC}/drafts`).map(f => parse(f, true)) : [])]
  .sort((x, y) => y.published.localeCompare(x.published) || x.slug.localeCompare(y.slug));
const dup = POSTS.map(a => a.slug).find((s, i, arr) => arr.indexOf(s) !== i);
if (dup) throw new Error(`同一個檔名同時在 _src/travel/ 和 drafts/：${dup}`);
for (const a of POSTS) check(a, POSTS);
const LIVE = POSTS.filter(a => !a.draft);

// ---- 頁面 ----
// <head> 照 build-news.mjs：AdSense 只有驗證用 meta（不載入廣告程式），Cloudflare 分析放在 footer
const ogOf = path => {
  const f = `assets/og/${path.replace(/^\/|\/$/g, "").replace(/\//g, "-")}.png`;
  return fs.existsSync(f) ? `/${f}` : "/assets/og/home.png";   // 還沒產生專屬縮圖就先用首頁圖
};
const head = (title, desc, path, ld, noindex) => `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="google-adsense-account" content="ca-pub-1876699539464325">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}｜放假日曆</title>
<meta name="description" content="${esc(desc)}">
${noindex ? `<meta name="robots" content="noindex">\n` : ""}<link rel="canonical" href="${SITE}${path}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="${path === "/travel/" ? "website" : "article"}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}${ogOf(path)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700;900&display=swap">
<link rel="stylesheet" href="/assets/site.css?v=10">
<style>
.tv-tag{display:inline-block;font-size:.78rem;font-weight:700;color:var(--brand);background:var(--brand-soft);border-radius:999px;padding:2px 10px;margin-right:6px}
.tv-draft{display:inline-block;font-size:.78rem;font-weight:700;color:#fff;background:#A8521F;border-radius:999px;padding:2px 10px;margin-right:6px}
.sources{padding-left:1.2em;margin:0}
.sources li{margin:4px 0}
.tv-list{display:grid;gap:12px}
.tv-item{display:block;border:1px solid var(--rule);border-radius:8px;padding:14px 16px;background:var(--sheet);color:var(--ink);text-decoration:none}
.tv-item:hover{border-color:var(--brand)}
.tv-item b{display:block;font-size:1.05rem;margin:6px 0 4px}
.tv-item small{color:var(--muted);font-size:.85rem}
.tv-cat p.tv-cat-note{color:var(--muted);font-size:.9rem;margin:-4px 0 12px}
.tv-empty{border:1px dashed var(--rule);border-radius:8px;padding:14px 16px;color:var(--muted);font-size:.9rem}
.faq-list details{border-bottom:1px solid var(--rule)}
.faq-list summary{cursor:pointer;font-weight:700}
</style>
<script type="application/ld+json">
${JSON.stringify(ld, null, 1)}
</script>
</head>
<body>
${HEADER}
`;

const foot = note => `<footer><a href="/about/">關於我們</a> · <a href="/privacy/">隱私權政策</a> · <a href="/disclosure/">聯盟連結揭露</a><br>放假日曆｜台灣生活資訊與免費試算工具。<br>${note}</footer>
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "4c058fe6d8d047d290cd5fe7c73a3d15"}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
`;

const crumbLd = items => ({ "@type": "BreadcrumbList", "itemListElement": items.map(([name, url], i) => ({ "@type": "ListItem", "position": i + 1, name, "item": SITE + url })) });
const draftTag = a => a.draft ? `<span class="tv-draft">草稿・不會上線</span>` : "";

function articlePage(a) {
  const path = `/travel/${a.slug}/`;
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "Article", "headline": a.title, "description": a.desc, "datePublished": a.published, "dateModified": a.verified, "inLanguage": "zh-Hant-TW",
      "mainEntityOfPage": SITE + path, "author": { "@type": "Organization", "name": "放假日曆", "url": SITE + "/about/" }, "publisher": { "@type": "Organization", "name": "放假日曆", "url": SITE + "/" } },
    crumbLd([["放假日曆", "/"], ["旅遊住宿", "/travel/"], [a.short, path]]),
    ...(a.faq.length ? [{ "@type": "FAQPage", "mainEntity": a.faq.map(([q, ans]) => ({ "@type": "Question", "name": q, "acceptedAnswer": { "@type": "Answer", "text": strip(ans) } })) }] : [])
  ] };
  // 相關頁：寫手指定的站內頁在前；同分類其他文章補到最多 4 篇（草稿只會在 --drafts 預覽時出現）
  const pool = POSTS.filter(o => o.slug !== a.slug && (a.draft || !o.draft));
  const more = [...pool.filter(o => o.cat === a.cat), ...pool.filter(o => o.cat !== a.cat)]
    .filter(o => !a.related.includes(`/travel/${o.slug}/`)).slice(0, 4);
  return head(a.seo_title || a.title, a.desc, path, ld, a.draft) + `
<main class="article">
  <div>
    <div class="crumb"><a href="/">放假日曆</a> › <a href="/travel/">旅遊住宿</a> › ${a.short}</div>
    <h1>${a.title.replace("｜", "<br>")}</h1>
    <div class="meta">${draftTag(a)}<span class="tv-tag">${a.cat}</span>發布日期：${zh(a.published)} · 最後更新：${zh(a.verified)}</div>
  </div>

  <div class="answer">${a.answer}</div>

${a.body}
${a.faq.length ? `
  <section class="faq-list">
    <h2>常見問題</h2>
${a.faq.map(([q, ans]) => `    <details><summary>${q}</summary><p>${ans}</p></details>`).join("\n")}
  </section>
` : ""}
  <section>
    <h2>資料來源</h2>
    <ul class="sources">
${a.sources.map(([n, u]) => `      <li><a href="${esc(u)}" rel="noopener">${n}</a></li>`).join("\n")}
    </ul>
    <p class="note" style="margin-top:8px">本文整理自上列公告與資料，最後查證日期為 ${zh(a.verified)}。交通、票價與住宿規定可能變動，出發前請以官方與業者最新公告為準。</p>
  </section>
${a.related.length ? `
  <section>
    <h2>相關攻略</h2>
    <div class="related">
${a.related.map(u => { const [t, s] = pageInfo(u, POSTS); return `      <a href="${u}">${t}${s ? `<small>${s}</small>` : ""}</a>`; }).join("\n")}
    </div>
  </section>
` : ""}${more.length ? `
  <section>
    <h2>其他旅遊住宿文章</h2>
    <div class="related">
${more.map(o => `      <a href="/travel/${o.slug}/">${o.short}<small>${o.cat} · ${slash(o.published)}</small></a>`).join("\n")}
    </div>
  </section>
` : ""}
  <p><a href="/travel/">← 回旅遊住宿專區</a></p>
</main>
` + foot("本站僅供參考，實際交通、票價與住宿資訊以官方及業者公告為準。");
}

function hubPage() {
  const path = "/travel/";
  const title = "旅遊住宿專區｜連假規劃、目的地攻略與訂房技巧";
  const desc = "放假日曆的旅遊住宿專區：依台灣國定假日整理連假出遊規劃、熱門目的地怎麼住怎麼去，以及訂房時機與取消規定等實用技巧，並收錄春節住宿與演唱會住宿攻略。";
  const updated = [HUB_UPDATED, ...LIVE.map(a => a.verified)].sort().at(-1);
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "CollectionPage", "name": title, "description": desc, "url": SITE + path, "inLanguage": "zh-Hant-TW" },
    crumbLd([["放假日曆", "/"], ["旅遊住宿", path]])
  ] };
  const card = a => `      <a class="tv-item" href="/travel/${a.slug}/">${draftTag(a)}<span class="tv-tag">${a.cat}</span><small>${slash(a.published)}</small><b>${a.short}</b><small>${a.desc}</small></a>`;
  return head(title, desc, path, ld) + `
<main class="article">
  <div>
    <div class="crumb"><a href="/">放假日曆</a> › 旅遊住宿</div>
    <h1>旅遊住宿專區<br>連假規劃、目的地攻略與訂房技巧</h1>
    <div class="meta">最後更新：${zh(updated)}</div>
  </div>

  <div class="answer">放假日曆整理台灣每年的國定假日與連假，這個專區接著回答下一個問題：<b>放假要去哪、住哪裡、什麼時候訂房</b>。每篇文章都附資料來源和最後更新日期。</div>

  <section>
    <h2>既有住宿攻略</h2>
    <div class="related">
${GUIDES.map(([u, t, s]) => `      <a href="${u}">${t}<small>${s}</small></a>`).join("\n")}
    </div>
  </section>
${CATS.map(c => { const xs = POSTS.filter(a => a.cat === c); return `
  <section class="tv-cat">
    <h2>${c}</h2>
    <p class="tv-cat-note">${CAT_NOTE[c]}</p>
${xs.length ? `    <div class="tv-list">\n${xs.map(card).join("\n")}\n    </div>` : `    <div class="tv-empty">這個分類的文章整理中。先看看上面的既有住宿攻略，或到<a href="/#long">連假攻略</a>查今年的放假日期。</div>`}
  </section>`; }).join("\n")}
</main>
` + foot("交通、票價與住宿資訊可能變動，請以官方及業者最新公告為準。");
}

// ---- 輸出 ----
fs.rmSync("travel", { recursive: true, force: true });   // 下架的文章、預覽過的草稿跟著消失
fs.mkdirSync("travel", { recursive: true });
fs.writeFileSync("travel/index.html", hubPage());
for (const a of POSTS) {
  fs.mkdirSync(`travel/${a.slug}`, { recursive: true });
  fs.writeFileSync(`travel/${a.slug}/index.html`, articlePage(a));
}

// sitemap：先拿掉所有 /travel/ 網址，再依目前「已發布」文章加回去（草稿永遠不進 sitemap）
let sm = fs.readFileSync("sitemap.xml", "utf8").replace(/\r\n/g, "\n");
sm = sm.replace(/  <url>\n    <loc>https:\/\/fangjiatw\.com\/travel\/[^<]*<\/loc>\n    <lastmod>[^<]*<\/lastmod>\n  <\/url>\n/g, "");
const urls = [["/travel/", [HUB_UPDATED, ...LIVE.map(a => a.verified)].sort().at(-1)], ...LIVE.map(a => [`/travel/${a.slug}/`, a.verified])];
sm = sm.replace("</urlset>", urls.map(([u, d]) => `  <url>\n    <loc>${SITE}${u}</loc>\n    <lastmod>${d}</lastmod>\n  </url>\n`).join("") + "</urlset>");
fs.writeFileSync("sitemap.xml", sm);

const drafts = POSTS.filter(a => a.draft);
console.log(`travel: 已發布 ${LIVE.length} 篇${LIVE.length ? "（" + LIVE.map(a => a.slug).join(", ") + "）" : ""}`);
if (DRAFTS) console.log(`⚠ 含草稿 ${drafts.length} 篇（${drafts.map(a => a.slug).join(", ") || "無"}）僅供本機預覽。預覽完請重跑：node _src/build-travel.mjs`);
