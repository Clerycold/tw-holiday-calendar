// 產生 /concert/（6 個場館都在這一頁）。執行（repo 根目錄）：node _src/build-concert.mjs
// 場館資料 2026-11-01 查證、飯店 2026-11-07 查證。
// 2026-12-26：原本的 /concert/<slug>/ 併入總覽，舊網址改成轉址頁，轉到總覽的 #<slug>。
import fs from "node:fs";
import { redirectPage } from "./redirect-page.mjs";

const HEADER = fs.readFileSync(new URL("./header.html", import.meta.url), "utf8").trim(); // 與首頁一致的共用 Header
const FONT_LINKS = fs.readFileSync(new URL("./font-links.html", import.meta.url), "utf8").trim();
const SITE = "https://fangjiatw.com";
const HUB_UPDATED_ZH = "2026 年 12 月 26 日";
const TODAY_ZH = "2026 年 11 月 1 日";
// 各住宿區的代表飯店（2026-11-07 查證：飯店官網、訂房平台與媒體報導）。只列查得到地址或交通資訊的飯店；
// 步行時間為一般速度估算。不是業配，之後若放聯盟連結，連結本身要在頁面標示。
const H = {
  "國父紀念館、光復南路":[
    {n:"誠品行旅", loc:"松山文創園區內（菸廠路 98 號），步行約 5 分到大巨蛋", why:"離場館最近的飯店之一，散場直接走回房間"},
    {n:"國聯大飯店", loc:"光復南路 200 號，步行約 10 分到國父紀念館", why:"老字號飯店，2024 年完成第一階段客房與餐廳翻新"}],
  "信義計畫區":[
    {n:"台北 W 飯店", loc:"忠孝東路五段 10 號，捷運市政府站旁", why:"散場往市政府站走就是回飯店的路，順便避開國父紀念館站人潮"}],
  "台北車站周邊":[
    {n:"君品酒店", loc:"與台北轉運站、京站共構，捷運台北車站 Y5 出口", why:"高鐵、台鐵、機場捷運、客運都在樓下，隔天回家最省事"}],
  "南京復興、遼寧夜市":[
    {n:"兄弟大飯店", loc:"南京東路三段 255 號，南京復興站 6、7 號出口", why:"出捷運就到，往小巨蛋走一站路約 10 分"},
    {n:"柯達大飯店 台北南京館", loc:"步行約 3 分到南京復興站", why:"商務旅館，價位比南京東路上的大飯店親民"}],
  "南京三民、松山":[
    {n:"小公館人文旅舍", loc:"捷運南京三民站附近", why:"平價選擇，房價含早餐"}],
  "巨蛋商圈":[
    {n:"巨蛋旅店", loc:"文忠路 1 號，巨蛋站 2 號出口步行約 1 分", why:"自助報到，到高雄巨蛋、瑞豐夜市都約 5 分鐘"},
    {n:"帕可麗酒店", loc:"文信路 192 號，巨蛋站步行約 5 分", why:"巨蛋商圈內，散場走回飯店不用搭車"}],
  "凹子底、美術館":[
    {n:"高雄萬豪酒店", loc:"鼓山區龍德新路 222 號，凹子底站步行約 7 分", why:"大型國際飯店，鄰近漢神巨蛋、瑞豐夜市"}],
  "高鐵左營站周邊":[
    {n:"水木商旅 高鐵左營館", loc:"高鐵左營站步行約 5 分", why:"隔天搭高鐵最方便，評價穩定的商務旅館"}],
  "巨蛋、北高雄":[
    {n:"巨蛋旅店", loc:"文忠路 1 號，巨蛋站 2 號出口步行約 1 分", why:"捷運紅線巨蛋站到世運站 3 站，晚上還能逛瑞豐夜市"}],
  "南港車站周邊":[
    {n:"台北六福萬怡酒店", loc:"南港車站共構大樓 7～30 樓", why:"樓下就是高鐵、台鐵、捷運，還有 CITYLINK、環球購物中心"},
    {n:"洛碁大飯店 南港館", loc:"捷運南港站 2 號出口步行約 5～8 分", why:"南港車站周邊的另一個選擇，房價通常比共構飯店低"}],
  "信義區、市政府":[
    {n:"台北 W 飯店", loc:"忠孝東路五段 10 號，捷運市政府站旁", why:"板南線往昆陽 3 站，看完回信義區吃宵夜"}],
  "新莊副都心":[
    {n:"新北新莊凱悅嘉軒酒店", loc:"宏匯廣場附近，步行約 5 分到 Zepp New Taipei", why:"離場館最近的國際連鎖飯店，有健身房和季節性戶外泳池"}],
};
const mapUrl = n => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(n);

