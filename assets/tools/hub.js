// /tools/ 總覽頁：搜尋工具、分類籤跟著捲動亮起、卡片捲到才進場、滑鼠光暈。
(function () {
  var main = document.querySelector(".tools-hub"); if (!main) return;
  var groups = [].slice.call(main.querySelectorAll(".hub-group"));
  var chips = [].slice.call(main.querySelectorAll(".hub-chips a"));
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  var cards = [].slice.call(main.querySelectorAll(".toolgrid a, .xl-card"));

  // 每張卡捲到才進場；同一批一起出現的依序錯開（不支援 IntersectionObserver 或減少動態時直接顯示）
  if (!calm && "IntersectionObserver" in window) {
    main.classList.add("hub-reveal");
    var io = new IntersectionObserver(function (es) {
      var k = 0;
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.setProperty("--i", k++);
        e.target.classList.add("in"); io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    cards.forEach(function (a) { io.observe(a); });
    // 從 #錨點 直接開頁時，跳轉後已在畫面裡的卡片直接顯示，不用等捲動
    function shown() {
      cards.forEach(function (a) {
        var r = a.getBoundingClientRect();
        if (!a.classList.contains("in") && r.top < innerHeight && r.bottom > 0) { a.classList.add("in"); io.unobserve(a); }
      });
    }
    addEventListener("load", function () { setTimeout(shown, 60); });
    addEventListener("hashchange", function () { setTimeout(shown, 60); });
  }

  // 分類籤：目前看到哪一區就亮哪一顆
  if ("IntersectionObserver" in window) {
    var targets = chips.map(function (a) { return document.querySelector(a.getAttribute("href")); });
    var spy = new IntersectionObserver(function () {
      var mid = innerHeight * 0.35, cur = -1;
      targets.forEach(function (t, i) { if (t && !t.hidden && t.getBoundingClientRect().top < mid) cur = i; });
      chips.forEach(function (a, i) { if (i === cur) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      if (cur >= 0) {
        var bar = chips[cur].parentNode; bar.scrollTo({ left: chips[cur].offsetLeft - 16, behavior: calm ? "auto" : "smooth" });
      }
    }, { threshold: [0, 0.25, 0.5, 1], rootMargin: "-30% 0px -60% 0px" });
    targets.forEach(function (t) { if (t) spy.observe(t); });
  }

  // 滑鼠光暈跟著游標
  main.addEventListener("pointermove", function (e) {
    var a = e.target.closest && e.target.closest(".toolgrid a"); if (!a) return;
    var r = a.getBoundingClientRect();
    a.style.setProperty("--mx", (e.clientX - r.left) + "px");
    a.style.setProperty("--my", (e.clientY - r.top) + "px");
  });

  // 搜尋：比對卡片文字，另外補幾個常見說法
  var q = document.getElementById("hubQ"), none = document.getElementById("hubNone");
  var ALIAS = { "薪水": "薪資", "月薪": "薪資", "日幣": "日圓", "美金": "美元", "韓幣": "韓元", "房屋": "房貸", "退休金": "退休", "報稅": "所得稅", "年假": "特休", "休假": "特休", "保險": "勞健保", "坪數": "坪", "定存": "存款" };
  function norm(s) { return s.toLowerCase().replace(/\s+/g, ""); }
  if (q) q.addEventListener("input", function () {
    var v = norm(q.value), alt = ALIAS[v] ? norm(ALIAS[v]) : null, total = 0;
    groups.forEach(function (g) {
      var n = 0;
      [].forEach.call(g.querySelectorAll(".toolgrid a"), function (a) {
        var t = norm(a.textContent), hit = !v || t.indexOf(v) >= 0 || (alt && t.indexOf(alt) >= 0);
        a.hidden = !hit; if (hit) { n++; a.classList.add("in"); }
      });
      g.hidden = !n; total += n;
      var c = g.querySelector("h2 small"); if (c) c.textContent = n + " 項";
    });
    none.hidden = total > 0;
  });
})();
