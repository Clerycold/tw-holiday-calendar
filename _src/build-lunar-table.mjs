// 產生 calc.js 裡的春節（農曆正月初一）與立春日期表，1900～2100 年。執行：node _src/build-lunar-table.mjs
// 為什麼不用瀏覽器的 Intl 農曆：ICU 把 2027 年春節算成 2/7（實際是 2/6），不可靠。
// 算法：Meeus《Astronomical Algorithms》朔日（第 49 章）＋太陽視黃經（第 25 章低精度式），一律用東八區（UTC+8，和香港天文台相同）。
// 1929 年以前用北京地方平時（UTC+7:45:40），和香港天文台的表一致（例如 1916 年春節是 2/3，不是 2/4）。
// 農曆規則：含冬至的月是十一月；兩個冬至之間有 13 個朔望月時，第一個沒有中氣的月是閏月；正月是十一月後第 2 個月（遇閏十一、閏十二再往後一個）。
// 朔或節氣離午夜不到 FLAG 分鐘的年份會印出來，要再對照香港天文台的官方表。
const R = Math.PI / 180, FLAG = 30;
const deltaT = y => {   // 秒（Espenak & Meeus 多項式）
  let t;
  if (y < 1920) { t = y - 1900; return -2.79 + 1.494119*t - 0.0598939*t*t + 0.0061966*t**3 - 0.000197*t**4; }
  if (y < 1941) { t = y - 1920; return 21.20 + 0.84493*t - 0.0761*t*t + 0.0020936*t**3; }
  if (y < 1961) { t = y - 1950; return 29.07 + 0.407*t - t*t/233 + t**3/2547; }
  if (y < 1986) { t = y - 1975; return 45.45 + 1.067*t - t*t/260 - t**3/718; }
  if (y < 2005) { t = y - 2000; return 63.86 + 0.3345*t - 0.060374*t*t + 0.0017275*t**3 + 0.000651814*t**4 + 0.00002373599*t**5; }
  if (y < 2050) { t = y - 2000; return 62.92 + 0.32217*t + 0.005589*t*t; }
  return -20 + 32*((y - 1820)/100)**2 - 0.5628*(2150 - y);
};
const jdToMs = jd => (jd - 2440587.5) * 864e5;
const msToJd = ms => ms / 864e5 + 2440587.5;
const yearOfJd = jd => new Date(jdToMs(jd)).getUTCFullYear();
// 東八區的日期（以 UTC 午夜表示）和離午夜幾分鐘
const tw = jdUT => { const ms0 = jdToMs(jdUT), ms = ms0 + (new Date(ms0).getUTCFullYear() < 1929 ? (7*3600 + 45*60 + 40)*1e3 : 8*36e5), day = Math.floor(ms/864e5);
  const min = (ms - day*864e5) / 6e4; return { day, edge: Math.min(min, 1440 - min) }; };
const dayIso = day => new Date(day*864e5).toISOString().slice(0, 10);