const VENUES = [
  { slug:"taipei-dome", city:"台北", district:"台北信義區", name:"臺北大巨蛋", short:"大巨蛋", cap:"固定席約 4 萬，演唱會最多約 6 萬人",
    addr:"台北市信義區忠孝東路四段 515 號",
    mrt:"板南線 國父紀念館站 5 號出口直達園區；4 號出口可走忠孝東路地下通廊",
    page:{
      answer:`看大巨蛋演唱會，最推薦住<b>市政府站周邊（信義區）</b>，走路 10～15 分鐘就到場館，散場也能避開國父紀念館站的人潮。外縣市來、隔天要搭高鐵的人，住<b>台北車站周邊</b>最順。`,
      exit:[
        "散場人潮會集中在<b>國父紀念館站</b>，進站常需排隊。往東走到<b>市政府站</b>約 10 分鐘，往西走到<b>忠孝敦化站</b>約 15 分鐘，通常比在原站排隊快。",
        "住信義區或國父紀念館周邊的話，直接走回飯店最省事；住台北車站一帶，可以先走一站再搭板南線，避開最擠的那一段。"
      ]
    },
    zones:[
      {name:"信義計畫區", hotels:H["信義計畫區"], sub:"市政府站周邊", walk:"步行 10～15 分", mrt:"板南線 1 站", price:"偏高", text:"百貨、餐廳最多，散場後還能吃宵夜。房價偏高，熱門場次要很早訂。", who:"適合：想看完逛街吃飯、預算較寬的人"},
      {name:"國父紀念館、光復南路", hotels:H["國父紀念館、光復南路"], sub:"場館正對面一帶", walk:"步行 3～8 分", mrt:"不用搭車", price:"中等", text:"離場館最近，走路就到。房源少，以商務旅館和小型旅店為主。", who:"適合：只想看完馬上回房休息的人"},
      {name:"忠孝復興、東區", sub:"板南線往西 2 站", walk:"步行 20 分以上", mrt:"板南線 2 站", price:"中等", text:"選擇多、價位跨度大，避開國父紀念館站的散場人潮，搭兩站就到。", who:"適合：想兼顧預算和方便的人"},
      {name:"台北車站周邊", hotels:H["台北車站周邊"], sub:"高鐵、台鐵轉乘點", walk:"", mrt:"板南線 5 站", price:"平價～中等", text:"隔天要搭高鐵回家最順，平價旅館多，同樣價錢房間通常比信義區大。", who:"適合：外縣市來、隔天一早要搭車的人"}
    ]},
  { slug:"kaohsiung-stadium", city:"高雄", district:"高雄左營區", name:"高雄國家體育場（世運主場館）", short:"世運", cap:"約 5.5 萬席，全台最大戶外體育場",
    addr:"高雄市左營區世運大道 100 號",
    mrt:"紅線 世運站（R17）1 號出口，步行約 10～15 分",
    page:{
      answer:`看世運演唱會，外縣市來最推薦住<b>高鐵左營站周邊</b>：捷運只要 1 站，隔天搭高鐵直接回家。想避開房價高峰，可以住<b>巨蛋</b>或<b>市中心</b>，搭紅線 3～7 站就到。`,
      exit:[
        "散場時<b>世運站</b>人潮最集中。可以沿翠華路步行約 25 分鐘到<b>左營站</b>，那裡同時有高鐵、台鐵和捷運。",
        "大型演唱會常有往<b>高鐵左營站／台鐵新左營站</b>的免費接駁車，班次和上車地點依各場次公告為準。",
        "演唱會期間世運大道常實施交通管制，也不一定開放汽車停車，建議搭大眾運輸。"
      ]
    },
    zones:[
      {name:"高鐵左營站周邊", hotels:H["高鐵左營站周邊"], sub:"高鐵、台鐵、捷運轉乘點", walk:"步行約 25 分", mrt:"紅線 1 站", price:"中等", text:"隔天搭高鐵最方便，但大型演唱會時房價會跟著跳漲，要提早訂。", who:"適合：從北部或中部來的人"},
      {name:"巨蛋、北高雄", hotels:H["巨蛋、北高雄"], sub:"博愛路一帶", walk:"", mrt:"紅線 3 站", price:"中等", text:"飯店選擇多，餐廳也多，可避開世運站周邊的房價高峰。", who:"適合：想要飯店選擇多一點的人"},
      {name:"美麗島、新堀江", sub:"市中心", walk:"", mrt:"紅線 7 站", price:"平價～中等", text:"離場館比較遠，但房價相對穩定，順便逛六合夜市、駁二。", who:"適合：想順便玩高雄、預算有限的人"}
    ]},
  { slug:"taipei-arena", city:"台北", district:"台北松山區", name:"臺北小巨蛋", short:"小巨蛋", cap:"約 1.1～1.5 萬人（依舞台配置）",
    addr:"台北市松山區南京東路四段 2 號",
    mrt:"松山新店線 台北小巨蛋站 2 號出口",
    page:{
      answer:`看小巨蛋演唱會，最推薦住<b>南京復興站周邊</b>：走路約 10 分鐘到場館，散場還能順路去遼寧街夜市吃宵夜。預算有限、隔天要搭台鐵的人，可以住<b>南京三民、松山</b>一帶。`,
      exit:[
        "散場人潮會集中在<b>台北小巨蛋站</b>。往西步行約 10 分鐘到<b>南京復興站</b>（可轉文湖線），或往東走到<b>南京三民站</b>，通常比在原站排隊快。",
        "住中山一帶的話，從南京復興站搭松山新店線往西 2 站就到，避開最擠的小巨蛋站。"
      ]
    },
    zones:[
      {name:"南京復興、遼寧夜市", hotels:H["南京復興、遼寧夜市"], sub:"往西一站", walk:"步行約 10 分", mrt:"綠線 1 站", price:"中等", text:"商務旅館集中，散場後走去遼寧街夜市吃宵夜剛好。", who:"適合：想吃宵夜、預算中等的人"},
      {name:"南京三民、松山", hotels:H["南京三民、松山"], sub:"往東 1～2 站", walk:"步行 10～20 分", mrt:"綠線 1～2 站", price:"平價～中等", text:"價格比小巨蛋周邊低一些，靠近松山車站，隔天轉台鐵方便。", who:"適合：預算有限、隔天搭台鐵的人"},
      {name:"中山、南京西路", sub:"往西三站", walk:"", mrt:"綠線 3 站", price:"中等", text:"老牌住宿區，選擇多，周邊咖啡店和小吃很多，方便安排隔天行程。", who:"適合：想順便在台北玩一天的人"}
    ]},
  { slug:"kaohsiung-arena", city:"高雄", district:"高雄左營區", name:"高雄巨蛋", short:"高雄巨蛋", cap:"約 1.5 萬人",
    addr:"高雄市左營區博愛二路 757 號",
    mrt:"紅線 巨蛋站（R14）5 號出口，步行約 3 分",
    page:{
      answer:`看高雄巨蛋演唱會，想走路回飯店就住<b>巨蛋商圈</b>，5～10 分鐘就到；從外縣市來、隔天要搭高鐵，住<b>高鐵左營站周邊</b>最方便，捷運紅線只要 2 站。`,
      exit:[
        "散場人潮集中在<b>巨蛋站</b>。往南步行約 15 分鐘到<b>凹子底站</b>，或在附近吃完宵夜、等人潮散去再搭車。",
        "要回高鐵左營站，搭紅線往北 2 站就到。注意高雄巨蛋和世運主場館是兩個不同場館，別搭錯站。"
      ]
    },
    zones:[
      {name:"巨蛋商圈", hotels:H["巨蛋商圈"], sub:"場館周邊", walk:"步行 5～10 分", mrt:"不用搭車", price:"中等", text:"走路就到，附近有瑞豐夜市，散場直接去吃宵夜（夜市有公休日，出發前先確認）。", who:"適合：想走路回房、順便逛夜市的人"},
      {name:"凹子底、美術館", hotels:H["凹子底、美術館"], sub:"往南一站", walk:"步行約 15 分", mrt:"紅線 1 站", price:"中等", text:"環境比較安靜，散場往這邊走剛好避開巨蛋站人潮。", who:"適合：重視休息品質的人"},
      {name:"高鐵左營站周邊", hotels:H["高鐵左營站周邊"], sub:"往北兩站", walk:"", mrt:"紅線 2 站", price:"中等", text:"外縣市來的人首選，隔天搭高鐵不用轉車。", who:"適合：從北部或中部來的人"}
    ]},
  { slug:"taipei-music-center", city:"台北", district:"台北南港區", name:"台北流行音樂中心", short:"北流", cap:"約 3 千～5 千人（依座位或站位配置）",
    addr:"台北市南港區市民大道八段 99 號",
    mrt:"板南線 昆陽站 4 號出口步行約 8 分；南港站 1A 連通道步行約 11 分",
    page:{
      answer:`看北流演唱會，外縣市來最推薦住<b>南港車站周邊</b>：走路約 11 分鐘到場館，南港站同時有<b>高鐵、台鐵、捷運</b>，隔天直接搭車回家。`,
      exit:[
        "散場時可以往兩個方向分流：往西走到<b>昆陽站</b>約 8 分鐘，往東走到<b>南港站</b>約 11 分鐘。",
        "要搭高鐵或台鐵的人直接往南港站走；住信義區或台北車站一帶的人，往昆陽站搭板南線比較順。"
      ]
    },
    zones:[
      {name:"南港車站周邊", hotels:H["南港車站周邊"], sub:"高鐵、台鐵、捷運三鐵共構", walk:"步行約 11 分", mrt:"不用搭車", price:"中等", text:"近幾年新開不少飯店，離場館近，隔天搭高鐵直接在樓下。", who:"適合：外縣市來、要搭高鐵的人"},
      {name:"南港展覽館、軟體園區", sub:"南港站往東一站", walk:"步行 20 分以上", mrt:"板南線 1 站", price:"中等～偏高", text:"商務飯店為主，平日房價較高，週末反而有機會撿到便宜。", who:"適合：週末場次、想住新一點的飯店"},
      {name:"信義區、市政府", hotels:H["信義區、市政府"], sub:"昆陽站往西三站", walk:"", mrt:"板南線 3 站", price:"偏高", text:"百貨、餐廳多，看完還能去吃宵夜，隔天順便逛街。", who:"適合：想順便在台北玩、預算較寬的人"}
    ]},
  { slug:"zepp-new-taipei", city:"新北", district:"新北新莊區", name:"Zepp New Taipei", short:"Zepp New Taipei", cap:"約 2 千人（1 樓站位）",
    addr:"新北市新莊區新北大道四段 3 號（宏匯廣場內）",
    mrt:"機場捷運 A4 新莊副都心站，步行約 5 分（快車不停，要搭普通車）",
    page:{
      answer:`去 Zepp New Taipei，搭<b>機場捷運普通車到 A4 新莊副都心站</b>，走路約 5 分鐘。想住近一點就住<b>新莊副都心</b>；要逛台北或隔天搭高鐵，住<b>台北車站周邊</b>，機捷普通車 3 站就到。`,
      exit:[
        "機場捷運<b>快車不停新莊副都心站</b>，來回都要搭<b>普通車</b>。如果誤搭快車，到新北產業園區站下車，再換普通車坐回來。",
        "散場人數比大型場館少，但機捷普通車班距較長，建議先查好末班車時間。"
      ]
    },
    zones:[
      {name:"新莊副都心", hotels:H["新莊副都心"], sub:"場館所在商圈", walk:"步行 5～10 分", mrt:"不用搭車", price:"中等", text:"周邊新飯店陸續開幕，商場就在樓下，吃飯不用煩惱。", who:"適合：想住近一點、一路待在商場的人"},
      {name:"台北車站周邊", hotels:H["台北車站周邊"], sub:"機場捷運終點站", walk:"", mrt:"機捷普通車 3 站", price:"平價～中等", text:"住宿選擇最多，隔天轉高鐵、台鐵都方便，也很適合順便逛台北。", who:"適合：外縣市來、想順便玩台北的人"}
    ]}
];

