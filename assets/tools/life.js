// 放假日曆 生活工具計算：發票對獎、電費、產假排程。需先載入 calc.js（用它的國定假日與工作日函式）。
(function(root){
  const C = typeof module !== "undefined" ? require("./calc.js") : root.Calc;
  const key = C.key, add = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
  const day = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

  // ---- 統一發票（統一發票給獎辦法 §3、§6、§8）----
  const PRIZES = [
    {id:"special", name:"特別獎", amount:10000000}, {id:"grand", name:"特獎", amount:2000000}, {id:"first", name:"頭獎", amount:200000},
    {id:"second", name:"二獎", amount:40000}, {id:"third", name:"三獎", amount:10000}, {id:"fourth", name:"四獎", amount:4000},
    {id:"fifth", name:"五獎", amount:1000}, {id:"sixth", name:"六獎", amount:200}];
  const prize = id => PRIZES.find(p => p.id === id);
  const BY_LEN = {8:"first", 7:"second", 6:"third", 5:"fourth", 4:"fifth", 3:"sixth"};
  const tail = (a, b) => { let n = 0; while(n < a.length && n < b.length && a[a.length-1-n] === b[b.length-1-n]) n++; return n; };
  // num：3～8 碼（從末碼算起）。status：win 確定中、atleast 至少中這個獎（補齊號碼可能更高）、maybe 要補齊 8 碼才知道、none、short 不足 3 碼
  function checkInvoice(num, draw){
    if(!/^\d{3,8}$/.test(num)) return {status:"short"};
    if(num === draw.special) return {status:"win", prize:prize("special")};
    if(num === draw.grand) return {status:"win", prize:prize("grand")};
    const best = Math.max(...draw.first.map(f => tail(num, f)));
    const maybe = num.length < 8 ? ["special", "grand"].filter(id => draw[id].endsWith(num)) : [];
    if(best >= 3) return {status: best === num.length && num.length < 8 ? "atleast" : "win", prize:prize(BY_LEN[best]), maybe, len:best};
    return {status: maybe.length ? "maybe" : "none", maybe};
  }
  // 期別 "11509" ＝ 115 年 9～10 月。次一單月 25 日開獎，開獎次月 6 日起領 3 個月
  function invoiceDates(ym){
    const y = +ym.slice(0, 3) + 1911, m = +ym.slice(3);
    return {draw:new Date(y, m + 1, 25), from:new Date(y, m + 2, 6), to:new Date(y, m + 5, 5)};
  }
  const invoiceLabel = ym => `${+ym.slice(0, 3)} 年 ${+ym.slice(3)}～${+ym.slice(3) + 1} 月`;
  const nextYm = ym => { const y = +ym.slice(0, 3), m = +ym.slice(3) + 2; return m > 12 ? `${y + 1}01` : `${y}${String(m).padStart(2, "0")}`; };
  // 臨櫃領獎：超過 5,000 元扣 20% 所得稅；五獎（1,000 元）以上再扣 0.4% 印花稅
  const prizeNet = a => a - (a > 5000 ? a * .2 : 0) - (a >= 1000 ? Math.round(a * .004) : 0);

  // ---- 台電住宅電費（114/10/1 起電價表；115/12/16 審議會決議維持不調整）----
  const POWER = {from:"2025-10-01", upto:[120, 330, 500, 700, 1000, Infinity],
    summer:[1.78, 2.55, 3.80, 5.14, 6.44, 8.86], winter:[1.78, 2.26, 3.13, 4.24, 5.27, 7.03],
    tou:{base:75, summer:[5.16, 2.06], winter:[4.93, 1.99], over:2000, extra:1.04}};
  function tierKwh(kwh, months){
    let low = 0; return POWER.upto.map(u => { const hi = u * months, q = Math.max(0, Math.min(kwh, hi) - low); low = hi; return q; });
  }
  const powerStd = (kwh, season, months) => tierKwh(kwh, months).reduce((s, q, i) => s + q * POWER[season][i], 0);
  // 夏月 6/1～9/30，頭尾都算
  function summerShare(a, b){
    let summer = 0, total = 0;
    for(let d = new Date(a); d <= b && total < 400; d.setDate(d.getDate() + 1)){ total++; if(d.getMonth() >= 5 && d.getMonth() <= 8) summer++; }
    return {summer, total, share: total ? summer / total : 0};
  }
  function powerBill({kwh, months = 2, share = 0}){
    const rate = i => POWER.summer[i] * share + POWER.winter[i] * (1 - share);
    const tiers = tierKwh(kwh, months).map((q, i) => ({i, kwh:q, rate:rate(i), amount:q * rate(i)}));
    const top = Math.max(0, POWER.upto.findIndex(u => kwh <= u * months));
    return {amount:tiers.reduce((s, t) => s + t.amount, 0), tiers, top, nextRate:rate(top),
            toNext: POWER.upto[top] === Infinity ? Infinity : POWER.upto[top] * months - kwh};
  }
  const touRate = (i, share) => POWER.tou.summer[i] * share + POWER.tou.winter[i] * (1 - share);
  function powerTou2({peak, off, months = 2, share = 0}){
    return POWER.tou.base * months + peak * touRate(0, share) + off * touRate(1, share) + Math.max(0, peak + off - POWER.tou.over * months) * POWER.tou.extra;
  }
  // 尖峰用電占比低於這個值，二段式時間電價才比累進電價便宜（≤0：不可能比較省；≥1：怎麼用都比較省）
  function touBreakEven({kwh, months = 2, share = 0}){
    if(!(kwh > 0)) return 0;
    const std = powerBill({kwh, months, share}).amount, allOff = powerTou2({peak:0, off:kwh, months, share});
    return (std - allOff) / (kwh * (touRate(0, share) - touRate(1, share)));
  }

  // ---- 產假、陪產假（性別平等工作法 §15、施行細則 §6、§7，2027/1/1 施行；銜接依勞動部 Q&A）----
  const EFF = new Date(2027, 0, 1);
  const eddFromLmp = lmp => add(lmp, 280);
  function gestAge(edd, on){ const days = 280 - (day(edd) - day(on)); return {w:Math.floor(days / 7), d:((days % 7) + 7) % 7, days}; }
  // birth 分娩日（或預產期）、start 產假起日（預設分娩日）、returnWeeks 休幾週（8～14）、antenatal 沒請完的產檢假日數
  function maternity({birth, start = birth, returnWeeks = 14, antenatal = 0}){
    const isNew = add(start, 55) >= EFF, weeks = isNew ? 14 : 8;
    const take = Math.min(weeks, Math.max(8, returnWeeks)), days = take * 7;
    const forcedEnd = add(start, 55), fullEnd = add(start, weeks * 7 - 1), end = add(start, days - 1);
    const merge = birth >= EFF && take === weeks, antenatalDays = [];
    let d = C.nextWorkday(add(end, 1));
    if(merge) for(let i = 0; i < Math.min(7, Math.max(0, antenatal)); i++){ antenatalDays.push(d); d = C.nextWorkday(add(d, 1)); }
    const holidays = Object.keys(C.TW_HOL).filter(k => k >= key(start) && k <= key(end)).map(k => [k, C.TW_HOL[k]]);
    return {isNew, weeks, take, days, start, forcedEnd, fullEnd, end, antenatalDays, back:d, holidays,
            earliestBack:add(start, 56), applyBy:add(add(end, 1), -10), firstApplyBy:add(start, 46), early:take < weeks, inRange:C.inHolRange(d)};
  }
  // 新制 14 日、分娩當日及其前後合計 60 日內；施行日還在舊制 15 日期間內（分娩日 2026/12/18 起）就適用新制
  function paternity({birth, used = 0}){
    const isNew = add(birth, 14) >= EFF, days = isNew ? 14 : 7, win = isNew ? 60 : 15;
    return {isNew, days, win, left:Math.max(0, days - used), first:add(birth, -(win - 1)), last:add(birth, win - 1)};
  }

  const api = {key, add, PRIZES, checkInvoice, invoiceDates, invoiceLabel, nextYm, prizeNet, POWER, tierKwh, powerStd, summerShare, powerBill, powerTou2, touBreakEven,
    EFF, eddFromLmp, gestAge, maternity, paternity};
  if(typeof module !== "undefined") module.exports = api; else root.Life = api;
})(this);
