// 發票對獎、電費、產假排程三頁的內容，由 build-tools.mjs 呼叫。數字一律由 assets/tools/life.js 算出，不手打。
import { createRequire } from "node:module";
const require_ = createRequire(import.meta.url);
const L = require_("../assets/tools/life.js"), C = require_("../assets/tools/calc.js"), DRAWS = require_("../assets/tools/invoice-data.js");
const n0 = v => Math.round(v).toLocaleString("en-US"), W = "日一二三四五六";
const D = s => new Date(s + "T00:00");
const zd = d => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}（${W[d.getDay()]}）`;
const md = d => `${d.getMonth() + 1}/${d.getDate()}（${W[d.getDay()]}）`;
const tbl = (head, rows, cls = "") => `<div class="tbl${cls}"><table>
      <thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>
${rows.map(r => `        <tr>${r.map((c, i) => `<td${i && /^[\d,.\s元度%天/（）日一二三四五六～−-]+$/.test(String(c)) ? ' class="num"' : ""}>${c}</td>`).join("")}</tr>`).join("\n")}
      </tbody>
    </table></div>`;
const V = 1;   // life.js、life-ui.js、life.css 有改就加 1
const HEAD = `<link rel="stylesheet" href="/assets/tools/life.css?v=${V}">`;
const TAIL = (extra = "") => `${extra}<script src="/assets/tools/life.js?v=${V}"></script>\n<script src="/assets/tools/life-ui.js?v=${V}"></script>`;

export function lifePages({ page, scen, guide, field, formula }) {
  // ================= 發票對獎 =================
  const d0 = DRAWS[0], t0 = L.invoiceDates(d0.ym), ny = L.nextYm(d0.ym), nt = L.invoiceDates(ny), lab = L.invoiceLabel;
  const last3 = d0.first.map(x => x.slice(-3)), wan = a => a >= 10000 ? `${a / 10000} 萬` : n0(a);
  const HOW = { special: "8 碼和特別獎號碼全部相同", grand: "8 碼和特獎號碼全部相同", first: "8 碼和頭獎號碼全部相同", second: "末 7 碼和頭獎相同", third: "末 6 碼和頭獎相同", fourth: "末 5 碼和頭獎相同", fifth: "末 4 碼和頭獎相同", sixth: "末 3 碼和頭獎相同" };
  const sched = []; for (let y = ny; sched.length < 7; y = L.nextYm(y)) sched.push(y);
  const drawn = L.key(t0.draw), upd = drawn > "2026-12-26" ? drawn : "2026-12-26";   // 更新日跟著最新一期開獎日
  const invFaq = [
    [`${lab(d0.ym)}統一發票的中獎號碼是多少？`, `特別獎 ${d0.special}（1,000 萬元）、特獎 ${d0.grand}（200 萬元）、頭獎 ${d0.first.join("、")}（20 萬元）。末 3 碼是 ${last3.join("、")} 的發票，至少中六獎 200 元。`],
    [`${lab(ny)}的發票什麼時候開獎？`, `${zd(nt.draw)} 開獎，${zd(nt.from)} 到 ${zd(nt.to)} 可以領獎。統一發票固定在單月 25 日，開出前兩個月的中獎號碼。`],
    ["發票中獎多久內要領？", "開獎次月 6 日起 3 個月內，過期就不能領。例如 11 月 25 日開獎的那一期，領獎期間是 12 月 6 日到隔年 3 月 5 日。"],
    ["末 3 碼和特別獎、特獎一樣，有獎嗎？", "沒有。特別獎和特獎要 8 碼完全相同才算中，只有頭獎的號碼才有末 7 碼到末 3 碼的二獎到六獎。"],
    ["發票中獎要扣多少稅？", "三獎（1 萬元）以上要先扣 20% 所得稅；五獎（1,000 元）以上領獎時還要付 0.4% 印花稅，如果先設定好匯款帳戶、由系統直接入帳，就不用付印花稅。六獎 200 元全額領回。"],
    ["雲端發票還要自己對獎嗎？", "存在手機條碼等載具裡的發票，可以由財政部的平台和統一發票兌獎 APP 查詢中獎，設定領獎帳戶後會直接匯款。雲端發票另外有專屬獎，號碼要連前面兩個英文字母一起比對，本頁的對獎工具沒有包含。"],
  ];
  const invoice = page({
    path: "/tools/invoice/", crumb: "統一發票對獎", updated: upd, app: "統一發票對獎",
    title: `統一發票對獎｜${lab(d0.ym)}中獎號碼、末 3 碼快速對獎`,
    h1: `統一發票對獎<br>輸入末 3 碼就知道中不中`,
    desc: `${lab(d0.ym)}統一發票中獎號碼：特別獎 ${d0.special}、特獎 ${d0.grand}、頭獎 ${d0.first.join("、")}。輸入末 3 碼連續對獎，也能一次貼上很多張，附領獎期限、扣稅後金額和接下來的開獎日程。`,
    faq: invFaq, head: HEAD, tail: TAIL(`<script src="/assets/tools/invoice-data.js?v=${d0.ym}"></script>\n`),
    disclaimer: "中獎號碼依財政部公布資料整理，對獎結果僅供參考，實際以財政部公告及兌獎單位核對為準。",
    body: `
  <div class="answer"><b>${lab(d0.ym)}</b>中獎號碼：特別獎 <b>${d0.special}</b>、特獎 <b>${d0.grand}</b>、頭獎 <b>${d0.first.join("、")}</b>。領獎到 <b>${zd(t0.to)}</b>。下一次開獎是 <b>${zd(nt.draw)}</b>，開 ${lab(ny)}的發票。</div>

  <section>
    <h2>快速對發票</h2>
    <div class="inv-stale" id="invStale" hidden><b></b>請先到<a href="https://invoice.etax.nat.gov.tw/">財政部中獎號碼網頁</a>查最新一期，不要用下面的舊號碼對新發票。</div>
    <form class="tool" data-tool="invoice" autocomplete="off">
      <fieldset>
        <legend>選期別，輸入號碼</legend>
        <div class="fields"><label class="field">發票期別<select name="ym">${DRAWS.map(d => `<option value="${d.ym}">${lab(d.ym)}</option>`).join("")}</select></label></div>
        <div class="note" id="invPeriod"></div>
        <div class="seg" role="group" aria-label="對獎方式"><button type="button" data-v="3" aria-pressed="true">快速對末 3 碼</button><button type="button" data-v="8" aria-pressed="false">對完整 8 碼</button></div>
        <label class="field inv-num">發票號碼（不用輸入前面的英文字母）<input name="num" inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="末 3 碼" enterkeyhint="next"></label>
      </fieldset>
      <div class="result inv-res" id="invOut" aria-live="polite"><div class="big">準備好了</div><div class="note">輸入滿 3 碼就會自動判斷。沒中的話不用刪除，直接輸入下一張。</div></div>
    </form>
    <div class="inv-log" id="invLog"></div>
  </section>

  <section>
    <h2>一次對很多張</h2>
    <form class="tool" data-tool="invoicebatch" autocomplete="off">
      <fieldset><legend>貼上 8 碼號碼，用換行、空格或逗號隔開</legend>
        <textarea name="list" aria-label="發票號碼清單" placeholder="例如：&#10;AB-12345678&#10;87654321"></textarea></fieldset>
      <div class="result" id="invBatchOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>最近 ${DRAWS.length} 期中獎號碼</h2>
    <p>只有還在領獎期限內的發票值得翻出來對。整理抽屜時，可以先看最右邊的期限。</p>
    <div class="tbl inv-win"><table>
      <thead><tr><th>期別</th><th>中獎號碼</th><th>領獎期限</th></tr></thead>
      <tbody>