const S = t => /[A-Za-z]$/.test(t) ? t+" " : t;
const head = (title, desc, path, ld) => `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="google-adsense-account" content="ca-pub-1876699539464325">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}｜放假日曆</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${SITE}${path}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="article">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/assets/og/${path.replace(/^\/|\/$/g, "").replace(/\//g, "-")}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${FONT_LINKS}
<link rel="stylesheet" href="/assets/site.css?v=13">
<link rel="stylesheet" href="/assets/concert.css?v=6">
<script type="application/ld+json">
${JSON.stringify(ld, null, 1)}
</script>
</head>
<body>
${HEADER}
`;

const STEPS = `<p>演唱會熱門場次一公布，周邊飯店往往很快就被訂滿，房價也可能跟著上漲。想住得近、價格又合理，建議按照以下時間安排：</p>
    <div class="steps">
      <div class="step"><div class="when">1. 演唱會公布場次</div><h3>先找飯店</h3><p>趁熱門房型還有空房，先比較場館周邊的住宿。如果選擇先訂房，優先考慮免費取消、取消期限及付款條件清楚的方案。</p></div>
      <div class="step"><div class="when">2. 搶票結束後</div><h3>確認住宿日期</h3><p>成功買到票後，確認演出日期與入住時間。如果有多訂房間或日期不符，記得在取消期限前處理。</p></div>
      <div class="step"><div class="when">3. 演出前 1 週</div><h3>規劃散場路線</h3><p>提前確認捷運末班車、公車班次與飯店位置。也可以準備替代路線，避免散場人潮影響回程。</p></div>
      <div class="step"><div class="when">4. 演唱會當天</div><h3>輕裝出門</h3><p>如果飯店提供入住前行李寄放服務，可以先寄放行李，再輕鬆前往演唱會現場。</p></div>
    </div>`;

