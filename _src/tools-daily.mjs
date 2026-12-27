// 日常小工具的內容，由 build-tools.mjs 呼叫。能算的數字一律由 assets/tools/daily.js 算出，不手打。
import { createRequire } from "node:module";
const require_ = createRequire(import.meta.url);
const D = require_("../assets/tools/daily.js"), ZIP = require_("../assets/tools/zip-data.js"), FUEL = require_("../assets/tools/fuel-data.js");
const V = 2;   // daily.js、daily-ui.js、daily.css 有改就加 1
const DAY = "2026-12-27", n0 = v => Math.round(v).toLocaleString("en-US"), W = "日一二三四五六", p2 = v => String(v).padStart(2, "0");
const zd = s => { const d = new Date(s + "T00:00Z"); return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()}（${W[d.getUTCDay()]}）`; };
const tbl = (head, rows) => `<div class="tbl"><table>
      <thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>
${rows.map(r => `        <tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("\n")}
      </tbody>
    </table></div>`;
const cards = (h1, text, h2, list, h3, links) => `
    <div class="read-card">
      <div><h3>${h1}</h3><p>${text}</p></div>
      <div><h3>${h2}</h3><ul>${list.map(x => `<li>${x}</li>`).join("")}</ul></div>
    </div>
    <div class="next-card">
      <h3>${h3}</h3>
      <div class="next-links">${links.map(([u, n, d]) => `<a href="${u}"><b>${n} →</b><small>${d}</small></a>`).join("")}</div>
    </div>`;
const seg = (label, items) => `<div class="seg" role="group" aria-label="${label}">${items.map(([v, t], i) => `<button type="button" data-v="${v}" aria-pressed="${i === 0}">${t}</button>`).join("")}</div>`;
const LOCAL = "免費・免註冊";

export function dailyPages({ page }) {
  const make = (o, data = "") => page({ updated: DAY, category: "UtilitiesApplication", start: "開始使用", scripts: false,
    head: `<link rel="stylesheet" href="/assets/tools/daily.css?v=${V}">`,
    tail: `${data}<script src="/assets/tools/daily.js?v=${V}"></script>\n<script src="/assets/tools/daily-ui.js?v=${V}"></script>`, ...o });
  const out = {};

  // ================= 郵遞區號 =================
  const counties = [...new Set(ZIP.map(r => r[1]))].filter(c => c !== "釣魚台");
  const dup = {}; ZIP.forEach(r => (dup[r[2]] = dup[r[2]] || []).push(r));
  const same = ["中正區", "信義區", "中山區", "大安區", "東區", "北區"].map(k => [k, dup[k].map(r => `${r[1]} <b>${r[0]}</b>`).join("、")]);
  out.zip = make({
    path: "/tools/zip-code/", crumb: "郵遞區號查詢", app: "郵遞區號查詢",
    title: "郵遞區號查詢｜貼上地址就查到 3 碼，附各縣市區號表與英文地名",
    h1: "郵遞區號查詢<br>貼上地址，直接看到區號",
    desc: "輸入地址、鄉鎮市區或舊縣市名稱，馬上查到 3 碼郵遞區號和英文地名，也能用區號反查地區。附全台 22 縣市郵遞區號一覽表、同名行政區對照和英文地址寫法。",
    disclaimer: "郵遞區號與英文地名依中華郵政公開資料整理，實際以中華郵政公告為準。",
    faq: [
      ["寄信只寫 3 碼郵遞區號可以嗎？", "可以。前 3 碼代表縣市和鄉鎮市區，一般信件寫 3 碼就能寄。中華郵政鼓勵寫完整 6 碼，因為機器可以直接分到投遞區段，大量寄件時差別比較明顯。"],
      ["郵遞區號到底是 3 碼、5 碼還是 6 碼？", "現在的完整格式是 3+3，共 6 碼，2020 年 3 月 3 日開始實施。以前的 5 碼是 3+2 舊制，前 3 碼和現在相同。"],
      ["完整 6 碼要去哪裡查？", "後 3 碼要用路名和門牌號碼查，請用中華郵政官網的 3+3 郵遞區號查詢，本頁「3 碼和 6 碼差在哪」有連結。"],
      ["新竹市、嘉義市為什麼整個城市只有一個區號？", "新竹市的東區、北區、香山區都是 300，嘉義市的東區、西區都是 600。這兩個城市沒有再依行政區分開編號。"],
      ["國外網站的 ZIP code 欄位要填什麼？", "填 3 碼或 6 碼都可以，照欄位要求的長度填。如果欄位強制要 5 碼，常見做法是在 3 碼後面補兩個 0，例如 11000。"],
    ],
    body: `
  <div class="answer">在下面貼上<b>地址</b>、<b>行政區</b>或<b>區號</b>就會自動查詢，不用選選單。一般信件寫前 <b>3 碼</b>就可以寄；想查完整 6 碼，請看下方的中華郵政連結。</div>

  <section>
    <h2>查郵遞區號</h2>
    <form class="tool" data-tool="zip" autocomplete="off">
      <fieldset>
        <legend>輸入地址，或從選單挑</legend>
        <label class="field">地址、行政區或區號<input name="q" type="search" placeholder="例如：台北市信義區市府路 1 號、板橋、110" enterkeyhint="search"></label>
        <div class="fields"><label class="field">縣市<select name="county"><option value="">選縣市</option></select></label><label class="field">鄉鎮市區<select name="dist"></select></label></div>
      </fieldset>
      <div class="result dy-out" id="zipOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>最容易寫錯：同名的行政區</h2>
    <p>台灣有好幾個「中正區」和「東區」。地址沒寫縣市時，區號一錯，信就可能先繞到別的城市。</p>
    ${tbl(["行政區", "各縣市的郵遞區號"], same)}
    ${cards("3 碼和 6 碼差在哪", `前 3 碼是縣市和鄉鎮市區，後 3 碼細到某條路的某一段門牌。要查 6 碼，請到<a href="https://www.post.gov.tw/post/internet/Postal/index.jsp?ID=208">中華郵政 3+3 郵遞區號查詢</a>輸入路名。`,
      "填寫時注意", ["舊資料寫的「台北縣板橋市」就是現在的新北市板橋區，本頁可以直接用舊地名查。", "大型機關和公司有專用的區號，和同一條路上的其他門牌不同，以對方提供的為準。", "「台」和「臺」都可以寄到，本頁兩種寫法都查得到。"],
      "也許你還需要", [["/tools/unit/", "單位換算器", "寄包裹前換算公斤、公分和英吋"], ["/tools/qr-code/", "QR code 產生器", "把地圖連結做成 QR code 印在邀請卡上"]])}
  </section>

  <section>
    <h2>全台郵遞區號一覽表</h2>
    <p>點縣市名稱展開。英文是中華郵政使用的拼法，國外寄包裹回台灣可以直接抄。</p>
${counties.map(c => { const r = ZIP.filter(x => x[1] === c); return `    <details class="dy-fold"><summary>${c}<small>${r[0][0]}～${r[r.length - 1][0]}</small></summary>${tbl(["區號", "鄉鎮市區", "英文"], r.map(x => [`<b>${x[0]}</b>`, x[2], x[3]]))}</details>`; }).join("\n")}
  </section>

  <section>
    <h2>英文地址怎麼寫？</h2>
    <p>順序和中文相反，從最小的單位寫到最大。以「臺北市信義區市府路 1 號 5 樓」為例：</p>
    <div class="formula"><code>5F., No. 1, Shifu Rd., Xinyi Dist., Taipei City 110, Taiwan (R.O.C.)</code></div>
    ${tbl(["中文", "英文縮寫", "例子"], [["樓", "F.", "5F."], ["之 1", "-1", "No. 10-1"], ["號", "No.", "No. 1"], ["弄", "Aly.", "Aly. 3"], ["巷", "Ln.", "Ln. 20"], ["段", "Sec.", "Sec. 2"], ["路／街", "Rd.／St.", "Zhongshan Rd."], ["鄉、鎮、區", "Township／Township／Dist.", "看上面的一覽表"]])}
  </section>

  <section>
    <h2>資料來源與更新紀錄</h2>
    <ul>
      <li>區號與英文地名：中華郵政<a href="https://data.gov.tw/dataset/5949">縣市鄉鎮中英對照檔</a>（政府資料開放授權條款第 1 版），共 ${ZIP.length} 筆。</li>
      <li>3+3 新制上路時間：<a href="https://www.cna.com.tw/news/firstnews/202003020346.aspx">中央社 2020/3/2 報導</a>。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [["2026/12/27", "上線：地址、舊地名、英文、區號反查，全台區號一覽表"]])}
  </section>`,
  }, `<script src="/assets/tools/zip-data.js?v=1"></script>\n`);

  // ================= 油價 =================
  const f0 = FUEL[0], f1 = FUEL[1], OIL = [["p92", "92 無鉛"], ["p95", "95 無鉛"], ["p98", "98 無鉛"], ["diesel", "超級柴油"]];
  const chg = k => { if (!f1) return ""; const v = Math.round((f0[k] - f1[k]) * 10) / 10; return v ? `比上次${v > 0 ? "漲" : "降"} ${Math.abs(v).toFixed(1)} 元` : week ? "和上週相同" : "和上次相同"; }, week = f1 && Date.parse(f0.from) - Date.parse(f1.from) === 6048e5;
  const flat = f1 && OIL.every(([k]) => f0[k] === f1[k]), eve = new Date(Date.parse(f0.from) - 864e5).toISOString().slice(0, 10), fuelUpd = eve > DAY ? eve : DAY;   // 更新日＝生效前一天（週日公布）
  out.fuel = make({
    path: "/tools/oil-price/", crumb: "油價與油錢計算", app: "油錢計算機", updated: fuelUpd, start: "算油錢",
    title: `油價查詢與油錢計算｜${zd(f0.from).replace(/（.*/, "")} 起 95 無鉛 ${f0.p95} 元，加滿要多少錢`,
    h1: "油價與油錢計算<br>加滿多少錢、開一趟要多少",
    desc: `中油 ${zd(f0.from)} 起牌價：92 無鉛 ${f0.p92} 元、95 無鉛 ${f0.p95} 元、98 無鉛 ${f0.p98} 元、超級柴油 ${f0.diesel} 元。算加滿一桶、開車出遊的油錢，扣掉刷卡或會員折扣，還能多人平分。`,
    disclaimer: "油價依台灣中油公告牌價整理，各加油站實際售價與優惠以現場為準。",
    faq: [
      ["油價什麼時候調整？", "中油通常在星期日中午公布，星期一凌晨零時生效，一週調整一次。想趁漲價前加油，星期日晚上以前去最保險。"],
      [`${zd(f0.from).replace(/（.*/, "")} 油價是漲還是跌？`, flat ? `沒有調整，92、95、98 和柴油都${week ? "和前一週" : "和上次公告"}相同。` : `${OIL.map(([k, n]) => `${n}${chg(k)}`).join("、")}。`],
      ["台塑石化的油價和中油一樣嗎？", "多數時候相同或只差幾角，但兩家各自公告。本頁用中油牌價，去台塑體系的加油站時，可以把上面的單價改成現場價格再算。"],
      ["怎麼知道自己的車油耗是多少？", "最準的方法是加滿油後把里程歸零，下次再加滿時，用行駛公里數除以加的公升數。例如開 420 公里加了 35 公升，就是每公升 12 公里。"],
      ["95 的車可以加 92 嗎？", "請照車主手冊或油箱蓋的標示加。標示數字是引擎要求的最低辛烷值，加比較低的可能爆震；加比較高的，一般車款也不會明顯更省油。"],
    ],
    body: `
  <div class="answer"><b>${zd(f0.from)}</b>零時起，中油 95 無鉛每公升 <b>${f0.p95} 元</b>、92 無鉛 <b>${f0.p92} 元</b>、98 無鉛 <b>${f0.p98} 元</b>、超級柴油 <b>${f0.diesel} 元</b>。${flat ? "這一週沒有調整。" : ""}</div>

  <section>
    <h2>算油錢</h2>
    <div class="dy-stale" id="fuelStale" hidden>這是 ${zd(f0.from)} 起的牌價，之後中油可能調整過。請先看<a href="https://www.cpc.com.tw/">中油官網</a>的最新價格，再把單價改掉。</div>
    <div class="fuel-now">${OIL.map(([k, n]) => `<div><span>${n}</span><b>${f0[k].toFixed(1)}</b><small>元／公升，${chg(k)}</small></div>`).join("")}</div>
    <form class="tool" data-tool="fuel" autocomplete="off" style="margin-top:14px">
      <fieldset>
        <legend>想算什麼？</legend>
        ${seg("計算方式", [["fill", "加油要付多少"], ["trip", "開一趟要多少"]])}
        <div class="fields">
          <label class="field">油品<select name="oil">${OIL.map(([k, n]) => `<option value="${k}"${k === "p95" ? " selected" : ""}>${n}</option>`).join("")}</select></label>
          <label class="field">每公升油價（元，可改）<input name="price" inputmode="decimal" value="${f0.p95}"></label>
          <label class="field">每公升折扣（元）<input name="off" inputmode="decimal" placeholder="沒有就留空"></label>
        </div>
        <div class="fields" id="fuelFillBox"><label class="field">加幾公升<input name="litre" inputmode="decimal" value="40"></label></div>
        <div class="fields" id="fuelTripBox" hidden>
          <label class="field">總里程（公里，來回要算兩趟）<input name="km" inputmode="decimal" value="360"></label>
          <label class="field">油耗（每公升跑幾公里）<input name="kml" inputmode="decimal" value="12"></label>
          <label class="field">幾個人平分<input name="people" inputmode="numeric" value="1"></label>
        </div>
      </fieldset>
      <div class="result" id="fuelOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>台北出發，連假開車要多少油錢？</h2>
    <p>用 95 無鉛 ${f0.p95} 元、平均油耗每公升 12 公里估算，里程是大約的國道來回距離。塞車時油耗會變差，抓寬一點比較安全。</p>
    ${tbl(["目的地", "來回里程", "用油量", "油錢"], [["宜蘭", 120], ["台中", 340], ["台南", 620], ["高雄", 710], ["花蓮", 340]].map(([a, km]) => { const t = D.fuelTrip(f0.p95, km, 12); return [a, `約 ${km} 公里`, `${t.litre.toFixed(0)} 公升`, `約 ${n0(Math.round(t.cost / 10) * 10)} 元`]; }))}
    ${cards("值不值得繞路加便宜的油", `每公升便宜 1 元，加 40 公升只省 40 元。如果來回多開 10 公里，光油錢就要約 ${n0(D.fuelTrip(f0.p95, 10, 12).cost)} 元，省到的就只剩十幾元。順路再去才划算。`,
      "看油價時注意", ["牌價是定價，自助加油、會員日和聯名卡的折扣要另外扣。", "折扣上限常以每月公升數或刷卡金額計算，超過就恢復原價。", "油價只算變動成本，國道通行費、停車費和車輛折舊都還沒算進去。"],
      "連假出門前", [["/tools/split-bill/", "分帳計算機", "油錢、住宿、餐費一起算，誰該付誰"], ["/2027/qingjia/", "2027 請假攻略", "避開車潮，看哪幾天請假最划算"]])}
  </section>

  <section>
    <h2>最近的中油牌價</h2>
    ${tbl(["生效日", ...OIL.map(x => x[1])], FUEL.map(r => [zd(r.from), ...OIL.map(([k]) => r[k].toFixed(1))]))}
  </section>

  <section>
    <h2>資料來源與更新紀錄</h2>
    <ul>
      <li>目前牌價：<a href="https://www.cpc.com.tw/">台灣中油</a>公開的產品牌價資料，由程式讀取。</li>
${FUEL.some(x => x.from === "2026-12-21") ? `      <li>2026/12/21 當週牌價：<a href="https://www.cna.com.tw/news/afe/202612190152.aspx">中央社 2026/12/19 報導</a>。</li>\n` : ""}      <li>油錢＝（每公升油價 − 折扣）× 公升數，四捨五入到元。出遊用油量＝里程 ÷ 油耗。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [["2026/12/27", "上線：中油牌價、加油金額、出遊油錢與多人平分"]])}
  </section>`,
  }, `<script src="/assets/tools/fuel-data.js?v=${f0.from.replace(/-/g, "")}"></script>\n`);

  // ================= 計算機 =================
  const keys = ["C", "⌫", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "-", "1", "2", "3", "+", "0", ".", "(", ")", "="];
  out.calc = make({
    path: "/tools/calculator/", crumb: "線上計算機", app: "線上計算機", start: "計算機",
    title: "線上計算機｜可以改算式、留紀錄，附含稅未稅與折扣計算",
    h1: "線上計算機<br>打錯可以改，算過的留得住",
    desc: "免安裝的線上計算機，可以直接輸入整串算式、修改中間的數字，自動保留計算紀錄。另附營業稅 5% 含稅未稅換算和幾折計算，開發票、報價、買東西都用得到。",
    disclaimer: "計算結果僅供參考，開立發票的稅額請以營業人開立系統與稅捐機關規定為準。",
    faq: [
      ["含稅價怎麼換算成未稅價？", "含稅價除以 1.05，再四捨五入到元。例如含稅 1,050 元，未稅是 1,000 元、稅額 50 元。直接用含稅價乘以 95% 會算錯，1,050 × 0.95 是 997.5 元。"],
      ["計算機的 % 要怎麼用？", "接在加減後面時，% 是以前面的數字為基準。輸入 200+10% 會得到 220，輸入 200-10% 會得到 180。接在乘號後面就是單純的百分比，200×10% 等於 20。"],
      ["85 折和 8.5 折一樣嗎？", "一樣，都是付原價的 85%。本頁的折扣欄填 85 或 8.5 都可以。"],
      ["為什麼有些計算機 0.1+0.2 不等於 0.3？", "電腦用二進位存小數，會產生很小的誤差。本頁把結果整理到 12 位有效數字，所以 0.1+0.2 會顯示 0.3。"],
      ["計算紀錄會被別人看到嗎？", "不會。最近 12 筆紀錄只存在這台裝置的瀏覽器裡，按「清除紀錄」就會刪掉。"],
    ],
    body: `
  <div class="answer">可以用按鈕，也可以直接用鍵盤打<b>整串算式</b>，例如 <b>(1280+350)×3</b>。算錯不用重來，點進算式改掉那個數字就好。</div>

  <section>
    <h2>計算機</h2>
    <form class="tool" data-tool="calculator" autocomplete="off">
      <div class="calc-box">
        <div>
          <div class="calc-screen"><input name="expr" inputmode="none" aria-label="算式" placeholder="輸入算式"><div id="calcBig" aria-live="polite">0</div></div>
          <div class="calc-keys" id="calcKeys" style="margin-top:10px">${keys.map(k => `<button type="button"${/[÷×+()%⌫-]/.test(k) ? ' class="op"' : k === "=" ? ' class="eq"' : ""}${k === "C" ? ' aria-label="全部清除"' : k === "⌫" ? ' aria-label="刪除一個字"' : ""}>${k}</button>`).join("")}</div>
        </div>
        <div><div class="dy-row" style="justify-content:space-between"><b>計算紀錄</b><button type="button" class="copy" id="calcClear" hidden>清除紀錄</button></div><ul class="calc-log" id="calcLog"></ul></div>
      </div>
    </form>
  </section>

  <section>
    <h2>含稅、未稅換算（營業稅 5%）</h2>
    <p>報價單寫「未稅」、收據要開「含稅」時用這個。稅額四捨五入到元，未稅加稅額一定等於含稅。</p>
    <form class="tool" data-tool="vat" autocomplete="off">
      <fieldset>
        ${seg("已知金額", [["net", "我有未稅金額"], ["gross", "我有含稅金額"]])}
        <label class="field" id="vatLab">未稅金額（元）<input name="amt" inputmode="decimal" value="1000"></label>
      </fieldset>
      <div class="result" id="vatOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>幾折是多少錢？</h2>
    <form class="tool" data-tool="discount" autocomplete="off">
      <fieldset><div class="fields"><label class="field">原價（元）<input name="price" inputmode="decimal" value="1280"></label><label class="field">打幾折（8 折填 8，85 折填 85）<input name="off" inputmode="decimal" value="85"></label></div></fieldset>
      <div class="result" id="discOut" aria-live="polite"></div>
    </form>
    ${tbl(["常見促銷", "等於打幾折", "注意"], [["買一送一", "5 折", "要真的需要兩件才划算"], ["第二件 5 折", "75 折", "平均兩件的價格，不是整單 5 折"], ["第二件 6 折", "8 折", "（1 + 0.6）÷ 2"], ["買三送一", "75 折", "付 3 件的錢拿 4 件"], ["滿 1,000 折 100", "最低 9 折", "買 1,900 元時只剩約 95 折"]])}
    ${cards("含稅和未稅，為什麼不能直接加減 5%", "營業稅是用未稅金額去乘 5%。所以從含稅往回算要除以 1.05，不是乘以 0.95。1 萬元的含稅價，兩種算法差 24 元，金額越大差越多。",
      "算錢時容易出錯的地方", ["先乘除後加減：100+50×2 是 200，想先加要加上括號。", "連續打折要相乘：8 折再 9 折是 72 折，不是 7 折。", "開給公司的三聯式發票，銷售額和稅額要分開寫。"],
      "再算下一筆", [["/tools/split-bill/", "分帳計算機", "聚餐服務費、壽星免付、旅遊代墊"], ["/tools/loan/", "房貸計算機", "每月還款、總利息、提前還款"]])}
  </section>

  <section>
    <h2>計算依據與更新紀錄</h2>
    <ul>
      <li>營業稅稅率：<a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=G0340080">加值型及非加值型營業稅法</a>第 10 條，一般營業人目前適用 5%。小規模營業人和免稅項目不適用這個換算。</li>
      <li>計算機先乘除後加減，結果保留 12 位有效數字。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [["2026/12/27", "上線：算式計算機、計算紀錄、含稅未稅換算、折扣計算"]])}
  </section>`,
  });

  // ================= 測速 =================
  out.speed = make({
    path: "/tools/speed-test/", crumb: "網速測試", app: "網速測試", start: "開始測速", badges: [LOCAL, "不用安裝 App", "約 20 秒測完"],
    title: "網速測試｜測下載、上傳和延遲，看 4K 影片與視訊夠不夠用",
    h1: "網速測試<br>約 20 秒，看懂自己的網路快不快",
    desc: "按一下就能測網路的下載速度、上傳速度和延遲，並用白話說明看 4K、視訊會議夠不夠用。附 Mbps 和 MB/s 換算、測出來比申辦速度慢的檢查步驟。",
    disclaimer: "測速結果受裝置、Wi-Fi、時段與測速伺服器影響，僅供參考。",
    faq: [
      ["為什麼測出來比申辦的速度慢？", "最常見的原因是 Wi-Fi。隔一道牆或離分享器太遠，速度就可能掉一半以上。先用網路線接電腦測一次，如果接線正常，問題就在 Wi-Fi，不是電信公司。"],
      ["Mbps 和 MB/s 有什麼不同？", "Mbps 是每秒百萬位元，電信公司用這個單位；MB/s 是每秒百萬位元組，下載檔案時看到的是這個。8 Mbps 等於 1 MB/s，所以 100 Mbps 的網路，下載最快大約 12.5 MB/s。"],
      ["測一次會用掉多少流量？", "看網路速度，大約 10 MB 到 300 MB。本頁設了上限，不會一直跑。手機不是吃到飽方案時，請先連上 Wi-Fi 再測。"],
      ["延遲多少算正常？", "家用光纖通常在 30 毫秒以內，手機網路會高一些。超過 100 毫秒，視訊會議和線上遊戲會感覺慢半拍。"],
      ["每次測的結果都不一樣，要看哪一個？", "網路速度本來就會浮動。在同一個位置測三次取中間值，再和晚上 8 點到 11 點的尖峰時段比較，比較看得出真正的狀況。"],
    ],
    body: `
  <div class="answer">按「開始測速」後先不要看影片或下載檔案，約 20 秒會有結果。<b>看 4K 影片要 15 Mbps 以上</b>，一家人同時用，抓 100 Mbps 比較寬裕。</div>

  <section>
    <h2>測網路速度</h2>
    <form class="tool" data-tool="speed">
      <div class="sp-grid"><div class="sp-box" data-k="down"><span>下載</span><b id="spDown">－</b><small>Mbps</small></div><div class="sp-box" data-k="up"><span>上傳</span><b id="spUp">－</b><small>Mbps</small></div><div class="sp-box" data-k="ping"><span>延遲</span><b id="spPing">－</b><small>毫秒</small></div></div>
      <button type="button" class="dy-main" id="spGo">開始測速</button>
      <div class="note" id="spMsg" aria-live="polite">一次會用掉約 10～300 MB 流量，手機請先連 Wi-Fi。</div>
      <div id="spTip"></div>
    </form>
    <p class="note" style="margin-top:8px">測速時，你的瀏覽器會直接連到 Cloudflare 的公開測速伺服器，對方會看到你的 IP 位址。本站不會收到或儲存測速結果。</p>
  </section>

  <section>
    <h2>做什麼事需要多少網速？</h2>
    ${tbl(["用途", "建議下載速度", "說明"], [["看 720p 影片", "3 Mbps", "Netflix 建議值"], ["看 1080p 影片", "5 Mbps", "Netflix 建議值"], ["看 4K 影片", "15 Mbps", "Netflix 建議值，一台電視的用量"], ["一家人同時上網", "把每台裝置加起來", "兩台 4K 加兩支手機看 1080p，大約 40 Mbps"]])}
    <p class="note" style="margin-top:8px">影片速度依 <a href="https://help.netflix.com/zh-tw/node/306">Netflix 說明中心</a>的建議。</p>
    ${cards("下載很快，視訊還是卡？", "視訊會議要把你的畫面傳出去，看的是上傳和延遲。很多家用方案的上傳只有下載的幾分之一，家裡有人在備份照片到雲端時，就會把上傳塞滿。",
      "速度慢時照順序檢查", ["把手機拿到分享器旁邊再測一次，變快就是 Wi-Fi 訊號問題。", "用網路線接電腦測。接線也慢，再把數據機和分享器斷電 1 分鐘重開。", "關掉 VPN、雲端同步和正在更新的遊戲。", "手機改連 5 GHz 的 Wi-Fi，速度通常比 2.4 GHz 快，但穿牆能力比較弱。", "以上都試過還是慢，記下接線測的結果和時間，再打給電信公司報修。"],
      "其他常用工具", [["/tools/qr-code/", "Wi-Fi QR code", "客人掃一下就能連，不用念密碼"], ["/tools/unit/", "單位換算器", "Mbps、MB、GB 等資料單位換算"]])}
  </section>

  <section>
    <h2>這個測速怎麼量的？</h2>
    <ul>
      <li><b>延遲</b>：連續送出 8 次很小的請求，從送出到收到第一個回應，取中間值。包含伺服器處理時間，所以會比專用軟體的 ping 高一點。</li>
      <li><b>下載</b>：同時開 4 條連線下載約 8 秒，去掉剛起步的前 30% 再算平均，最多用約 200 MB。</li>
      <li><b>上傳</b>：同時開 4 條連線上傳隨機資料約 7 秒，最多用約 80 MB。</li>
      <li>測的是你的裝置到 Cloudflare 最近機房的速度。連到國外網站時，實際速度會更慢。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [["2026/12/27", "上線：下載、上傳、延遲測試與用途說明"]])}
  </section>`,
  });

  // ================= 抽籤 =================
  out.draw = make({
    path: "/tools/lucky-draw/", crumb: "線上抽籤", app: "線上抽籤與轉盤", start: "開始抽籤",
    title: "線上抽籤｜轉盤、尾牙抽獎、隨機分組、排順序，名單貼上就能抽",
    h1: "線上抽籤<br>轉盤、尾牙抽獎、分組一次搞定",
    desc: "貼上名單就能抽籤：可以抽多位得獎者、轉轉盤決定吃什麼、隨機分組、排報告順序，或抽號碼。抽過的自動排除，名單不會上傳。附尾牙中獎扣稅說明。",
    disclaimer: "抽籤結果由瀏覽器的亂數產生，正式活動請依主辦單位公布的規則辦理。稅務說明以國稅局規定為準。",
    faq: [
      ["這個抽籤公平嗎？", "公平。結果用瀏覽器內建、可供加密用途的亂數產生，每個名字的機會相同。轉盤是先抽出結果，再讓動畫停在那一格，轉多久或什麼時候按都不影響。"],
      ["尾牙抽到獎品要繳稅嗎？", "要併入隔年的綜合所得稅申報。住在台灣的員工，獎金或獎品價值超過 2 萬元時，公司會先扣 10% 稅款；沒超過就不用先扣，但仍然是所得。"],
      ["名單會被別人看到嗎？", "不會。名單只留在你的瀏覽器裡，方便下次打開時接著用。用公用電腦時，抽完請把名單清空。"],
      ["最多可以放幾個名字？", "一般抽籤和分組放幾百個都沒問題。轉盤超過 24 格字會太小，所以改成直接顯示結果。"],
      ["可以讓某個人機率高一點嗎？", "把同一個名字寫兩次，中獎機會就是兩倍，例如年資比較深的多給一張籤。勾選排除時，抽中一次只會扣掉一張。"],
    ],
    body: `
  <div class="answer">把名單貼進來，選<b>抽幾位</b>、<b>轉盤</b>、<b>分組</b>或<b>排順序</b>就可以抽。抽過的人預設不會再被抽到，適合尾牙一輪一輪抽獎。</div>

  <section>
    <h2>抽籤</h2>
    <form class="tool" data-tool="draw" autocomplete="off">
      <fieldset>
        ${seg("抽籤方式", [["pick", "抽幾位"], ["wheel", "轉盤"], ["group", "分組"], ["order", "排順序"], ["num", "抽號碼"]])}
        <div id="drawNames"><label class="field">名單（一行一個，或用逗號、頓號隔開）<textarea name="list" rows="6">火鍋
牛肉麵
壽司
便當
水餃
義大利麵</textarea></label></div>
        <div class="fields">
          <label class="field" id="drawN">一次抽幾位<input name="n" inputmode="numeric" value="1"></label>
          <label class="field" id="drawK" hidden>分成幾組<input name="k" inputmode="numeric" value="2"></label>
        </div>
        <div class="fields" id="drawNum" hidden><label class="field">最小號碼<input name="lo" inputmode="numeric" value="1"></label><label class="field">最大號碼<input name="hi" inputmode="numeric" value="100"></label><label class="field">抽幾個<input name="cnt" inputmode="numeric" value="3"></label></div>
        <label class="check" id="drawOnce"><input type="checkbox" name="once" checked> 抽過的不再抽</label>
        <div class="note" id="drawCount"></div>
      </fieldset>
      <div id="wheelBox" hidden><canvas id="wheel" width="720" height="720" aria-hidden="true"></canvas></div>
      <div class="dy-row"><button type="button" class="dy-main" id="drawGo">開始抽籤</button><button type="button" class="copy" id="drawReset" hidden>重新開始</button></div>
      <div class="result dy-out" id="drawOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>尾牙抽獎怎麼抽比較順？</h2>
    <ol>
      <li><b>從小獎抽到大獎</b>。人數多的獎項選「抽幾位」一次抽完，最後的大獎再用轉盤，現場比較有氣氛。</li>
      <li><b>先講好規則</b>：不在場算不算、能不能重複中獎、主管參不參加。規則寫在簡報第一頁，抽到爭議時才有依據。</li>
      <li><b>當天先試抽一次</b>，確認名單完整，再按「重新開始」清掉紀錄。</li>
      <li><b>每抽完一輪就複製結果</b>，貼進記事本或群組。重新整理網頁後，抽獎紀錄會消失。</li>
    </ol>
    <h3>中獎要扣多少稅？</h3>
    ${tbl(["中獎的人", "獎金或獎品價值", "公司先扣"], [["住在台灣的員工", "2 萬元以下", "不用先扣，隔年報稅時仍要申報"], ["住在台灣的員工", "超過 2 萬元", "全額的 10%"], ["非居住者（一年內在台灣未滿 183 天）", "不論多少", "全額的 20%"]])}
    ${cards("實物獎品也算", "抽到電視或機車，一樣用獎品價值計算。價值 5 萬元的手機，公司要先扣 5,000 元稅款，通常會請中獎的人先付這筆錢再領獎品。",
      "主辦的人要注意", ["扣稅是用獎品全額計算，不是只算超過的部分。", "獎品是公司買的，用發票金額當價值；廠商贊助的，用市價估。", "公司要保留中獎人簽收單和身分資料，隔年 1 月申報扣免繳憑單。"],
      "尾牙前後", [["/tools/year-end-bonus/", "年終獎金計算機", "年終扣完稅和補充保費，實際拿多少"], ["/tools/split-bill/", "分帳計算機", "部門聚餐平分、壽星免付"]])}
  </section>

  <section>
    <h2>說明與更新紀錄</h2>
    <ul>
      <li>亂數來源是瀏覽器的 <code>crypto.getRandomValues</code>，並排除取餘數造成的偏差。</li>
      <li>機會中獎扣繳率：<a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=G0340028">各類所得扣繳率標準</a>，居住者 10%、非居住者 20%；居住者每次應扣稅額不超過 2,000 元免扣。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [["2026/12/27", "上線：抽多位、轉盤、分組、排順序、抽號碼"]])}
  </section>`,
  });

  // ================= QR code =================
  out.qr = make({
    path: "/tools/qr-code/", crumb: "QR code 產生器", app: "QR code 產生器", start: "製作 QR code",
    title: "QR code 產生器｜網址、Wi-Fi 免輸入密碼，免註冊、不會過期",
    h1: "QR code 產生器<br>網址、Wi-Fi、電話都能做",
    desc: "免費製作 QR code：貼上網址或文字、把家裡 Wi-Fi 做成掃了就連，或做成一掃就撥號的電話。可下載 PNG 和印刷用 SVG，沒有轉址、不會過期，內容不會上傳。",
    disclaimer: "請在大量印製前，先用不同手機實際掃描確認。",
    faq: [
      ["這裡做的 QR code 會過期嗎？", "不會。內容直接寫在圖案裡，沒有經過任何轉址服務。只要原本的網址還在，QR code 就一直有效。"],
      ["做好之後可以改網址嗎？", "不能，改了內容就是另一張圖。如果之後可能換網址，先做一個自己能控制的固定網址，再把它做成 QR code。"],
      ["Wi-Fi 的 QR code 怎麼用？", "iPhone 和 Android 手機打開相機對準圖案，點跳出來的提示就會連線。印出來貼在客廳，客人不用再問密碼。"],
      ["為什麼掃不出來？", "通常是印太小、反光、圖案顏色太淡，或白邊被裁掉。四周至少要留 4 格寬的白邊，本頁下載的圖已經包含。"],
      ["容錯要選哪一個？", "放在螢幕或名片上選「中」就夠。要貼在戶外、可能磨損，選「高」或「最高」，但圖案會比較密，要印大一點。"],
    ],
    body: `
  <div class="answer">選類型、填內容，右邊就會出現 QR code。圖案是在<b>你的裝置上</b>畫出來的，網址和 Wi-Fi 密碼都不會傳出去，也<b>不會過期</b>。</div>

  <section>
    <h2>製作 QR code</h2>
    <form class="tool" data-tool="qr" autocomplete="off">
      <fieldset>
        ${seg("內容類型", [["text", "網址或文字"], ["wifi", "Wi-Fi"], ["tel", "電話"]])}
        <div id="qrText"><label class="field">網址或文字<textarea name="text" rows="3">https://fangjiatw.com/</textarea></label></div>
        <div id="qrWifi" class="fields" hidden><label class="field">Wi-Fi 名稱（SSID，大小寫要一樣）<input name="ssid"></label><label class="field">密碼（沒有就留空）<input name="pass"></label><label class="check"><input type="checkbox" name="hid"> 這是隱藏的網路</label></div>
        <div id="qrTel" hidden><label class="field">電話號碼<input name="tel" inputmode="tel" placeholder="例如：0912345678、+886223456789"></label></div>
        <div class="fields"><label class="field">容錯<select name="level"><option value="L">低（7%）</option><option value="M" selected>中（15%）</option><option value="Q">高（25%）</option><option value="H">最高（30%）</option></select></label>
        <label class="field">顏色<select name="color"><option value="#000000">黑</option><option value="#176B50">墨綠</option><option value="#1B3F73">深藍</option><option value="#8A1C2B">酒紅</option></select></label></div>
      </fieldset>
      <div class="result" id="qrOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>要印多大才掃得到？</h2>
    <p>簡單的抓法是：掃描距離除以 10，就是圖案的邊長。</p>
    ${tbl(["放在哪裡", "大約的掃描距離", "建議邊長"], [["名片、菜單", "20 公分", "2 公分以上"], ["桌牌、收銀台", "40 公分", "4 公分"], ["公布欄海報", "1 公尺", "10 公分"], ["活動看板", "3 公尺", "30 公分"]])}
    ${cards("網址越短越好掃", "字數越多，格子就越密。同樣印 2 公分，短網址每一格都看得清楚，帶一長串追蹤碼的網址就容易失敗。把網址裡「?」後面的追蹤參數刪掉，通常還是打得開。",
      "印之前先確認", ["深色圖案配淺色底，不要反過來。", "SVG 放大不會糊，交給印刷廠用 SVG；放簡報或 LINE 用 PNG。", "Wi-Fi 密碼會寫在圖案裡，任何掃到的人都看得到，不要貼在公開場所。", "用 iPhone 和 Android 各掃一次。"],
      "常一起用的工具", [["/tools/speed-test/", "網速測試", "確認貼 QR code 的位置收得到 Wi-Fi"], ["/tools/pdf/", "PDF 合併與圖片轉 PDF", "把海報和說明合成一個檔案"]])}
  </section>

  <section>
    <h2>說明與更新紀錄</h2>
    <ul>
      <li>圖案依 QR code 國際標準 ISO/IEC 18004 產生，已和常用的開放原始碼程式逐格比對。</li>
      <li>「QR Code」是 DENSO WAVE 的註冊商標。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [["2026/12/27", "上線：網址文字、Wi-Fi、電話，PNG 與 SVG 下載"]])}
  </section>`,
  });

  // ================= BMI =================
  const hs = []; for (let h = 150; h <= 190; h += 5) hs.push(h);
  const rng = [160, 165, 170, 175].map(h => [h, D.bmi(h, 60)]);
  out.bmi = make({
    path: "/tools/bmi/", crumb: "BMI 計算機", app: "BMI 計算機", start: "算 BMI", category: "HealthApplication",
    title: "BMI 計算機｜台灣標準 18.5～24，附身高體重對照表與腰圍",
    h1: "BMI 計算機<br>用台灣標準，看健康體重是幾公斤",
    desc: `輸入身高體重算出 BMI，依國民健康署標準判斷過輕、健康、過重或肥胖，並告訴你這個身高的健康體重範圍。例如 ${rng[2][0]} 公分是 ${rng[2][1].min.toFixed(1)}～${rng[2][1].max.toFixed(1)} 公斤。附腰圍判斷與對照表。`,
    disclaimer: "本頁結果僅供一般健康參考，不能取代醫師診斷。有慢性病、懷孕或想大幅減重，請先諮詢醫師或營養師。",
    faq: [
      ["BMI 怎麼算？", "體重（公斤）除以身高（公尺）的平方。身高 170 公分、體重 65 公斤，就是 65 ÷ (1.7 × 1.7)，BMI 約 22.5。"],
      ["台灣的 BMI 標準是多少？", "18 歲以上，18.5 以上、未滿 24 是健康體重；24 以上是過重，27 以上是肥胖。世界衛生組織常見的過重標準是 25，台灣用的標準比較嚴。"],
      ["肌肉多的人 BMI 會不準嗎？", "會。BMI 只看身高體重，分不出肌肉和脂肪。有重訓習慣的人可能被算成過重，年長者則可能體重正常但肌肉太少。加看腰圍比較準。"],
      ["小孩可以用這個標準嗎？", "不行。未滿 18 歲要對照同年齡、同性別的標準，不能直接看 24 或 27。家長可以對照兒童健康手冊的生長曲線，或請學校護理師、小兒科醫師判斷。"],
      ["基礎代謝率是什麼？", "整天躺著不動，身體維持呼吸、心跳需要的熱量。本頁用 Mifflin-St Jeor 公式估計，和實際值可能差一成左右，不能當作每天該吃多少的唯一依據。"],
    ],
    body: `
  <div class="answer">台灣成人的健康 BMI 是 <b>18.5 以上、未滿 24</b>。換成體重，${rng.map(([h, b]) => `${h} 公分是 <b>${b.min.toFixed(1)}～${b.max.toFixed(1)}</b> 公斤`).join("、")}。</div>

  <section>
    <h2>計算 BMI</h2>
    <form class="tool" data-tool="bmi" autocomplete="off">
      <fieldset>
        <legend>身高和體重</legend>
        <div class="fields"><label class="field">身高（公分）<input name="cm" inputmode="decimal" value="170"></label><label class="field">體重（公斤）<input name="kg" inputmode="decimal" value="65"></label></div>
        <div class="dy-inv">下面三項可以不填。填了會多判斷腰圍和基礎代謝率。</div>
        <div class="fields"><label class="field">性別<select name="sex"><option value="">不填</option><option value="f">女</option><option value="m">男</option></select></label><label class="field">年齡<input name="age" inputmode="numeric"></label><label class="field">腰圍（公分）<input name="waist" inputmode="decimal"></label></div>
      </fieldset>
      <div class="result" id="bmiOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>台灣成人 BMI 分級</h2>
    ${tbl(["分級", "BMI", "身高 170 公分時的體重"], D.BMI_CUTS.map(([hi, name], i) => { const lo = i ? D.BMI_CUTS[i - 1][0] : 0, k = v => (v * 1.7 * 1.7).toFixed(1); return [`<b>${name}</b>`, i === 0 ? `未滿 ${hi}` : hi === Infinity ? `${lo} 以上` : `${lo} 以上、未滿 ${hi}`, i === 0 ? `未滿 ${k(hi)} 公斤` : hi === Infinity ? `${k(lo)} 公斤以上` : `${k(lo)} 以上、未滿 ${k(hi)} 公斤`]; }))}
    ${cards("腰圍有時比體重重要", "腰圍反映內臟脂肪。男性 90 公分以上、女性 80 公分以上就算過大，就算 BMI 正常也要留意血壓、血糖和血脂。量的時候站直、自然吐氣，皮尺繞過肋骨下緣和骨盆上緣的中間。",
      "看結果時注意", ["同一天早晚體重可能差 1～2 公斤，固定在早上起床後量比較準。", "孕婦、哺乳中的媽媽和運動員，不適合直接套用這個標準。", "過輕也有風險。突然變瘦又找不到原因，應該就醫檢查。"],
      "其他常用工具", [["/tools/unit/", "單位換算器", "公斤、台斤、磅，公分、吋互換"], ["/tools/date/", "日期計算機", "算算距離目標日還有幾週"]])}
  </section>

  <section>
    <h2>身高體重對照表</h2>
    <p>找到自己的身高，體重落在中間那欄就是健康範圍。</p>
    ${tbl(["身高", "健康體重", "過重從", "肥胖從"], hs.map(h => { const b = D.bmi(h, 60), up = v => (Math.ceil(+(v * h * h / 1000).toFixed(6)) / 10).toFixed(1); return [`${h} 公分`, `${b.min.toFixed(1)}～${b.max.toFixed(1)} 公斤`, `${up(24)} 公斤`, `${up(27)} 公斤`]; }))}
  </section>

  <section>
    <h2>計算依據與更新紀錄</h2>
    <ul>
      <li>成人 BMI 與腰圍標準：<a href="https://www.hpa.gov.tw/Pages/Detail.aspx?nodeid=542&amp;pid=9737">衛生福利部國民健康署</a>、<a href="https://www.mohw.gov.tw/cp-16-42429-1.html">衛生福利部</a>。</li>
      <li>基礎代謝率：Mifflin-St Jeor 公式，10 × 體重 ＋ 6.25 × 身高 − 5 × 年齡，男性加 5、女性減 161。</li>
      <li>身高、體重和年齡都在你的瀏覽器裡計算，不會傳到本站。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [["2026/12/27", "上線：BMI、健康體重範圍、腰圍判斷、基礎代謝率估計"]])}
  </section>`,
  });

  // ================= 時差 =================
  const CITY = [["台灣", "Asia/Taipei"], ["日本", "Asia/Tokyo"], ["韓國", "Asia/Seoul"], ["香港", "Asia/Hong_Kong"], ["中國", "Asia/Shanghai"], ["新加坡", "Asia/Singapore"], ["馬來西亞", "Asia/Kuala_Lumpur"], ["泰國", "Asia/Bangkok"], ["越南", "Asia/Ho_Chi_Minh"], ["菲律賓", "Asia/Manila"], ["印尼 雅加達", "Asia/Jakarta"], ["印尼 峇里島", "Asia/Makassar"], ["印度", "Asia/Kolkata"], ["杜拜", "Asia/Dubai"], ["土耳其", "Europe/Istanbul"], ["英國", "Europe/London"], ["法國 巴黎", "Europe/Paris"], ["德國", "Europe/Berlin"], ["義大利", "Europe/Rome"], ["西班牙", "Europe/Madrid"], ["荷蘭", "Europe/Amsterdam"], ["瑞士", "Europe/Zurich"], ["捷克 布拉格", "Europe/Prague"], ["芬蘭", "Europe/Helsinki"], ["冰島", "Atlantic/Reykjavik"], ["埃及", "Africa/Cairo"], ["美國 紐約（東岸）", "America/New_York"], ["美國 芝加哥（中部）", "America/Chicago"], ["美國 丹佛（山區）", "America/Denver"], ["美國 洛杉磯（西岸）", "America/Los_Angeles"], ["美國 夏威夷", "Pacific/Honolulu"], ["加拿大 多倫多", "America/Toronto"], ["加拿大 溫哥華", "America/Vancouver"], ["澳洲 雪梨", "Australia/Sydney"], ["澳洲 墨爾本", "Australia/Melbourne"], ["澳洲 布里斯本", "Australia/Brisbane"], ["澳洲 伯斯", "Australia/Perth"], ["紐西蘭", "Pacific/Auckland"], ["關島", "Pacific/Guam"], ["帛琉", "Pacific/Palau"]];
  const Y = 2027, rel = (tz, ms) => D.offset(tz, ms) - 480, hh = m => { const t = 9 * 60 + m, d = Math.floor(t / 1440), x = ((t % 1440) + 1440) % 1440; return `${d < 0 ? "前一天 " : d > 0 ? "隔天 " : ""}${p2(Math.floor(x / 60))}:${p2(x % 60)}`; };
  const tzRow = ([n, tz]) => { const a = rel(tz, Date.UTC(Y, 0, 15)), b = rel(tz, Date.UTC(Y, 6, 15)); return [n, D.diffText(a), a === b ? "全年相同" : D.diffText(b), hh(a)]; };
  const local = (tz, at) => { const x = new Date(D.wall(tz, at)); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}（${W[x.getUTCDay()]}）`; };
  const dst = [["美國本土、加拿大", "America/New_York"], ["英國", "Europe/London"], ["法國、德國、義大利等歐洲國家", "Europe/Paris"], ["澳洲 雪梨、墨爾本", "Australia/Sydney"], ["紐西蘭", "Pacific/Auckland"]].map(([n, tz]) => { const s = D.shifts(tz, Y); if (s.length !== 2) throw new Error(tz + " 日光節約資料異常"); return [n, tz, s]; });
  const opt = sel => CITY.map(([n, z]) => `<option value="${z}"${z === sel ? " selected" : ""}>${n}</option>`).join("");
  const ny = "America/New_York", nyS = D.shifts(ny, Y);
  out.tz = make({
    path: "/tools/time-zone/", crumb: "時差換算", app: "世界時間與時差換算", start: "換算時差",
    title: "時差換算｜世界時間查詢，日本、美國、歐洲和台灣差幾小時",
    h1: "時差換算<br>那邊現在幾點、方便打電話嗎",
    desc: `查世界各地現在時間，換算台灣和日本、韓國、美國、歐洲、澳洲的時差，自動處理日光節約時間。附 ${Y} 年各國夏令時間開始和結束日期。`,
    disclaimer: "時區資料依瀏覽器內建的國際時區資料庫，各國臨時調整時間時請以當地公告為準。",
    faq: [
      ["日本和台灣差幾小時？", "日本比台灣快 1 小時，全年相同。台灣早上 9 點，日本是早上 10 點。韓國也一樣快 1 小時。"],
      ["美國和台灣差幾小時？", `看地區和季節。紐約冬天慢 13 小時、夏天慢 12 小時；洛杉磯冬天慢 16 小時、夏天慢 15 小時。${Y} 年美國的日光節約時間從 ${local(ny, nyS[0].at)} 到 ${local(ny, nyS[1].at)}。`],
      ["日光節約時間是什麼？", "部分國家在夏天把時鐘撥快 1 小時，讓傍晚天色亮久一點，也叫夏令時間。台灣、日本、韓國和東南亞現在都沒有實施。"],
      ["機票上的時間是哪裡的時間？", "起飛和抵達都寫當地時間。計算飛行時數要先扣掉時差，例如台北 9:00 起飛、東京 13:00 抵達，看起來 4 小時，實際飛約 3 小時。"],
      ["買國外演唱會門票，要怎麼換算開賣時間？", "在上面選活動所在地，輸入官網寫的開賣日期和時間，再把另一邊設成台灣。跨午夜時日期會變，本頁會直接標出是同一天還是隔天。"],
    ],
    body: `
  <div class="answer">日本、韓國比台灣<b>快 1 小時</b>，泰國、越南<b>慢 1 小時</b>，香港、新加坡、中國<b>沒有時差</b>。美國和歐洲冬天、夏天差的時數不同，用下面的工具選日期最準。</div>

  <section>
    <h2>換算兩地時間</h2>
    <form class="tool" data-tool="tz" autocomplete="off">
      <fieldset>
        <legend>某地的時間，換成另一地是幾點？</legend>
        <div class="fields"><label class="field">從<select name="from">${opt("Asia/Taipei")}</select></label><label class="field">換成<select name="to">${opt("America/New_York")}</select></label></div>
        <label class="field">出發地的日期和時間<input name="at" type="datetime-local"></label>
        <div class="dy-row"><button type="button" class="copy" id="tzSwap">⇄ 兩地對調</button><button type="button" class="copy" id="tzNow">用現在時間</button></div>
      </fieldset>
      <div class="result" id="tzOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>現在各地幾點？</h2>
    <p>深色代表當地是晚上 10 點到早上 7 點，先別打電話。</p>
    <div class="tz-clock" id="tzClock">${["Asia/Taipei", "Asia/Tokyo", "Asia/Bangkok", "Australia/Sydney", "Europe/London", "Europe/Paris", "America/New_York", "America/Los_Angeles"].map(z => `<div data-tz="${z}"><span>${CITY.find(c => c[1] === z)[0]}</span><b>--:--</b><small>&nbsp;</small></div>`).join("")}</div>
  </section>

  <section>
    <h2>各國和台灣的時差</h2>
    <p>最右邊是台灣早上 9 點時，當地冬天（1 月）的時間。</p>
    ${tbl(["國家／城市", "1 月", "7 月", "台灣 9:00 時"], CITY.slice(1).map(tzRow))}
  </section>

  <section>
    <h2>${Y} 年日光節約時間</h2>
    <p>換時間的那幾天最容易記錯會議和班機。日期是當地日期。</p>
    ${tbl(["地區", "上半年換時間", "下半年換時間"], dst.map(([n, tz, s]) => { const f = x => `${local(tz, x.at)}${x.off > D.offset(tz, x.at - 6e5) ? "撥快" : "撥慢"} 1 小時`; return [n, f(s[0]), f(s[1])]; }))}
    ${cards("南半球剛好相反", "澳洲和紐西蘭的夏天在 12 月到 2 月，所以台灣過年去雪梨時，當地正在實施日光節約，比台灣快 3 小時；7 月去就只快 2 小時。",
      "安排行程時注意", ["美國亞利桑那州大部分地區和夏威夷，全年不調整時間。", "澳洲的布里斯本和伯斯也不調整，和雪梨的時差會隨季節改變。", "手機到國外通常會自動換時間，但鬧鐘和行事曆要先確認時區設定。"],
      "出國前也可以看", [["/tools/currency/", "匯率換算", "日圓、美元、韓元換成台幣"], ["/2027/qingjia/", "2027 請假攻略", "9 個連假怎麼請假出國"]])}
  </section>

  <section>
    <h2>資料來源與更新紀錄</h2>
    <ul><li>時差與日光節約日期：國際通用的 IANA 時區資料庫，由瀏覽器內建資料即時計算。${Y} 年日期由程式算出。</li></ul>
    ${tbl(["日期", "更新內容"], [["2026/12/27", `上線：兩地時間換算、世界時鐘、${Y} 年日光節約日期`]])}
  </section>`,
  });

  // ================= 顏文字與符號 =================
  const e = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const SYM = [
    ["常用標點", "標點 括號 引號 刪節號 破折號 書名號", "「 」 『 』 （ ） 【 】 〔 〕 《 》 〈 〉 、 ， 。 ； ： ？ ！ … —— ～ ・ ‧ ※ 〃 § ¶"],
    ["打勾、星星、愛心", "打勾 勾勾 叉叉 星星 愛心 圓點 方塊 三角形 裝飾", "✓ ✔ ✗ ✘ ☑ ☐ ☒ ★ ☆ ✦ ✧ ✩ ♥ ♡ ❤ ● ○ ◎ ◆ ◇ ■ □ ▲ △ ▼ ▽ ▶ ◀ ♪ ♫ ☀ ☁ ☂ ☎ ✉ ✿ ❀ ♻ ♨"],
    ["箭頭", "箭頭 上下左右 方向", "→ ← ↑ ↓ ↔ ↕ ↗ ↘ ↙ ↖ ⇒ ⇐ ⇔ ⇧ ⇩ ➜ ➤ ↩ ↪ ↻ ⤴ ⤵"],
    ["數字圈圈與編號", "數字 圈圈 編號 圓圈 羅馬數字", "① ② ③ ④ ⑤ ⑥ ⑦ ⑧ ⑨ ⑩ ⑪ ⑫ ⑬ ⑭ ⑮ ⑯ ⑰ ⑱ ⑲ ⑳ ❶ ❷ ❸ ❹ ❺ ❻ ❼ ❽ ❾ ❿ Ⅰ Ⅱ Ⅲ Ⅳ Ⅴ Ⅵ Ⅶ Ⅷ Ⅸ Ⅹ"],
    ["數學與單位", "數學 單位 平方公尺 度 攝氏 次方 分數", "± × ÷ ≠ ≈ ≤ ≥ ∞ √ ∑ π ∠ ⊥ ∥ ∵ ∴ ° ℃ ℉ ㎡ ㎥ ㎝ ㎜ ㎞ ㎏ ㏄ ² ³ ₁ ₂ ½ ⅓ ¼ ¾ ‰ ％ Ω μ α β γ θ λ Δ"],
    ["錢與商標", "貨幣 錢 日圓 歐元 商標 版權 註冊", "$ ¥ € £ ₩ ฿ ₫ ₱ ₹ ¢ © ® ™ № ℡ ㊣ ㊕ ㊗ ㊙"],
    ["注音符號", "注音 ㄅㄆㄇ 聲調 輕聲", "ㄅ ㄆ ㄇ ㄈ ㄉ ㄊ ㄋ ㄌ ㄍ ㄎ ㄏ ㄐ ㄑ ㄒ ㄓ ㄔ ㄕ ㄖ ㄗ ㄘ ㄙ ㄧ ㄨ ㄩ ㄚ ㄛ ㄜ ㄝ ㄞ ㄟ ㄠ ㄡ ㄢ ㄣ ㄤ ㄥ ㄦ ˙ ˊ ˇ ˋ"],
  ];
  const KAO = [
    ["開心", "開心 高興 笑 讚", ["(^_^)", "(＾▽＾)", "(≧▽≦)", "ヽ(・∀・)ノ", "(*´∀`)~♥", "(๑•̀ㅂ•́)و✧", "＼(^o^)／", "(´▽`ʃ♡ƪ)", "٩(๑❛ᴗ❛๑)۶", "d(`･∀･)b"]],
    ["難過、哭", "難過 哭 傷心 QQ", ["(T_T)", "QAQ", "QQ", "(；′⌒`)", "(´;ω;`)", "｡ﾟ(ﾟ´Д｀ﾟ)ﾟ｡", "(ಥ_ಥ)", "இдஇ", "(つд⊂)"]],
    ["生氣、翻桌", "生氣 翻桌 怒 火大", ["(╯°□°）╯︵ ┻━┻", "(╬ﾟдﾟ)", "(＃`Д´)", "(｀へ´≠)", "ヽ(#`Д´)ﾉ", "┬─┬ ノ( ゜-゜ノ)", "(▼皿▼#)"]],
    ["無奈、傻眼", "無奈 傻眼 攤手 無言 尷尬", ["¯\\_(ツ)_/¯", "╮(╯_╰)╭", "(´･_･`)", "(￣▽￣)\"", "= =", "(ﾟдﾟ)", "(；´д｀)ゞ", "ಠ_ಠ", "( ˘•ω•˘ )"]],
    ["驚訝", "驚訝 嚇到 驚恐", ["(⊙_⊙)", "Σ(ﾟДﾟ；≡；ﾟдﾟ)", "(°ロ°)", "w(ﾟДﾟ)w", "Σ(っ °Д °;)っ", "(ʘᗩʘ')"]],
    ["害羞、喜歡", "害羞 喜歡 愛 臉紅 抱抱", ["(⁄ ⁄•⁄ω⁄•⁄ ⁄)", "(*/ω＼*)", "(っ´▽`)っ", "(づ｡◕‿‿◕｡)づ", "(♡˙︶˙♡)", "( ˘ ³˘)♥", "(灬ºωº灬)"]],
    ["加油、拜託、道歉", "加油 拜託 道歉 對不起 謝謝", ["(ง •̀_•́)ง", "ᕦ(ò_óˇ)ᕤ", "m(_ _)m", "(人´∀`)", "<(_ _)>", "(｡ŏ_ŏ)", "_(:3 」∠ )_"]],
    ["打招呼、晚安", "打招呼 晚安 睡覺 哈囉 掰掰", ["(´･ω･)ﾉ", "ヾ(＾∇＾)", "(￣▽￣)ノ", "( ´ ▽ ` )ﾉ", "(－_－) zzZ", "(｡-ω-)zzz", "(:3[▓▓]"]],
    ["動物", "動物 貓 狗 熊 兔子", ["ฅ^•ﻌ•^ฅ", "(=^･ω･^=)", "ʕ•ᴥ•ʔ", "U・ᴥ・U", "(・(ｪ)・)", "(\\_/)", "<・)))><<", "(๑•ω•๑)"]],
  ];
  const grid = (name, key, list, kao) => `    <div data-sym="${key.toLowerCase()} ${name}"><h3>${name}</h3><div class="sym-grid${kao ? " kao" : ""}">${list.map(x => `<button type="button">${e(x)}</button>`).join("")}</div></div>`;
  const total = SYM.reduce((s, x) => s + x[2].split(" ").length, 0) + KAO.reduce((s, x) => s + x[2].length, 0);
  out.sym = make({
    path: "/tools/symbols/", crumb: "顏文字與特殊符號", app: "顏文字與特殊符號", start: "找符號",
    title: "顏文字、特殊符號大全｜點一下就複製，打勾、箭頭、平方公尺、注音",
    h1: "顏文字與特殊符號<br>點一下就複製，直接貼上",
    desc: `收錄 ${total} 個常用顏文字和特殊符號：打勾、星星、箭頭、圈圈數字、平方公尺、攝氏、注音符號，點一下就複製到剪貼簿。附 Windows、Mac、手機打符號的方法。`,
    disclaimer: "部分符號在舊手機或特定字型可能顯示成方框。",
    faq: [
      ["平方公尺的符號怎麼打？", "在上面「數學與單位」點 ㎡ 就會複製。也可以打英文 m 再加上標 ²，寫成 m²，正式文件用這種比較不會顯示成方框。"],
      ["打勾符號怎麼打？", "點上面的 ✓ 或 ✔ 複製即可。在 Word 裡，也可以輸入 2713 再按 Alt+X，會變成 ✓。"],
      ["為什麼貼上後變成方框或問號？", "對方的裝置或字型沒有這個符號。換成比較基本的，例如用 ○、★、→ 代替少見的裝飾符號，幾乎所有裝置都能顯示。"],
      ["Windows 有內建的符號表嗎？", "有。按 Windows 鍵加句號（.）會打開表情符號面板，裡面有顏文字和符號分頁。"],
      ["檔案名稱可以用這些符號嗎？", "大部分可以，但 Windows 檔名不能用半形的 \\ / : * ? \" < > | 這 9 個。檔案要傳給別人或上傳到系統時，建議只用中文、英文、數字和底線。"],
    ],
    body: `
  <div class="answer">找到要的符號，<b>點一下就複製</b>，再到 LINE、Word 或 IG 貼上。輸入「打勾」「箭頭」「貓」可以快速篩選。</div>

  <section>
    <h2>搜尋符號</h2>
    <form class="tool" data-tool="symbols" autocomplete="off">
      <label class="field">想找什麼？<input name="q" type="search" placeholder="例如：打勾、箭頭、平方公尺、哭、貓"></label>
      <div><div class="dy-inv" style="margin-bottom:6px">最近用過</div><div id="symRecent"></div></div>
      <div class="note" id="symNone" hidden>沒有符合的符號，換個詞試試，例如「星星」「生氣」「單位」。</div>
    </form>
    <div id="symSay" role="status" aria-live="polite"></div>
  </section>

  <section>
    <h2>特殊符號</h2>
${SYM.map(([n, k, l]) => grid(n, k, l.split(" "))).join("\n")}
  </section>

  <section>
    <h2>顏文字</h2>
${KAO.map(([n, k, l]) => grid(n, k, l, true)).join("\n")}
  </section>

  <section>
    <h2>不開網頁，怎麼直接打出來？</h2>
    ${tbl(["裝置", "方法"], [["Windows 10、11", "按 Windows 鍵＋句號（.），選顏文字或符號分頁"], ["Mac", "按 Control＋Command＋空白鍵，打開字元檢視器"], ["iPhone 注音鍵盤", "切到 123 頁，點 ^_^ 就有顏文字"], ["Android（Gboard）", "點笑臉圖示，再選下方的 :-) 分頁"]])}
    ${cards("常用的可以做成快速輸入", "iPhone 在「設定 › 一般 › 鍵盤 › 替代文字」，可以把「打勾」設成 ✓。之後打這兩個字，鍵盤上方就會跳出符號。Gboard 的個人字典也有同樣的功能。",
      "用在正式文件時注意", ["履歷、公文和合約不要用裝飾符號，條列用一般項目符號就好。", "報價單的單位寫 m²、kg，比 ㎡、㎏ 這種擠在一格的字安全。", "全形和半形是不同的字，網址和電子郵件一定要用半形。"],
      "其他文字相關工具", [["/tools/qr-code/", "QR code 產生器", "把文字或網址變成圖案"], ["/tools/unit/", "單位換算器", "平方公尺換坪、公斤換台斤"]])}
  </section>

  <section>
    <h2>更新紀錄</h2>
    ${tbl(["日期", "更新內容"], [["2026/12/27", `上線：${SYM.length} 類特殊符號、${KAO.length} 類顏文字，共 ${total} 個`]])}
  </section>`,
  });

  // ================= PDF =================
  out.pdf = make({
    path: "/tools/pdf/", crumb: "PDF 合併、圖片轉 PDF", app: "PDF 合併與圖片轉 PDF", start: "開始使用", badges: [LOCAL, "檔案不會上傳", "沒有浮水印"],
    title: "PDF 合併、JPG 轉 PDF｜檔案不上傳，免費、無浮水印",
    h1: "PDF 合併、圖片轉 PDF<br>檔案留在自己電腦裡",
    desc: "免費合併 PDF、把 JPG 和 PNG 照片轉成一個 PDF，或從 PDF 取出需要的幾頁。全部在瀏覽器裡處理，檔案不會上傳，沒有浮水印和次數限制。報稅、租屋、投履歷都用得到。",
    disclaimer: "處理前請保留原始檔案。送件前請打開成品，確認頁數和內容。",
    faq: [
      ["檔案真的不會上傳嗎？", "不會。讀檔和合併都由你的瀏覽器完成，本站收不到檔案。網頁打開後把網路關掉再操作，處理程式載入後一樣可以用。"],
      ["有密碼的 PDF 可以合併嗎？", "不行，要先解除密碼。知道密碼的話，用瀏覽器打開檔案、輸入密碼，再選「列印」並存成 PDF，新的檔案就沒有密碼。"],
      ["檔案大小有限制嗎？", "本站沒有設限，但會受裝置記憶體影響。電腦處理 100 MB 左右通常沒問題，手機建議一次不要超過 30 MB。"],
      ["iPhone 照片轉不了怎麼辦？", "iPhone 預設的 HEIC 格式，多數瀏覽器打不開。可以到「設定 › 相機 › 格式」選「最相容」，之後拍的就是 JPG；已經拍好的，用 LINE 傳給自己再存下來，通常會變成 JPG。"],
      ["轉成 PDF 之後可以選取文字嗎？", "圖片轉的 PDF 還是圖片，不能選字或搜尋。需要文字的話，要用有文字辨識（OCR）功能的軟體。"],
    ],
    body: `
  <div class="answer">選好檔案、排好順序，按一下就下載成品。檔案<b>只在你的裝置裡處理，不會上傳</b>，所以身分證影本、薪資單這類文件也能安心合併。</div>

  <section>
    <h2>處理檔案</h2>
    <form class="tool" data-tool="pdf" data-lib="/assets/tools/vendor/pdf-lib.min.js?v=1.17.1" autocomplete="off">
      ${seg("功能", [["merge", "合併 PDF"], ["image", "圖片轉 PDF"], ["split", "取出頁面"]])}
      <label class="pdf-drop" id="pdfDrop"><b>點這裡選檔案</b><span class="note" id="pdfHint">選兩個以上的 PDF 檔</span><span class="note">也可以把檔案拖進來</span><input type="file" id="pdfFile" accept="application/pdf,.pdf" multiple></label>
      <ol class="pdf-list" id="pdfList"></ol>
      <label class="field" id="pdfRange" hidden>要取出哪幾頁？<input name="range" value="1" placeholder="例如：1-3,5,8-"></label>
      <label class="field" id="pdfSize" hidden>頁面大小<select name="size"><option value="a4">A4，圖片置中（適合列印、送件）</option><option value="fit">跟著圖片大小，沒有白邊</option></select></label>
      <button type="button" class="dy-main" id="pdfGo" disabled>合併成一個 PDF</button>
      <div class="note" id="pdfMsg" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>什麼時候會用到？</h2>
    ${tbl(["情境", "用哪個功能", "小提醒"], [["投履歷要附作品和證書", "合併 PDF", "履歷放第一份，檔名寫「姓名_應徵職稱」"], ["手機拍的收據要報帳", "圖片轉 PDF", "依日期排好再轉，會計比較好核對"], ["租屋、貸款要送財力證明", "合併 PDF", "影本上先註明「僅供某某用途使用」再合併"], ["銀行對帳單只要其中一頁", "取出頁面", "頁碼看 PDF 軟體的頁數，不是紙上印的頁碼"], ["雙面掃描順序相反", "取出頁面", "輸入 6-1 會倒著排，第 6 頁變成第一頁"]])}
    ${cards("為什麼不上傳比較好", "很多免費的線上 PDF 服務要先把檔案傳到對方主機。證件、薪資單和合約上有身分證字號和帳號，傳出去後就很難確定有沒有被留下來。在自己的瀏覽器處理，就沒有這個問題。",
      "送出前檢查", ["打開成品從頭翻一次，看有沒有漏頁或頁面方向不對。", "電子簽章在合併後會失效，有簽章的合約請保留原始檔。", "可以填寫的表單欄位，合併後可能變成空白，請先填好、列印成 PDF 再合併。", "照片轉檔時會把長邊縮到 2,600 像素，一般列印足夠清楚。"],
      "常一起用的工具", [["/tools/income-tax/", "所得稅試算", "整理扣除額單據前，先看要繳多少"], ["/tools/image-converter/", "圖片轉檔", "WebP、PNG、JFIF 轉成 JPG"]])}
  </section>

  <section>
    <h2>說明與更新紀錄</h2>
    <ul><li>使用開放原始碼的 <a href="https://pdf-lib.js.org/">pdf-lib</a> 1.17.1（MIT 授權），程式放在本站，不連到第三方。</li></ul>
    ${tbl(["日期", "更新內容"], [["2026/12/27", "上線：合併 PDF、圖片轉 PDF、取出頁面"]])}
  </section>`,
  });

  // ================= 圖片轉檔 =================
  out.image = make({
    path: "/tools/image-converter/", crumb: "圖片轉檔", app: "圖片轉檔工具", start: "開始轉檔", badges: [LOCAL, "圖片不會上傳", "一次 50 張"],
    title: "圖片轉檔｜WebP、JFIF、PNG 轉 JPG，AI 圖片一次轉好，不上傳",
    h1: "圖片轉檔<br>AI 圖片、WebP 轉成 JPG 或 PNG",
    desc: "ChatGPT 下載的 WebP、Gemini 的 JFIF 打不開或傳不上去？選檔案就能轉成 JPG、PNG 或 WebP，一次 50 張，還能指定檔案大小上限。圖片只在瀏覽器裡處理，不會上傳。",
    disclaimer: "轉檔前請保留原始檔案。各家 AI 服務的下載格式隨時可能調整，以你實際下載到的檔案為準。",
    faq: [
      ["WebP 直接把副檔名改成 .jpg 可以嗎？", "不行。改檔名不會改變內容，有些軟體能開，有些會說檔案損壞。把檔案丟進這個工具，會顯示它真正的格式，再幫你轉成真的 JPG。"],
      ["JFIF 是什麼？和 JPG 一樣嗎？", "內容一樣，都是 JPEG 圖片，只是 Windows 有時會存成 .jfif。畫質選「高」、不縮小時，這個工具只換副檔名，不重新壓縮，畫質完全不變。"],
      ["轉成 PNG，畫質會變好嗎？", "不會。WebP 或 JPG 壓縮時丟掉的細節回不來，轉成 PNG 只是之後再編輯、存檔時不會繼續變差，檔案通常會大好幾倍。"],
      ["iPhone 的 HEIC 照片可以轉嗎？", "要用 iPhone、iPad 或 Mac 的 Safari 開這一頁。Windows 和 Android 的瀏覽器多半打不開 HEIC，這時會直接告訴你，不會產生壞掉的檔案。"],
      ["動態 GIF 或動態 WebP 可以轉嗎？", "可以轉，但只會留下第一格畫面，因為 JPG 不支援動畫。"],
      ["轉檔後，還看得出是 AI 做的圖嗎？", "重新轉檔後，檔案裡附的來源資料（例如 C2PA 內容憑證、拍攝資訊）通常會消失，畫面本身的隱形浮水印則不一定。需要標示 AI 生成的場合，請自己加註。"],
    ],
    body: `
  <div class="answer">把圖片拖進來、選 <b>JPG</b>，按一下就轉好。最近 ChatGPT 下載的圖很多是 <b>WebP</b>，Gemini 是 <b>JPG</b>，但在 Windows 上有時會變成 <b>.jfif</b>，這些都能轉。圖片<b>不會上傳</b>。</div>

  <section>
    <h2>轉檔</h2>
    <form class="tool" data-tool="image" autocomplete="off">
      <label class="pdf-drop" id="imgDrop"><b>點這裡選圖片</b><span class="note">WebP、JFIF、PNG、JPG、AVIF、GIF、BMP、SVG，最多 50 張</span><span class="note">也可以拖進來，或在電腦上按 Ctrl＋V 貼上複製的圖片</span><input type="file" id="imgFile" accept="image/*,.webp,.jfif,.avif,.heic,.heif,.svg,.bmp" multiple></label>
      <ol class="pdf-list" id="imgList"></ol>
      ${seg("轉成什麼格式", [["image/jpeg", "JPG"], ["image/png", "PNG"], ["image/webp", "WebP"]])}
      <div class="fields">
        <label class="field" id="imgQ">畫質<select name="q"><option value="0.92">高（建議）</option><option value="0.82">中，檔案較小</option><option value="0.7">低，檔案最小</option></select></label>
        <label class="field">長邊<select name="max"><option value="0">維持原尺寸</option><option value="3000">最多 3,000 像素</option><option value="1920">最多 1,920 像素</option><option value="1080">最多 1,080 像素</option></select></label>
        <label class="field">每張檔案大小<select name="limit"><option value="0">不限制</option><option value="5000">5 MB 以內</option><option value="2000">2 MB 以內</option><option value="1000">1 MB 以內</option><option value="500">500 KB 以內</option><option value="200">200 KB 以內</option></select></label>
        <label class="field" id="imgBg">透明的地方補成<select name="bg"><option value="#ffffff">白色</option><option value="#000000">黑色</option></select></label>
      </div>
      <div class="dy-row"><button type="button" class="dy-main" id="imgGo" disabled>轉成 JPG</button><button type="button" class="copy" id="imgAll" hidden>全部下載（ZIP）</button><button type="button" class="copy" id="imgShare" hidden>分享或存到相簿</button><button type="button" class="copy" id="imgClear">清空</button></div>
      <div class="note" id="imgMsg" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>AI 圖片下載後是什麼格式？</h2>
    <p>2026 年 12 月 27 日整理。各家常常改，而且「按下載」和「按右鍵另存」拿到的可能不一樣。</p>
    ${tbl(["服務", "下載到的格式", "要注意"], [
      ["ChatGPT", "<b>WebP</b>，也有人仍拿到 PNG", "2026 年 11 月中起，不少使用者回報從 PNG 變成 WebP，設定裡沒有選項可以改回來"],
      ["Gemini（Nano Banana）", "<b>JPG</b>，副檔名是 .jpeg 或 .jfif", "我們實際下載的檔案，內容都是 JPG。透明背景的圖，Google 說明會下載成 PNG"],
      ["Midjourney", "<b>PNG</b> 或 <b>WebP</b>", "用網站的下載鈕多半是 PNG；在縮圖上按右鍵另存，常拿到較小的 WebP"],
      ["Adobe Firefly", "<b>JPG</b> 或 <b>PNG</b>", "依 Adobe 產品頁說明"],
      ["Grok、Copilot 等其他服務", "多半是 JPG 或 PNG", "沒有查到官方說明，把檔案丟進上面的工具就能看到真正的格式"],
    ])}
    <p>不管來源是哪一家，把檔案選進來後，檔名下方都會顯示<b>真正的格式</b>。副檔名寫 .png、內容卻是 WebP 時也會提醒你。</p>
  </section>

  <section>
    <h2>該轉成哪一種？</h2>
    ${tbl(["用途", "選這個", "原因"], [
      ["上傳政府網站、報名表、購物賣場", "JPG", "相容性最好。對方有大小限制時，用「每張檔案大小」直接指定"],
      ["放進 Word、PowerPoint 或舊版軟體", "JPG 或 PNG", "舊版 Office 和部分修圖軟體打不開 WebP"],
      ["去背圖、標誌、貼圖", "PNG", "保留透明背景。轉成 JPG，透明處會補上白色或黑色"],
      ["文字多的截圖、圖表", "PNG", "字的邊緣比較銳利，JPG 容易出現雜點"],
      ["還要繼續修圖", "PNG", "反覆存檔不會變差"],
      ["自己的網站、部落格", "WebP", "同樣看起來的畫質，檔案通常比 JPG 小"],
      ["送印", "PNG 或畫質「高」的 JPG", "不要縮小尺寸，先問印刷廠收哪種格式"],
    ])}
    ${cards("為什麼不上傳比較好", "很多線上轉檔網站要先把圖片傳到對方主機。證件照、客戶的設計稿、還沒公開的作品傳出去後，很難確定有沒有被留下來。這個工具用你的瀏覽器轉檔，本站收不到圖片。",
      "轉檔前先知道", ["重新轉檔會移除照片裡的拍攝地點等資訊。工具註明「沒有重新壓縮」的檔案，這些資訊會留著。", "指定檔案大小時，會先降低畫質，還不夠才縮小尺寸，並告訴你縮成多少。", "手機一次處理太多大圖可能會變慢，建議一次 10 張以內。", "iPhone 想存進相簿，轉好後按「分享或存到相簿」，再選「儲存影像」。"],
      "常一起用的工具", [["/tools/pdf/", "圖片轉 PDF", "好幾張圖合成一個 PDF 檔"], ["/tools/qr-code/", "QR code 產生器", "把網址做成圖案放進海報"]])}
  </section>

  <section>
    <h2>資料來源與更新紀錄</h2>
    <ul>
      <li>ChatGPT：<a href="https://www.datastudios.org/post/chatgpt-images-download-webp-instead-of-png-causes-fixes">Data Studios 2026/12/5 整理的使用者回報</a>，OpenAI 沒有正式公告。</li>
      <li>Gemini：<a href="https://discuss.ai.google.dev/t/nano-banana-2-pro-output-jpeg/135955">Google AI 開發者論壇</a>、<a href="https://support.google.com/gemini/answer/14286560">Gemini 說明中心</a>，以及本站查看 2026 年 11～12 月下載的檔案。</li>
      <li>Adobe Firefly：<a href="https://www.adobe.com/products/firefly/features/sketch-to-image.html">Adobe 產品頁</a>。Midjourney 依使用者教學整理，沒有查到官方說明。</li>
      <li>轉檔用瀏覽器內建的功能完成，不連到第三方。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [["2026/12/27", "上線：JPG、PNG、WebP 互轉，讀取 AVIF、GIF、BMP、SVG、JFIF，指定檔案大小"]])}
  </section>`,
  });

  const file = { zip: "zip-code", fuel: "oil-price", calc: "calculator", speed: "speed-test", draw: "lucky-draw", qr: "qr-code", bmi: "bmi", tz: "time-zone", sym: "symbols", pdf: "pdf", image: "image-converter" };
  return Object.fromEntries(Object.entries(file).map(([k, d]) => [`tools/${d}/index.html`, out[k]]));
}
