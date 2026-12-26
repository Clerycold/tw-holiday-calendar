// 放假日曆 生活工具介面：發票對獎、電費、產假排程。計算在 life.js。
(function(){
  const L = window.Life, C = window.Calc, $ = (s, r = document) => r.querySelector(s);
  const money = v => Math.round(v).toLocaleString("zh-TW"), W = "日一二三四五六";
  const num = el => Math.max(0, +String(el.value).replace(/,/g, "") || 0);
  const pd = v => { const d = v ? new Date(v + "T00:00") : null; return d && !isNaN(d) ? d : null; };
  const zd = d => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}（${W[d.getDay()]}）`;
  const today = new Date(); today.setHours(0, 0, 0, 0);

  // ---- 發票對獎 ----
  const iv = $('form[data-tool="invoice"]'), draws = window.InvoiceDraws || [];
  if(iv && draws.length){
    const f = iv.elements, out = $("#invOut"), log = $("#invLog"), segs = iv.querySelectorAll(".seg button");
    let full = false, count = 0, hits = [], pend = null;
    const drawOf = () => draws.find(d => d.ym === f.ym.value) || draws[0];
    // 有更新的一期已經開獎、但本頁還沒更新：提醒去看官網，避免用舊號碼對新發票
    const nx = L.nextYm(draws[0].ym), nd = L.invoiceDates(nx), box = $("#invStale");
    if(today >= nd.draw){ box.hidden = false; box.querySelector("b").textContent = `${L.invoiceLabel(nx)}的發票已在 ${zd(nd.draw)} 開獎，本頁號碼還沒更新到這一期。`; }
    function period(){
      const d = drawOf(), t = L.invoiceDates(d.ym);
      $("#invPeriod").innerHTML = today > t.to ? `<span class="warn">這一期的領獎期限 ${zd(t.to)} 已過，對中也不能領了。</span>`
        : today < t.from ? `${zd(t.from)} 起可以領獎，到 ${zd(t.to)} 為止。` : `現在可以領獎，最後一天是 <b>${zd(t.to)}</b>，還有 ${Math.round((t.to - today) / 864e5)} 天。`;
    }
    function mode(v, keep){ full = v; segs.forEach(b => b.setAttribute("aria-pressed", String((b.dataset.v === "8") === v)));
      f.num.maxLength = v ? 8 : 3; f.num.placeholder = v ? "完整 8 碼" : "末 3 碼"; if(!keep) pend = null; f.num.value = ""; }
    function drawLog(){
      const sum = hits.reduce((s, h) => s + h.prize.amount, 0);
      log.innerHTML = count ? `<div>已對 <b>${count}</b> 張，中 <b>${hits.length}</b> 張${sum ? `，獎金至少 <b>${money(sum)} 元</b>` : ""}</div>${hits.length ? `<ul class="inv-hits">${hits.map(h => `<li><span>${h.num}</span>${h.prize.name}${h.open ? "以上" : ""} ${money(h.prize.amount)} 元</li>`).join("")}</ul>` : ""}<button type="button" class="copy" id="invReset">重新計數</button>` : "";
    }
    function show(cls, big, note){ out.className = "result inv-res " + cls; out.innerHTML = `<div class="big">${big}</div><div class="note">${note}</div>`; }
    function run(){
      const v = f.num.value.replace(/\D/g, ""); if(v !== f.num.value) f.num.value = v;
      if(v.length < (full ? 8 : 3)){ if(!v) return; show("", "…", full ? `再輸入 ${8 - v.length} 碼` : `再輸入 ${3 - v.length} 碼`); return; }
      const r = L.checkInvoice(v, drawOf());
      if(!full){
        count++;
        if(r.status === "atleast"){
          pend = {num:"…" + v, prize:r.prize, open:true}; hits.push(pend); drawLog(); mode(true, true);
          show("hit", "中獎！200 元起", "末 3 碼相同。請接著輸入這張發票的<b>完整 8 碼</b>，看是不是更大的獎；不想輸入就點「快速對末 3 碼」繼續對下一張。");
        }else if(r.status === "maybe"){
          pend = {num:"…" + v, maybe:true}; drawLog(); mode(true, true);
          show("maybe", "先別丟！", `末 3 碼和<b>${r.maybe[0] === "special" ? "特別獎 1,000 萬元" : "特獎 200 萬元"}</b>相同，但要 8 碼全部一樣才算中。請輸入完整 8 碼確認。`);
        }else{ drawLog(); show("miss", "沒中", `${v} 沒有中獎，直接輸入下一張的末 3 碼。`); f.num.select(); }
        return;
      }
      const linked = pend && v.endsWith(pend.num.slice(1));
      if(pend && !linked){ show("maybe", "號碼對不上", `剛才輸入的末 3 碼是 ${pend.num.slice(1)}，這 8 碼的末 3 碼是 ${v.slice(-3)}，請確認是不是同一張。`); return; }
      if(!linked) count++;
      if(linked && !pend.maybe) hits = hits.filter(h => h !== pend);
      const was = !!pend;
      if(r.status === "win"){ hits.push({num:v, prize:r.prize}); show("hit", `${r.prize.name} ${money(r.prize.amount)} 元`, `${v} 中了${r.prize.name}。${r.prize.amount > 5000 ? `臨櫃領獎扣稅後約 ${money(L.prizeNet(r.prize.amount))} 元。` : ""}發票先收好，不要塗改或弄破。`); }
      else show("miss", "沒中", `${v} 沒有中獎。`);
      drawLog();
      if(was) mode(false); else f.num.select();
    }
    segs.forEach(b => b.addEventListener("click", () => { mode(b.dataset.v === "8"); f.num.focus(); }));
    f.num.addEventListener("input", run);
    f.ym.addEventListener("change", () => { period(); count = 0; hits = []; mode(full); drawLog(); show("", "換期了", `現在對的是 ${L.invoiceLabel(f.ym.value)}的號碼，張數重新計算。`); });
    log.addEventListener("click", e => { if(e.target.id === "invReset"){ count = 0; hits = []; mode(full); drawLog(); show("", "重新開始", "輸入第一張發票的號碼。"); f.num.focus(); } });
    iv.addEventListener("submit", e => e.preventDefault());
    period(); mode(false);
    // 一次貼上很多張
    const bf = $('form[data-tool="invoicebatch"]'), bo = $("#invBatchOut");
    const batch = () => {
      const raw = bf.elements.list.value.split(/[\s,，、;；]+/).filter(Boolean), d = drawOf();
      if(!raw.length){ bo.innerHTML = `<div class="note">貼上號碼後會列出結果。用的是上面選的期別（${L.invoiceLabel(d.ym)}）。</div>`; return; }
      const ok = raw.map(x => x.replace(/^[A-Za-z]{2}-?/, "")).filter(x => /^\d{8}$/.test(x)), res = ok.map(n => [n, L.checkInvoice(n, d)]).filter(x => x[1].status === "win");
      bo.innerHTML = `<div>${L.invoiceLabel(d.ym)}：對了 ${ok.length} 張</div><div class="big">${res.length ? `中 ${res.length} 張，${money(res.reduce((s, x) => s + x[1].prize.amount, 0))} 元` : "都沒中"}</div>
        ${res.length ? `<ul class="inv-hits">${res.map(([n, r]) => `<li><span>${n}</span>${r.prize.name} ${money(r.prize.amount)} 元</li>`).join("")}</ul>` : ""}
        ${raw.length > ok.length ? `<div class="warn">有 ${raw.length - ok.length} 筆不是 8 碼，沒有列入計算。</div>` : ""}`;
    };
    bf.addEventListener("input", batch); bf.addEventListener("submit", e => { e.preventDefault(); batch(); }); f.ym.addEventListener("change", batch); batch();
  }

  // ---- 電費 ----
  const pw = $('form[data-tool="power"]');
  if(pw){
    const f = pw.elements, out = $("#pwOut"), af = $('form[data-tool="appliance"]'), ao = $("#apOut");
    if(!f.end.value){ f.end.value = L.key(today); f.start.value = L.key(L.add(today, -59)); }
    const seasonOf = () => { const a = pd(f.start.value), b = pd(f.end.value); return a && b && a <= b ? L.summerShare(a, b) : null; };
    const label = (i, m) => { const lo = i ? L.POWER.upto[i - 1] * m + 1 : 1, hi = L.POWER.upto[i] * m; return hi === Infinity ? `${lo.toLocaleString()} 度以上` : `${lo.toLocaleString()}～${hi.toLocaleString()} 度`; };
    function run(){
      const kwh = num(f.kwh), months = +f.months.value, s = seasonOf();
      if(!s){ out.innerHTML = `<div class="warn">請確認計費期間，結束日要晚於開始日。</div>`; return; }
      if(!kwh){ out.innerHTML = `<div class="note">輸入帳單上的用電度數，就會算出電費。</div>`; return; }
      const r = L.powerBill({kwh, months, share:s.share}), be = L.touBreakEven({kwh, months, share:s.share});
      const pk = Math.min(100, num(f.peak)) / 100, tou = L.powerTou2({peak:kwh * pk, off:kwh * (1 - pk), months, share:s.share}), diff = Math.round(r.amount) - Math.round(tou);
      const exp = months * 30.4;
      out.innerHTML = `<div>預估電費（${s.summer ? s.summer === s.total ? "全部夏月" : `夏月 ${s.summer} 天、非夏月 ${s.total - s.summer} 天` : "全部非夏月"}）</div>
        <div class="big">${money(r.amount)} <small>元</small></div>
        <dl class="kv"><dt>平均一度</dt><dd>${(r.amount / kwh).toFixed(2)} 元</dd><dt>每天大約</dt><dd>${money(r.amount / s.total)} 元</dd><dt>現在多用 1 度</dt><dd>${r.nextRate.toFixed(2)} 元</dd></dl>
        <div class="tbl"><table><thead><tr><th>級距${months === 2 ? "（兩個月）" : ""}</th><th>度數 × 單價</th><th>金額</th></tr></thead><tbody>${r.tiers.filter(t => t.kwh > 0).map(t => `<tr><td>${label(t.i, months)}</td><td class="num">${t.kwh.toLocaleString()} × ${t.rate.toFixed(2)}</td><td class="num">${money(t.amount)}</td></tr>`).join("")}</tbody></table></div>
        <div class="note">${r.toNext === Infinity ? "已經在最高一級。" : r.toNext ? `再用 ${r.toNext.toLocaleString()} 度就會進到下一級，超過的部分每度變貴。` : "剛好用滿這一級，再用就會進到下一級。"}</div>
        <div><b>換成二段式時間電價</b>（尖峰占 ${Math.round(pk * 100)}%）約 <b>${money(tou)} 元</b>，${diff > 0 ? `可以省 ${money(diff)} 元` : diff < 0 ? `反而多 ${money(-diff)} 元` : "兩種差不多"}。</div>
        <div class="note">${be <= 0 ? "以這個用電量，就算全部在離峰用，時間電價也不會比較便宜。" : be >= 1 ? "以這個用電量，不管什麼時段用，時間電價都比較便宜。" : `尖峰時段用電占比要低於 <b>${Math.floor(be * 100)}%</b>，換時間電價才會比較省。`}</div>
        ${s.total > exp * 1.25 || s.total < exp * .75 ? `<div class="warn">計費期間是 ${s.total} 天，和「${months === 2 ? "每兩個月" : "每個月"}抄表」差很多，請再確認日期或抄表方式。</div>` : ""}`;
      appl();
    }
    function appl(){
      const kwh = num(f.kwh), months = +f.months.value, s = seasonOf(), a = af.elements, use = num(a.watt) / 1000 * num(a.hours) * num(a.days);
      if(!s || !use){ ao.innerHTML = `<div class="note">輸入耗電功率和使用時間，就會算出這台電器花多少電費。</div>`; return; }
      const cost = L.powerBill({kwh:kwh + use, months, share:s.share}).amount - L.powerBill({kwh, months, share:s.share}).amount;
      ao.innerHTML = `<div>多用這台，電費大約增加</div><div class="big">${money(cost)} <small>元</small></div>
        <dl class="kv"><dt>用電量</dt><dd>${use.toFixed(1)} 度</dd><dt>平均每度</dt><dd>${(cost / use).toFixed(2)} 元</dd><dt>每小時</dt><dd>${(cost / (num(a.hours) * num(a.days))).toFixed(1)} 元</dd></dl>
        <div class="note">以上面的 ${kwh.toLocaleString()} 度為基礎，加上這台之後重算，所以會算到比較貴的級距。變頻家電會自動降低功率，實際通常比銘牌的數字低。</div>`;
    }
    af.elements.kind.addEventListener("change", e => { const [w, h] = e.target.value.split(","); if(w){ af.elements.watt.value = w; af.elements.hours.value = h; } appl(); });
    af.addEventListener("input", appl); af.addEventListener("submit", e => { e.preventDefault(); appl(); });
    ["input", "change"].forEach(t => pw.addEventListener(t, run)); pw.addEventListener("submit", e => { e.preventDefault(); run(); });
    run();
  }

  // ---- 產假、陪產假 ----
  const mt = $('form[data-tool="maternity"]');
  if(mt){
    const f = mt.elements, out = $("#mtOut"), po = $("#ptOut"), pf = $('form[data-tool="paternity"]');
    let events = [];
    const birthOf = () => { const d = pd(f.date.value); return d && (f.kind.value === "lmp" ? L.eddFromLmp(d) : d); };
    function run(){
      const birth = birthOf(), born = f.kind.value === "birth";
      $("#mtStartHint").textContent = born ? "沒填就用生產日" : "沒填就用預產期";
      if(!birth){ out.innerHTML = po.innerHTML = `<div class="note">選一個日期，就會列出整段假期。</div>`; events = []; return; }
      const start = pd(f.start.value) || birth, gap = Math.round((birth - start) / 864e5);
      if(gap > 56 || gap < 0){ out.innerHTML = `<div class="warn">產假開始日要在${born ? "生產日" : "預產期"}當天或之前 8 週內，請確認日期。</div>`; events = []; return; }
      const m = L.maternity({birth, start, returnWeeks:+f.weeks.value, antenatal:Math.max(0, 7 - Math.min(7, num(f.used)))}), g = L.gestAge(birth, today);
      const rows = [["產假第一天", m.start, ""], ["前 8 週結束", m.forcedEnd, "這段期間依法不能上班"]];
      if(m.isNew && m.early) rows.push(["最晚提出申請", m.applyBy, "要在預定復工日 10 日前向公司提出"]);
      rows.push([m.early ? "提前結束產假" : "產假最後一天", m.end, `共 ${m.days} 天，週末和國定假日都算在內`]);
      if(m.antenatalDays.length) rows.push(["接著休沒請完的產檢假", m.antenatalDays[0], `${m.antenatalDays.length} 個工作天，到 ${zd(m.antenatalDays[m.antenatalDays.length - 1])}`]);
      rows.push(["回去上班", m.back, "以週一到週五上班計算"]);
      events = rows.map(r => [r[0], r[1]]);
      out.innerHTML = `${!born && g.days > 0 && g.days <= 294 ? `<div>今天懷孕 <b>${g.w} 週 ${g.d} 天</b>${f.kind.value === "lmp" ? `，預產期 <b>${zd(birth)}</b>` : ""}</div>` : ""}
        <div>休 ${m.take} 週，回去上班的日子</div><div class="big">${m.back.getFullYear()}/${m.back.getMonth() + 1}/${m.back.getDate()} <small>（${W[m.back.getDay()]}）</small></div>
        <ol class="mt-line">${rows.map(([n, d, x]) => `<li><b>${n}</b><span>${zd(d)}</span>${x ? `<small>${x}</small>` : ""}</li>`).join("")}</ol>
        ${m.holidays.length ? `<div class="note">產假期間遇到的國定假日與補假：${m.holidays.map(([k, n]) => `${+k.slice(5, 7)}/${+k.slice(8)} ${n}`).join("、")}。產假依曆連續計算，不會因此延長。</div>` : ""}
        ${m.isNew ? (birth < L.EFF ? `<div class="note">2027/1/1 新制上路時，原本的 8 週產假還沒休完，所以直接改成 14 週，從產假第一天算起。沒請完的產檢假不適用合併。</div>` : "") : `<div class="warn">8 週產假在 2027/1/1 前已經休完，不適用 14 週新制。</div>`}
        ${m.inRange ? "" : `<div class="warn">日期已經到 2028 年，政府還沒公布那一年的辦公日曆，復工日只排除週末，請到時再確認國定假日。</div>`}
        ${born ? "" : `<div class="note">實際生產日很少剛好在預產期，生產後請改選「生產日」重算一次。</div>`}
        <button type="button" class="copy" id="mtIcs">把這些日期加到行事曆（.ics）</button>`;
      const p = L.paternity({birth, used:Math.min(14, num(pf.elements.used))});
      const over = today > p.last;
      po.innerHTML = `${over ? `<div class="warn">陪產假的期限 ${zd(p.last)} 已經過了，沒請完的天數不能再請。</div>` : `<div>另一半還可以請</div><div class="big">${p.left} <small>天（共 ${p.days} 天）</small></div>`}
        <ol class="mt-line"><li><b>陪產檢</b><span>懷孕期間都可以請</span><small>參加孕產課程也可以</small></li><li><b>陪產最早可以請</b><span>${zd(p.first)}</span></li><li><b>陪產最晚可以請到</b><span>${zd(p.last)}</span><small>${p.isNew ? "第一天到最後一天合計不能超過 60 日" : "舊制：分娩當日及前後合計 15 日內"}</small></li></ol>
        ${p.isNew ? `<div class="note">60 日是一整段：如果從生產前 10 天就開始請，最晚只能請到生產後第 49 天。</div>` : ""}`;
    }
    out.addEventListener("click", e => {
      if(e.target.id !== "mtIcs" || !events.length) return;
      const c = d => L.key(d).replace(/-/g, ""), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
      const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//fangjiatw.com//maternity//ZH", "CALSCALE:GREGORIAN", ...events.flatMap(([n, d], i) => ["BEGIN:VEVENT", `UID:${c(d)}-${i}-maternity@fangjiatw.com`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${c(d)}`, `DTEND;VALUE=DATE:${c(L.add(d, 1))}`, `SUMMARY:${n}`, "END:VEVENT"]), "END:VCALENDAR", ""].join("\r\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], {type:"text/calendar;charset=utf-8"})); a.download = "產假日期.ics"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
    ["input", "change"].forEach(t => { mt.addEventListener(t, run); pf.addEventListener(t, run); });
    [mt, pf].forEach(x => x.addEventListener("submit", e => { e.preventDefault(); run(); }));
    run();
  }
})();