const foot = `<footer><a href="/about/">關於我們</a> · <a href="/privacy/">隱私權政策</a> · <a href="/disclosure/">聯盟連結揭露</a><br>放假日曆｜台灣生活資訊與免費試算工具。<br>場館資料查證日期：${TODAY_ZH}。交通與容納人數依場館及主辦單位公告為準；步行時間為一般速度估算，散場人潮時會更久。住宿房價等級為一般情況參考，演唱會期間可能大幅上漲。</footer>
<script src="/assets/concert.js"></script>
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "4c058fe6d8d047d290cd5fe7c73a3d15"}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
`;

// 一個場館一段：結論 → 基本資料 → 住宿區比較 → 散場走法 → 飯店（收合）
function venueSection(v){
  const p = v.page, hz = v.zones.filter(z => z.hotels);
  return `  <section class="venue-sec" id="${v.slug}">
    <h2>${S(v.short)}住哪裡、散場怎麼走</h2>
    <p>${p.answer}</p>
    <dl class="facts">
      <dt>場館</dt><dd>${v.name}（${v.cap}）</dd>
      <dt>地址</dt><dd>${v.addr}</dd>
      <dt>捷運</dt><dd>${v.mrt}</dd>
    </dl>
    <div class="tbl zone-table" tabindex="0" role="region" aria-label="${S(v.short)}住宿區域比較"><table>
      <thead><tr><th>住宿區域</th><th>到場館</th><th>房價</th><th>特色</th><th>適合</th></tr></thead>
      <tbody>
${v.zones.map(z => `        <tr><td><b>${z.name}</b><small>${z.sub}</small></td><td data-l="到場館">${[z.walk, z.mrt === "不用搭車" ? "" : z.mrt].filter(Boolean).join("，或")}</td><td data-l="房價">${z.price}</td><td data-l="特色">${z.text}</td><td data-l="適合">${z.who.replace("適合：", "")}</td></tr>`).join("\n")}
      </tbody>
    </table></div>
    <h3>散場怎麼避開人潮</h3>
    <ul class="tips">
${p.exit.map(t => `      <li>${t}</li>`).join("\n")}
    </ul>
${hz.length ? `    <details class="stay-more"><summary>${S(v.short)}附近可以參考的飯店</summary>
      <div class="hotels"><ul>${hz.flatMap(z => z.hotels.map(h => `<li><a href="${mapUrl(h.n)}" target="_blank" rel="noopener">${h.n}</a><small>${z.name}｜${h.loc}</small><span>${h.why}</span></li>`)).join("")}</ul></div>
    </details>` : ""}
  </section>`;
}