${DRAWS.map(d => `        <tr><td>${lab(d.ym)}</td><td>特別獎<b>${d.special}</b>特獎<b>${d.grand}</b>頭獎${d.first.map(x => `<b>${x.slice(0, 5)}<em>${x.slice(5)}</em></b>`).join("")}</td><td>${zd(L.invoiceDates(d.ym).to)}</td></tr>`).join("\n")}
      </tbody>
    </table></div>
  </section>

  <section>
    <h2>各獎別中多少、扣稅後拿多少</h2>
    <p>中間欄是獎金，右邊是拿紙本發票臨櫃領獎、扣完稅的實拿金額。一張發票同時符合好幾個獎，只能領金額最高的一個。</p>
    ${tbl(["獎別", "獎金", "臨櫃實拿"], L.PRIZES.map(p => [`<b>${p.name}</b><br><small>${HOW[p.id]}</small>`, `${wan(p.amount)} 元`, `${n0(L.prizeNet(p.amount))} 元`]))}
    <p class="note" style="margin-top:8px">三獎以上扣 20% 所得稅，五獎以上扣 0.4% 印花稅。事先設定匯款帳戶或用兌獎 APP 領獎，不用付印花稅。</p>
    ${guide(`頭獎有 ${d0.first.length} 組號碼，末 3 碼只要和其中一組相同就有 200 元。換算下來，每 1,000 張發票大約有 ${last3.length} 張會中獎，所以先用末 3 碼篩選最快。`,
      ["特別獎和特獎差一碼就沒有獎，末 3 碼相同也不算。", "有打統一編號、買方是公司的發票不能領獎。", "金額是 0 元、已經作廢或破損到看不清楚的發票也不能領。", "把電子發票印成紙本後，就要拿那張紙去領，雲端發票專屬獎也不適用。"],
      [["/tools/date/", "日期計算機", "算算離領獎期限還有幾天"], ["/2027/tax-calendar/", "2027 繳稅繳費行事曆", "牌照稅、綜所稅、房屋稅截止日"], ["/tools/income-tax/", "所得稅試算", "2027 年 5 月報稅要繳多少"]])}
  </section>

  <section>
    <h2>中獎了去哪裡領？</h2>
    <p>金額越大，能領的地方越少。帶身分證和中獎發票，在領獎期限內辦理。</p>
    ${tbl(["中了什麼", "可以去哪裡領"], [
      ["五獎、六獎", "統一超商、全家、萊爾富、OK、全聯、美廉社。領現金要在每天 9 點到打烊前，最晚 23 點；其他時間只能換商品或儲值金"],
      ["二獎、三獎、四獎", "有配合的信用合作社、農會和漁會信用部，或下面的銀行"],
      ["頭獎、特獎、特別獎", "第一銀行、彰化銀行、全國農業金庫、金門信用合作社、連江縣農會信用部"],
      ["存在手機條碼的發票", "統一發票兌獎 APP 可以領全部獎別，獎金匯進自己的帳戶"]])}
    <p class="note" style="margin-top:8px">據點會調整，出門前請看<a href="https://www.fisc.com.tw/TC/News/Content?CAID=8c3e35f6-30d4-4a87-9c16-da80241c1be1&amp;CTID=4f6dccd9-fccd-4ebb-b2ee-2e925bf4fe0f">財金公司的兌獎據點清冊</a>。</p>
  </section>

  <section>
    <h2>接下來的開獎日和領獎期限</h2>
    <p>開獎固定在單月 25 日，遇到週末也一樣。可以把領獎最後一天記進行事曆。</p>
    ${tbl(["發票月份", "開獎日", "領獎期間"], sched.map(y => { const t = L.invoiceDates(y); return [lab(y), zd(t.draw), `${md(t.from)}～${zd(t.to)}`]; }))}
  </section>

  <section>
    <h2>資料來源與更新紀錄</h2>
    <ul>
      <li>中獎號碼：<a href="https://invoice.etax.nat.gov.tw/">財政部稅務入口網統一發票中獎號碼</a>，由程式讀取官方公開檔案，不是人工輸入。</li>
      <li>獎別、獎金與領獎期限：<a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=G0340083">統一發票給獎辦法</a>第 3、6、8、11 條。</li>
      <li>兌獎據點與扣稅：<a href="https://www.fisc.com.tw/TC/News/Content?CAID=8c3e35f6-30d4-4a87-9c16-da80241c1be1&amp;CTID=4f6dccd9-fccd-4ebb-b2ee-2e925bf4fe0f">財金公司統一發票兌獎服務</a>、財政部中獎號碼單的領獎注意事項。</li>
      <li>對獎在你的瀏覽器裡完成，輸入的發票號碼不會傳到本站。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [...(upd === drawn ? [[drawn.replace(/-/g, "/"), `中獎號碼更新到 ${lab(d0.ym)}`]] : []), ["2026/12/26", `上線：末 3 碼連續對獎、整批對獎、最近 ${DRAWS.length} 期號碼、扣稅後金額、2027 年開獎日程`]])}
  </section>`,
  });

  // ================= 電費 =================
  const P = L.POWER, std = (k, s) => L.powerStd(k, s, 1), lo = i => i ? P.upto[i - 1] + 1 : 1;
  const tierLab = (i, m = 1) => P.upto[i] === Infinity ? `${(P.upto[i - 1] * m + 1).toLocaleString("en-US")} 度以上` : `${i ? (P.upto[i - 1] * m + 1).toLocaleString("en-US") : 1}～${(P.upto[i] * m).toLocaleString("en-US")} 度`;
  const steps = s => P[s].map((r, i) => +(r - (i ? P[s][i - 1] : 0)).toFixed(2)), arr = [0, ...P.upto.slice(0, 5)].map(x => x * 2);
  const xl = s => `=ROUND(SUMPRODUCT((B2>{${arr.join(",")}})*(B2-{${arr.join(",")}})*{${steps(s).join(",")}}),0)`;
  for (const s of ["summer", "winter"]) for (const k of [0, 240, 777, 2600]) {   // Excel 公式和程式要一致
    const x = arr.reduce((t, a, i) => t + (k > a ? (k - a) * steps(s)[i] : 0), 0);
    if (Math.abs(x - L.powerStd(k, s, 2)) > 0.01) throw new Error("電費 Excel 公式和程式不一致");
  }
  const be = (k, s) => { const v = L.touBreakEven({ kwh: k, months: 1, share: s }); return v <= 0 ? "不會比較省" : v >= 1 ? "都比較省" : `低於 ${Math.floor(v * 100)}%`; };
  const APPL = [["冷氣（1 噸左右）", 900, 8], ["電暖器", 1200, 4], ["除濕機", 300, 8], ["電熱水瓶（保溫）", 40, 24], ["電鍋煮一餐", 800, 0.5], ["吹風機", 1200, 0.25], ["電視", 120, 4], ["電風扇", 50, 8]];
  const apCost = (w, h, s) => { const u = w / 1000 * h * 30; return n0(std(350 + u, s) - std(350, s)); };
  const s700 = L.powerStd(700, "summer", 2), w700 = L.powerStd(700, "winter", 2);
  const pwFaq = [
    ["一度電多少錢？", `住宅用電是用越多越貴。每月 120 度以內每度 ${P.summer[0]} 元，最高一級（1,001 度以上）夏月每度 ${P.summer[5]} 元、非夏月 ${P.winter[5].toFixed(2)} 元。只有超過的度數才用較貴的單價計算。`],
    ["夏月電費是哪幾個月？", "6 月 1 日到 9 月 30 日。帳單如果跨到夏月和非夏月，會依兩邊的天數比例分開計算。"],
    ["兩個月用 700 度，電費是多少？", `全部在非夏月約 ${n0(w700)} 元，全部在夏月約 ${n0(s700)} 元。兩個月抄表一次的住戶，每一級的度數都乘以 2。`],
    ["2027 年電費會漲嗎？", "經濟部 2026 年 12 月 16 日的電價審議會決定，2026 年 10 月到 2027 年 3 月的電價不調整。4 月之後要看下一次審議會，有調整時本頁會更新。"],
    ["時間電價比較省嗎？", `要看用電量和用電時段。每月 ${300} 度左右的家庭換了通常沒有比較便宜；用電多、而且可以把洗衣、充電移到晚上或週末的家庭才有機會省。上面的計算機會直接算出你家的尖峰占比要低於多少。`],
    ["電費怎麼分攤給室友？", "先扣掉公共用電，再依各房間分電表的度數比例分帳單總額，比用固定單價乘度數公平，因為總用電越多，單價越高。"],
  ];
  const electricity = page({
    path: "/tools/electricity/", crumb: "電費計算機", updated: "2026-12-26", app: "電費計算機",
    title: "電費計算機｜一度電多少錢、夏月級距、時間電價划不划算",
    h1: "電費計算機<br>輸入度數，算出這期電費",
    desc: "輸入用電度數和計費期間，依台電現行 6 級累進電價算出電費，跨夏月自動按天數拆算。再比較二段式時間電價划不划算、單一電器花多少電費，附級距表與 Excel 公式。",
    faq: pwFaq, head: HEAD, tail: TAIL(),
    disclaimer: "本站試算結果僅供參考，實際電費以台灣電力公司帳單為準。",
    body: `
  <div class="answer">住宅電費採<b>累進計價</b>：每月 120 度以內每度 <b>${P.summer[0]} 元</b>，用越多，超過的部分越貴，最高一級夏月每度 <b>${P.summer[5]} 元</b>。兩個月用 700 度，非夏月約 <b>${n0(w700)} 元</b>、夏月約 <b>${n0(s700)} 元</b>。電價到 2027 年 3 月都不調整。</div>

  <section>
    <h2>電費試算</h2>
    ${scen("power", [["小家庭 冬天 600 度", { kwh: 600, months: 2, start: "2026-11-01", end: "2026-12-30", peak: 60 }], ["夏天開冷氣 1,200 度", { kwh: 1200, months: 2, start: "2027-07-01", end: "2027-08-29", peak: 60 }], ["跨夏月的帳單", { kwh: 900, months: 2, start: "2027-05-10", end: "2027-07-08", peak: 60 }], ["有電動車 2,400 度", { kwh: 2400, months: 2, start: "2026-11-01", end: "2026-12-30", peak: 25 }]])}
    <form class="tool" data-tool="power" autocomplete="off">
      <fieldset>
        <legend>照著帳單填</legend>
        <div class="fields">
          ${field("kwh", "計費度數", 'value="600"')}
          <label class="field">抄表方式<select name="months"><option value="2">每兩個月（多數住戶）</option><option value="1">每個月</option></select></label>
          <label class="field">計費期間 開始<input type="date" name="start"></label>
          <label class="field">計費期間 結束<input type="date" name="end"></label>
          ${field("peak", "尖峰時段用電占比（%）", 'value="60"')}
        </div>
        <p class="note" style="margin:0">尖峰占比只用來比較時間電價，不知道可以先用 60%。夏月尖峰是平日 9～24 點，非夏月是平日 6～11 點和 14～24 點。</p>
      </fieldset>
      <div class="result" id="pwOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>這台電器花多少電費？</h2>
    <p>冷氣、電暖器這類電器花的錢，取決於家裡本來用了多少電。這裡會用上面填的度數當基礎，把電器加上去重算一次。</p>
    <form class="tool" data-tool="appliance" autocomplete="off">
      <fieldset>
        <legend>選電器，或直接填銘牌上的瓦數</legend>
        <div class="fields">
          <label class="field">常見電器<select name="kind"><option value="">自己填</option>${APPL.map(([n, w, h], i) => `<option value="${w},${h}"${i ? "" : " selected"}>${n}</option>`).join("")}</select></label>
          ${field("watt", "耗電功率（瓦 W）", `value="${APPL[0][1]}"`)}
          <label class="field">每天使用（小時）<input name="hours" inputmode="decimal" value="${APPL[0][2]}"></label>
          ${field("days", "使用天數", 'value="30"')}
        </div>
      </fieldset>
      <div class="result" id="apOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>住宅電價級距表</h2>
    <p>台電 2025 年 10 月 1 日起實施的非時間電價，一般住家都適用。單位是每度幾元，度數以每月計算；兩個月抄表一次，級距度數加倍。</p>
    ${tbl(["每月用電", "夏月", "非夏月"], P.upto.map((_, i) => [tierLab(i), P.summer[i].toFixed(2), P.winter[i].toFixed(2)]))}
    <h3>用幾度大約繳多少？</h3>
    <p>一個月的電費。兩個月帳單請把度數除以 2 查表，再把金額乘以 2。</p>
    ${tbl(["每月度數", "夏月", "非夏月"], [100, 200, 300, 400, 500, 700, 1000, 1500].map(k => [`${n0(k)} 度`, `${n0(std(k, "summer"))} 元`, `${n0(std(k, "winter"))} 元`]))}
  </section>

  <section>
    <h2>換時間電價划算嗎？</h2>
    <p>二段式時間電價每月多收 ${P.tou.base} 元基本費，換來離峰每度約 2 元。平日白天在家、常開冷氣的人反而會變貴。下表是<b>尖峰用電占比</b>要壓到多少以下，才會比原本便宜。</p>
    ${tbl(["每月用電", "夏月", "非夏月"], [200, 300, 400, 500, 700, 1000].map(k => [`${n0(k)} 度`, be(k, 1), be(k, 0)]))}
    ${tbl(["二段式", "夏月", "非夏月"], [["尖峰每度", P.tou.summer[0].toFixed(2), P.tou.winter[0].toFixed(2)], ["離峰每度", P.tou.summer[1].toFixed(2), P.tou.winter[1].toFixed(2)], ["平日尖峰時段", "9～24 點", "6～11 點、14～24 點"], ["離峰", "平日其他時段、週末和離峰日整天", "平日其他時段、週末和離峰日整天"]])}
    <p class="note" style="margin-top:8px">每月總用電超過 2,000 度的部分，每度再加 ${P.tou.extra} 元。離峰日以台電公告的時間電價日曆為準。</p>
    ${guide("帳單上的平均單價會低於你「多用一度」的單價。想知道省電能省多少錢，要看後者：用到第三級的家庭，夏天少用一度省 3.8 元，不是 1.78 元。",
      ["兩個月帳單直接拿去對每月級距，會把電費算得太高，級距要先乘以 2。", "跨 6 月 1 日或 9 月 30 日的帳單，不能整張都用夏月單價。", "房東用固定單價收電費時，可以拿帳單的平均每度電價來比對。", "店面、營業場所的電價不同，本頁只適用一般住家。"],
      [["/tools/split-bill/", "分帳計算機", "電費算出來，室友怎麼分"], ["/2027/tax-calendar/", "2027 繳稅繳費行事曆", "一整年要繳的稅費截止日"], ["/tools/unit/", "單位換算", "房間坪數、冷氣適用坪數換算"]])}
  </section>

  <section>
    <h2>常見電器一個月的電費</h2>
    <p>以家裡原本每月用 350 度為例，每天使用、用 30 天，加上這台之後會多繳的金額。功率是常見數字，變頻機種通常更低。</p>
    ${tbl(["電器（每天使用）", "夏月", "非夏月"], APPL.map(([n, w, h]) => [`${n}<br><small>${n0(w)} W × ${h} 小時</small>`, `${apCost(w, h, "summer")} 元`, `${apCost(w, h, "winter")} 元`]))}
  </section>

  <section>
    <h2>用 Excel 算電費</h2>
    <p>B2 填兩個月的總度數。第一個公式算夏月，第二個算非夏月。</p>
    ${formula("fxPwS", xl("summer"))}
    <div style="height:10px"></div>
    ${formula("fxPwW", xl("winter"))}
    <p class="note" style="margin-top:8px">大括號裡第一組是兩個月的級距門檻，第二組是每一級比前一級多出來的單價。跨夏月的帳單，把兩個結果依天數比例相加。</p>
  </section>

  <section>
    <h2>計算依據與資料來源</h2>
    <ul>
      <li>電價與計算範例：<a href="https://www.taipower.com.tw/2289/2290/46940/46945/normalPost">台灣電力公司電價表</a>（2025 年 10 月 1 日起實施）。官方範例「8 月用電 400 度＝1,015 元」和二段式範例「8,535 元」都和本頁算法一致。</li>
      <li>跨夏月依天數比例拆算：<a href="https://www.taipower.com.tw/2289/2558/2705/22997/normalPost">台電常見問答：電費如何計算</a>。</li>
      <li>電價不調整：<a href="https://www.cna.com.tw/news/afe/202612160338.aspx">中央社 2026/12/16 報導</a>電價費率審議會決議，適用到 2027 年 3 月。</li>
      <li>沒有計入：最低用電度數、節電獎勵、電器補助、逾期罰金和公共設施分攤，所以會和帳單有些差距。</li>
      <li>計算都在你的瀏覽器裡完成，輸入的用電資料不會傳到本站。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [["2026/12/26", "上線：累進電費、跨夏月拆算、二段式時間電價比較、單一電器電費、Excel 公式"]])}
  </section>`,
  });

  // ================= 產假 =================
  const ex = L.maternity({ birth: D("2027-06-14") });
  const edds = Array.from({ length: 12 }, (_, i) => new Date(2027, i, 15));
  const mtFaq = [
    ["2027 年產假有幾天？", "14 週，也就是連續 98 天，從 2027 年 1 月 1 日起實施。前 8 週一定要休，第 9 到第 14 週可以自己決定要不要提前回去上班。"],
    ["產假遇到國定假日或週末會延長嗎？", "不會。產假依曆連續計算，週末、國定假日和補假都算在 98 天裡面。"],
    ["產假可以在生產前就開始休嗎？", "可以，法律寫的是「分娩前後」。提早開始休，結束的日子也會跟著提早，總天數一樣是 98 天。"],
    ["想提前回去上班，什麼時候要說？", "至少在預定復工日的 10 日前向公司提出，而且要休滿 8 週才行。復工之後，剩下的產假和沒請完的產檢假都不能再請。"],
    ["陪產假 14 天要在什麼時候請完？", "陪產檢可以在懷孕期間請；陪產要在分娩當日和前後合計 60 日內請完。兩種用途共用 14 天，薪水照給。"],
    ["產假期間有薪水嗎？", "到職滿 6 個月，產假期間薪水照給；未滿 6 個月是減半。第 9 週以後的薪資，公司付了可以向政府申請補助。"],
    ["2026 年底生產，可以休 14 週嗎？", "2027 年 1 月 1 日當天，原本的 8 週產假還沒休完就可以。如果從生產日開始休，2026 年 11 月 7 日以後生產的人適用。"],
  ];
  const maternity = page({
    path: "/tools/maternity-leave/", crumb: "產假計算機", updated: "2026-12-26", app: "產假、陪產假計算機",
    title: "產假計算機｜2027 產假 14 週休到哪天、陪產假怎麼請、預產期週數",
    h1: "產假計算機<br>14 週休到哪一天、何時回去上班",
    desc: "依 2027 年 1 月 1 日上路的新制，輸入預產期、最後一次月經或生產日，排出產假 14 週、提前復工申請期限、剩餘產檢假和另一半的陪產假期限，可加入手機行事曆。",
    faq: mtFaq, head: HEAD, tail: TAIL(),
    disclaimer: "本站試算結果僅供參考，產假與薪資以性別平等工作法、勞動基準法及主管機關解釋為準；懷孕週數與預產期請以醫師判斷為準。",
    body: `
  <div class="answer">2027 年起產假是 <b>14 週（98 天）</b>，連週末和國定假日一起算；另一半的陪產檢及陪產假是 <b>14 天</b>。例如 ${md(ex.start)}生產並開始休，產假到 <b>${md(ex.end)}</b>，${md(ex.back)}回去上班；最早可以在休滿 8 週後的 ${md(ex.earliestBack)}復工。</div>

  <section>
    <h2>排出你的產假</h2>
    ${scen("maternity", [["預產期 3 月 10 日", { kind: "edd", date: "2027-03-10", start: "", weeks: 14, used: 5 }], ["提早 1 週開始休", { kind: "edd", date: "2027-07-15", start: "2027-07-08", weeks: 14, used: 7 }], ["休 10 週就回去", { kind: "edd", date: "2027-05-20", start: "", weeks: 10, used: 7 }], ["2026/12/1 已生產", { kind: "birth", date: "2026-12-01", start: "", weeks: 14, used: 7 }]])}
    <form class="tool" data-tool="maternity" autocomplete="off">
      <fieldset>
        <legend>先選你知道的日期</legend>
        <div class="fields">
          <label class="field">我知道的是<select name="kind"><option value="edd">預產期</option><option value="lmp">最後一次月經第一天</option><option value="birth">生產日（已生產）</option></select></label>
          <label class="field">日期<input type="date" name="date" value="2027-06-14" min="2026-01-01" max="2028-12-31"></label>
          <label class="field">產假開始日（選填）<input type="date" name="start"></label>
          <label class="field">打算休幾週<select name="weeks">${[14, 13, 12, 11, 10, 9, 8].map(w => `<option value="${w}">${w === 14 ? "休滿 14 週" : `${w} 週，提前復工`}</option>`).join("")}</select></label>
          ${field("used", "產檢假已經請了幾天（共 7 天）", 'value="5"')}
        </div>
        <p class="note" style="margin:0">產假開始日<span id="mtStartHint">沒填就用預產期</span>。輸入的日期只在這個頁面使用，不會儲存，也不會傳到本站。</p>
      </fieldset>
      <div class="result" id="mtOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>另一半的陪產假</h2>
    <form class="tool" data-tool="paternity" autocomplete="off">
      <fieldset><legend>用上面的日期計算</legend>
        <div class="fields">${field("used", "陪產檢、陪產假已經請了幾天", 'value="0"')}</div></fieldset>
      <div class="result" id="ptOut" aria-live="polite"></div>
    </form>
  </section>

  <section>
    <h2>2027 年各月生產，產假休到什麼時候？</h2>
    <p>以每個月 15 日生產、當天開始休、休滿 14 週計算。中間欄是休滿 8 週後，最早可以復工的日子，遇到週末或國定假日就順延到下一個上班日。</p>
    ${tbl(["生產日", "最早復工", "休滿 14 週的最後一天"], edds.map(d => { const m = L.maternity({ birth: d }); return [md(d), zd(m.earliestBack), zd(m.end)]; }))}
    <p class="note" style="margin-top:8px">想在產假後再多休幾天，可以把特休接在後面。沒請完的產檢假會由公司從產假結束後的下一個工作日接著給，前提是有休滿 14 週。</p>
    ${guide("產假是一段連續的日曆天，不是 98 個工作天。所以產假遇到春節或國慶連假，並不會多休；想把連假完整留下來，可以在產假結束後用特休銜接。",
      ["前 8 週是強制休假，自己願意也不能上班。", "提前復工後，剩下的產假不能再要回來。", "產檢假 7 天要在懷孕期間先請；休滿 14 週才會接續給沒請完的部分。", "產假計算機用週一到週五上班計算，輪班的人請依班表確認復工日。"],
      [["/news/2027-parental-leave-reform/", "2027 育兒新制整理", "育兒留停到 9 歲、60 日育兒假、津貼 6＋3"], ["/tools/annual-leave/", "特休計算機", "產假後想接特休，先看還有幾天"], ["/tools/take-home-pay/", "薪資實領計算機", "估算休假期間每月實際入帳"]])}
  </section>

  <section>
    <h2>懷孕到生產的假，一次看懂</h2>
    ${tbl(["假別", "天數", "重點"], [
      ["產檢假", "7 天", "懷孕期間請，薪水照給。產前檢查和孕產課程都可以用"],
      ["產假", "14 週", "前 8 週強制休；第 9～14 週可以提前復工"],
      ["陪產檢及陪產假", "14 天", "薪水照給，陪產要在分娩前後合計 60 日內請完"],
      ["安胎休養", "依醫師診斷", "經醫師診斷需要休養時可以請，請假和薪資依相關法令計算"]])}
    <h3>如果不幸流產</h3>
    <p>法律一樣有保障休養時間，配偶也可以請陪產檢及陪產假。</p>
    ${tbl(["懷孕多久", "產假"], [["3 個月以上", "4 星期"], ["2 個月以上、未滿 3 個月", "2 星期"], ["未滿 2 個月", "10 日"]])}
  </section>

  <section>
    <h2>產假薪水和生育補助</h2>
    <ul>
      <li><b>薪水</b>：依勞動基準法第 50 條，受僱滿 6 個月，產假期間薪水照給；未滿 6 個月減半。</li>
      <li><b>公司的負擔</b>：產假第 9 週以後，以及產檢假、陪產檢及陪產假超過 5 天的部分，公司付薪後可以向勞保局申請補助。公司不能用成本當理由拒絕給假。</li>
      <li><b>生育補助</b>：2026 年起，勞保生育給付加上政府補助，每胎合計補到 10 萬元。申請勞保生育給付時會合併處理，不用另外填表。各縣市的生育津貼是另一筆，資格請看戶籍所在地的規定。</li>
    </ul>
  </section>

  <section>
    <h2>計算依據與資料來源</h2>
    <ul>
      <li>產假、產檢假、陪產檢及陪產假天數：<a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0030014">性別平等工作法</a>第 15 條，2027 年 1 月 1 日施行。</li>
      <li>依曆連續計算、10 日前申請復工、剩餘產檢假怎麼接、陪產 60 日：<a href="https://www.mol.gov.tw/1607/28162/28166/90735/102471/post">勞動部施行細則 Q&amp;A</a>（2026/12/23 更新）。</li>
      <li>2026 年底生產的銜接方式：<a href="https://www.mol.gov.tw/1607/28162/28166/90735/100097/post">勞動部新制 Q&amp;A</a>。</li>
      <li>薪資：<a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=N0030001">勞動基準法</a>第 50 條。生育補助：<a href="https://www.mol.gov.tw/1607/1632/1633/84736/">勞動部生育給付補助說明</a>。</li>
      <li>用最後一次月經推算預產期，是加上 280 天的常用估算，月經週期不規則時誤差較大，請以產檢結果為準。</li>
    </ul>
    ${tbl(["日期", "更新內容"], [["2026/12/26", "上線：產假 14 週排程、提前復工、剩餘產檢假、陪產假 60 日期限、加入行事曆"]])}
  </section>`,
  });
  return { "tools/invoice/index.html": invoice, "tools/electricity/index.html": electricity, "tools/maternity-leave/index.html": maternity };
}
