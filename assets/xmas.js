/* 聖誕飄雪背景：只在 html.xmas（12/1–12/26，台灣時間）時啟動。
   canvas 放在內容後面（z-index:-1），只從卡片之間的空隙看得到；
   reduced-motion 不啟動、分頁切走就暫停、手機雪片減半、DPR 上限 2。 */
(function () {
  var root = document.documentElement;
  if (!root.classList.contains("xmas")) return;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  function start() {
    var cv = document.createElement("canvas");
    cv.className = "xmas-snow";
    cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    var ctx = cv.getContext("2d");
    if (!ctx) return;

    var W = 0, H = 0, dpr = 1, flakes = [], raf = 0, last = 0;
    var dark = function () {
      var t = root.getAttribute("data-theme");
      return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    };

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = W < 768 ? 28 : 60;
      while (flakes.length < n) flakes.push(make(true));
      flakes.length = n;
    }
    function make(anyY) {
      var r = 1 + Math.random() * 2.6;
      return {
        x: Math.random() * W, y: anyY ? Math.random() * H : -6,
        r: r, vy: 14 + r * 9 + Math.random() * 8,     // 大片落得快一點，有遠近感
        sw: Math.random() * Math.PI * 2, sws: .4 + Math.random() * .8, swa: 8 + Math.random() * 14,
        a: .35 + Math.random() * .5
      };
    }
    function frame(t) {
      var dt = Math.min((t - last) / 1000, .05); last = t;
      ctx.clearRect(0, 0, W, H);
      // 淺色底上白雪看不到，改用帶藍的冰灰色
      var c = dark() ? "255,255,255" : "150,182,200";
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.vy * dt; f.sw += f.sws * dt;
        var x = f.x + Math.sin(f.sw) * f.swa;
        if (f.y > H + 6) { flakes[i] = make(false); continue; }
        ctx.beginPath();
        ctx.fillStyle = "rgba(" + c + "," + f.a + ")";
        ctx.arc(x, f.y, f.r, 0, 6.2832);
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
  var go = function () { (window.requestIdleCallback || setTimeout)(start, { timeout: 1500 }); };
  document.readyState === "complete" ? go() : addEventListener("load", go);
})();