const FAQ = [
  ["高雄巨蛋和世運主場館是同一個地方嗎？", "不是。高雄巨蛋在捷運紅線巨蛋站（R14），世運主場館在世運站（R17），搭車要 3 站。買票和訂房前，要先確認是哪個場館。"],
  ["大巨蛋和小巨蛋差在哪？", "是兩個不同場館。大巨蛋在信義區，最近的是板南線國父紀念館站，演唱會最多約 6 萬人；小巨蛋在松山區，最近的是松山新店線台北小巨蛋站，約 1.1～1.5 萬人。"],
  ["哪個場館看完可以直接搭高鐵？", "台北流行音樂中心最方便，步行約 11 分鐘到南港站，有高鐵、台鐵和捷運。高雄世運和高雄巨蛋搭捷運紅線 1～2 站到左營站，也能轉高鐵。末班車時間請先查好，散場排隊要預留時間。"],
  ["搭機場捷運去 Zepp New Taipei 要注意什麼？", "機場捷運快車不停 A4 新莊副都心站，要搭普通車。誤搭快車的話，到新北產業園區站再換普通車折返。"],
  ["世運演唱會可以開車去嗎？", "不建議。大型演唱會期間世運大道周邊常有交通管制，也不一定開放汽車停車，搭捷運或接駁車比較保險。"],
];

