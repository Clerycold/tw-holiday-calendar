/* 全站節日氣氛（由 nav.js 載入，所以每一頁都會套用）。
   換氣氛只改這支：在 SEASONS 加一筆 {id, from, to, css, fx}，日期用台灣時間 MM-DD，含頭含尾。
   - css：注入到 <head> 的樣式；html 會加上 class "season-<id>"，可用它當開關。
   - fx：背景動畫（目前有 "snow"）。開啟「減少動態效果」的人不播動畫，靜態裝飾仍保留。 */
(function () {
  var root = document.documentElement;

  // header 底下的燈串（四色小燈＋一層會閃的亮點）
  var LIGHTS =
    ".site-head::after{content:'';position:absolute;left:0;right:0;bottom:-7px;height:9px;pointer-events:none;" +
    "background:radial-gradient(circle at 9px 4px,#E2483D 2.6px,transparent 3.4px) 0 0/72px 9px repeat-x," +
    "radial-gradient(circle at 27px 4px,#F2B33D 2.6px,transparent 3.4px) 0 0/72px 9px repeat-x," +
    "radial-gradient(circle at 45px 4px,#2E9E6B 2.6px,transparent 3.4px) 0 0/72px 9px repeat-x," +
    "radial-gradient(circle at 63px 4px,#3D8FE2 2.6px,transparent 3.4px) 0 0/72px 9px repeat-x}" +
    ".site-head::before{content:'';position:absolute;left:0;right:0;bottom:-7px;height:9px;pointer-events:none;opacity:0;" +
    "background:radial-gradient(circle at 9px 4px,#FFD9D4 1.2px,transparent 2px) 0 0/36px 9px repeat-x}" +
    "@media (prefers-reduced-motion:no-preference){.site-head::before{animation:season-twinkle 2.4s ease-in-out infinite}}" +
    "@keyframes season-twinkle{50%{opacity:.9}}";

  var SEASONS = [
    {
      id: "xmas", from: "12-01", to: "12-26", fx: "snow",
      css: LIGHTS +
        ".site-head .logo{position:relative}" +
        ".site-head .logo::before{content:'';position:absolute;left:-7px;top:-6px;width:30px;height:22px;transform:rotate(-18deg);pointer-events:none;" +
        "background:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 30 22'%3E%3Cpath d='M3 17C6 7 13 2 22 4c3 1 5 5 5 9l-3 1c-1-3-2-5-4-5-4 0-8 3-11 9z' fill='%23D7263D'/%3E%3Crect x='1' y='15' width='17' height='6' rx='3' fill='%23fff' stroke='%23E7EDEA'/%3E%3Ccircle cx='25.5' cy='15' r='3.4' fill='%23fff' stroke='%23E7EDEA'/%3E%3C/svg%3E\") center/contain no-repeat}"
    }
  ];

  var t = new Date(Date.now() + 8 * 36e5);                       // 台灣時間
  var md = ("0" + (t.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + t.getUTCDate()).slice(-2);
  var s = null;
  for (var i = 0; i < SEASONS.length; i++) {
    var x = SEASONS[i];
    var on = x.from <= x.to ? (md >= x.from && md <= x.to) : (md >= x.from || md <= x.to); // 支援跨年區間
    if (on) { s = x; break; }
  }
  if (!s) return;

  root.classList.add("season-" + s.id);
  var st = document.createElement("style");
  st.id = "season-css";
  st.textContent = s.css + ".season-canvas{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}";
  document.head.appendChild(st);

  if (s.fx !== "snow") return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // ---- 飄雪：畫在內容後面，只從卡片之間的空隙露出來；分頁切走就暫停，手機雪片減半，DPR 上限 2 ----
  function snow() {
    var cv = document.createElement("canvas");
    cv.className = "season-canvas";
    cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    var ctx = cv.getContext("2d");
    if (!ctx) return;
    var W = 0, H = 0, flakes = [], raf = 0, last = 0;
    var dark = function () {
      var a = root.getAttribute("data-theme");
      return a ? a === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    };
    function make(anyY) {
      var r = 1 + Math.random() * 2.6;
      return { x: Math.random() * W, y: anyY ? Math.random() * H : -6, r: r,
        vy: 14 + r * 9 + Math.random() * 8,          // 大片落得快，有遠近感
        sw: Math.random() * 6.28, sws: .4 + Math.random() * .8, swa: 8 + Math.random() * 14,
        a: .35 + Math.random() * .5 };
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = W < 768 ? 28 : 60;
      while (flakes.length < n) flakes.push(make(true));
      flakes.length = n;
    }
    function frame(now) {
      var dt = Math.min((now - last) / 1000, .05); last = now;
      ctx.clearRect(0, 0, W, H);
      var c = dark() ? "255,255,255" : "150,182,200";   // 淺色底上白雪看不到，改用冰灰藍
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.vy * dt; f.sw += f.sws * dt;
        if (f.y > H + 6) { flakes[i] = make(false); continue; }
        ctx.beginPath();
        ctx.fillStyle = "rgba(" + c + "," + f.a + ")";
        ctx.arc(f.x + Math.sin(f.sw) * f.swa, f.y, f.r, 0, 6.2832);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }
    function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    size();
    addEventListener("resize", size);
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : run(); });
    run();
  }
  // 等頁面載完、主執行緒有空再開始，不跟首屏搶資源
  var go = function () { (window.requestIdleCallback || setTimeout)(snow, { timeout: 1500 }); };
  document.readyState === "complete" ? go() : addEventListener("load", go);
})();
