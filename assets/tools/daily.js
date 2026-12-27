// 日常小工具的計算核心（瀏覽器與 node 測試共用）：四則運算、含稅未稅、BMI、郵遞區號、抽籤、時差、油錢、PDF 頁碼、QR code。
(function (root, make) { const m = make(); if (typeof module !== "undefined" && module.exports) module.exports = m; else root.Daily = m; })(typeof self !== "undefined" ? self : this, function () {
  const tidy = v => parseFloat(v.toPrecision(12));

  // ---- 計算機：+ - × ÷ ( ) 與 %。「200+10%」等於 220，和手機計算機相同 ----
  function calc(text) {
    const s = String(text).replace(/[，,\s]/g, "").replace(/[×xX＊]/g, "*").replace(/[÷／]/g, "/").replace(/[−–－]/g, "-").replace(/＋/g, "+").replace(/（/g, "(").replace(/）/g, ")").replace(/％/g, "%");
    if (!s) throw new Error("請輸入算式");
    let i = 0;
    const bad = m => { throw new Error(m || "算式不完整"); };
    function factor() {
      if (s[i] === "-") { i++; const f = factor(); return { v: -f.v, pct: f.pct }; }
      if (s[i] === "+") { i++; return factor(); }
      let v;
      if (s[i] === "(") { i++; v = expr(); if (s[i] !== ")") bad("括號沒有成對"); i++; }
      else { const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i)); if (!m) bad(); v = +m[0]; i += m[0].length; }
      let pct = false;
      while (s[i] === "%") { v /= 100; pct = true; i++; }
      return { v, pct };
    }
    function term() {
      const a = factor();
      while (s[i] === "*" || s[i] === "/") { const op = s[i++], b = factor(); if (op === "/" && b.v === 0) bad("不能除以 0"); a.v = op === "*" ? a.v * b.v : a.v / b.v; a.pct = false; }
      return a;
    }
    function expr() {
      let v = term().v;
      while (s[i] === "+" || s[i] === "-") { const op = s[i++], b = term(), d = b.pct ? v * b.v : b.v; v = op === "+" ? v + d : v - d; }
      return v;
    }
    const v = expr();
    if (i < s.length) bad("看不懂「" + s[i] + "」");
    if (!isFinite(v)) bad("數字太大");
    return tidy(v);
  }
  // 營業稅 5%：四捨五入到元，未稅＋稅額一定等於含稅
  const taxFromNet = net => { const tax = Math.round(tidy(net * 0.05)); return { net, tax, gross: net + tax }; };
  const taxFromGross = gross => { const net = Math.round(tidy(gross / 1.05)); return { net, tax: gross - net, gross }; };

  // ---- BMI（18 歲以上，衛福部切點）----
  const BMI_CUTS = [[18.5, "體重過輕"], [24, "健康體重"], [27, "過重"], [30, "輕度肥胖"], [35, "中度肥胖"], [Infinity, "重度肥胖"]];
  function bmi(cm, kg) {
    const h = cm / 100, v = kg / (h * h), i = BMI_CUTS.findIndex(c => v < c[0]);
    return { v, i, name: BMI_CUTS[i][1], min: Math.ceil(tidy(18.5 * h * h * 10)) / 10, max: (Math.ceil(tidy(24 * h * h * 10)) - 1) / 10 };
  }
  const bmr = (sex, cm, kg, age) => 10 * kg + 6.25 * cm - 5 * age + (sex === "m" ? 5 : -161);   // Mifflin-St Jeor

  // ---- 郵遞區號：list = [[區號, 縣市, 鄉鎮市區, 英文], …] ----
  const OLD = { 臺北縣: "新北市", 桃園縣: "桃園市", 臺中縣: "臺中市", 臺南縣: "臺南市", 高雄縣: "高雄市" };
  function zipFind(list, text) {
    let q = String(text).trim().replace(/[\s　,，]/g, "").replace(/台/g, "臺").replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace("釣魚臺", "釣魚台");
    if (!q) return [];
    if (/^\d+$/.test(q)) return q.length < 3 ? list.filter(r => r[0].startsWith(q)) : list.filter(r => r[0] === q.slice(0, 3));
    q = q.replace(/^\d{3,6}(?=\D)/, "");
    if (/^[a-z.'-]+$/i.test(q)) { const e = q.toLowerCase(); return list.filter(r => r[3].replace(/[\s,]/g, "").toLowerCase().includes(e)); }
    const old = Object.keys(OLD).find(k => q.includes(k));
    if (old) {
      const rest = q.slice(q.indexOf(old) + 3), c = OLD[old], hit = list.filter(r => r[1] === c && rest.startsWith(r[2].slice(0, -1)));
      return hit.length ? hit : rest ? [] : list.filter(r => r[1] === c);
    }
    const full = list.filter(r => q.includes(r[1] + r[2]));
    if (full.length) return full;
    const part = list.filter(r => (r[1] + r[2]).includes(q));
    if (part.length) return part;
    const county = list.find(r => q.includes(r[1])), pool = county ? list.filter(r => r[1] === county[1]) : list;
    const d = pool.filter(r => r[2] && q.includes(r[2]));
    if (d.length || !county) return d;
    const rest = q.slice(q.indexOf(county[1]) + 3), stem = pool.filter(r => r[2].length > 2 && rest.startsWith(r[2].slice(0, -1)));
    return stem.length ? stem : rest ? [] : pool;
  }

  // ---- 抽籤：用密碼等級亂數，並排除餘數偏差，每個人機會相同 ----
  function rnd(n) {
    const c = (typeof crypto !== "undefined" && crypto) || require("node:crypto").webcrypto, a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n;
    do c.getRandomValues(a); while (a[0] >= lim);
    return a[0] % n;
  }
  const shuffle = (arr, r = rnd) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (arr, n, r = rnd) => shuffle(arr, r).slice(0, n);
  const groups = (arr, k, r = rnd) => { const g = Array.from({ length: k }, () => []); shuffle(arr, r).forEach((x, i) => g[i % k].push(x)); return g; };
  const names = text => String(text).split(/[\n,，、;；\t]+/).map(x => x.trim()).filter(Boolean);
  // 「1-3,5,8-」→ [0,1,2,4,7,…]；超出範圍或看不懂就丟錯誤
  function pages(text, total) {
    const out = [];
    const parts = String(text).replace(/[～~—–－至到]/g, "-").replace(/[，、\s]+/g, ",").split(",").filter(Boolean);
    if (!parts.length) throw new Error("請輸入頁碼，例如 1-3,5");
    for (const p of parts) {
      const m = /^(\d*)(-?)(\d*)$/.exec(p);
      if (!m || (!m[1] && !m[3])) throw new Error(`看不懂「${p}」`);
      const a = m[1] ? +m[1] : 1, b = m[2] ? (m[3] ? +m[3] : total) : a;
      if (a < 1 || b > total || a > total) throw new Error(`這份檔案只有 ${total} 頁，「${p}」超出範圍`);
      if (a <= b) for (let i = a; i <= b; i++) out.push(i - 1); else for (let i = a; i >= b; i--) out.push(i - 1);
    }
    return out;
  }

  // ---- 時差 ----
  const FMT = {};
  function wall(tz, ms) {
    const f = FMT[tz] || (FMT[tz] = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    const o = {}; f.formatToParts(new Date(ms)).forEach(p => o[p.type] = +p.value);
    return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second);
  }
  const offset = (tz, ms) => Math.round((wall(tz, ms) - Math.floor(ms / 1000) * 1000) / 60000);   // 比 UTC 快幾分鐘
  // 某時區的「牆上時間」→ 真正的時間點。日光節約跳過的那一小時會往後推
  function toUtc(tz, y, m, d, hh, mm) {
    const w = Date.UTC(y, m - 1, d, hh, mm); let t = w - offset(tz, w) * 60000;
    return w - offset(tz, t) * 60000;
  }
  // 一年內的時差變化：回傳 [{at, off}]，at 是換時間的那一刻
  function shifts(tz, year) {
    const out = [], end = Date.UTC(year + 1, 0, 1); let t = Date.UTC(year, 0, 1), o = offset(tz, t);
    for (; t < end; t += 864e5) {
      const n = offset(tz, t + 864e5);
      if (n !== o) { let a = t, b = t + 864e5; while (b - a > 60000) { const c = Math.floor((a + b) / 120000) * 60000; if (offset(tz, c) === o) a = c; else b = c; } out.push({ at: b, off: n }); o = n; }
    }
    return out;
  }
  const diffText = min => { const a = Math.abs(min), h = Math.floor(a / 60), m = a % 60; return a ? `${min > 0 ? "快" : "慢"} ${h ? h + " 小時" : ""}${m ? (h ? " " : "") + m + " 分" : ""}` : "相同"; };

  // ---- 油錢 ----
  const fuelFill = (price, litre, off = 0) => Math.round(tidy(Math.max(0, price - off) * litre));
  const fuelTrip = (price, km, kml, off = 0) => { const litre = km / kml; return { litre, cost: Math.round(tidy(Math.max(0, price - off) * litre)), perKm: Math.max(0, price - off) / kml }; };

  // ---- QR code（ISO/IEC 18004，位元組模式 UTF-8，版本 1～40）----
  const ECW = ["7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30",
    "10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28",
    "13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30",
    "17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30"].map(x => x.split(",").map(Number));
  const BLK = ["1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25",
    "1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49",
    "1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68",
    "1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81"].map(x => x.split(",").map(Number));
  const rawBits = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const dataWords = (v, e) => Math.floor(rawBits(v) / 8) - ECW[e][v - 1] * BLK[e][v - 1];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  function rsDiv(n) { const r = Array(n).fill(0); r[n - 1] = 1; let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = mul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; }
  function rsRem(data, div) { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => r[i] ^= mul(c, f)); } return r; }
  function qr(text, level = "M") {
    const e = "LMQH".indexOf(level), bytes = [...new TextEncoder().encode(text)];
    let v = 1; for (; ; v++) { if (v > 40) throw new Error("內容太長，放不進一個 QR code"); if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= dataWords(v, e) * 8) break; }
    const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); }, cap = dataWords(v, e) * 8;
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
    put(0, Math.min(4, cap - bits.length)); put(0, (8 - bits.length % 8) % 8);
    for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) put(p, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    // 分塊並加上錯誤更正碼
    const nb = BLK[e][v - 1], ec = ECW[e][v - 1], raw = Math.floor(rawBits(v) / 8), short = nb - raw % nb, sl = Math.floor(raw / nb), blocks = [], div = rsDiv(ec);
    for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k + sl - ec + (i < short ? 0 : 1)); k += d.length; const r = rsRem(d, div); if (i < short) d.push(null); blocks.push(d.concat(r)); }
    const words = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach(b => { if (b[i] != null) words.push(b[i]); });
    // 畫圖樣
    const n = v * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(false)), fn = Array.from({ length: n }, () => Array(n).fill(false));
    const set = (x, y, d) => { m[y][x] = d; fn[y][x] = true; };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(([cx, cy]) => { for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)), X = cx + x, Y = cy + y; if (X >= 0 && X < n && Y >= 0 && Y < n) set(X, Y, d !== 2 && d !== 4); } });
    if (v > 1) {
      const k = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (k * 2 - 2)) * 2, pos = [6];
      for (let p = n - 7; pos.length < k; p -= step) pos.splice(1, 0, p);
      pos.forEach((cx, i) => pos.forEach((cy, j) => { if ((!i && !j) || (!i && j === k - 1) || (i === k - 1 && !j)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
    }
    const format = mask => {
      const d = ([1, 0, 3, 2][e] << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412, g = i => ((b >>> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, true);
    };
    format(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3), d = ((b >>> i) & 1) === 1; set(a, c, d); set(c, a, d); } }
    let i = 0;
    for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - k : k; if (!fn[y][x] && i < words.length * 8) { m[y][x] = ((words[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
    const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
    const flip = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y][x] && MASK[k](x, y) === 0) m[y][x] = !m[y][x]; };
    function score() {
      let s = 0, dark = 0;
      for (let t = 0; t < 2; t++) for (let a = 0; a < n; a++) {
        let run = 0, prev = null, line = "";
        for (let b = 0; b < n; b++) { const c = t ? m[b][a] : m[a][b]; line += c ? 1 : 0; if (c === prev) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { run = 1; prev = c; } }
        for (let b = 0; b + 11 <= n; b++) { const w = line.substr(b, 11); if (w === "10111010000" || w === "00001011101") s += 40; }
      }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y][x]) dark++; if (x + 1 < n && y + 1 < n && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) s += 3; }
      return s + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    }
    let best = 0, low = Infinity;
    for (let k = 0; k < 8; k++) { flip(k); format(k); const s = score(); if (s < low) { low = s; best = k; } flip(k); }
    flip(best); format(best);
    return { size: n, version: v, mask: best, dark: m };
  }
  const wifi = (ssid, pass, type, hidden) => { const q = x => String(x).replace(/([\\;,:"])/g, "\\$1"); return `WIFI:T:${type};S:${q(ssid)};${type === "nopass" ? "" : `P:${q(pass)};`}${hidden ? "H:true;" : ""};`; };
  function qrSvg(code, dark = "#000000", light = "#ffffff", quiet = 4) {
    const w = code.size + quiet * 2; let p = "";
    code.dark.forEach((row, y) => row.forEach((d, x) => { if (d) p += `M${x + quiet} ${y + quiet}h1v1h-1z`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${w}" shape-rendering="crispEdges"><rect width="${w}" height="${w}" fill="${light}"/><path d="${p}" fill="${dark}"/></svg>`;
  }

  // ---- 圖片：看檔案開頭判斷真正的格式（副檔名常常不準）；anim＝動態圖 ----
  function imgKind(u) {
    const s = (a, n) => String.fromCharCode(...u.subarray(a, a + n)), r = (type, label, anim) => ({ type, label, anim: !!anim });
    const count = (sig, stop) => { let c = 0; for (let i = 0; i + sig.length <= u.length && c < stop; i++) if (sig.every((v, j) => u[i + j] === v)) c++; return c; };
    if (u[0] === 0x89 && s(1, 3) === "PNG") return r("image/png", "PNG", s(37, 4) === "acTL");
    if (u[0] === 0xFF && u[1] === 0xD8 && u[2] === 0xFF) return r("image/jpeg", "JPG");
    if (s(0, 4) === "RIFF" && s(8, 4) === "WEBP") return { ...r("image/webp", "WebP", s(12, 4) === "VP8X" && u[20] & 2), need: new DataView(u.buffer, u.byteOffset).getUint32(4, true) + 8 };   // need＝完整檔案該有的大小
    if (s(0, 4) === "GIF8") return r("image/gif", "GIF", count([0x21, 0xF9, 4], 2) > 1);
    if (s(4, 4) === "ftyp") { const b = s(8, Math.min(56, ((u[2] << 8) | u[3]) - 8)); return /avi[fs]/.test(b) ? r("image/avif", "AVIF", b.startsWith("avis")) : /hei|hev|mif1|msf1/.test(b) ? r("image/heic", "HEIC") : null; }
    if (s(0, 2) === "BM") return r("image/bmp", "BMP");
    if (s(0, 4) === "II*\0" || s(0, 4) === "MM\0*") return r("image/tiff", "TIFF");
    if (s(0, 4) === "8BPS") return r("image/vnd.adobe.photoshop", "PSD");
    if (u[0] === 0 && u[1] === 0 && u[2] === 1 && u[3] === 0) return r("image/x-icon", "ICO");
    if (/^\uFEFF?\s*(<\?xml|<!--|<!DOCTYPE svg|<svg)/i.test(new TextDecoder().decode(u.subarray(0, 200))) && /<svg[\s>]/i.test(new TextDecoder().decode(u.subarray(0, 4000)))) return r("image/svg+xml", "SVG");
    return null;
  }
  // 長邊縮到 max 以內（0＝不縮，也不放大）
  function imgFit(w, h, max) { const k = max ? Math.min(1, max / Math.max(w, h)) : 1; return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; }
  // 換副檔名；同名的加 (2)、(3)
  function imgNames(list, ext) {
    const used = new Set();
    return list.map(n => {
      const base = String(n).replace(/\.(jpe?g|jfif|pjpeg|pjp|png|apng|webp|avif|hei[cf]|gif|bmp|tiff?|svg|ico)$/i, "").replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").trim() || "圖片";
      let out = base + "." + ext; for (let i = 2; used.has(out.toLowerCase()); i++) out = base + " (" + i + ")." + ext;
      used.add(out.toLowerCase()); return out;
    });
  }
  // 不壓縮的 ZIP（圖片本來就壓過了）。files = [{ name, data: Uint8Array }]，檔名用 UTF-8
  function zip(files, when = new Date()) {
    const T = zip.t || (zip.t = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }));
    const crc = d => { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = T[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    const time = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1, date = (when.getFullYear() - 1980) << 9 | (when.getMonth() + 1) << 5 | when.getDate();
    const rec = (n, f) => { const v = new DataView(new ArrayBuffer(n)); f(v); return new Uint8Array(v.buffer); }, parts = [], dir = []; let at = 0, size = 0;
    for (const { name, data } of files) {
      const nm = new TextEncoder().encode(name), c = crc(data), off = at;
      const common = (v, p) => { v.setUint16(p, 20, true); v.setUint16(p + 2, 0x0800, true); v.setUint16(p + 6, time, true); v.setUint16(p + 8, date, true); v.setUint32(p + 10, c, true); v.setUint32(p + 14, data.length, true); v.setUint32(p + 18, data.length, true); v.setUint16(p + 22, nm.length, true); };
      parts.push(rec(30, v => { v.setUint32(0, 0x04034B50, true); common(v, 4); }), nm, data); at += 30 + nm.length + data.length;
      dir.push(rec(46, v => { v.setUint32(0, 0x02014B50, true); v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, off, true); }), nm); size += 46 + nm.length;
    }
    return [...parts, ...dir, rec(22, v => { v.setUint32(0, 0x06054B50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true); })];
  }
  return { imgKind, imgFit, imgNames, zip, calc, taxFromNet, taxFromGross, BMI_CUTS, bmi, bmr, zipFind, rnd, shuffle, pick, groups, names, pages, offset, wall, toUtc, shifts, diffText, fuelFill, fuelTrip, qr, wifi, qrSvg, dataWords };
});