function hubPage(){
  const path = "/concert/";
  const title = "演唱會交通與散場指南｜全台場館位置、住宿區域怎麼選、訂房時機";
  const desc = "大巨蛋、小巨蛋、北流、Zepp New Taipei、高雄巨蛋、世運 6 個場館一頁看完：最近捷運站、住宿區域比較、散場怎麼避開人潮，以及熱門場次什麼時候訂房。";
  const ld = {"@context":"https://schema.org","@graph":[
    {"@type":"CollectionPage","name":title,"url":SITE+path,"inLanguage":"zh-Hant-TW"},
    {"@type":"BreadcrumbList","itemListElement":[
      {"@type":"ListItem","position":1,"name":"放假日曆","item":SITE+"/"},
      {"@type":"ListItem","position":2,"name":"演唱會住宿","item":SITE+path}]},
    {"@type":"FAQPage","mainEntity":FAQ.map(([q,a])=>({"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}}))}
  ]};
  return head(title, desc, path, ld) + `
<main class="article">
  <div>
    <div class="crumb"><a href="/">放假日曆</a> › 演唱會住宿</div>
    <h1>演唱會交通與散場指南<br>全台場館位置、住宿區域與訂房時機</h1>
    <div class="meta">更新日期：${HUB_UPDATED_ZH}</div>
  </div>

  <div class="answer">先查場館最近的車站和回程末班車。如果散場後可能趕不上車，再比較住在場館附近、捷運沿線或轉乘站周邊的交通時間。</div>
  <nav class="jump-links" aria-label="演唱會行程導覽">
    <a href="#venues">選場館</a><a href="#stay">評估是否住宿</a><a href="#transport">散場通用做法</a><a href="#booking">訂房時機</a><a href="#faq">常見問題</a>
  </nav>

  <section id="venues">
    <h2>你要去哪個場館看演唱會？</h2>
    <p>點場館，直接看最近的捷運站、住哪一區方便、散場往哪邊走。</p>
    <div class="venues">
${VENUES.map(v => `      <a class="venue" href="#${v.slug}"><span class="city">${v.district}</span><span class="nm">${v.name}</span><small>${v.cap}</small><span class="cta">看住宿區與散場走法 ↓</span></a>`).join("\n")}
    </div>
  </section>

  <section id="stay">
    <h2>演唱會結束太晚，要不要住一晚？</h2>
    <p>外縣市看演唱會，最怕的就是散場人潮、末班車，以及拖著疲憊的身體趕車。回答兩個問題，幫你評估需不需要住宿。</p>
    <div class="helper" data-helper></div>
  </section>

${VENUES.map(venueSection).join("\n\n")}

  <section>
    <h2>沒有列到的場館，住宿區域怎麼選？</h2>
    <p>先想清楚自己最在意的是「散場走路就到」、「房價」，還是「隔天好搭車」，再挑區域。</p>
    <p class="note table-scroll-note">左右滑動查看完整表格。</p>
    <div class="tbl zone-compare" tabindex="0" role="region" aria-label="住宿區域比較"><table>
      <thead><tr><th>住宿區域</th><th>優點</th><th>缺點</th><th>適合</th></tr></thead>
      <tbody>
        <tr><td>場館附近</td><td>散場後可步行到住宿點</td><td>房源可能較少，熱門場次房價可能上漲</td><td>想在散場後步行回房的人</td></tr>
        <tr><td>捷運沿線 1～3 站</td><td>選擇多、價格較穩，還能避開最擠的車站</td><td>散場後仍要搭一小段捷運</td><td>想兼顧預算和方便的人</td></tr>
        <tr><td>高鐵、火車站周邊</td><td>隔天回家最順，平價住宿多</td><td>離場館較遠，散場回程時間較長</td><td>外縣市來、隔天一早要搭車的人</td></tr>
      </tbody>
    </table></div>
  </section>

  <section id="transport">
    <h2>散場交通：每個場館都適用的做法</h2>
    <ul class="tips">
      <li><b>比較附近車站</b>：如果最近的站有進站管制，先看主辦單位的散場指引，再比較步行到其他站的時間。</li>
      <li><b>先查好末班車</b>：高鐵、台鐵、客運的末班時間演出前就要確認，散場加排隊可能要 40 分鐘以上。</li>
      <li><b>留意接駁車公告</b>：大型場次常有往高鐵站或火車站的接駁車，班次和上車地點依各場次公告為準。</li>
      <li><b>不要開車</b>：演唱會期間場館周邊常有交通管制，停車位也很難找。</li>
    </ul>
  </section>

  <section id="booking">
    <h2>演唱會訂房攻略：什麼時候訂房最適合？</h2>
    ${STEPS}
    <p class="note" style="margin-top:12px">本頁的飯店是依位置挑出的代表選擇，不是業配，也不代表當天一定有房。點飯店名稱會開 Google 地圖；實際房價、空房和取消規定以訂房平台為準。</p>
  </section>

  <section id="faq">
    <h2>常見問題</h2>
${FAQ.map(([q,a])=>`    <details><summary>${q}</summary><p>${a}</p></details>`).join("\n")}
  </section>

  <section>
    <h2>延伸閱讀</h2>
    <div class="related">
      <a href="/2027/qingjia/">2027 全年請假攻略<small>9 個連假、特休怎麼排</small></a>
      <a href="/#calendar">2027 全年行事曆<small>演唱會接連假，一次排好</small></a>
    </div>
  </section>
</main>
` + foot;
}

fs.mkdirSync("concert", {recursive:true});
fs.writeFileSync("concert/index.html", hubPage());
for(const v of VENUES){
  fs.mkdirSync(`concert/${v.slug}`, {recursive:true});
  fs.writeFileSync(`concert/${v.slug}/index.html`, redirectPage(`/concert/#${v.slug}`, `${S(v.short)}住宿與散場交通`));
}
console.log(`built: concert/（${VENUES.length} 個場館），轉址 ${VENUES.length} 頁`);

// sitemap.xml：場館舊網址拿掉（轉址頁不放進 sitemap），更新總覽的 lastmod；其他區段原封不動。
{
  const before = fs.readFileSync("sitemap.xml", "utf8");
  let sm = before.replace(/  <url>\s*<loc>https:\/\/fangjiatw\.com\/concert\/[a-z-]+\/<\/loc>[\s\S]*?<\/url>\r?\n/g, "");
  sm = sm.replace(/(<loc>https:\/\/fangjiatw\.com\/concert\/<\/loc>\s*<lastmod>)[^<]*/, (_, a) => a + "2026-12-26");
  if(sm !== before){ fs.writeFileSync("sitemap.xml", sm); console.log("sitemap.xml：已更新"); }
}
