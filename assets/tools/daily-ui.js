// 日常小工具的介面。計算在 daily.js；每一段只在自己的頁面執行。
(function () {
  const D = window.Daily, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const n0 = v => Math.round(v).toLocaleString("en-US"), W = "日一二三四五六", p2 = v => String(v).padStart(2, "0");
  const num = el => { const v = parseFloat(String(el.value).replace(/,/g, "")); return isFinite(v) && v >= 0 ? v : NaN; };
  const form = n => $(`form[data-tool="${n}"]`);
  const kv = rows => `<dl class="kv">${rows.map(([a, b, c]) => `<dt${c ? ' class="sum"' : ""}>${a}</dt><dd${c ? ' class="sum"' : ""}>${b}</dd>`).join("")}</dl>`;
  const hint = t => `<div class="note">${t}</div>`;
  $$("form.tool[data-tool]").forEach(f => f.addEventListener("submit", e => e.preventDefault()));
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 無痕模式存不了就算了 */ } } };
  async function copy(text, btn) {
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement("textarea"); t.value = text; t.style.cssText = "position:fixed;opacity:0"; document.body.append(t); t.select(); ok = document.execCommand("copy"); t.remove(); }
    if (btn && !btn.dataset.old) { btn.dataset.old = btn.textContent; btn.textContent = ok ? "已複製" : "複製失敗"; setTimeout(() => { btn.textContent = btn.dataset.old; delete btn.dataset.old; }, 1200); }
    return ok;
  }
  const segs = (box, fn) => { const bs = $$("button", box); bs.forEach(b => b.addEventListener("click", () => { bs.forEach(x => x.setAttribute("aria-pressed", String(x === b))); fn(b.dataset.v); })); };
  function save(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }

  // ---- 計算機 ----
  const cf = form("calculator");
  if (cf) {
    const inp = cf.elements.expr, big = $("#calcBig"), log = $("#calcLog"); let hist = store.get("calcLog", []), done = false;
    const fmt = v => Math.abs(v) >= 1e15 || (v && Math.abs(v) < 1e-9) ? String(v) : v.toLocaleString("en-US", { maximumFractionDigits: 10 });
    const live = () => { if (!inp.value.trim()) { big.textContent = "0"; return; } try { big.textContent = fmt(D.calc(inp.value)); big.classList.remove("err"); } catch { /* 還沒打完，保留上一個結果 */ } };
    const draw = () => { log.innerHTML = hist.map((h, i) => `<li><button type="button" data-i="${i}" title="帶回這個結果"><span>${esc(h[0])}</span><b>= ${esc(h[1])}</b></button></li>`).join("") || `<li class="note">算過的結果會留在這裡，點一下可以接著算。</li>`; $("#calcClear").hidden = !hist.length; };
    function put(k) {
      const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? a; let v = inp.value;
      if (k === "C") { inp.value = ""; done = false; big.classList.remove("err"); return live(); }
      if (k === "=") return equal();
      if (k === "⌫") { const s = a === b ? Math.max(0, a - 1) : a; inp.value = v.slice(0, s) + v.slice(b); inp.setSelectionRange(s, s); done = false; return live(); }
      if (done && /[\d.(]/.test(k)) { inp.value = k; done = false; inp.setSelectionRange(k.length, k.length); return live(); }
      done = false; inp.value = v.slice(0, a) + k + v.slice(b); inp.setSelectionRange(a + k.length, a + k.length); live();
    }
    function equal() {
      if (!inp.value.trim()) return;
      try { const v = D.calc(inp.value), t = fmt(v); hist = [[inp.value, t], ...hist].slice(0, 12); store.set("calcLog", hist); draw(); big.textContent = t; big.classList.remove("err"); inp.value = String(v); inp.setSelectionRange(inp.value.length, inp.value.length); done = true; }
      catch (e) { big.textContent = e.message; big.classList.add("err"); }
    }
    $("#calcKeys").addEventListener("click", e => { const b = e.target.closest("button"); if (b) put(b.dataset.k || b.textContent); });
    inp.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === "=") { e.preventDefault(); equal(); } else if (e.key === "Escape") put("C"); else if (done && /^[\d.(]$/.test(e.key)) { inp.value = ""; done = false; } else done = false; });
    inp.addEventListener("input", live);
    log.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { inp.value = hist[b.dataset.i][1].replace(/,/g, ""); done = false; live(); } });
    $("#calcClear").addEventListener("click", () => { hist = []; store.set("calcLog", hist); draw(); });
    draw(); live();

    const tf = form("vat"), out = $("#vatOut"); let mode = "net";
    const vat = () => { const v = num(tf.elements.amt); if (!(v > 0)) { out.innerHTML = hint("輸入金額就會算出另外兩個數字。"); return; }
      const t = mode === "net" ? D.taxFromNet(Math.round(v)) : D.taxFromGross(Math.round(v));
      out.innerHTML = `<div class="note">${mode === "net" ? "含稅總額" : "未稅金額（銷售額）"}</div><div class="big">${n0(mode === "net" ? t.gross : t.net)}<small>元</small></div>` + kv([["未稅金額", n0(t.net) + " 元"], ["營業稅 5%", n0(t.tax) + " 元"], ["含稅總額", n0(t.gross) + " 元", 1]]); };
    segs($(".seg", tf), v => { mode = v; $("#vatLab").firstChild.nodeValue = v === "net" ? "未稅金額（元）" : "含稅總額（元）"; vat(); }); tf.addEventListener("input", vat); vat();
    const pf = form("discount"), po = $("#discOut");
    const disc = () => { const a = num(pf.elements.price), z = num(pf.elements.off); if (!(a > 0) || !(z > 0)) { po.innerHTML = hint("輸入原價和折數。"); return; }
      const rate = z > 10 ? z / 100 : z / 10, pay = Math.round(D.calc(`${a}*${rate}`)); if (z > 100) { po.innerHTML = hint("折數請填 1～99，例如 8 折填 8，85 折填 85。"); return; }
      po.innerHTML = `<div class="note">折後價</div><div class="big">${n0(pay)}<small>元</small></div>` + kv([["省下", n0(a - pay) + " 元"], ["付原價的", `${+(rate * 100).toFixed(1)}%`]]); };
    pf.addEventListener("input", disc); disc();
  }

  // ---- 郵遞區號 ----
  const zf = form("zip"), Z = window.ZipData;
  if (zf) {
    const q = zf.elements.q, c = zf.elements.county, d = zf.elements.dist, out = $("#zipOut");
    [...new Set(Z.map(r => r[1]))].forEach(x => c.add(new Option(x, x)));
    const show = (list, msg) => { out.innerHTML = list.length ? (list.length > 1 ? `<div class="note">找到 ${list.length} 筆${list.length > 40 ? "，先列出前 40 筆" : ""}</div>` : "") + `<ul class="zip-list">${list.slice(0, 40).map(r => `<li><b>${r[0]}</b><span>${r[1]}${r[2]}<small>${r[3]}</small></span><button type="button" class="copy" data-c="${r[0]} ${r[1]}${r[2]}">複製</button></li>`).join("")}</ul>` : hint(msg); };
    const search = () => { const v = q.value; if (!v.trim()) return show([], "輸入地址、行政區或區號，例如「板橋」「台北市信義區市府路 1 號」「110」。"); show(D.zipFind(Z, v), "找不到。試試只輸入行政區，例如「三重」；或用下面的選單挑縣市。"); };
    q.addEventListener("input", () => { c.value = ""; fill(); search(); });
    const fill = () => { d.innerHTML = '<option value="">全部鄉鎮市區</option>'; Z.filter(r => r[1] === c.value && r[2]).forEach(r => d.add(new Option(`${r[0]} ${r[2]}`, r[2]))); d.disabled = !c.value; };
    c.addEventListener("change", () => { q.value = ""; fill(); c.value ? show(Z.filter(r => r[1] === c.value)) : search(); });
    d.addEventListener("change", () => show(Z.filter(r => r[1] === c.value && (!d.value || r[2] === d.value))));
    out.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (b) copy(b.dataset.c, b); });
    fill(); search();
  }

  // ---- 油價 ----
  const ff = form("fuel"), F = window.FuelData;
  if (ff) {
    const f = ff.elements, out = $("#fuelOut"), stale = $("#fuelStale"), cur = F[0]; let mode = "fill";
    const days = Math.floor((Date.now() - Date.parse(cur.from + "T00:00+08:00")) / 864e5);
    if (days >= 7) stale.hidden = false;
    const run = () => {
      $("#fuelTripBox").hidden = mode !== "trip"; $("#fuelFillBox").hidden = mode === "trip";
      const price = num(f.price), off = num(f.off) || 0;
      if (!(price > 0)) { out.innerHTML = hint("請輸入每公升油價。"); return; }
      if (mode === "fill") { const l = num(f.litre); if (!(l > 0)) { out.innerHTML = hint("請輸入加幾公升。"); return; } const v = D.fuelFill(price, l, off); out.innerHTML = `<div class="note">加 ${l} 公升要付</div><div class="big">${n0(v)}<small>元</small></div>` + kv([["每公升實付", (Math.max(0, price - off)).toFixed(1) + " 元"], ["這次省下", n0(D.fuelFill(price, l) - v) + " 元"], ["加 1,000 元大約是", (1000 / Math.max(.1, price - off)).toFixed(1) + " 公升"]]); }
      else { const km = num(f.km), k = num(f.kml), ppl = Math.max(1, Math.round(num(f.people) || 1)); if (!(km > 0) || !(k > 0)) { out.innerHTML = hint("請輸入里程和油耗。"); return; } const t = D.fuelTrip(price, km, k, off); out.innerHTML = `<div class="note">開 ${n0(km)} 公里的油錢</div><div class="big">${n0(t.cost)}<small>元</small></div>` + kv([["用油量", t.litre.toFixed(1) + " 公升"], ["每公里", t.perKm.toFixed(2) + " 元"], ...(ppl > 1 ? [[`${ppl} 人平分，每人`, n0(Math.ceil(t.cost / ppl)) + " 元", 1]] : [])]); }
    };
    f.oil.addEventListener("change", () => { f.price.value = cur[f.oil.value]; run(); });
    segs($(".seg", ff), v => { mode = v; run(); }); ff.addEventListener("input", run); f.price.value = cur[f.oil.value]; run();
  }

  // ---- BMI ----
  const bf = form("bmi");
  if (bf) {
    const f = bf.elements, out = $("#bmiOut");
    const run = () => {
      const cm = num(f.cm), kg = num(f.kg), waist = num(f.waist), age = num(f.age), sex = f.sex.value;
      if (!(cm >= 100 && cm <= 230) || !(kg >= 20 && kg <= 300)) { out.innerHTML = hint("輸入身高（100～230 公分）和體重（20～300 公斤）。"); return; }
      if (age > 0 && age < 18) { out.innerHTML = `<div class="big">${D.bmi(cm, kg).v.toFixed(2)}</div><div class="warn">未滿 18 歲不能用成人標準判斷，要對照同年齡、同性別的標準，請看下方說明。</div>`; return; }
      const b = D.bmi(cm, kg), pos = Math.max(0, Math.min(100, (b.v - 15) / 25 * 100));
      const diff = kg < b.min ? `再增加 ${(b.min - kg).toFixed(1)} 公斤` : kg > b.max ? `減 ${(kg - b.max).toFixed(1)} 公斤` : "已經在範圍內";
      out.innerHTML = `<div class="note">你的 BMI</div><div class="big">${b.v.toFixed(2)}<small>${b.name}</small></div><div class="bmi-bar" aria-hidden="true"><i style="left:${pos}%"></i></div>` +
        kv([["這個身高的健康體重", `${b.min.toFixed(1)}～${b.max.toFixed(1)} 公斤`], ["到健康範圍", diff], ...(waist > 0 && sex ? [["腰圍", waist >= (sex === "m" ? 90 : 80) ? `過大（${sex === "m" ? "男性 90" : "女性 80"} 公分以上）` : "沒有過大"]] : []), ...(age >= 18 && sex ? [["基礎代謝率估計", n0(D.bmr(sex, cm, kg, age)) + " 大卡／天"]] : [])]) +
        (waist > 0 && !sex ? hint("選了性別才能判斷腰圍。") : "");
    };
    bf.addEventListener("input", run); run();
  }

  // ---- 抽籤 ----
  const lf = form("draw");
  if (lf) {
    const f = lf.elements, out = $("#drawOut"), cv = $("#wheel"), wbox = $("#wheelBox"); let mode = "pick", won = [], busy = false, ang = 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    f.list.value = store.get("drawList", "") || f.list.value;
    const list = () => D.names(f.list.value);
    // 同名的人逐一扣掉，不會因為一個人中獎就把同名的都排除
    const pool = () => { const a = list(); if (f.once.checked && (mode === "pick" || mode === "wheel")) won.forEach(w => { const i = a.indexOf(w); if (i >= 0) a.splice(i, 1); }); return a; };
    const COL = ["#176B50", "#E8B84A", "#2370B4", "#C8553D", "#7445AA", "#0F7A86", "#B5541C", "#5F7F3A"];
    function wheel(items) {
      const x = cv.getContext("2d"), R = cv.width / 2, n = items.length; x.clearRect(0, 0, 2 * R, 2 * R); if (!n) return;
      items.forEach((t, i) => {
        const a0 = ang + i / n * 2 * Math.PI, a1 = ang + (i + 1) / n * 2 * Math.PI;
        x.beginPath(); x.moveTo(R, R); x.arc(R, R, R - 4, a0, a1); x.fillStyle = COL[i === n - 1 && n % COL.length === 1 ? 3 : i % COL.length]; x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 3; x.stroke();
        x.save(); x.translate(R, R); x.rotate((a0 + a1) / 2); x.textAlign = "right"; x.textBaseline = "middle"; x.fillStyle = COL[i % COL.length] === "#E8B84A" ? "#202B26" : "#fff"; x.font = `700 ${Math.max(18, Math.min(32, 300 / n + 12))}px sans-serif`; x.fillText(t.length > 7 ? t.slice(0, 6) + "…" : t, R - 58, 0); x.restore();
      });
      x.beginPath(); x.arc(R, R, 34, 0, 7); x.fillStyle = "#fff"; x.fill();
    }
    const refresh = () => {
      const a = pool(); $("#drawCount").textContent = mode === "num" ? "" : `名單共 ${list().length} 個${a.length < list().length ? `，已抽出 ${won.length} 個，還剩 ${a.length} 個` : ""}`;
      wbox.hidden = !(mode === "wheel" && a.length >= 2 && a.length <= 24); if (!wbox.hidden) wheel(a);
      $("#drawNames").hidden = mode === "num"; $("#drawNum").hidden = mode !== "num"; $("#drawN").hidden = mode !== "pick"; $("#drawK").hidden = mode !== "group"; $("#drawOnce").hidden = !(mode === "pick" || mode === "wheel");
      $("#drawGo").textContent = { pick: "開始抽籤", wheel: "轉動轉盤", group: "隨機分組", order: "排出順序", num: "抽出號碼" }[mode]; $("#drawReset").hidden = !won.length || $("#drawOnce").hidden;
    };
    const result = (title, html, text) => { out.innerHTML = `<div class="note">${title}</div>${html}<button type="button" class="copy" id="drawCopy">複製結果</button>`; $("#drawCopy").onclick = e => copy(text, e.target); };
    const chips = a => `<ol class="draw-win">${a.map(x => `<li>${esc(x)}</li>`).join("")}</ol>`;
    function go() {
      if (busy) return; const a = pool();
      if (mode === "num") {
        const lo = Math.round(+f.lo.value), hi = Math.round(+f.hi.value), n = Math.round(+f.cnt.value);
        if (!(hi >= lo) || !(n >= 1) || n > hi - lo + 1 || hi - lo > 1e6) { out.innerHTML = hint("請確認範圍：最大值要大於最小值，抽出的數量不能超過範圍裡的號碼數。"); return; }
        const r = D.pick(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i), n); return result(`從 ${n0(lo)} 到 ${n0(hi)} 抽出 ${n} 個，不重複`, chips(r), r.join("、"));
      }
      if (a.length < (mode === "pick" ? 1 : 2)) { out.innerHTML = hint(list().length && !a.length ? "名單都抽完了，按「重新開始」可以再抽一輪。" : "名單至少要有 2 個，用換行或逗號隔開。"); return; }
      if (mode === "pick") { const n = Math.min(a.length, Math.max(1, Math.round(+f.n.value) || 1)), r = D.pick(a, n); won.push(...r); refresh(); return result(`從 ${a.length} 個抽出 ${n} 個`, chips(r), r.join("、")); }
      if (mode === "order") { const r = D.shuffle(a); return result(`${a.length} 個的順序`, chips(r), r.map((x, i) => `${i + 1}. ${x}`).join("\n")); }
      if (mode === "group") { const k = Math.min(a.length, Math.max(2, Math.round(+f.k.value) || 2)), g = D.groups(a, k); return result(`${a.length} 個分成 ${k} 組`, `<div class="draw-groups">${g.map((x, i) => `<div><b>第 ${i + 1} 組（${x.length}）</b>${x.map(esc).join("、")}</div>`).join("")}</div>`, g.map((x, i) => `第 ${i + 1} 組：${x.join("、")}`).join("\n")); }
      const i = D.rnd(a.length), end = r => { busy = false; won.push(r); result("轉盤停在", `<div class="big">${esc(r)}</div>`, r); $("#drawCount").textContent = `名單共 ${list().length} 個${f.once.checked ? `，還剩 ${pool().length} 個` : ""}`; $("#drawReset").hidden = false; };
      if (a.length > 24 || calm) { if (a.length <= 24) { ang = -Math.PI / 2 - (i + .5) / a.length * 2 * Math.PI; wheel(a); } return end(a[i]); }
      // 先用亂數決定結果，再讓轉盤停在那一格（指針在正上方）
      wheel(a); wbox.hidden = false; busy = true; const from = ang, jit = .2 + D.rnd(600) / 1000, goal = -Math.PI / 2 - (i + jit) / a.length * 2 * Math.PI, two = 2 * Math.PI, to = goal - Math.ceil((goal - from) / two) * two + two * 6, t0 = performance.now(), T = 3600;
      const fin = () => { if (!busy) return; ang = to % two; wheel(a); end(a[i]); }; setTimeout(fin, T + 400);
      (function step(t) { const k = Math.min(1, Math.max(0, (t - t0) / T)); ang = from + (to - from) * (1 - Math.pow(1 - k, 4)); if (!busy) return; wheel(a); k < 1 ? requestAnimationFrame(step) : fin(); })(t0);
    }
    segs($(".seg", lf), v => { if (busy) return; mode = v; out.innerHTML = ""; refresh(); });
    $("#drawGo").addEventListener("click", go); $("#drawReset").addEventListener("click", () => { if (busy) return; won = []; out.innerHTML = ""; refresh(); });
    lf.addEventListener("input", () => { if (busy) return; store.set("drawList", f.list.value); refresh(); }); refresh();
  }

  // ---- QR code ----
  const qf = form("qr");
  if (qf) {
    const f = qf.elements, out = $("#qrOut"); let mode = "text", code = null;
    const text = () => mode === "wifi" ? (f.ssid.value ? D.wifi(f.ssid.value, f.pass.value, f.pass.value ? "WPA" : "nopass", f.hid.checked) : "") : mode === "tel" ? (f.tel.value.trim() ? "tel:" + f.tel.value.replace(/[^\d+#*]/g, "") : "") : f.text.value.trim();
    const run = () => {
      $("#qrText").hidden = mode !== "text"; $("#qrWifi").hidden = mode !== "wifi"; $("#qrTel").hidden = mode !== "tel"; const t = text(); code = null;
      if (!t) { out.innerHTML = hint("填好內容，QR code 會直接出現在這裡。"); return; }
      try { code = D.qr(t, f.level.value); } catch (e) { out.innerHTML = `<div class="warn">${e.message}，請縮短文字或把容錯改成「低」。</div>`; return; }
      const bare = mode === "text" && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t);
      out.innerHTML = `<div class="qr-pic" role="img" aria-label="QR code 預覽">${D.qrSvg(code, f.color.value)}</div>${bare ? `<div class="warn">網址前面加上 https:// ，手機才會直接打開。</div>` : ""}<div class="fx-acts"><button type="button" class="copy" data-a="png">下載 PNG</button><button type="button" class="copy" data-a="svg">下載 SVG（印刷用）</button></div><div class="note">${code.size}×${code.size} 格。印出來邊長至少 ${Math.max(2, Math.ceil(code.size * .05))} 公分，下載前請先用手機掃一次。</div>`;
    };
    out.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (!b || !code) return;
      if (b.dataset.a === "svg") return save(new Blob([D.qrSvg(code, f.color.value)], { type: "image/svg+xml" }), "qrcode.svg");
      const w = code.size + 8, s = Math.ceil(1200 / w), c = document.createElement("canvas"), x = c.getContext("2d"); c.width = c.height = w * s; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.width); x.fillStyle = f.color.value;
      code.dark.forEach((r, y) => r.forEach((d, i) => { if (d) x.fillRect((i + 4) * s, (y + 4) * s, s, s); })); c.toBlob(b => save(b, "qrcode.png")); });
    segs($(".seg", qf), v => { mode = v; run(); }); qf.addEventListener("input", run); run();
  }

  // ---- 時差 ----
  const tzf = form("tz");
  if (tzf) {
    const f = tzf.elements, out = $("#tzOut"), cities = $$("#tzClock [data-tz]"), TP = "Asia/Taipei";
    const dayWord = (a, b) => { const d = Math.round((Math.floor(a / 864e5) - Math.floor(b / 864e5))); return d === 0 ? "同一天" : d === 1 ? "隔天" : d === -1 ? "前一天" : (d > 0 ? "+" : "") + d + " 天"; };
    const part = ms => { const h = new Date(ms).getUTCHours(); return h < 6 ? "凌晨" : h < 12 ? "早上" : h < 18 ? "下午" : "晚上"; };
    const show = ms => { const x = new Date(ms); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}（${W[x.getUTCDay()]}）${p2(x.getUTCHours())}:${p2(x.getUTCMinutes())}`; };
    function clock() { const now = Date.now(), t = D.wall(TP, now); cities.forEach(c => { const w = D.wall(c.dataset.tz, now), x = new Date(w), h = x.getUTCHours(); $("b", c).textContent = `${p2(h)}:${p2(x.getUTCMinutes())}`; $("small", c).textContent = `${dayWord(w, t)}，${D.diffText(Math.round((w - t) / 60000))}`; c.classList.toggle("night", h < 7 || h >= 22); }); }
    const run = () => {
      const m = /^(\d+)-(\d+)-(\d+)T(\d+):(\d+)/.exec(f.at.value); if (!m) { out.innerHTML = hint("請選日期和時間。"); return; }
      const ms = D.toUtc(f.from.value, +m[1], +m[2], +m[3], +m[4], +m[5]), a = D.wall(f.from.value, ms), b = D.wall(f.to.value, ms), nm = s => s.selectedOptions[0].textContent, hr = new Date(b).getUTCHours();
      out.innerHTML = `<div class="note">${nm(f.to)}時間</div><div class="big tz-big">${show(b)}</div>` + kv([[nm(f.from), show(a)], ["日期", dayWord(b, a)], [`${nm(f.to)}比${nm(f.from)}`, D.diffText(Math.round((b - a) / 60000))]]) + (hr < 7 || hr >= 22 ? `<div class="warn">那邊是${part(b)} ${hr} 點，打電話前先想一下。</div>` : "");
    };
    const setNow = () => { const w = new Date(D.wall(f.from.value, Date.now())); f.at.value = w.toISOString().slice(0, 16); run(); };
    $("#tzSwap").addEventListener("click", () => { const a = f.from.value; f.from.value = f.to.value; f.to.value = a; run(); }); $("#tzNow").addEventListener("click", setNow);
    tzf.addEventListener("input", run); setNow(); clock(); setInterval(clock, 5000);
  }

  // ---- 顏文字與符號 ----
  const sf = form("symbols");
  if (sf) {
    const q = sf.elements.q, bar = $("#symRecent"), all = $$(".sym-grid button"), secs = $$("[data-sym]"); let recent = store.get("symRecent", []);
    const draw = () => { bar.innerHTML = recent.length ? recent.map(x => `<button type="button">${esc(x)}</button>`).join("") : `<span class="note">點過的符號會留在這裡，下次直接拿。</span>`; };
    const say = $("#symSay"); let timer;
    document.addEventListener("click", async e => { const b = e.target.closest(".sym-grid button, #symRecent button"); if (!b) return; const t = b.textContent, ok = await copy(t); say.textContent = ok ? `已複製 ${t}` : "複製失敗，請長按選取"; say.classList.add("on"); clearTimeout(timer); timer = setTimeout(() => say.classList.remove("on"), 1500); recent = [t, ...recent.filter(x => x !== t)].slice(0, 12); store.set("symRecent", recent); if (!b.closest("#symRecent")) draw(); });
    q.addEventListener("input", () => { const v = q.value.trim().toLowerCase(); let n = 0; secs.forEach(s => { const hitAll = !v || s.dataset.sym.includes(v); let k = 0; $$("button", s).forEach(b => { const ok = hitAll || b.textContent.toLowerCase().includes(v); b.hidden = !ok; if (ok) k++; }); s.hidden = !k; n += k; }); $("#symNone").hidden = !!n; });
    draw(); void all;
  }

  // ---- 網速測試（連到 Cloudflare 的公開測速伺服器）----
  const nf = form("speed");
  if (nf) {
    const B = "https://speed.cloudflare.com/", go = $("#spGo"), msg = $("#spMsg"), val = { ping: $("#spPing"), down: $("#spDown"), up: $("#spUp") }, tip = $("#spTip"); let stop = null;
    const show = v => v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
    const LIM = { down: 200e6, up: 60e6 };   // 用量上限，避免高速網路一次吃掉太多流量
    // 每 200 毫秒記一次累計量，丟掉起步階段（前 30% 時間），算後段平均
    function meter(kind, limitMs) {
      const t0 = performance.now(), log = [[0, 0]]; let total = 0, last = 0;
      const rate = () => { const end = log[log.length - 1], s = log.find(x => x[0] >= end[0] * .3) || log[0]; return end[0] > s[0] ? (end[1] - s[1]) * 8 / (end[0] - s[0]) / 1000 : 0; };
      return { add(n) { total += n; const t = performance.now() - t0; if (t - last > 200) { last = t; log.push([t, total]); val[kind].textContent = show(rate()); } }, get over() { return performance.now() - t0 > limitMs || total >= LIM[kind]; }, end() { const t = performance.now() - t0; log.push([t, total]); return { mbps: rate(), bytes: total }; } };
    }
    async function ping(sig) { const a = []; for (let i = 0; i < 9; i++) { const t = performance.now(); const u = `${B}__down?bytes=0&r=${Math.random()}`, r = await fetch(u, { cache: "no-store", signal: sig }); if (!r.ok) throw new Error(String(r.status)); await r.arrayBuffer(); const all = performance.now() - t; await new Promise(z => setTimeout(z, 30)); const e = performance.getEntriesByName(u)[0], net = e && e.requestStart ? e.responseStart - e.requestStart : 0; if (i) a.push(net > 0 ? net : all); } a.sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; }
    async function down(sig) {
      const m = meter("down", 8000), ctl = new AbortController(); sig.addEventListener("abort", () => ctl.abort()); const t = setTimeout(() => ctl.abort(), 9000); let bad = null;
      await Promise.all([0, 1, 2, 3].map(async () => { let size = 1e6; try { while (!m.over) { const r = await fetch(`${B}__down?bytes=${size}&r=${Math.random()}`, { cache: "no-store", signal: ctl.signal }); if (!r.ok) throw new Error(String(r.status)); const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; m.add(value.length); if (m.over) { rd.cancel().catch(() => {}); break; } } size = Math.min(25e6, size * 4); } } catch (e) { if (e.name !== "AbortError") bad = e; } }));
      clearTimeout(t); const r = m.end(); if (!r.bytes && bad) throw bad; return r;
    }
    async function up(sig) {
      const m = meter("up", 7000), ctl = new AbortController(); sig.addEventListener("abort", () => ctl.abort()); const t = setTimeout(() => ctl.abort(), 12000); let bad = null;
      const raw = new Uint8Array(4e6); for (let i = 0; i < raw.length; i += 65536) crypto.getRandomValues(raw.subarray(i, Math.min(raw.length, i + 65536)));
      await Promise.all([0, 1, 2, 3].map(async () => { let size = 1e5; try { while (!m.over) { const t1 = performance.now(), r = await fetch(`${B}__up?r=${Math.random()}`, { method: "POST", body: new Blob([raw.subarray(0, size)]), signal: ctl.signal }); if (!r.ok) throw new Error(String(r.status)); m.add(size); const dt = performance.now() - t1; size = Math.round(Math.max(5e4, Math.min(4e6, size * Math.min(4, 500 / dt)))); } } catch (e) { if (e.name !== "AbortError") bad = e; } }));
      clearTimeout(t); const r = m.end(); if (!r.bytes && bad) throw bad; return r;
    }
    go.addEventListener("click", async () => {
      if (stop) { stop.abort(); return; }
      stop = new AbortController(); const sig = stop.signal; go.textContent = "停止"; tip.innerHTML = ""; Object.values(val).forEach(v => v.textContent = "－");
      const phase = (k, t) => { $$(".sp-box").forEach(b => b.classList.toggle("on", b.dataset.k === k)); msg.textContent = t; };
      try {
        phase("ping", "測量延遲…"); const p = await ping(sig); val.ping.textContent = p.toFixed(0);
        phase("down", "測量下載速度…"); const d = await down(sig); if (sig.aborted) throw new DOMException("", "AbortError"); val.down.textContent = show(d.mbps);
        phase("up", "測量上傳速度…"); const u = await up(sig); if (sig.aborted) throw new DOMException("", "AbortError"); val.up.textContent = show(u.mbps);
        phase("", `測完了，這次用掉約 ${Math.max(1, Math.round((d.bytes + u.bytes) / 1e6))} MB 流量。`);
        const v = d.mbps, use = v >= 100 ? "一家人同時看 4K、下載遊戲都夠用。" : v >= 25 ? "看一部 4K 影片再加上其他人上網沒問題。" : v >= 15 ? "剛好能看一部 4K，同時有人下載就可能卡。" : v >= 5 ? "看 1080p 影片和視訊通話夠用，4K 會不順。" : "看網頁、傳訊息可以，影片建議調低畫質。";
        tip.innerHTML = kv([["下載 1 GB 檔案大約", v ? (() => { const s = 8000 / v; return s < 90 ? Math.round(s) + " 秒" : (s / 60).toFixed(1) + " 分鐘"; })() : "－"], ["換算成下載器顯示的單位", show(v / 8) + " MB/s"]]) + `<p class="note">${use}${p > 80 ? "延遲偏高，玩線上遊戲或視訊會感覺慢半拍。" : ""}${u.mbps < 3 ? "上傳偏慢，視訊會議和備份照片會受影響。" : ""}</p>`;
      } catch (e) { phase("", e.name === "AbortError" ? "已停止。" : e.message === "429" ? "測速伺服器暫時限制次數，請過幾分鐘再試。" : "連不到測速伺服器。請確認網路連線，或暫時關閉擋廣告、VPN 後再試。"); }
      stop = null; go.textContent = "再測一次";
    });
  }

  // ---- PDF ----
  const pf = form("pdf");
  if (pf) {
    const pick = $("#pdfFile"), listEl = $("#pdfList"), msg = $("#pdfMsg"), go = $("#pdfGo"), drop = $("#pdfDrop"); let mode = "merge", items = [], busy = false, lib = null;
    const load = () => lib || (lib = new Promise((ok, no) => { const s = document.createElement("script"); s.src = pf.dataset.lib; s.onload = () => ok(window.PDFLib); s.onerror = () => { lib = null; no(new Error("程式載入失敗，請重新整理頁面")); }; document.head.append(s); }));
    const mb = b => b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
    const isPdf = f => f.type === "application/pdf" || /\.pdf$/i.test(f.name), isImg = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(f.name);
    const say = (t, bad) => { msg.innerHTML = t; msg.classList.toggle("warn", !!bad); };
    const draw = () => {
      listEl.innerHTML = items.map((x, i) => `<li><span class="pf-n">${i + 1}</span><span class="pf-t">${esc(x.file.name)}<small>${x.pages ? x.pages + " 頁，" : ""}${mb(x.file.size)}</small></span><button type="button" data-m="-1" data-i="${i}" aria-label="${esc(x.file.name)} 往上移"${i ? "" : " disabled"}>↑</button><button type="button" data-m="1" data-i="${i}" aria-label="${esc(x.file.name)} 往下移"${i < items.length - 1 ? "" : " disabled"}>↓</button><button type="button" data-m="0" data-i="${i}" aria-label="移除 ${esc(x.file.name)}">✕</button></li>`).join("");
      $("#pdfRange").hidden = mode !== "split"; $("#pdfSize").hidden = mode !== "image"; pick.accept = mode === "image" ? "image/*" : "application/pdf,.pdf"; pick.multiple = mode !== "split";
      $("#pdfHint").textContent = mode === "image" ? "選照片或掃描圖檔（JPG、PNG），可以一次選很多張" : mode === "split" ? "選一個 PDF 檔" : "選兩個以上的 PDF 檔"; go.textContent = { merge: "合併成一個 PDF", image: "轉成 PDF", split: "取出這些頁" }[mode]; go.disabled = busy || items.length < (mode === "merge" ? 2 : 1);
    };
    const openPdf = async f => { const L = await load(); try { return await L.PDFDocument.load(await f.arrayBuffer()); } catch (e) { throw new Error(/encrypt/i.test(e.message) ? `「${esc(f.name)}」有密碼保護，請先用原本的軟體解除密碼再處理。` : `「${esc(f.name)}」打不開，檔案可能損壞或不是 PDF。`); } };
    async function add(files) {
      if (busy) return; busy = true; const bad = [];
      for (const file of files) {
        if (!(mode === "image" ? isImg(file) : isPdf(file))) { bad.push(`「${esc(file.name)}」不是${mode === "image" ? "圖片" : " PDF"}`); continue; }
        const it = { file }; if (mode !== "image") { say("讀取中…"); try { it.pages = (await openPdf(file)).getPageCount(); } catch (e) { bad.push(e.message); continue; } }
        if (mode === "split") items = [it]; else items.push(it);
      }
      busy = false; draw(); say(bad.length ? bad.join("<br>") : items.length ? (mode === "split" ? `共 ${items[0].pages} 頁。輸入要取出的頁碼。` : "用箭頭調整順序，再按下面的按鈕。") : "", bad.length);
    }
    async function image(L, doc, f) {
      let bmp; try { bmp = await createImageBitmap(f); } catch { throw new Error(`「${esc(f.name)}」這個格式瀏覽器打不開。iPhone 的 HEIC 照片請用 Safari 開「圖片轉檔」轉成 JPG。`); }
      const k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
      const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .9)), img = await doc.embedJpg(await blob.arrayBuffer());
      if (pf.elements.size.value === "fit") { const s = 595.28 / c.width; doc.addPage([595.28, c.height * s]).drawImage(img, { x: 0, y: 0, width: 595.28, height: c.height * s }); return; }
      const wide = c.width > c.height, pw = wide ? 841.89 : 595.28, ph = wide ? 595.28 : 841.89, g = 24, s = Math.min((pw - 2 * g) / c.width, (ph - 2 * g) / c.height), w = c.width * s, h = c.height * s; doc.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
    }
    go.addEventListener("click", async () => {
      if (busy) return; busy = true; draw(); say("處理中…");
      try {
        const L = await load(), doc = await L.PDFDocument.create(); let name = "合併.pdf";
        if (mode === "image") { for (let i = 0; i < items.length; i++) { say(`處理第 ${i + 1} 張，共 ${items.length} 張…`); await image(L, doc, items[i].file); } name = "圖片轉檔.pdf"; }
        else if (mode === "split") { const idx = D.pages(pf.elements.range.value, items[0].pages), src = await openPdf(items[0].file); (await doc.copyPages(src, idx)).forEach(p => doc.addPage(p)); name = items[0].file.name.replace(/\.pdf$/i, "") + "_取出頁面.pdf"; }
        else for (const it of items) { const src = await openPdf(it.file); (await doc.copyPages(src, src.getPageIndices())).forEach(p => doc.addPage(p)); }
        const out = new Blob([await doc.save()], { type: "application/pdf" }); save(out, name); say(`完成，共 ${doc.getPageCount()} 頁、${mb(out.size)}，已存到下載資料夾：${esc(name)}`);
      } catch (e) { say(e.message, true); }
      busy = false; draw();
    });
    listEl.addEventListener("click", e => { const b = e.target.closest("button"); if (!b || busy) return; const i = +b.dataset.i, m = +b.dataset.m; if (!m) items.splice(i, 1); else { const t = items[i]; items[i] = items[i + m]; items[i + m] = t; } draw(); say(""); });
    pick.addEventListener("change", () => { add([...pick.files]); pick.value = ""; });
    ["dragover", "dragenter"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("on"); })); ["dragleave", "drop"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove("on"); })); drop.addEventListener("drop", e => add([...e.dataTransfer.files]));
    segs($(".seg", pf), v => { if (busy) return; mode = v; items = []; say(""); draw(); }); draw();
  }

  // ---- 圖片轉檔 ----
  const gf = form("image");
  if (gf) {
    const pick = $("#imgFile"), listEl = $("#imgList"), msg = $("#imgMsg"), go = $("#imgGo"), drop = $("#imgDrop"), all = $("#imgAll"), share = $("#imgShare"), MAX = 50;
    const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }, NAME = { "image/jpeg": "JPG", "image/png": "PNG", "image/webp": "WebP" };
    let to = "image/jpeg", items = [], busy = false;
    const mb = b => b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
    const say = (t, bad) => { msg.innerHTML = t; msg.classList.toggle("warn", !!bad); };
    const done = () => items.filter(x => x.out);
    const draw = () => {
      listEl.innerHTML = items.map((x, i) => {
        const wrong = x.ext && x.ext !== x.kind.label ? "，副檔名是 ." + esc(x.ext2) + "，內容其實是 " + x.kind.label : "";
        const info = x.err ? '<small class="im-bad">' + x.err + "</small>" : x.out ? '<small class="im-ok">→ ' + NAME[x.out.type] + "，" + x.w + "×" + x.h + "，" + mb(x.out.size) + (x.note ? "。" + x.note : "") + "</small>" : "";
        return '<li><img class="im-th" src="' + x.url + '" alt="" decoding="async"><span class="pf-t">' + esc(x.file.name) + "<small>" + x.kind.label + "，" + mb(x.file.size) + wrong + "</small>" + info + "</span>" + (x.out ? '<button type="button" class="im-dl" data-d="' + i + '" aria-label="下載 ' + esc(x.name) + '">下載</button>' : "") + '<button type="button" data-x="' + i + '" aria-label="移除 ' + esc(x.file.name) + '">✕</button></li>';
      }).join("");
      $$(".im-th", listEl).forEach(el => el.addEventListener("error", () => { el.style.visibility = "hidden"; }, { once: true }));
      const lossy = to !== "image/png", n = done().length; $("#imgQ").hidden = !lossy; $("#imgBg").hidden = to !== "image/jpeg";
      go.disabled = busy || !items.length; go.textContent = "轉成 " + NAME[to] + (items.length > 1 ? "（" + items.length + " 張）" : "");
      all.hidden = busy || n < 2; share.hidden = busy || !n || !matchMedia("(pointer:coarse)").matches || !navigator.canShare || !navigator.canShare({ files: done().map(asFile) });
    };
    const asFile = x => new File([x.out], x.name, { type: x.out.type });
    const reset = () => { items.forEach(x => { x.out = x.err = null; }); };
    async function add(files) {
      if (busy) return; busy = true; const bad = [];
      for (const file of files) {
        if (items.length >= MAX) { bad.push("一次最多 " + MAX + " 張，後面的沒有加入"); break; }
        let kind = null; try { kind = D.imgKind(new Uint8Array(await file.slice(0, 2097152).arrayBuffer())); } catch { bad.push("「" + esc(file.name) + "」讀不到，請先下載到裝置裡再選"); continue; }
        if (!kind) { bad.push("「" + esc(file.name) + "」不是看得懂的圖片格式"); continue; }
        if (kind.need > file.size) { bad.push("「" + esc(file.name) + "」沒有下載完整，請重新下載"); continue; }
        const ext2 = (/\.([a-z0-9]{2,5})$/i.exec(file.name) || [])[1] || "", ext = { jpg: "JPG", jpeg: "JPG", png: "PNG", webp: "WebP", avif: "AVIF", heic: "HEIC", heif: "HEIC", gif: "GIF", bmp: "BMP", svg: "SVG", jfif: "JFIF" }[ext2.toLowerCase()];
        const blob = new Blob([file], { type: kind.type }); items.push({ file, kind, ext, ext2, blob, url: URL.createObjectURL(blob) });
      }
      busy = false; reset(); draw(); say(bad.length ? bad.join("<br>") : items.length ? "選好要轉成什麼格式，再按下面的按鈕。" : "", bad.length);
    }
    async function open(x) {
      try { const b = await createImageBitmap(x.blob); return { src: b, w: b.width, h: b.height, close: () => b.close() }; } catch { /* SVG、Safari 的 HEIC 改用 img 讀 */ }
      const im = new Image(); im.src = x.url;
      try { await im.decode(); } catch { throw new Error(x.kind.label === "HEIC" ? "這個瀏覽器打不開 HEIC。請用 iPhone、iPad 或 Mac 的 Safari 開這一頁再轉" : ["TIFF", "PSD"].includes(x.kind.label) ? "瀏覽器打不開 " + x.kind.label + "，請用修圖軟體另存成 PNG" : "圖片打不開，檔案可能損壞或沒下載完整"); }
      const nw = im.naturalWidth || 1024, nh = im.naturalHeight || 1024, k = x.kind.label === "SVG" ? Math.max(1, 1600 / Math.max(nw, nh)) : 1;   // 向量圖放大不會模糊，太小的畫大一點
      return { src: im, w: Math.round(nw * k), h: Math.round(nh * k), close() {} };
    }
    // 存檔放在背景執行緒：切到別的分頁也不會變慢。不支援或失敗時改用畫布內建的 toBlob
    let wk, seq = 0; const wait = new Map();
    const worker = () => {
      if (wk !== undefined) return wk;
      try {
        if (!window.OffscreenCanvas || !OffscreenCanvas.prototype.convertToBlob) return wk = null;
        const code = "let c;onmessage=async e=>{const{b,t,q,i}=e.data;try{if(b){c=c||new OffscreenCanvas(1,1);c.width=b.width;c.height=b.height;c.getContext('2d').drawImage(b,0,0);b.close()}postMessage({i,o:await c.convertToBlob({type:t,quality:q})})}catch{postMessage({i,o:null})}}";
        const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" })); wk = new Worker(url); URL.revokeObjectURL(url);
        wk.onmessage = e => { wait.get(e.data.i)?.(e.data.o); wait.delete(e.data.i); }; wk.onerror = () => { wk = null; wait.forEach(ok => ok(null)); wait.clear(); };
      } catch { wk = null; }
      return wk;
    };
    async function encode(c, fresh, t, q) {
      if (worker()) { try { const b = fresh ? await createImageBitmap(c) : null, i = ++seq, o = await new Promise(ok => { wait.set(i, ok); wk.postMessage({ b, t, q, i }, b ? [b] : []); }); if (o && o.type === t) return o; } catch { /* 往下改用 toBlob */ } }
      return new Promise(ok => c.toBlob(ok, t, q));
    }
    async function convert(x) {
      const q = +gf.elements.q.value, max = +gf.elements.max.value, limit = +gf.elements.limit.value * 1024, lossy = to !== "image/png", im = await open(x);
      try {
        let [w, h] = D.imgFit(im.w, im.h, max); x.note = "";
        // 本來就是這個格式、又不用縮小：直接換副檔名，不重新壓縮，畫質完全不變
        if (x.kind.type === to && !x.kind.anim && w === im.w && (!lossy || q >= .92) && (!limit || x.file.size <= limit)) { x.out = x.blob; x.w = w; x.h = h; x.note = "本來就是 " + NAME[to] + "，沒有重新壓縮，畫質不變"; return; }
        const c = document.createElement("canvas"), g = c.getContext("2d");
        let fresh = true; const paint = () => { fresh = true; c.width = w; c.height = h; if (to === "image/jpeg") { g.fillStyle = gf.elements.bg.value; g.fillRect(0, 0, w, h); } g.imageSmoothingQuality = "high"; g.drawImage(im.src, 0, 0, w, h); };
        const enc = async v => { const b = await encode(c, fresh, to, v); fresh = false; if (!b) throw new Error("圖片太大，這台裝置處理不了。請把「長邊」改小再試"); if (b.type !== to) throw new Error("這個瀏覽器不能存成 " + NAME[to] + "，請改選 JPG 或 PNG"); return b; };
        paint(); let out = await enc(q);
        if (limit && out.size > limit) {
          const w0 = w, h0 = h;
          for (let t = 0; t < 12 && out.size > limit; t++) {
            if (lossy) { let lo = .5, hi = q, best = null; const low = await enc(lo); if (low.size <= limit) { best = low; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2, b = await enc(m); if (b.size <= limit) { best = b; lo = m; } else hi = m; } } out = best || low; if (best) break; }
            const k = Math.min(.9, Math.sqrt(limit / out.size) * .97); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k)); paint(); out = await enc(lossy ? .8 : q);
          }
          if (out.size > limit) throw new Error("壓不到這個大小，請放寬上限"); x.note = w < w0 ? "為了符合大小上限，從 " + w0 + "×" + h0 + " 縮小" + (lossy ? "" : "。想保留尺寸請改選 JPG") : "已降低畫質來符合大小上限";
        }
        if (x.kind.anim) x.note = (x.note ? x.note + "；" : "") + "動態圖只留第一格";
        x.out = out; x.w = w; x.h = h; c.width = c.height = 1;
      } finally { im.close(); }
    }
    const zipAll = async () => { const d = done(), fs = []; for (const x of d) fs.push({ name: x.name, data: new Uint8Array(await x.out.arrayBuffer()) }); save(new Blob(D.zip(fs), { type: "application/zip" }), "圖片轉檔.zip"); };
    go.addEventListener("click", async () => {
      if (busy || !items.length) return; busy = true; reset(); draw();
      for (let i = 0; i < items.length; i++) { say("處理第 " + (i + 1) + " 張，共 " + items.length + " 張…"); await new Promise(r => setTimeout(r)); try { await convert(items[i]); } catch (e) { items[i].err = esc(e.message); } }
      const d = done(), names = D.imgNames(d.map(x => x.file.name), EXT[to]); d.forEach((x, i) => { x.name = names[i]; }); busy = false; draw();
      const fail = items.length - d.length; if (!d.length) return say("沒有轉成功，原因寫在各張圖片下面。", true);
      if (d.length > 1) await zipAll(); else save(d[0].out, d[0].name);
      say((d.length > 1 ? d.length + " 張轉好了，已打包存到下載資料夾：圖片轉檔.zip。也可以在上面一張一張下載。" : "轉好了，已存到下載資料夾：" + esc(d[0].name)) + (fail ? "<br>另外 " + fail + " 張沒有成功，原因寫在圖片下面。" : ""), fail);
    });
    all.addEventListener("click", zipAll);
    share.addEventListener("click", () => navigator.share({ files: done().map(asFile) }).catch(() => {}));
    $("#imgClear").addEventListener("click", () => { if (busy) return; items.forEach(x => URL.revokeObjectURL(x.url)); items = []; draw(); say(""); });
    listEl.addEventListener("click", e => { const b = e.target.closest("button"); if (!b || busy) return; if (b.dataset.d) { const x = items[+b.dataset.d]; return save(x.out, x.name); } const [x] = items.splice(+b.dataset.x, 1); URL.revokeObjectURL(x.url); draw(); });
    pick.addEventListener("change", () => { add([...pick.files]); pick.value = ""; });
    document.addEventListener("paste", e => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); add(fs); } });
    ["dragover", "dragenter"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("on"); })); ["dragleave", "drop"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove("on"); })); drop.addEventListener("drop", e => add([...e.dataTransfer.files]));
    // 改設定後，舊的成品就不算數
    gf.addEventListener("change", e => { if (e.target !== pick && !busy) { reset(); draw(); } });
    { const c = document.createElement("canvas"); c.width = c.height = 1; if (!c.toDataURL("image/webp").startsWith("data:image/webp")) { const b = $('.seg [data-v="image/webp"]', gf); b.disabled = true; b.title = "這個瀏覽器不能存成 WebP"; } }
    segs($(".seg", gf), v => { if (busy) return; to = v; reset(); draw(); }); draw();
  }
})();
