// /news/ 總覽頁：搜尋文章、分類籤跟著捲動亮起、卡片捲到才進場、7 天內的新文章標 NEW。
(function () {
  var main = document.querySelector(".news-hub"); if (!main) return;
  var groups = [].slice.call(main.querySelectorAll(".nh-group"));
  var cards = [].slice.call(main.querySelectorAll(".news-list .news-card"));
  var feature = main.querySelector(".news-feature");
  var chips = [].slice.call(main.querySelectorAll(".nh-chips a"));
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 7 天內發布的標 NEW（在瀏覽器算，頁面放久了也不會一直掛著）
  var now = Date.now();
  cards.forEach(function (a) {
    var d = Date.parse(a.dataset.pub + "T00:00:00+08:00");
    if (now - d < 7 * 864e5) { var s = document.createElement("span"); s.className = "nc-new"; s.textContent = "NEW"; a.appendChild(s); }
  });

  // 捲到才進場，同一批依序錯開
  if (!calm && "IntersectionObserver" in window) {
    main.classList.add("nh-reveal");
    var io = new IntersectionObserver(function (es) {
      var k = 0;
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.setProperty("--i", Math.min(k++, 5));
        e.target.classList.add("in"); io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    cards.forEach(function (a) { io.observe(a); });
  }

  // 分類籤：目前看到哪一區就亮哪一顆
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function () {
      var mid = innerHeight * 0.35, cur = -1;
      groups.forEach(function (g, i) { if (!g.hidden && g.getBoundingClientRect().top < mid) cur = i; });
      chips.forEach(function (a, i) { if (i === cur) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    }, { threshold: [0, 0.25, 0.5, 1], rootMargin: "-30% 0px -60% 0px" });
    groups.forEach(function (g) { spy.observe(g); });
  }

  // 搜尋：比對標題與摘要，另外補幾個常見說法
  var q = document.getElementById("nhQ"), none = document.getElementById("nhNone");
  var ALIAS = { "薪水": "薪", "月薪": "薪", "請假": "假", "休假": "假", "年假": "特休", "退休金": "退休", "勞退": "勞退", "所得稅": "稅", "繳稅": "稅", "打工": "打工", "產假": "產假", "失業": "失業", "被資遣": "資遣" };
  function norm(s) { return s.toLowerCase().replace(/\s+/g, ""); }
  function hit(el, v, alt) { var t = norm(el.textContent); return !v || t.indexOf(v) >= 0 || (alt && t.indexOf(alt) >= 0); }
  if (q) q.addEventListener("input", function () {
    var v = norm(q.value), alt = ALIAS[v] ? norm(ALIAS[v]) : null, total = 0;
    if (feature) { var f = hit(feature, v, alt); feature.hidden = !f; if (f) total++; }
    groups.forEach(function (g, i) {
      var n = 0;
      [].forEach.call(g.querySelectorAll(".news-card"), function (a) {
        var h = hit(a, v, alt); a.hidden = !h; if (h) { n++; a.classList.add("in"); }
      });
      g.hidden = !n; total += n;
      var c = g.querySelector("h2 small"); if (c) c.textContent = n + " 篇";
      if (chips[i]) chips[i].querySelector("small").textContent = n;
    });
    none.hidden = total > 0;
  });
})();
