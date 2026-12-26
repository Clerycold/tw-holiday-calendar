/* 內頁的跨年倒數細條（由 nav.js 載入）。首頁有自己的大看板（index.html 的 #nyeBoard），所以首頁不放。
   台灣時間 2027/1/1 00:00 改成「新年快樂」，01:00 自動移除；之後 nav.js 不再載入這支。 */
(function () {
  var NEW = Date.parse("2027-01-01T00:00:00+08:00"), OFF = NEW + 36e5;
  var head = document.querySelector(".site-head");
  if (!head || document.getElementById("nyeBoard") || document.querySelector(".nye-bar") || Date.now() >= OFF) return;
  if (location.pathname === "/" || location.pathname === "/index.html") return;

  var st = document.createElement("style");
  st.textContent =
    ".nye-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0 14px;min-height:44px;padding:9px 16px 5px;background:#0E3A2C;color:#EAF6F0;font-size:.95rem;line-height:1.6;text-align:center}" +
    ".nye-bar b{color:#FFC98F;font-weight:700;font-variant-numeric:tabular-nums}" +
    ".nye-bar a{color:#EAF6F0;text-underline-offset:3px}" +
    "@media print{.nye-bar{display:none}}";
  document.head.appendChild(st);

  var bar = document.createElement("aside");
  bar.className = "nye-bar";
  bar.setAttribute("aria-label", "跨年倒數");
  var msg = document.createElement("span");
  bar.appendChild(msg);
  if (location.pathname.indexOf("/2027/yuandan/") !== 0) {
    var a = document.createElement("a");
    a.href = "/2027/yuandan/"; a.textContent = "跨年請假攻略";
    bar.appendChild(a);
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function tick() {
    var now = Date.now(), s = Math.ceil((NEW - now) / 1000);
    if (now >= OFF) { bar.remove(); return; }
    msg.innerHTML = s > 0
      ? "距離 2027 還有 <b>" + Math.floor(s / 86400) + " 天 " + pad(Math.floor(s / 3600) % 24) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60) + "</b>"
      : "<b>2027 新年快樂！</b>";
    setTimeout(tick, 1000 - Date.now() % 1000 + 5);
  }
  tick();
  head.insertAdjacentElement("afterend", bar);
})();
