// 首頁互動（2026-12-13）：區塊導覽（捲過首屏出現、跟著捲動亮起、底線是捲動進度）、回到頂端進度環、
// 卡片捲到才依序進場、滑過光暈。連假卡片由頁面內的程式產生，所以等 load 之後再抓。沒有這支檔案時頁面照常可用。
(function () {
  var main = document.querySelector("main.container"); if (!main || !document.querySelector(".hero")) return;
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasIO = "IntersectionObserver" in window;
  function el(tag, cls, html) { var e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; }

  // ---- 區塊導覽 ----
  var SECS = [["planner", "請假計算器"], ["long", "連假一覽"], ["calendar", "全年行事曆"], ["tools", "生活工具"], ["news", "生活時事"], ["articles", "生活攻略"], ["faq", "常見問題"]]
    .filter(function (s) { var e = document.getElementById(s[0]); return e && !e.hidden; });
  var nav = el("nav", "home-nav", "<div>" + SECS.map(function (s) { return '<a href="#' + s[0] + '"><i aria-hidden="true"></i>' + s[1] + "</a>"; }).join("") + "</div>");
  nav.setAttribute("aria-label", "首頁區塊導覽");
  var prog = el("span", "home-prog"); prog.setAttribute("aria-hidden", "true"); nav.appendChild(prog);
  document.body.appendChild(nav);
  var links = [].slice.call(nav.querySelectorAll("a"));
  var secs = SECS.map(function (s) { return document.getElementById(s[0]); });
  links.forEach(function (a, i) { var c = getComputedStyle(secs[i]).getPropertyValue("--sc").trim(); if (c) a.style.setProperty("--sc", c); });

  // ---- 回到頂端 ----
  var R = 22, C = 2 * Math.PI * R;
  var top = el("button", "home-top", '<svg class="ring" viewBox="0 0 48 48" aria-hidden="true"><circle class="bg" cx="24" cy="24" r="' + R + '"/><circle class="fg" cx="24" cy="24" r="' + R + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + C.toFixed(1) + '"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>');
  top.type = "button"; top.setAttribute("aria-label", "回到頁面頂端");
  top.addEventListener("click", function () { scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); });
  document.body.appendChild(top);
  var ring = top.querySelector(".fg");

  var hero = document.querySelector(".hero"), ticking = false, cur = -2;
  function onScroll() {
    ticking = false;
    var max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? Math.min(1, scrollY / max) : 0;
    prog.style.setProperty("--p", p.toFixed(3));
    ring.setAttribute("stroke-dashoffset", (C * (1 - p)).toFixed(1));
    var past = hero.getBoundingClientRect().bottom < 0;
    nav.classList.toggle("show", past);
    top.classList.toggle("show", scrollY > innerHeight * 0.9);
    var line = innerHeight * 0.35, c = -1;
    secs.forEach(function (s, i) { if (s.getBoundingClientRect().top < line) c = i; });
    if (c !== cur) {
      cur = c;
      links.forEach(function (a, i) { if (i === c) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      if (c >= 0) { var box = links[c].parentNode; box.scrollTo({ left: links[c].offsetLeft - 24, behavior: calm ? "auto" : "smooth" }); }
    }
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // ---- 滑過光暈 ----
  main.addEventListener("pointermove", function (e) {
    var a = e.target.closest && e.target.closest(".lw-card, .tool-card, .post"); if (!a) return;
    var r = a.getBoundingClientRect();
    a.style.setProperty("--mx", (e.clientX - r.left) + "px");
    a.style.setProperty("--my", (e.clientY - r.top) + "px");
  });

  // ---- 捲到才依序進場（一開頁就在畫面裡的不藏，避免閃爍） ----
  if (calm || !hasIO) return;
  function reveal() {
    var items = [].slice.call(main.querySelectorAll("main > section:not(.hero) .sec-head, .lw-card, .month, .tool-group, .post, #faq details, figure.info"));
    var io = new IntersectionObserver(function (es) {
      var k = 0;
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.setProperty("--i", Math.min(k++, 6));
        e.target.classList.add("in"); io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -6% 0px" });
    items.forEach(function (it) {
      if (it.getBoundingClientRect().top > innerHeight) { it.classList.add("home-r"); io.observe(it); }
    });
    main.classList.add("home-reveal");
    // 用導覽或錨點跳到某區時，跳過去後已在畫面裡的直接顯示
    function shown() { items.forEach(function (it) { var r = it.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0 && !it.classList.contains("in")) { it.classList.add("in"); io.unobserve(it); } }); }
    addEventListener("hashchange", function () { setTimeout(shown, 80); });
    nav.addEventListener("click", function () { setTimeout(shown, 700); });
  }
  if (document.readyState === "complete") reveal(); else addEventListener("load", reveal);
})();