function newMoonUT(k) {
  const T = k / 1236.85, s = Math.sin;
  const JDE = 2451550.09766 + 29.530588861*k + 0.00015437*T*T - 0.00000015*T**3 + 0.00000000073*T**4;
  const E = 1 - 0.002516*T - 0.0000074*T*T;
  const M = R*(2.5534 + 29.1053567*k - 0.0000014*T*T - 0.00000011*T**3);
  const Mp = R*(201.5643 + 385.81693528*k + 0.0107582*T*T + 0.00001238*T**3 - 0.000000058*T**4);
  const F = R*(160.7108 + 390.67050284*k - 0.0016118*T*T - 0.00000227*T**3 + 0.000000011*T**4);
  const Om = R*(124.7746 - 1.56375588*k + 0.0020672*T*T + 0.00000215*T**3);
  let c = -0.4072*s(Mp) + 0.17241*E*s(M) + 0.01608*s(2*Mp) + 0.01039*s(2*F) + 0.00739*E*s(Mp - M)
    - 0.00514*E*s(Mp + M) + 0.00208*E*E*s(2*M) - 0.00111*s(Mp - 2*F) - 0.00057*s(Mp + 2*F)
    + 0.00056*E*s(2*Mp + M) - 0.00042*s(3*Mp) + 0.00042*E*s(M + 2*F) + 0.00038*E*s(M - 2*F)
    - 0.00024*E*s(2*Mp - M) - 0.00017*s(Om) - 0.00007*s(Mp + 2*M) + 0.00004*s(2*Mp - 2*F)
    + 0.00004*s(3*M) + 0.00003*s(Mp + M - 2*F) + 0.00003*s(2*Mp + 2*F) - 0.00003*s(Mp + M + 2*F)
    + 0.00003*s(Mp - M + 2*F) - 0.00002*s(Mp - M - 2*F) - 0.00002*s(3*Mp + M) + 0.00002*s(4*Mp);
  const A = [299.77 + 0.107408*k - 0.009173*T*T, 251.88 + 0.016321*k, 251.83 + 26.651886*k, 349.42 + 36.412478*k,
    84.66 + 18.206239*k, 141.74 + 53.303771*k, 207.14 + 2.453732*k, 154.84 + 7.30686*k, 34.52 + 27.261239*k,
    207.19 + 0.121824*k, 291.34 + 1.844379*k, 161.72 + 24.198154*k, 239.56 + 25.513099*k, 331.55 + 3.592518*k];
  const co = [325, 165, 164, 126, 110, 62, 60, 56, 47, 42, 40, 37, 35, 23];
  A.forEach((a, i) => { c += co[i]*1e-6*s(R*a); });
  const jde = JDE + c;
  return jde - deltaT(yearOfJd(jde)) / 86400;
}
function sunLon(jde) {   // 太陽視黃經（度）
  const T = (jde - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983*T + 0.0003032*T*T, M = 357.52911 + 35999.05029*T - 0.0001537*T*T;
  const C = (1.914602 - 0.004817*T - 0.000014*T*T)*Math.sin(R*M) + (0.019993 - 0.000101*T)*Math.sin(R*2*M) + 0.000289*Math.sin(R*3*M);
  return ((L0 + C - 0.00569 - 0.00478*Math.sin(R*(125.04 - 1934.136*T))) % 360 + 360) % 360;
}
// 太陽黃經到達 lon 度的時刻（UT 儒略日），guess 為接近的儒略日
function termUT(lon, guess) {
  let jd = guess;
  for (let i = 0; i < 60; i++) {
    const dT = deltaT(yearOfJd(jd)) / 86400, d = ((lon - sunLon(jd + dT)) % 360 + 540) % 360 - 180;
    if (Math.abs(d) < 1e-9) break;
    jd += d / 360 * 365.2422;
  }
  return jd;
}
const jdOf = (y, m, d) => msToJd(Date.UTC(y, m - 1, d));
const flags = [];
// 冬至（270°）所在的東八區日期
const solstice = y => { const jd = termUT(270, jdOf(y, 12, 21)); const t = tw(jd); if (t.edge < FLAG) flags.push(`${y} 冬至 ${dayIso(t.day)} 離午夜 ${t.edge.toFixed(0)} 分`); return t.day; };
// 第一個東八區日期 > day 的朔，回傳 k
const kAfter = day => { let k = Math.floor(((day*864e5) / 864e5 - 10957.5) / 29.530588861) - 2; while (tw(newMoonUT(k)).day <= day) k++; return k; };
const nmDay = k => { const t = tw(newMoonUT(k)); return t.day; };
const zhongqiDays = new Map();   // 東八區日期 → 中氣
function hasZhongqi(a, b) {   // [a, b) 之間有沒有中氣（黃經為 30 的倍數）
  for (let lon = 0; lon < 360; lon += 30) {
    // 每年每個中氣都算一次，粗估所在時間
    const y0 = new Date(a*864e5).getUTCFullYear();
    for (const y of [y0 - 1, y0, y0 + 1]) {
      const guess = jdOf(y, 3, 20) + ((lon) / 360) * 365.2422;
      const jd = termUT(lon, guess), t = tw(jd);
      if (t.day >= a && t.day < b) return true;
    }
  }
  return false;
}
function springFestival(Y) {
  const ws0 = solstice(Y - 1), ws1 = solstice(Y);
  const k11 = kAfter(ws0) - 1;            // 含冬至（Y−1）的那個月：最後一個 ≤ 冬至的朔
  const k11b = kAfter(ws1) - 1;
  const n = k11b - k11;
  let first = k11 + 2;                    // 正月
  if (n === 13) {
    if (!hasZhongqi(nmDay(k11 + 1), nmDay(k11 + 2))) first = k11 + 3;        // 閏十一月
    else if (!hasZhongqi(nmDay(k11 + 2), nmDay(k11 + 3))) first = k11 + 3;   // 閏十二月
  }
  const t = tw(newMoonUT(first));
  if (t.edge < FLAG) flags.push(`${Y} 春節 ${dayIso(t.day)} 朔離午夜 ${t.edge.toFixed(0)} 分`);
  return t.day;
}
function lichun(Y) {
  const t = tw(termUT(315, jdOf(Y, 2, 4)));
  if (t.edge < FLAG) flags.push(`${Y} 立春 ${dayIso(t.day)} 離午夜 ${t.edge.toFixed(0)} 分`);
  return t.day;
}
const Y0 = 1900, Y1 = 2100;
let cny = "", lc = "";
const rows = [];
for (let y = Y0; y <= Y1; y++) {
  const a = springFestival(y), b = lichun(y);
  const offA = a - Math.floor(Date.UTC(y, 0, 21) / 864e5), offB = b - Math.floor(Date.UTC(y, 1, 1) / 864e5);
  if (offA < 0 || offA > 30) throw new Error(`${y} 春節 ${dayIso(a)} 超出 1/21～2/20`);
  if (offB < 1 || offB > 6) throw new Error(`${y} 立春 ${dayIso(b)} 不在 2/2～2/7`);
  cny += offA.toString(36); lc += offB;
  rows.push([y, dayIso(a), dayIso(b)]);
}
// ---- 每個農曆年的大小月與閏月（給 /tools/lunar/ 國曆農曆互換用）----
// 每一「歲」（含冬至的十一月到下一個十一月之前）幫每個朔望月編號，再依正月切成農曆年。
const monthsOfSui = Y => {   // 回傳 [{k, num, leap}]，從含 Y−1 年冬至的十一月開始
  const k11 = kAfter(solstice(Y - 1)) - 1, k11b = kAfter(solstice(Y)) - 1, n = k11b - k11, out = [];
  let num = 11, leapDone = n !== 13;
  for (let k = k11; k < k11b; k++) {
    if (k > k11 && !leapDone && !hasZhongqi(nmDay(k), nmDay(k + 1))) { out.push({ k, num, leap: true }); leapDone = true; continue; }
    if (k > k11) num = num % 12 + 1;
    out.push({ k, num, leap: false });
  }
  return out;
};
const allMonths = [];
for (let Y = Y0; Y <= Y1 + 2; Y++) allMonths.push(...monthsOfSui(Y));
let lmonth = "";
for (let y = Y0; y <= Y1; y++) {
  const start = allMonths.findIndex(m => m.num === 1 && !m.leap && dayIso(nmDay(m.k)).startsWith(String(y)));
  const end = allMonths.findIndex((m, i) => i > start && m.num === 1 && !m.leap);
  const ms = allMonths.slice(start, end);
  if (dayIso(nmDay(ms[0].k)) !== rows[y - Y0][1]) throw new Error(`${y} 月表的正月初一 ${dayIso(nmDay(ms[0].k))} 和春節表 ${rows[y - Y0][1]} 不同`);
  if (ms.length !== 12 && ms.length !== 13) throw new Error(`${y} 有 ${ms.length} 個月`);
  const lens = ms.map(m => nmDay(m.k + 1) - nmDay(m.k));
  let leap = (ms.find(m => m.leap) || { num: 0 }).num;
  // 依香港天文台官方表修正的 3 年（1901～2100 逐日比對只有這 3 處不同，都是 1929 年以前）：
  // 1906：四月朔接近午夜，官方四月初一是 4/24（算出 4/23），三月改大月、四月改小月
  // 1917、1922：當年曆書用舊算法置閏，官方是閏二月、閏五月（天文規則算出閏三月、閏六月），朔日不變只改月名
  if (y === 1906) { lens[2] += 1; lens[3] -= 1; }
  if (y === 1917) leap = 2;
  if (y === 1922) leap = 5;
  let bits = 0;
  lens.forEach((len, i) => { if (len === 30) bits |= 1 << i; else if (len !== 29) throw new Error(`${y} 月長 ${len}`); });
  if ((ms.length === 13) !== (leap > 0)) throw new Error(`${y} 閏月判斷不一致`);
  lmonth += (bits * 16 + leap).toString(36).padStart(4, "0");
}
console.log(`// 春節：1/21 起第幾天（36 進位），${Y0}～${Y1}\nconst CNY = "${cny}";\n// 立春：2/1 起第幾天（2/4 ＝ 3）\nconst LICHUN = "${lc}";`);
console.log(`// 農曆月表：每年 4 字元（36 進位）＝ 大小月位元（第 i 個月 30 天則第 i 位為 1）× 16 ＋ 閏幾月（0 ＝ 無閏月）\nconst LMONTH = "${lmonth}";`);
if (process.argv.includes("--rows")) rows.forEach(r => console.log(r.join(" ")));
console.error(flags.length ? "要再核對：\n" + flags.join("\n") : "沒有接近午夜的年份");
