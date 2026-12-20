// 文章頁共用互動（2026-12-13）：閱讀時間、頂端進度線、右側目錄／手機目錄面板（跟著捲動亮起）、
// 回到頂端（外圈顯示閱讀進度）、段落連結複製、卡片與表格捲到才進場、統計數字滾動、延伸閱讀光暈。
// 只增加互動，不改內文；沒有這支檔案時頁面照常可讀。
(function () {
  var main = document.querySelector("main.post"); if (!main) return;
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasIO = "IntersectionObserver" in window;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  var kind = (main.className.match(/\bpost-\w+/) || [""])[0];

  // ---- 段落標題：補 id、收集目錄 ----
  var used = {};
  var heads = [].slice.call(main.querySelectorAll("h2")).filter(function (h) { return h.textContent.trim(); });
  heads.forEach(function (h, i) {
    if (!h.id) { var id = "sec-" + (i + 1); while (document.getElementById(id) || used[id]) id += "x"; h.id = id; }
    used[h.id] = 1;
  });
  function label(h) { var t = h.textContent.replace(/#$/, "").trim(); return t.length > 26 ? t.slice(0, 25) + "…" : t; }

  // ---- 閱讀時間（中文約每分鐘 500 字） ----
  var meta = main.querySelector(".meta");
  if (meta) {
    var chars = (main.textContent || "").replace(/\s+/g, "").length;
    var mins = Math.max(1, Math.round(chars / 500));
    meta.appendChild(el("span", "post-read", '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 1.5"/></svg>約 ' + mins + " 分鐘讀完"));
  }

  // ---- 提示訊息 ----
  var toast = el("div", "post-toast " + kind); toast.setAttribute("role", "status"); document.body.appendChild(toast);
  var toastT = 0;
  function say(msg) { toast.textContent = msg; toast.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove("show"); }, 1600); }

  // ---- 段落連結複製 ----
  heads.forEach(function (h) {
    var b = el("button", "h-link", "#"); b.type = "button"; b.setAttribute("aria-label", "複製這一段的連結");
    b.addEventListener("click", function () {
      var url = location.origin + location.pathname + "#" + h.id;
      if (history.replaceState) history.replaceState(null, "", "#" + h.id);
      var done = function () { say("已複製這一段的連結"); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { say("請從網址列複製連結"); });
      else say("請從網址列複製連結");
    });
    h.appendChild(b);
  });

  // ---- 目錄：寬螢幕右側固定，其他尺寸用右下角按鈕開面板 ----
  var links = [], sheet = null;
  if (heads.length >= 3) {
    // 編號（CSS 計數）、滑過箭頭、標題列說明「點標題跳到該段」：讓第一次來的人看得出可以點
    var esc = function (s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
    var listHTML = "<ol>" + heads.map(function (h) {
      var full = h.textContent.replace(/#$/, "").trim();
      return '<li><a href="#' + h.id + '" title="跳到「' + esc(full) + '」"><span>' + esc(label(h)) + "</span></a></li>";
    }).join("") + "</ol>";
    var hint = '<span class="toc-hint"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-4.6-2.2L4 15.6a1.5 1.5 0 0 1 2.3-1.9L9 16"/></svg>點標題直接跳到該段</span>';
    var icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>';
    var side = el("nav", "post-side " + kind, '<div class="toc-head"><b>' + icon + "本文目錄</b>" + hint + "</div>" + listHTML); side.setAttribute("aria-label", "本文目錄（側欄）");
    document.body.appendChild(side);
    sheet = el("div", "post-sheet " + kind, '<nav aria-label="本文目錄"><div class="toc-head"><div><b>本文目錄</b>' + hint + '</div><button type="button" aria-label="關閉目錄">×</button></div>' + listHTML + "</nav>");
    sheet.hidden = true; document.body.appendChild(sheet);
    links = [].slice.call(side.querySelectorAll("a")).concat([].slice.call(sheet.querySelectorAll("nav a")));
    sheet.addEventListener("click", function (e) { if (e.target === sheet || e.target.closest("button") || e.target.closest("a")) closeSheet(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !sheet.hidden) closeSheet(); });
  }
  var tocBtn;
  function openSheet() { sheet.hidden = false; var cur = sheet.querySelector('[aria-current="true"]') || sheet.querySelector("nav a"); if (cur) cur.focus(); }
  function closeSheet() { sheet.hidden = true; if (tocBtn) tocBtn.focus({ preventScroll: true }); }

  // ---- 右下角按鈕：目錄＋回到頂端（外圈＝閱讀進度） ----
  var R = 22, C = 2 * Math.PI * R;
  var fab = el("div", "post-fab " + kind);
  if (sheet) {
    tocBtn = el("button", "post-toc-btn", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>目錄');
    tocBtn.type = "button"; tocBtn.setAttribute("aria-label", "開啟本文目錄");
    tocBtn.addEventListener("click", openSheet); fab.appendChild(tocBtn);
  }
  var top = el("button", "post-top", '<svg class="ring" viewBox="0 0 48 48" aria-hidden="true"><circle class="bg" cx="24" cy="24" r="' + R + '"/><circle class="fg" cx="24" cy="24" r="' + R + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + C.toFixed(1) + '"/></svg><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>');
  top.type = "button"; top.setAttribute("aria-label", "回到頁面頂端");
  top.addEventListener("click", function () { scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); });
  fab.appendChild(top); document.body.appendChild(fab);
  var ring = top.querySelector(".fg");
  var prog = el("div", "post-prog " + kind); prog.setAttribute("aria-hidden", "true"); document.body.appendChild(prog);

  // ---- 捲動：進度、目前段落、按鈕顯示 ----
  var ticking = false, cur = -2;
  function onScroll() {
    ticking = false;
    var r = main.getBoundingClientRect(), total = r.height - innerHeight + 80;
    var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
    prog.style.setProperty("--p", p.toFixed(3));
    ring.setAttribute("stroke-dashoffset", (C * (1 - p)).toFixed(1));
    fab.classList.toggle("show", scrollY > innerHeight * 0.8);
    var line = innerHeight * 0.3, c = -1;
    heads.forEach(function (h, i) { if (h.getBoundingClientRect().top < line) c = i; });
    if (c !== cur && links.length) {
      cur = c;
      links.forEach(function (a, i) { if (i % heads.length === c) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    }
  }
  addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // ---- 捲到才進場：表格、統計框、圖片、延伸閱讀、問答；標題左側色條畫出來 ----
  var cards = [].slice.call(main.querySelectorAll(".tbl, .stat, figure, .related a, .picks > div, section > details, .faq-list details, .kpis > *, h2"));
  if (!calm && hasIO) {
    cards.forEach(function (c) { if (c.getBoundingClientRect().top > innerHeight) c.classList.add("post-r"); });
    main.classList.add("post-reveal");
    var io = new IntersectionObserver(function (es) {
      var k = 0;
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.setProperty("--i", k++);
        e.target.classList.add("in"); io.unobserve(e.target);
        if (e.target.classList.contains("stat")) countUp(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    cards.forEach(function (c) { if (c.classList.contains("post-r")) io.observe(c); });
    addEventListener("hashchange", function () {
      setTimeout(function () { cards.forEach(function (c) { var r = c.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0 && !c.classList.contains("in")) { c.classList.add("in"); io.unobserve(c); } }); }, 60);
    });
  }

  // ---- 統計框的大數字（例如「9 天」）從 0 滾到目標 ----
  function countUp(box) {
    [].forEach.call(box.querySelectorAll(".num-big"), function (n) {
      var t = n.firstChild; if (!t || t.nodeType !== 3) return;
      var m = /^(\s*)(\d[\d,]*)(.*)$/.exec(t.nodeValue); if (!m) return;
      var to = parseInt(m[2].replace(/,/g, ""), 10), comma = m[2].indexOf(",") >= 0, t0 = performance.now(), D = 700;
      (function step(ts) {
        var k = Math.min(1, (ts - t0) / D), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
        t.nodeValue = m[1] + (comma ? v.toLocaleString("en-US") : v) + m[3];
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    });
  }

  // ---- 延伸閱讀滑過光暈 ----
  main.addEventListener("pointermove", function (e) {
    var a = e.target.closest && e.target.closest(".related a"); if (!a) return;
    var r = a.getBoundingClientRect();
    a.style.setProperty("--mx", (e.clientX - r.left) + "px");
    a.style.setProperty("--my", (e.clientY - r.top) + "px");
  });
})();
