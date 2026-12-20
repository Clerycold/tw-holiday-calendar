// 放假日曆 試算工具：純計算邏輯（瀏覽器與 node 共用）。
(function(root){
  // ---- 115 年度綜合所得稅（116 年 5 月申報）----
  // 來源：財政部 114/11/27 台財稅字第 11404664070 號公告；所得稅法 115/8/21 三讀（未成年子女免稅額 15.15 萬）。
  const TAX115 = {
    exempt:101000, exemptHigh:151500, stdSingle:136000, stdMarried:272000,
    salary:227000, disabled:227000, preschool1:150000, preschool2:225000, ltc:180000, rent:180000,
    basicLiving:220000, // 115 年度每人基本生活所需費用，財政部 115/12/1（2026-12-01）公告
    brackets:[[610000,.05,0],[1380000,.12,42700],[2770000,.20,153100],[5190000,.30,430100],[Infinity,.40,949100]]
  };
  const bracketOf = net => TAX115.brackets.find(b => net <= b[0]);
  const taxOf = net => net <= 0 ? 0 : Math.round(net*bracketOf(net)[1] - bracketOf(net)[2]);
  const rateOf = net => net <= 0 ? 0 : bracketOf(net)[1];

  // p = {married, self:{salary,other,senior,disabled}, spouse:{...}, minors, adults, seniorDeps,
  //      disabledDeps, preschool, ltc, rent（全年房租）, itemized, withheld}
  function incomeTax(p){
    const T = TAX115, n = v => Math.max(0, +v || 0);
    const self = p.self, sp = p.married ? p.spouse : null;
    const earners = sp ? [self, sp] : [self];
    const exOf = x => x.senior ? T.exemptHigh : T.exempt;
    const people = earners.length + n(p.minors) + n(p.adults) + n(p.seniorDeps);
    const exemptTotal = earners.reduce((s,x)=>s+exOf(x),0) + n(p.minors)*T.exemptHigh + n(p.adults)*T.exempt + n(p.seniorDeps)*T.exemptHigh;
    const general = Math.max(p.married ? T.stdMarried : T.stdSingle, n(p.itemized));
    const usedItemized = n(p.itemized) > (p.married ? T.stdMarried : T.stdSingle);
    const salDed = x => Math.min(n(x.salary), T.salary);
    const disOf = x => x.disabled ? T.disabled : 0;
    const disabledTotal = earners.reduce((s,x)=>s+disOf(x),0) + n(p.disabledDeps)*T.disabled;
    const pre = n(p.preschool);
    const preschoolFull = pre ? T.preschool1 + (pre-1)*T.preschool2 : 0;
    const rentAmt = Math.min(n(p.rent), T.rent); // 實際支付租金，每戶上限 18 萬
    const ltcFull = n(p.ltc) * T.ltc + rentAmt; // 長照與房屋租金同屬「稅率 20% 以上不適用」

    function run(sepWho, sepAll){
      // sepWho: null | 0 (本人) | 1 (配偶)；sepAll: 各類所得分開
      const sepP = sepWho === null ? null : earners[sepWho];
      let sepNet = 0, sepTax = 0;
      if(sepP){
        sepNet = n(sepP.salary) + (sepAll ? n(sepP.other) : 0) - exOf(sepP) - salDed(sepP) - disOf(sepP);
        sepTax = taxOf(sepNet);
      }
      const gross = earners.reduce((s,x)=>s+n(x.salary)+n(x.other),0) - (sepP ? n(sepP.salary) + (sepAll ? n(sepP.other) : 0) : 0);
      const mainSalDed = earners.filter(x=>x!==sepP).reduce((s,x)=>s+salDed(x),0);
      const mainEx = exemptTotal - (sepP ? exOf(sepP) : 0);
      const mainDis = disabledTotal - (sepP ? disOf(sepP) : 0);
      function net(ltc){
        const bl = Math.max(0, T.basicLiving*people - (exemptTotal + general + disabledTotal + preschoolFull + ltc));
        return {bl, net: Math.max(0, gross - mainEx - general - mainSalDed - mainDis - preschoolFull - ltc - bl)};
      }
      let ltc = ltcFull, r = net(ltc), capped = false;
      // 所得稅法第 17 條：長照及房租仍有排富條件，幼兒學前扣除額不適用排富。
      if(ltc && (rateOf(r.net) >= .2 || rateOf(sepNet) >= .2)){ ltc = 0; r = net(0); capped = true; }
      const mainTax = taxOf(r.net);
      return {sepWho, sepAll, net:r.net, sepNet:Math.max(0,sepNet), tax: mainTax + sepTax, mainTax, sepTax,
              rate: Math.max(rateOf(r.net), rateOf(sepNet)), bl:r.bl, pre:preschoolFull, ltc: ltc ? ltc - rentAmt : 0, rentDed: ltc ? rentAmt : 0, capped, gross};
    }
    const options = [run(null,false)];
    if(sp){ options.push(run(0,false), run(1,false), run(0,true), run(1,true)); }
    const best = options.reduce((a,b)=> b.tax < a.tax ? b : a);
    const income = earners.reduce((s,x)=>s+n(x.salary)+n(x.other),0);
    return {...best, options, combinedTax: options[0].tax, people, exemptTotal, general, usedItemized,
            salaryDed: earners.reduce((s,x)=>s+salDed(x),0), disabledTotal, income,
            refund: n(p.withheld) - best.tax};
  }

  // ---- 特休（勞基法第 38 條，週年制）----
  function addMonths(d, m){
    const y = d.getFullYear(), mo = d.getMonth() + m, day = d.getDate();
    const last = new Date(y, mo + 1, 0).getDate();
    return new Date(y, mo, Math.min(day, last));
  }
  const leaveDaysForYears = y => y < 1 ? 3 : y < 2 ? 7 : y < 3 ? 10 : y < 5 ? 14 : y < 10 ? 15 : Math.min(30, 15 + (y - 9));
  function annualLeave(hire, asOf){
    const list = [{at: addMonths(hire,6), label:"滿 6 個月", days:3}];
    for(let y=1; y<=25; y++) list.push({at:addMonths(hire,12*y), label:`滿 ${y} 年`, days:leaveDaysForYears(y)});
    let cur = null, next = list[0];
    for(const m of list){ if(m.at <= asOf){ cur = m; } else { next = m; break; } }
    if(cur === list[list.length-1]) next = null;
    // 年資（年、月、日）
    let y = asOf.getFullYear()-hire.getFullYear(), mo = asOf.getMonth()-hire.getMonth(), d = asOf.getDate()-hire.getDate();
    if(d < 0){ mo--; d += new Date(asOf.getFullYear(), asOf.getMonth(), 0).getDate(); }
    if(mo < 0){ y--; mo += 12; }
    return {list, cur, next, tenure:{y, m:mo, d}};
  }
  // 曆年制（按比例）：把每個週年期間的特休，依落在各曆年的天數比例分配。實務上公司可能四捨五入或一次給足。
  function calendarYearLeave(hire, years){
    const periods = [{s:addMonths(hire,6), e:addMonths(hire,12), days:3}];
    for(let y=1; y<=30; y++) periods.push({s:addMonths(hire,12*y), e:addMonths(hire,12*(y+1)), days:leaveDaysForYears(y)});
    return years.map(Y => {
      const ys = new Date(Y,0,1), ye = new Date(Y+1,0,1);
      let cal = 0, anniv = 0;
      for(const p of periods){
        const len = (p.e - p.s)/864e5, ov = Math.max(0, (Math.min(ye, p.e) - Math.max(ys, p.s))/864e5);
        cal += p.days * ov / len;
        if(p.s >= ys && p.s < ye) anniv += p.days;
      }
      return {year:Y, calendar: Math.round(cal*10)/10, anniversary: anniv};
    });
  }

  // ---- 加班費（勞基法第 24、39 條）----
  // rows: weekday / restday / holiday：{hours, times}
  function overtime(monthly, rows){
    const h = (+monthly || 0) / 240, out = [];
    const seg = (hrs, parts) => { let left = hrs, pay = 0, used = 0, det = [];
      for(const [cap, r] of parts){ const x = Math.max(0, Math.min(left, cap - used)); if(x>0){ pay += x*h*r; det.push([x,r]); } left -= x; used += x; }
      return {pay, det}; };
    const wd = Math.min(+rows.weekday.hours||0, 4), rd = Math.min(+rows.restday.hours||0, 12), hd = Math.min(+rows.holiday.hours||0, 12);
    const W = seg(wd, [[2,4/3],[4,5/3]]);
    const R = seg(rd, [[2,4/3],[8,5/3],[12,8/3]]);
    const Hx = seg(Math.max(0, hd-8), [[2,4/3],[4,5/3]]);
    const H = {pay: hd > 0 ? 8*h + Hx.pay : 0, det: hd > 0 ? [[8,"加發 1 日工資"], ...Hx.det] : []};
    const t = k => Math.max(0, Math.floor(+rows[k].times || 0));
    out.push({key:"weekday", per: W.pay, times:t("weekday"), det:W.det});
    out.push({key:"restday", per: R.pay, times:t("restday"), det:R.det});
    out.push({key:"holiday", per: H.pay, times:t("holiday"), det:H.det});
    const total = out.reduce((s,r)=>s+r.per*r.times,0);
    return {hourly:h, rows:out, total};
  }

  // ---- 勞保、就保、健保、勞退（116 年 1 月 1 日起，目前使用）----
  // 來源：勞工保險投保薪資分級表（115/11/17 勞動保 2 字第 1150092891 號令，116/1/1 施行：第 1 級 30,900、刪 30,300，剩 10 級）、
  //       勞工退休金月提繳分級表（115/11/20 勞動福 3 字第 1150154418 號令：第 26 級 29,501～30,900 → 30,900）、
  //       健保署保險費負擔金額表(三)（116.1.1 生效：第 1 級 30,900、刪 30,300，57 級；費率 5.17%、平均眷口數 0.56 未變）、
  //       勞保局：116/1/1 起勞保費率 13%（普通事故 12%＋就保 1%，勞工保險條例 §13 上限）。最低工資 30,900（勞動部 115/10/16 公告）。
  const INS116 = {
    // 勞保：[月薪資上限, 月投保薪資]，第 10 級為 43,901 元以上 → 45,800
    li: [[30900,30900],[31800,31800],[33300,33300],[34800,34800],[36300,36300],[38200,38200],[40100,40100],[42000,42000],[43900,43900],[Infinity,45800]],
    nhi: [30900,31800,33300,34800,36300,38200,40100,42000,43900,45800,48200,50600,53000,55400,57800,60800,63800,66800,69800,72800,
          76500,80200,83900,87600,92100,96600,101100,105600,110100,115500,120900,126300,131700,137100,142500,147900,150000,156400,162800,
          169200,175600,182000,189500,197000,204500,212000,219500,228200,236900,245600,254300,263000,273000,283000,293000,303000,313000],
    pension: [1500,3000,4500,6000,7500,8700,9900,11100,12540,13500,15840,16500,17280,17880,19047,20008,21009,22000,23100,24000,25250,26400,
          27600,28590,29500,30900,31800,33300,34800,36300,38200,40100,42000,43900,45800,48200,50600,53000,55400,57800,60800,63800,66800,
          69800,72800,76500,80200,83900,87600,92100,96600,101100,105600,110100,115500,120900,126300,131700,137100,142500,147900,150000],
    liRate:.12, eiRate:.01, nhiRate:.0517, avgDeps:.56, minWage:30900, year:116
  };
  // 115 年（2026）級距與費率：只用來算「和 2026 年比多繳多少」。
  // 來源：勞保局勞工保險投保薪資分級表（勞動保 2 字第 1140091863 號）、勞工退休金月提繳分級表（勞動福 3 字第 1140153598 號）、
  //       健保署保險費負擔金額表(三)（115.1.1 生效）。
  const INS115 = {
    // 勞保：[月薪資上限, 月投保薪資]，第 11 級為 43,901 元以上 → 45,800
    li: [[29500,29500],[30300,30300],[31800,31800],[33300,33300],[34800,34800],[36300,36300],[38200,38200],[40100,40100],[42000,42000],[43900,43900],[Infinity,45800]],
    nhi: [29500,30300,31800,33300,34800,36300,38200,40100,42000,43900,45800,48200,50600,53000,55400,57800,60800,63800,66800,69800,72800,
          76500,80200,83900,87600,92100,96600,101100,105600,110100,115500,120900,126300,131700,137100,142500,147900,150000,156400,162800,
          169200,175600,182000,189500,197000,204500,212000,219500,228200,236900,245600,254300,263000,273000,283000,293000,303000,313000],
    pension: [1500,3000,4500,6000,7500,8700,9900,11100,12540,13500,15840,16500,17280,17880,19047,20008,21009,22000,23100,24000,25250,26400,
          27600,28590,29500,30300,31800,33300,34800,36300,38200,40100,42000,43900,45800,48200,50600,53000,55400,57800,60800,63800,66800,
          69800,72800,76500,80200,83900,87600,92100,96600,101100,105600,110100,115500,120900,126300,131700,137100,142500,147900,150000],
    liRate:.115, eiRate:.01, nhiRate:.0517, avgDeps:.56, minWage:29500, year:115
  };
  const INS = {115: INS115, 116: INS116};
  const gradeUp = (list, v) => list.find(g => v <= g) ?? list[list.length-1];
  // p = {salary, deps（健保眷屬人數）, noEI（不適用就業保險）, selfPct（勞退自提 %）, year（115 或 116，預設 116）}
  function laborIns(p){
    const I = INS[p.year] || INS116, n = v => Math.max(0, +v || 0), r = Math.round;
    const s = n(p.salary), deps = Math.min(3, Math.floor(n(p.deps)));
    const liGrade = I.li.find(([cap]) => s <= cap)[1];
    const nhiGrade = gradeUp(I.nhi, s), penGrade = gradeUp(I.pension, s);
    const li = {grade: liGrade, emp: r(liGrade*I.liRate*.2), er: r(liGrade*I.liRate*.7)};
    const ei = p.noEI ? {emp:0, er:0} : {emp: r(liGrade*I.eiRate*.2), er: r(liGrade*I.eiRate*.7)};
    const nhiOne = r(nhiGrade*I.nhiRate*.3);
    const nhi = {grade: nhiGrade, emp: nhiOne*(1+deps), er: r(nhiGrade*I.nhiRate*.6*(1+I.avgDeps)), deps};
    const pct = Math.min(6, n(p.selfPct));
    const pen = {grade: penGrade, er: r(penGrade*.06), emp: r(penGrade*pct/100), pct};
    const empTotal = li.emp + ei.emp + nhi.emp + pen.emp;
    const erTotal = li.er + ei.er + nhi.er + pen.er;
    return {year:I.year, minWage:I.minWage, liRate:I.liRate, salary:s, li, ei, nhi, pen, empTotal, erTotal, takeHome: s - empTotal, belowMin: s > 0 && s < I.minWage};
  }

  // ---- 薪資實領（116 年）----
  // 扣繳：財政部稅務入口網「薪資扣繳規定」。稅額表起扣標準（無扶養）90,501（116 年度扣繳稅額表，財政部 115/12/9 台財稅字第 11504684700 號函，與 115 年度相同）；5% 扣繳每月應扣稅額不超過 2,000 免扣；
  //       非固定薪資（獎金）每次達 90,501 扣 5%；加班費每月 46 小時內免稅。二代健保補充保費 2.11%，獎金累計超過投保金額 4 倍的部分。
  const PAY116 = {threshold:90501, fiveFree:2000, suppRate:.0211};
  // p = {salary, overtime, bonus, bonusYTD, deps, noEI, selfPct, taxMethod:"table"|"five", taxManual, other}
  function netPay(p){
    const n = v => Math.max(0, +v || 0), r = Math.round, P = PAY116;
    const salary = n(p.salary), ot = n(p.overtime), bonus = n(p.bonus), ytd = n(p.bonusYTD);
    const ins = laborIns({salary, deps:p.deps, noEI:p.noEI, selfPct:p.selfPct});
    let salaryTax = 0, needTable = false;
    if(p.taxMethod === "five"){ const v = r(salary*.05); salaryTax = v > P.fiveFree ? v : 0; }
    else if(salary >= P.threshold){ if(p.taxManual === "" || p.taxManual == null) needTable = true; else salaryTax = n(p.taxManual); }
    const bonusTax = bonus >= P.threshold ? r(bonus*.05) : 0;
    const cap = 4*ins.nhi.grade, over = x => Math.max(0, x - cap);
    const supp = r((over(ytd + bonus) - over(ytd)) * P.suppRate);
    const other = n(p.other);
    const gross = salary + ot + bonus;
    const deduct = ins.empTotal + salaryTax + bonusTax + supp + other;
    return {ins, gross, salaryTax, needTable, bonusTax, supp, suppBase: over(ytd + bonus) - over(ytd), cap, other, deduct, net: gross - deduct};
  }

  // ---- 年終獎金（116 年規定）----
  // 所得稅：單次給付達 90,501 元扣 5%（財政部稅務入口網 1506）。
  // 補充保費：健保署二代健保實例說明「獎金」，費基 ＝ min(本次獎金, 給付時當年度累計獎金 − 當月投保金額 × 4)，費率 2.11%。
  // p = {salary, months, worked（今年工作月數，預設 12）, amount（直接輸入年終金額，優先）, ytd（今年已領獎金）, grade（健保投保金額，選填）}
  function yearEndBonus(p){
    const n = v => Math.max(0, +v || 0), r = Math.round, P = PAY116;
    const salary = n(p.salary), months = n(p.months);
    const worked = p.worked == null || p.worked === "" ? 12 : Math.min(12, n(p.worked));
    const amount = n(p.amount) || r(salary * months * worked / 12);
    const grade = n(p.grade) || laborIns({salary}).nhi.grade;
    const ytd = n(p.ytd);
    const tax = amount >= P.threshold ? r(amount*.05) : 0;
    const cap = 4*grade, suppBase = Math.min(amount, Math.max(0, ytd + amount - cap));
    const supp = r(suppBase * P.suppRate);
    return {amount, worked, grade, cap, ytd, tax, supp, suppBase, net: amount - tax - supp};
  }

  // ---- 資遣費 ----
  // 新制（勞工退休金條例第 12 條）：每滿 1 年 1/2 個月平均工資，未滿 1 年按比例，最高 6 個月。
  // 舊制（勞基法第 17 條）：每滿 1 年 1 個月平均工資，剩餘月數按比例，未滿 1 個月以 1 個月計。
  // 年資換算依勞動部範例：新制 年＋(月＋日/30)/12；舊制 年＋(月＋1)/12（有零頭日數時）。
  // 年資算到離職日（最後工作日）當天，所以期間的結束點是離職日隔天。
  // 退職所得（115、116 年度相同）：一次領取 206,000 × 年資以下免稅，超過到 414,000 × 年資的部分半數課稅。
  // 財政部 115/12/1 公告 116 年度物價累計上漲 1.87%，未達 3%，免予調整。
  const SEV116 = {newSince:new Date(2005,6,1), cap:6, tax1:206000, tax2:414000};
  function monthsBetween(a, b){ // 滿幾個月＋零頭日數（a 起算、b 不含）
    if(b <= a) return {m:0, d:0};
    let k = (b.getFullYear()-a.getFullYear())*12 + b.getMonth()-a.getMonth();
    if(addMonths(a, k) > b) k--;
    return {m:k, d:Math.round((b - addMonths(a, k))/864e5)};
  }
  // p = {hire, leave: Date, avg: 月平均工資, noticeDaily: 最近一個月正常工時換算日薪, scheme:"new"|"old"|"mixed", switchDate}
  function severance(p){
    const S = SEV116, avg = Math.max(0, +p.avg || 0);
    const end = new Date(p.leave); end.setDate(end.getDate()+1);
    const hire = p.hire;
    const sw = p.scheme === "new" ? hire : p.scheme === "old" ? end
      : new Date(Math.min(Math.max(hire, p.switchDate || S.newSince), end));
    const o = monthsBetween(hire, sw), w = monthsBetween(sw, end), t = monthsBetween(hire, end);
    const oldUnits = Math.floor(o.m/12) + (o.m%12 + (o.d > 0 ? 1 : 0))/12;
    const newRaw = (w.m + w.d/30)/12 * .5;
    const newUnits = Math.min(S.cap, newRaw);
    const oldPay = Math.round(avg*oldUnits), newPay = Math.round(avg*newUnits);
    const amount = Math.round(avg*(oldUnits + newUnits));
    const noticeDays = t.m < 3 ? 0 : t.m < 12 ? 10 : t.m < 36 ? 20 : 30;
    // 退職所得年資：尾數未滿 6 個月以半年計，滿 6 個月以 1 年計
    const rem = t.m%12, taxYears = Math.floor(t.m/12) + (rem === 0 && t.d === 0 ? 0 : rem < 6 ? .5 : 1);
    const free1 = S.tax1*taxYears, free2 = S.tax2*taxYears;
    const taxable = amount <= free1 ? 0 : amount <= free2 ? Math.round((amount-free1)/2) : Math.round((free2-free1)/2 + amount-free2);
    const fmt = x => ({y:Math.floor(x.m/12), m:x.m%12, d:x.d});
    return {old:{...fmt(o), units:oldUnits, pay:oldPay}, neu:{...fmt(w), units:newUnits, raw:newRaw, capped:newRaw > S.cap, pay:newPay},
            total:fmt(t), amount, noticeDays, noticePay:Math.round(Math.max(avg/30, +p.noticeDaily || 0)*noticeDays), taxYears, free1, taxable, invalid: end <= hire};
  }

  // ---- 勞退新制退休金（勞工退休金條例）----
  // 雇主每月至少提繳月提繳工資 6%，勞工可自提 0～6%。年滿 60 歲可請領；提繳年資滿 15 年可選月退休金，未滿只能一次領。
  // 月退休金（勞保局，113 年 4 月 1 日起適用）：專戶金額 ÷ 期初年金現值因子 ÷ 12。
  //   因子 = (1 − (1+i)^−T) ÷ (12 × ((1+i)^(1/12) − 1)) × (1+i)^(1/12)，i = 1.1473%，T = 111 年全國簡易生命表平均餘命（四捨五入到整數）。
  const PEN = {rate:.011473, life:{60:23,61:23,62:22,63:21,64:20,65:19,66:19,67:18,68:17,69:16,70:16,71:15,72:14,73:13,74:13,75:12,
    76:11,77:11,78:10,79:9,80:9,81:8,82:8,83:7,84:6,85:6}, minAge:60, monthlyYears:15};
  const penLife = age => PEN.life[Math.min(85, Math.max(60, Math.floor(age)))];
  function annuityFactor(T, i){ const q = Math.pow(1+i, 1/12); return (1 - Math.pow(1+i, -T)) / (12*(q-1)) * q; }
  // p = {age, claimAge, salary, erPct, selfPct, balance（目前專戶累積）, years（已提繳年資）, growth（薪資年成長 %）, ret（年報酬率 %）}
  function pension(p){
    const n = v => Math.max(0, +v || 0);
    const age = Math.floor(n(p.age)), claim = Math.max(PEN.minAge, Math.floor(n(p.claimAge)) || 65);
    const g = n(p.growth)/100, r = (+p.ret || 0)/100, erPct = Math.max(6, n(p.erPct) || 6), selfPct = Math.min(6, n(p.selfPct));
    const m = Math.pow(1+r, 1/12) - 1, fvf = Math.abs(m) < 1e-12 ? 12 : (Math.pow(1+m, 12) - 1)/m;
    let bal = n(p.balance), base = n(p.balance), er = 0, self = 0;
    const rows = [];
    const yrs = Math.max(0, claim - age);
    for(let k = 0; k < yrs; k++){
      const wage = n(p.salary)*Math.pow(1+g, k), grade = gradeUp(INS116.pension, wage);
      const cEr = Math.round(grade*erPct/100), cSelf = Math.round(grade*selfPct/100);
      bal = bal*(1+r) + cEr*fvf; base = base*(1+r) + cEr*fvf;
      bal += cSelf*fvf;
      er += cEr*12; self += cSelf*12;
      rows.push({age:age+k, grade, cEr, cSelf, bal:Math.round(bal), base:Math.round(base)});
    }
    const total = Math.round(bal), noSelf = Math.round(base);
    const T = penLife(claim), factor = annuityFactor(T, PEN.rate);
    const years = n(p.years) + yrs;
    return {years:yrs, total, noSelf, selfGain: total - noSelf, er, self, principal: n(p.balance) + er + self, gain: total - n(p.balance) - er - self,
            T, factor, monthly: Math.round(total/factor/12), monthlyNoSelf: Math.round(noSelf/factor/12), endAge: claim + T,
            contribYears: years, canMonthly: years >= PEN.monthlyYears, rows, claim, firstGrade: rows.length ? rows[0].grade : gradeUp(INS116.pension, n(p.salary))};
  }

  // ---- 勞保老年給付（勞工保險條例第 58～59 條）----
  // 年金（年資滿 15 年）：A 式 平均月投保薪資 × 年資 × 0.775% + 3,000，B 式 × 1.55%，擇優發給（第 58-1 條）。
  // 延後請領每年增給 4%、提前請領每年減給 4%，各最多 5 年（第 58-2 條；提前需年資滿 15 年）。
  // 老年一次金（年資未滿 15 年）、一次請領老年給付（98/1/1 施行前有年資者）：年資每滿 1 年 1 個月，
  //   超過 15 年的部分每年 2 個月，最高 45 個月；60 歲後年資最多計 5 年，合計最高 50 個月（第 59 條）。
  // 平均月投保薪資：年金、老年一次金取加保期間最高 60 個月平均；一次請領老年給付取退保前 3 年平均（第 19 條）。
  // 法定請領年齡：46 年次以前 60 歲，之後每年次加 1 歲，51 年次以後 65 歲（第 58 條第 5 項）。
  const LOA = {a:.00775, aPlus:3000, b:.0155, step:.04, maxYears:5, minYears:15, maxGrade:45800};
  const legalAge = birth => birth <= 46 ? 60 : Math.min(65, 60 + (birth - 46));
  const lumpMonths = y => y <= 15 ? y : 15 + 2*(y - 15);
  // p = {birth（民國年次）, age（目前年齡）, years（目前勞保年資，可含小數）, salary, avg（平均月投保薪資，選填）,
  //      claimAge, working（持續加保到請領）, pre98（98/1/1 前有年資）, oneAvg（一次請領的退保當月起前 3 年平均）,
  //      after60（目前已累積的逾 60 歲年資）}
  function laborOldAge(p){
    const n = v => Math.max(0, +v || 0), L = LOA;
    const birth = Math.floor(n(p.birth)), age = Math.floor(n(p.age)), claim = Math.floor(n(p.claimAge));
    const legal = legalAge(birth);
    const add = p.working ? Math.max(0, claim - age) : 0;
    const years = n(p.years) + add;
    const grade = n(p.avg) ? Math.min(L.maxGrade, n(p.avg)) : INS116.li.find(([cap]) => n(p.salary) <= cap)[1];
    const rawA = grade*years*L.a + L.aPlus, rawB = grade*years*L.b;
    const formula = rawB >= rawA ? "B" : "A";
    const diff = claim - legal, adjYears = Math.max(-L.maxYears, Math.min(L.maxYears, diff));
    const annuityOk = years >= L.minYears;
    const tooEarly = annuityOk ? diff < -L.maxYears : diff < 0;
    const adj = annuityOk ? adjYears*L.step : 0;
    const monthly = annuityOk && !tooEarly ? Math.round(Math.max(rawA, rawB)*(1 + adj)) : 0;
    // 老年一次金（年資未滿 15 年，不能提前）
    const lump = !annuityOk && !tooEarly && years > 0 ? Math.round(grade*years) : 0;
    // 一次請領老年給付：60 歲以後的年資最多算 5 年
    const accruedAfter60 = Math.min(n(p.after60), n(p.years), Math.max(0, age - 60));
    const post60 = accruedAfter60 + (p.working ? Math.max(0, claim - Math.max(age, 60)) : 0);
    const pre = years - post60, post = Math.min(5, post60);
    const mPre = Math.min(45, lumpMonths(pre));
    const months = Math.min(post60 > 0 ? 50 : 45, mPre + lumpMonths(pre + post) - lumpMonths(pre));
    const oneGrade = Math.min(L.maxGrade, n(p.oneAvg));
    const oneEligible = (claim >= 60 && years >= 1) || (claim >= 55 && years >= 15) || (claim >= 50 && years >= 25);
    const oneTime = p.pre98 && oneEligible ? Math.round(oneGrade*months) : 0;
    return {legal, age, claim, diff, adjYears, adj, years, add, grade, A:Math.round(rawA), B:Math.round(rawB), formula,
            annuityOk, tooEarly, monthly, lump, months, oneTime, breakEven: oneTime && monthly ? oneTime/monthly/12 : 0};
  }

  // ---- 台灣國定假日（政府行政機關辦公日曆表 115、116 年）----
  const TW_HOL = {
    "2026-01-01":"元旦","2026-02-15":"小年夜","2026-02-16":"除夕","2026-02-17":"春節 初一","2026-02-18":"春節 初二",
    "2026-02-19":"春節 初三","2026-02-20":"小年夜補假","2026-02-27":"和平紀念日補假","2026-02-28":"和平紀念日",
    "2026-04-03":"兒童節補假","2026-04-04":"兒童節","2026-04-05":"清明節","2026-04-06":"清明節補假",
    "2026-05-01":"勞動節","2026-06-19":"端午節","2026-09-25":"中秋節","2026-09-28":"教師節",
    "2026-10-09":"國慶日補假","2026-10-10":"國慶日","2026-10-25":"臺灣光復節","2026-10-26":"臺灣光復節補假","2026-12-25":"行憲紀念日",
    "2027-01-01":"元旦","2027-02-04":"小年夜","2027-02-05":"除夕","2027-02-06":"春節 初一","2027-02-07":"春節 初二",
    "2027-02-08":"春節 初三","2027-02-09":"春節補假","2027-02-10":"春節補假","2027-02-28":"和平紀念日","2027-03-01":"和平紀念日補假",
    "2027-04-04":"兒童節","2027-04-05":"清明節","2027-04-06":"兒童節補假","2027-04-30":"勞動節補假","2027-05-01":"勞動節",
    "2027-06-09":"端午節","2027-09-15":"中秋節","2027-09-28":"教師節","2027-10-10":"國慶日","2027-10-11":"國慶日補假",
    "2027-10-25":"臺灣光復節","2027-12-24":"行憲紀念日補假","2027-12-25":"行憲紀念日","2027-12-31":"元旦補假"
  };
  const pad = x => String(x).padStart(2,"0");
  const key = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const isWeekend = d => d.getDay() === 0 || d.getDay() === 6;
  const isWorkday = d => !isWeekend(d) && !TW_HOL[key(d)];
  // opt = {sixDay: 只休週日, extra: Set("YYYY-MM-DD") 公司額外放假日}
  const isRest = (d, opt) => opt && opt.sixDay ? d.getDay() === 0 : isWeekend(d);
  const isOffDay = (d, opt) => isRest(d, opt) || !!TW_HOL[key(d)] || !!(opt && opt.extra && opt.extra.has(key(d)));
  const RANGE = [new Date(2026,0,1), new Date(2027,11,31)];
  function workdays(a, b, opt){
    let s = a <= b ? a : b, e = a <= b ? b : a, n = 0, we = 0, hol = [], extra = [];
    for(let d = new Date(s); d <= e; d.setDate(d.getDate()+1)){
      if(isRest(d, opt)) we++;
      else if(TW_HOL[key(d)]) hol.push([key(d), TW_HOL[key(d)]]);
      else if(opt && opt.extra && opt.extra.has(key(d))) extra.push(key(d));
      else n++;
    }
    const total = Math.round((e - s)/864e5) + 1;
    return {total, workdays:n, weekends:we, holidays:hol, extra, outOfRange: s < RANGE[0] || e > RANGE[1]};
  }
  // n 可為負數（往前數）；起始日本身不算，和 Excel WORKDAY 相同
  function addWorkdays(start, n, opt){
    const d = new Date(start), step = n < 0 ? -1 : 1; let left = Math.abs(n);
    while(left > 0){ d.setDate(d.getDate()+step); if(!isOffDay(d, opt)) left--; }
    return d;
  }

  // ---- 日期計算機 ----
  // 加月數：月底自動對齊（1/31 加 1 個月 = 2/28），和 Excel EDATE 相同
  function addMonths(d, n){
    const y = d.getFullYear(), m = d.getMonth() + n, last = new Date(y, m + 1, 0).getDate();
    const r = new Date(d); r.setFullYear(y, m, Math.min(d.getDate(), last)); return r;
  }
  const dayNum = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  // 兩個日期相差幾天。days = 結束日 − 開始日（Excel =B2-A2）；年月日的「月」和 DATEDIF(…,"M") 相同，
  // 剩下的天數 = 結束日 − EDATE(開始日, 總月數)
  function dateDiff(a, b){
    const neg = b < a, s = neg ? b : a, e = neg ? a : b;
    const abs = dayNum(e) - dayNum(s);
    let months = (e.getFullYear() - s.getFullYear())*12 + e.getMonth() - s.getMonth();
    if(e.getDate() < s.getDate()) months--;
    const rest = dayNum(e) - dayNum(addMonths(s, months));
    return {days: neg ? -abs : abs, abs, inclusive: abs + 1, weeks: Math.floor(abs/7), weekRem: abs % 7,
            months, y: Math.floor(months/12), m: months % 12, d: rest, neg};
  }
  // unit：day 日曆天、workday 工作天、week 週、month 月、year 年；n 可為負數（往前）
  // inclusive：起始日當天算第 1 天（只影響 day、workday）
  function dateAdd(start, n, unit, opt = {}){
    const s = new Date(start), sign = n < 0 ? -1 : 1;
    if(unit === "month") return addMonths(s, n);
    if(unit === "year") return addMonths(s, n*12);
    if(unit === "week"){ s.setDate(s.getDate() + n*7); return s; }
    if(unit === "workday"){
      if(opt.inclusive && n) s.setDate(s.getDate() - sign);   // 往回退一天，起始日若是工作天就會被數到
      return addWorkdays(s, n, opt);
    }
    s.setDate(s.getDate() + (opt.inclusive && n ? n - sign : n)); return s;
  }
  // 某天是不是放假：回傳原因（週末、國定假日名稱），上班日回傳空字串
  function offReason(d, opt){
    if(TW_HOL[key(d)]) return TW_HOL[key(d)];
    if(isRest(d, opt)) return d.getDay() === 0 ? "週日" : "週六";
    if(opt && opt.extra && opt.extra.has(key(d))) return "公司放假日";
    return "";
  }
  const nextWorkday = (d, opt) => { const r = new Date(d); while(isOffDay(r, opt)) r.setDate(r.getDate()+1); return r; };
  const inHolRange = d => d >= RANGE[0] && d <= RANGE[1];
  const weekdayHolidays = () => Object.keys(TW_HOL).filter(k => !isWeekend(new Date(k+"T00:00")));

  // ---- 貸款（房貸、信貸）----
  // method: "pmt" 本息平均攤還、"principal" 本金平均攤還；grace 寬限期年數（只繳利息，包含在 years 內）。
  // changes: [{from: 第幾個月起, rate}] 利率變動，依剩餘本金與剩餘期數重算；
  // prepay: {month, amount, mode} 第 month 期繳款後提前還款，mode "reduce" 年限不變降低月付金、"shorten" 月付金不變縮短年限。
  function loan({amount, rate, years, grace = 0, method = "pmt", changes = [], prepay = null}){
    const n = Math.round(years*12), g = Math.min(Math.round(grace*12), Math.max(0, n-1));
    const ch = changes.filter(c => c.from > 1 && c.from <= n).sort((a, b) => a.from - b.from);
    const rateAt = k => { let r = rate; for(const c of ch) if(k >= c.from) r = c.rate; return r; };
    const pmt = (P, i, m) => i ? P*i/(1 - Math.pow(1+i, -m)) : P/m;
    const rows = [];
    let bal = amount, end = n, pay = 0, prinFix = 0, last = null, recalc = true, totalInt = 0, prepaid = 0;
    for(let k = 1; k <= end && bal > 1e-6; k++){
      const r = rateAt(k), i = r/1200;
      if(r !== last){ recalc = true; last = r; }
      if(k === g+1) recalc = true;
      const int = bal*i; let prin = 0;
      if(k > g){
        if(recalc){ pay = pmt(bal, i, end-k+1); prinFix = bal/(end-k+1); recalc = false; }
        prin = k === end ? bal : Math.min(bal, method === "principal" ? prinFix : pay - int);
      }
      bal -= prin; totalInt += int;
      let extra = 0;
      if(prepay && k === prepay.month && bal > 1e-6){
        extra = Math.min(prepay.amount, bal); bal -= extra; prepaid = extra;
        if(bal > 1e-6 && k > g && prepay.mode === "shorten"){
          const left = method === "principal" ? bal/prinFix
            : i ? -Math.log(1 - bal*i/pay)/Math.log(1+i) : bal/pay;
          end = k + Math.ceil(left - 1e-9);
        } else recalc = true;
      }
      rows.push({k, rate:r, pay:int+prin, int, prin, extra, bal:Math.max(0, bal)});
    }
    const first = rows[g] || rows[0];
    return {n, g, m:n-g, rows, months:rows.length, totalInt, total:amount+totalInt, prepaid,
      gracePay: g ? rows[0].pay : 0, firstPay:first.pay, lastPay:rows[rows.length-1].pay};
  }
  // 總費用年百分率：撥款金額扣掉前期費用後，與每月還款（含每月費用）的內部報酬率 × 12
  function loanApr({amount, rows, upfront = 0, monthlyFee = 0}){
    const npv = x => rows.reduce((s, r, j) => s - (r.pay + r.extra + monthlyFee)/Math.pow(1+x, j+1), amount - upfront);
    let lo = -0.5/12, hi = 1;
    if(npv(lo) > 0) return 0;
    for(let t = 0; t < 200; t++){ const mid = (lo+hi)/2; if(npv(mid) > 0) hi = mid; else lo = mid; }
    return (lo+hi)/2*12*100;
  }
  // 依每月可負擔金額反推可貸額度（本息平均攤還、無寬限期）
  const loanCap = (monthly, rate, years) => { const i = rate/100/12, n = years*12; return i ? monthly*(1 - Math.pow(1+i, -n))/i : monthly*n; };

  // ---- 存款利息 ----
  // mode: "payout" 存本取息（每月領息、單利）、"compound" 整存整付（按月複利）、"monthly" 零存整付（每月存入、按月複利；timing "begin" 月初存入、"end" 月底存入）
  const DEP = {nhi:.0211, nhiMin:20000, saving:270000, withhold:.10, withholdMin:20000};
  function deposit({amount, rate, months, mode = "compound", timing = "begin"}){
    const i = rate/100/12; let interest, principal;
    if(mode === "payout"){ principal = amount; interest = Math.round(amount*i)*months; }
    else if(mode === "monthly"){ principal = amount*months; interest = i ? Math.round(amount*(timing === "end" ? 1 : 1+i)*(Math.pow(1+i, months) - 1)/i) - principal : 0; }
    else { principal = amount; interest = Math.round(amount*Math.pow(1+i, months) - amount); }
    const monthlyPay = mode === "payout" ? Math.round(amount*i) : 0;
    // 二代健保補充保費、扣繳以「單次給付」判斷：存本取息每月給付一次，其餘到期一次給付
    const single = mode === "payout" ? monthlyPay : interest;
    const nhi = single >= DEP.nhiMin ? Math.round(single*DEP.nhi) : 0;
    return {principal, interest, total:principal+interest, monthlyPay, single, nhi,
      nhiTotal: mode === "payout" ? nhi*months : nhi, overSaving: interest > DEP.saving};
  }

  // ---- 單位換算（台灣常用）----
  // 每個單位：[換成基準單位的倍數, 定義說明]；tw:true 為民間慣用、非法定度量衡單位
  const DOU = 2401000/1331; // 1 台升（日制升）＝ 2401/1331 公升
  const UNITS = {
    length:{label:"長度", base:"公分", u:{
      "公釐（mm）":[0.1, "0.1 公分"], "公分（cm）":[1, "基準"], "公尺（m）":[100, "100 公分"], "公里（km）":[100000, "1,000 公尺"],
      "台寸":[100/33, "1/10 台尺", true], "台尺":[1000/33, "10/33 公尺", true],
      "英吋（in）":[2.54, "2.54 公分"], "英尺（ft）":[30.48, "12 英吋＝30.48 公分"], "碼（yd）":[91.44, "3 英尺"], "英里（mi）":[160934.4, "1,609.344 公尺"]}},
    weight:{label:"重量", base:"公克", u:{
      "公克（g）":[1, "基準"], "公斤（kg）":[1000, "1,000 公克"], "公噸（t）":[1e6, "1,000 公斤"],
      "台斤":[600, "600 公克", true], "台兩":[37.5, "1/16 台斤＝37.5 公克", true], "台錢":[3.75, "1/10 台兩＝3.75 公克", true],
      "磅（lb）":[453.59237, "453.59237 公克"], "盎司（oz）":[28.349523125, "1/16 磅"]}},
    area:{label:"面積", base:"平方公尺", u:{
      "平方公尺（m²）":[1, "基準"], "坪":[400/121, "400/121 平方公尺", true], "甲":[2934*400/121, "2,934 坪", true], "分（土地）":[293.4*400/121, "1/10 甲", true],
      "公畝（a）":[100, "100 平方公尺"], "公頃（ha）":[10000, "10,000 平方公尺"], "英畝（acre）":[4046.8564224, "4,046.8564224 平方公尺"],
      "平方公分（cm²）":[1e-4, "1/10,000 平方公尺"], "平方英尺（ft²）":[0.09290304, "0.09290304 平方公尺"]}},
    volume:{label:"容量", base:"毫升", u:{
      "毫升（ml）":[1, "基準"], "cc":[1, "1 毫升"], "公升（L）":[1000, "1,000 毫升"], "立方公尺（m³）":[1e6, "1,000 公升"],
      "台升":[DOU, "2401/1331 公升", true], "台斗":[DOU*10, "10 台升", true],
      "美制加侖（gal）":[3785.411784, "3.785411784 公升"], "美制液量盎司（fl oz）":[29.5735295625, "1/128 美制加侖"],
      "杯（240 ml）":[240, "台灣食譜常用 240 毫升"], "大匙（湯匙）":[15, "15 毫升"], "小匙（茶匙）":[5, "5 毫升"]}},
    data:{label:"資料容量", base:"Byte", u:{
      "bit":[0.125, "1/8 Byte"], "Byte（B）":[1, "基準"],
      "KB":[1e3, "1,000 B（十進位）"], "MB":[1e6, "1,000 KB"], "GB":[1e9, "1,000 MB"], "TB":[1e12, "1,000 GB"], "PB":[1e15, "1,000 TB"],
      "KiB":[1024, "1,024 B（二進位）"], "MiB":[1024**2, "1,024 KiB"], "GiB":[1024**3, "1,024 MiB"], "TiB":[1024**4, "1,024 GiB"], "PiB":[1024**5, "1,024 TiB"]}},
    temp:{label:"溫度", base:"攝氏（°C）", temp:true, u:{
      "攝氏（°C）":[c => c, c => c, "基準"], "華氏（°F）":[f => (f - 32)*5/9, c => c*9/5 + 32, "°F ＝ °C × 9/5 ＋ 32"], "克氏（K）":[k => k - 273.15, c => c + 273.15, "K ＝ °C ＋ 273.15"]}},
  };
  const convertUnit = (cat, v, from, to) => {
    const U = UNITS[cat];
    if(U.temp) return U.u[to][1](U.u[from][0](v));
    return v*U.u[from][0]/U.u[to][0];
  };
  const cToF = c => c*9/5 + 32, fToC = f => (f - 32)*5/9;

  // ---- 民國／西元換算、年齡、生肖 ----
  // 春節（正月初一）與立春日期表，1900～2100 年，由 _src/build-lunar-table.mjs 產生（Meeus 天文算法，東八區；
  // 1929 年以前用北京地方平時），已抽年份對照香港天文台「公曆與農曆日期對照表」。不用 Intl 農曆：ICU 把 2027 春節算成 2/7。
  const LUNAR_Y0 = 1900, LUNAR_Y1 = 2100;
  const CNY = "ati8qe4nc1k9sg5od2lbui7qf3nc2k9rg5oe3lati6pf4nc1k8rg6od3masi7pf4nc0j9rg6pd2lash7qf4ncuj8rg6pe2kath7qf3mb1j8sh5od2kati7qf4mb1k8rg5nd2lati7pe3mb1k9rg5oc2lbti7pe3mc0j8rf5od2lath6pf3mc1j8rg5od3k9sh6pf4mb0j";   // 1/21 起第幾天（36 進位）
  const LICHUN = "334443444344433443344334433443344334433443344333433343334333433343334333433343334333333333333333333333333333333333333233323332333233323332333233323332233223322332233223322332233223322232223222322232223";   // 2/1 起第幾天（2/4 ＝ 3）
  const ZODIAC = "鼠牛虎兔龍蛇馬羊猴雞狗豬", STEM = "甲乙丙丁戊己庚辛壬癸", BRANCH = "子丑寅卯辰巳午未申酉戌亥";
  const mod = (a, n) => ((a % n) + n) % n;
  const inLunar = y => y >= LUNAR_Y0 && y <= LUNAR_Y1;
  const springFestival = y => inLunar(y) ? new Date(y, 0, 21 + parseInt(CNY[y - LUNAR_Y0], 36)) : null;
  const lichun = y => inLunar(y) ? new Date(y, 1, 1 + +LICHUN[y - LUNAR_Y0]) : null;
  const zodiac = y => ZODIAC[mod(y - 4, 12)];
  const ganzhi = y => STEM[mod(y - 4, 10)] + BRANCH[mod(y - 4, 12)];
  // 西元 → 民國：1912 年 = 民國 1 年；1911 年以前是「民國前 N 年」（沒有民國 0 年），roc 用負數表示
  const toRoc = y => y >= 1912 ? {roc: y - 1911, label: `民國 ${y - 1911} 年`} : {roc: y - 1912, label: `民國前 ${1912 - y} 年`};
  // 民國 → 西元：n ≥ 1 為民國 n 年，n ≤ −1 為民國前 |n| 年
  const fromRoc = n => n >= 1 ? n + 1911 : n + 1912;
  // 某天屬於哪個農曆年（以春節分界）、哪個節氣年（以立春分界）；表外年份回傳 null
  const lunarYearOf = d => { const y = d.getFullYear(), sf = springFestival(y); return sf ? (d < sf ? y - 1 : y) : null; };
  const lichunYearOf = d => { const y = d.getFullYear(), lc = lichun(y); return lc ? (d < lc ? y - 1 : y) : null; };
  function zodiacOf(d){
    const y = d.getFullYear(), ly = lunarYearOf(d), cy = lichunYearOf(d);
    if(ly === null) return null;
    const lc = lichun(y);
    return {lunarYear: ly, animal: zodiac(ly), gz: ganzhi(ly), spring: springFestival(y), lichun: lc,
            lichunYear: cy, lichunAnimal: zodiac(cy), onLichun: dayNum(d) === dayNum(lc)};
  }
  // 滿 k 歲那天：生日加 k 年；2/29 出生、平年沒有 2/29 時是 3/1（和 Excel DATEDIF 相同）
  const turnDay = (birth, k) => { const t = addMonths(birth, 12*k); if(t.getDate() !== birth.getDate()) t.setDate(t.getDate() + 1); return t; };
  // 年齡。full＝足歲（實歲、週歲）；nominal＝虛歲（出生算 1 歲，每過一次農曆春節加 1 歲）；simple＝國曆年相減 +1 的簡化虛歲
  function ageOf(birth, ref){
    if(ref < birth) return null;
    const r = dateDiff(birth, ref), ly = lunarYearOf(birth), lr = lunarYearOf(ref);
    const next = turnDay(birth, r.y + 1);
    return {full: r.y, m: r.m, d: r.d, days: r.abs, months: r.months,
            nominal: ly !== null && lr !== null ? lr - ly + 1 : null, simple: ref.getFullYear() - birth.getFullYear() + 1,
            birthday: r.y > 0 && dayNum(turnDay(birth, r.y)) === dayNum(ref), next, toNext: dayNum(next) - dayNum(ref)};
  }
  // 國小入學：當年 9 月 1 日以前（含）出生、滿 6 足歲，那年 9 月入學；學年度用民國年
  const schoolEntry = birth => { const late = birth.getMonth() > 8 || (birth.getMonth() === 8 && birth.getDate() > 1);
    const y = birth.getFullYear() + (late ? 7 : 6); return {year: y, schoolYear: y - 1911}; };
  // ---- 國曆 ⇄ 農曆 ----
  // 農曆月表 1900～2100 年，由 _src/build-lunar-table.mjs 產生（和上面的春節表同一套天文算法）。
  // 每年 4 字元（36 進位）＝ 大小月位元（第 i 個月 30 天則第 i 位為 1）× 16 ＋ 閏幾月（0 ＝ 無閏月）。
  // 1901～2100 年已和香港天文台「公曆與農曆日期對照表」逐日比對，全部一致（1906、1917、1922 三年依官方表修正，原因見產生程式）。
  const LMONTH = "204o0n4w1aa81yg50jw00xio1vfo0h400zv421pe0n4w2dsm0z800wj41tbp08gg0h4g102a17682lgn1a1s15jk2b4l0wo008kg1wlw0lkw1ac02oma1a1s15k60gc00wog1n510zvk0lkw1aqb0n0w1zcn0xf40gc00wqe0xqo0h402edw10sg0zo02bzm0xg01uxj0ggw0xqo1wh10i00174g2kkj16000xg80xgw0gv40xue0y8g0lk01aac1aa80jvk13sj0xio1vhj0h40102821ph0zs00z801ygk0wj41tbs08gg0h5c102e176816w02k4415jk2b4q0wo008kg0i1i0llc1ac02omd1a1s15k00wo30wog1tuw0alc0llc200l0n0w0ks01uwk0gc00wq81vhe0h402edz10sg0zo02bzp0xg00gcw0xqs0xu81wh50ie8174g2kkm160013rk1uxw0gv40xu81wki0lk01aae0mkw0jw013sl141c0gww0y8z102821pn0zs00z802b3q0wj40er40gxh0hxs102o2eci16w02k4715jk0wnk1tcl0ew00i1c176r1aq82omg1a1s15k00wo60wog0gv40llg0n680n0w1a2b0ks01uwn0gc00wq81vhh0h40100g21lw0zog2c0o0xg00gcw0xqu0xu80hwg10t0174g16002ic313s027zb0gv40xu81wkl0lk01aa8195w0kog13so0er40gxc0y92102o0n4w215g0zm80xbk1t4i0er4";
  const LMN = ["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
  const lunarMonthName = (m, leap) => (leap ? "閏" : "") + LMN[m - 1] + "月";
  const lunarDayName = d => d === 10 ? "初十" : d === 20 ? "二十" : d === 30 ? "三十" : ["初", "十", "廿"][Math.floor(d / 10)] + "一二三四五六七八九"[d % 10 - 1];
  // 某個農曆年（以正月初一所在的西元年表示）的每個月：{month, leap, len, start}；表外回傳 null
  function lunarMonths(y){
    if(!inLunar(y)) return null;
    const v = parseInt(LMONTH.substr((y - LUNAR_Y0) * 4, 4), 36), leap = v % 16, bits = Math.floor(v / 16), out = [];
    const sf = springFestival(y);
    let day = 0;
    for(let i = 0; i < (leap ? 13 : 12); i++){
      const len = (bits >> i) & 1 ? 30 : 29;
      out.push({month: leap && i >= leap ? i : i + 1, leap: leap > 0 && i === leap, len, start: new Date(sf.getFullYear(), sf.getMonth(), sf.getDate() + day)});
      day += len;
    }
    return out;
  }
  const leapMonthOf = y => { const ms = lunarMonths(y); const l = ms && ms.find(x => x.leap); return l ? l.month : 0; };
  // 國曆 → 農曆；範圍是 1900/1/31（1900 年正月初一）到 2100 年農曆年底，其餘回傳 null
  function toLunar(d){
    const ly = lunarYearOf(d), ms = ly === null ? null : lunarMonths(ly);
    if(!ms) return null;
    const n = dayNum(d);
    for(const m of ms){
      const s = dayNum(m.start);
      if(n < s + m.len){
        const day = n - s + 1;
        return {year: ly, month: m.month, leap: m.leap, day, len: m.len, gz: ganzhi(ly), animal: zodiac(ly),
                label: lunarMonthName(m.month, m.leap) + lunarDayName(day)};
      }
    }
    return null;
  }
  // 農曆 → 國曆。y 是農曆年（正月初一所在的西元年）；沒有這個月（例如不存在的閏月）或這個月沒有那一天（小月的三十）回傳 null
  function fromLunar(y, m, leap, day){
    const ms = lunarMonths(y), mo = ms && ms.find(x => x.month === m && x.leap === !!leap);
    if(!mo || day < 1 || day > mo.len) return null;
    return new Date(mo.start.getFullYear(), mo.start.getMonth(), mo.start.getDate() + day - 1);
  }

  // ---- 分帳（聚餐、旅遊）----
  // 把整數 total 依 weights 比例分成整數，總和剛好等於 total（最大餘數法；餘數一樣時排前面的人先多分 1 元）
  function allocInt(weights, total){
    const w = weights.map(x => Math.max(0, +x || 0)), W = w.reduce((s, x) => s + x, 0);
    total = Math.round(+total || 0);
    if(!W) return w.map(() => 0);
    const exact = w.map(x => total * x / W), out = exact.map(Math.floor);
    let left = total - out.reduce((s, x) => s + x, 0);
    exact.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
      .forEach(([, i]) => { if(left > 0){ out[i]++; left--; } });
    return out;
  }
  // 聚餐均分。total 消費金額、svc 服務費 %、discount 折抵金額、people 人數、free 免付人數（壽星）
  // round：exact＝剛好湊齊（有人多 1 元），或 1／10／50／100＝每人無條件進位到這個單位
  function splitEven({total, svc = 0, discount = 0, people, free = 0, round = "exact"}){
    const n = v => Math.max(0, +v || 0);
    const base = Math.round(n(total)), svcAmt = Math.round(base * n(svc) / 100);
    const grand = Math.max(0, base + svcAmt - Math.round(n(discount)));
    people = Math.floor(n(people)); free = Math.min(Math.floor(n(free)), Math.max(0, people - 1));
    const payers = people - free;
    if(payers < 1) return {error: "people"};
    const exact = grand / payers;
    if(round === "exact"){
      const lo = Math.floor(exact), hiCount = grand - lo * payers;
      return {base, svcAmt, grand, people, free, payers, exact, round, lo, hi: lo + 1, hiCount, each: hiCount ? lo + 1 : lo, collected: grand, extra: 0};
    }
    const step = [1, 10, 50, 100].includes(+round) ? +round : 1;
    const each = Math.ceil(exact / step - 1e-9) * step, collected = each * payers;
    return {base, svcAmt, grand, people, free, payers, exact, round: step, each, collected, extra: collected - grand};
  }
  // 各點各的：items [{name, amt}] 各自點的金額，shared 大家平分的共享菜，服務費、折抵依金額比例攤
  function splitItems({items = [], shared = 0, svc = 0, discount = 0}){
    const n = v => Math.max(0, +v || 0), k = items.length;
    if(!k) return {error: "people"};
    const sh = Math.round(n(shared)), shareEach = sh / k;
    const bases = items.map(x => Math.round(n(x.amt)) + shareEach);
    const base = Math.round(bases.reduce((s, x) => s + x, 0)), svcAmt = Math.round(base * n(svc) / 100);
    const grand = Math.max(0, base + svcAmt - Math.round(n(discount)));
    const pays = allocInt(base ? bases : items.map(() => 1), grand);
    return {base, shared: sh, svcAmt, grand, discount: Math.round(n(discount)),
      rows: items.map((x, i) => ({name: x.name, own: Math.round(n(x.amt)), shared: shareEach, pay: pays[i]}))};
  }
  // 旅遊多人代墊結算。members [{name, w}]（w＝份數，小孩可填 0.5）；
  // expenses [{amt, payer, among:[成員索引], rate}]（rate＝1 外幣折合台幣，台幣為 1）
  // 回傳每人已付、應付、差額（整數台幣，差額總和為 0）與轉帳清單（最多 人數−1 筆）
  function settle({members = [], expenses = []}){
    const m = members.length, paid = Array(m).fill(0), owed = Array(m).fill(0), bad = [];
    let total = 0;
    expenses.forEach((e, idx) => {
      const twd = Math.max(0, +e.amt || 0) * (e.rate === undefined ? 1 : Math.max(0, +e.rate || 0));
      const among = (e.among || []).filter(i => i >= 0 && i < m && (+members[i].w || 0) > 0);
      if(!twd) return;
      if(!among.length || !(e.payer >= 0 && e.payer < m)){ bad.push(idx); return; }
      total += twd; paid[e.payer] += twd;
      const W = among.reduce((s, i) => s + (+members[i].w), 0);
      among.forEach(i => { owed[i] += twd * (+members[i].w) / W; });
    });
    const T = Math.round(total), paidI = allocInt(paid, T), owedI = allocInt(owed, T);
    const net = paidI.map((p, i) => p - owedI[i]);
    // 欠最多的先付給被欠最多的人
    const cr = net.map((v, i) => [v, i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const db = net.map((v, i) => [-v, i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const transfers = [];
    for(let a = 0, b = 0; a < db.length && b < cr.length; ){
      const x = Math.min(db[a][0], cr[b][0]);
      transfers.push({from: db[a][1], to: cr[b][1], amt: x});
      db[a][0] -= x; cr[b][0] -= x;
      if(!db[a][0]) a++;
      if(!cr[b][0]) b++;
    }
    return {total: T, paid: paidI, owed: owedI, net, transfers, bad};
  }

  const api = {allocInt, splitEven, splitItems, settle, TAX115, INS116, INS115, INS, PAY116, SEV116, LOA, legalAge, laborOldAge, laborIns, netPay, yearEndBonus, severance, monthsBetween, PEN, pension, annuityFactor, penLife, taxOf, rateOf, incomeTax, annualLeave, calendarYearLeave, leaveDaysForYears, overtime, TW_HOL, workdays, addWorkdays, weekdayHolidays, key, addMonths, dateDiff, dateAdd, offReason, nextWorkday, inHolRange, loan, loanApr, loanCap, DEP, deposit, UNITS, convertUnit, cToF, fToC, LUNAR_Y0, LUNAR_Y1, springFestival, lichun, zodiac, ganzhi, toRoc, fromRoc, lunarYearOf, lichunYearOf, zodiacOf, turnDay, ageOf, schoolEntry, lunarMonths, leapMonthOf, toLunar, fromLunar, lunarMonthName, lunarDayName};
  if(typeof module !== "undefined") module.exports = api; else root.Calc = api;
})(this);
