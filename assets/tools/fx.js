// 工具頁共用互動效果（2026-12-13）：結果數字滾動、結果更新閃一下、複製成功、
// 本頁導覽跟著捲動亮起與閱讀進度、卡片捲到才進場、滑過光暈、手機底部浮出目前結果。
// 只讀 DOM，不改 ui.js 的計算；沒有這支檔案時頁面照常可用。
(function () {
  var main = document.querySelector(".tool-page"); if (!main) return;
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasIO = "IntersectionObserver" in window;
  var results = [].slice.call(main.querySelectorAll(".tool .result"));

  // ---- 1. 結果數字滾動＋結果卡閃一下 ----
  // .big 開頭若是「12,345」「1.5」這種數字（不是 2027-01-05、2027/1/5 這種日期），就從上一次的數字滾到新數字
  var NUM = /^(\s*)(-?[\d,]*\d(?:\.\d+)?)(?![\d\-\/:])/;
  function firstText(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) if (n.nodeValue.trim()) return n;
    return null;
  }
  function fmt(v, dec, comma) {
    var s = Math.abs(v).toFixed(dec), p = s.split(".");
    if (comma) p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (v < 0 ? "-" : "") + p.join(".");
  }
  results.forEach(function (out) {
    var prev = [], prevText = out.textContent, timer = 0, raf = 0;
    function run() {
      var bigs = [].slice.call(out.querySelectorAll(".big")), now = [];
      cancelAnimationFrame(raf);
      var jobs = [];
      bigs.forEach(function (b, i) {
        var t = firstText(b), m = t && NUM.exec(t.nodeValue);
        if (!m) { now[i] = null; return; }
        var raw = m[2], to = parseFloat(raw.replace(/,/g, "")), dec = (raw.split(".")[1] || "").length;
        now[i] = to;
        var from = prev[i];
        if (calm || from == null || from === to || !isFinite(from) || !isFinite(to)) return;
        jobs.push({ t: t, pre: m[1], rest: t.nodeValue.slice(m[0].length), from: from, to: to, dec: dec, comma: raw.indexOf(",") >= 0 || Math.abs(to) >= 10000 });
      });
      prev = now;
      if (jobs.length) {
        var t0 = performance.now(), D = 420;
        (function step(ts) {
          var k = Math.min(1, (ts - t0) / D), e = 1 - Math.pow(1 - k, 3);
          jobs.forEach(function (j) {
            var v = k < 1 ? j.from + (j.to - j.from) * e : j.to;
            j.t.nodeValue = j.pre + fmt(k < 1 ? (j.dec ? v : Math.round(v)) : j.to, j.dec, j.comma) + j.rest;
          });
          if (k < 1) raf = requestAnimationFrame(step);
        })(t0);
      }
    }
    // 先記下初始數字（例如頁面帶入預設值後的結果），之後的變動才滾動
    run();
    new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var txt = out.textContent;
        if (txt === prevText) return;
        prevText = txt;
        run();
        if (!calm && out.querySelector(".big")) {
          out.classList.remove("fx-bump"); void out.offsetWidth; out.classList.add("fx-bump");
        }
        updateBar();
      }, 30);
    }).observe(out, { childList: true, subtree: true });
    out.addEventListener("animationend", function (e) { if (e.target === out) out.classList.remove("fx-bump"); });
  });

  // ---- 2. 複製成功：按鈕文字變成「已複製」時跳一下、換成分類色 ----
  main.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button"); if (!b) return;
    setTimeout(function () {
      if (/已複製/.test(b.textContent)) {
        b.classList.add("fx-ok");
        setTimeout(function () { b.classList.remove("fx-ok"); }, 1450);
      }
    }, 120);
  });

  // ---- 3. 本頁導覽：目前看到哪一段就亮哪一顆，底線顯示閱讀進度 ----
  var nav = main.querySelector(".tool-nav");
  if (nav) {
    var links = [].slice.call(nav.querySelectorAll("a"));
    var secs = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
    var prog = document.createElement("span"); prog.className = "tn-prog"; prog.setAttribute("aria-hidden", "true"); nav.appendChild(prog);
    var cur = -2, ticking = false;
    function spy() {
      ticking = false;
      var line = innerHeight * 0.3, c = -1;
      secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top < line) c = i; });
      if (c !== cur) {
        cur = c;
        links.forEach(function (a, i) { if (i === c) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
        if (c >= 0) { var box = links[c].parentNode; box.scrollTo({ left: links[c].offsetLeft - 24, behavior: calm ? "auto" : "smooth" }); }
      }
      var r = main.getBoundingClientRect(), total = r.height - innerHeight;
      prog.style.setProperty("--p", total > 0 ? Math.min(1, Math.max(0, -r.top / total)).toFixed(3) : 0);
    }
    addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
    addEventListener("resize", spy);
    spy();
  }

  // ---- 4. 卡片捲到才依序進場 ----
  var cards = [].slice.call(main.querySelectorAll(".read-card > div, .next-links a, .faq details, .tool-group, .related a, .xl-card"));
  if (!calm && hasIO && cards.length) {
    cards.forEach(function (c) {
      var r = c.getBoundingClientRect();
      if (r.top > innerHeight) c.classList.add("fx-r"); // 一開頁就在畫面裡的不藏，避免閃爍
    });
    main.classList.add("fx-reveal");
    var io = new IntersectionObserver(function (es) {
      var k = 0;
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.setProperty("--i", k++);
        e.target.classList.add("in"); io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    cards.forEach(function (c) { if (c.classList.contains("fx-r")) io.observe(c); });
    // 用導覽跳到某段時，跳過去後已在畫面裡的直接顯示
    addEventListener("hashchange", function () {
      setTimeout(function () {
        cards.forEach(function (c) { var r = c.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) { c.classList.add("in"); io.unobserve(c); } });
      }, 60);
    });
  }

  // ---- 5. 滑過光暈跟著游標 ----
  main.addEventListener("pointermove", function (e) {
    var a = e.target.closest && e.target.closest(".next-links a, .tool-group, .related a"); if (!a) return;
    var r = a.getBoundingClientRect();
    a.style.setProperty("--mx", (e.clientX - r.left) + "px");
    a.style.setProperty("--my", (e.clientY - r.top) + "px");
  });

  // ---- 6. 手機：正在填試算欄位、但結果捲出畫面時，底部浮出目前結果 ----
  // 試算區有多個表單（例如日期計算機）時，跟著畫面上正在看的那個表單
  var bar = null, barOut = null;
  var forms = [].slice.call(main.querySelectorAll(".calc-sec .tool")).filter(function (f) { return f.querySelector(".result"); });
  var st = forms.map(function () { return { formIn: false, outIn: true }; });
  var form = forms[0];
  barOut = form && form.querySelector(".result");
  function updateBar() {
    if (!bar) return;
    var i = -1;
    st.forEach(function (s, k) { if (s.formIn) i = k; });
    if (i >= 0) barOut = forms[i].querySelector(".result");
    var big = barOut.querySelector(".big");
    var show = i >= 0 && !!big && !st[i].outIn && innerWidth < 960;
    if (big) {
      var lab = big.previousElementSibling;
      bar.querySelector("span").textContent = lab && lab.textContent.length < 30 ? lab.textContent : "目前試算結果";
      bar.querySelector("b").textContent = big.textContent.replace(/\s+/g, " ").trim();
    }
    bar.classList.toggle("show", show);
  }
  if (form && barOut && hasIO) {
    bar = document.createElement("div"); bar.className = "fx-bar " + ((main.className.match(/\bg\d\b/) || [""])[0]); bar.setAttribute("aria-hidden", "true");
    bar.innerHTML = '<div><span></span><b></b></div><button type="button" tabindex="-1">看完整結果 ↓</button>';
    document.body.appendChild(bar);
    bar.querySelector("button").addEventListener("click", function () {
      barOut.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    });
    forms.forEach(function (f, k) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { st[k].formIn = e.isIntersecting; }); updateBar(); }).observe(f);
      new IntersectionObserver(function (es) { es.forEach(function (e) { st[k].outIn = e.isIntersecting; }); updateBar(); }, { rootMargin: "0px 0px -90px 0px" }).observe(f.querySelector(".result"));
    });
    addEventListener("resize", updateBar);
  }
})();
