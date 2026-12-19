# 產生「2027 行事曆下載」的檔案：A4 全年曆（PDF/PNG）、A4 橫式每月 12 頁（PDF）、手機桌布 12 張（PNG）、網頁預覽圖（WebP）。
# 執行（repo 根目錄）：PYTHONPATH=C:/Users/Administrator/tools/pylib python _src/build_calendar_2027.py
# 放假資料讀 assets/holiday.js（人事行政總處 116 年辦公日曆表）。全年放假天數、工作天數、連假段數、
# 請假建議的連休天數都由程式重算，和下面寫的數字不符就中止（資料改了要一起改）。
# 版面用 HTML 畫，再用 Chrome 無頭模式輸出：PDF 是向量文字（列印清楚、檔案小），PNG 用截圖。
import datetime as dt, io, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image

Y = 2027
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "downloads" / "calendar-2027"
PREV = ROOT / "assets" / "cal2027"
FONT_DIR = "C:/Users/Administrator/tools/fonts/"
CHROME = next((p for p in [r"C:\Program Files\Google\Chrome\Application\chrome.exe",
                           r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"] if os.path.exists(p)), None)

js = io.open(ROOT / "assets/holiday.js", encoding="utf-8").read()
HOL = {k: (n, t) for k, n, t in re.findall(r'"(\d{4}-\d\d-\d\d)":\["([^"]+)","([hm])"\]', js)}
D = dt.date.fromisoformat
iso = lambda d: d.isoformat()
DOW = "日一二三四五六"
wd = lambda d: DOW[(d.weekday() + 1) % 7]
md = lambda d: f"{d.month}/{d.day}（{wd(d)}）"
off = lambda d, lv=(): d.weekday() >= 5 or iso(d) in HOL or iso(d) in lv
EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

days = [dt.date(Y, 1, 1) + dt.timedelta(i) for i in range(365)]
OFF_DAYS = sum(off(d) for d in days)
WORK_DAYS = 365 - OFF_DAYS
assert OFF_DAYS == 121 and WORK_DAYS == 244, (OFF_DAYS, WORK_DAYS)

# 連假（3 天以上、含國定假日或補假的連續放假日），可跨到 2028/1/2
def blocks():
    out, d = [], dt.date(Y, 1, 1)
    end = dt.date(Y + 1, 1, 3)
    while d < end:
        if off(d):
            a = d
            while off(d + dt.timedelta(1)): d += dt.timedelta(1)
            if (d - a).days + 1 >= 3 and any(iso(a + dt.timedelta(i)) in HOL for i in range((d - a).days + 1)) and a.year == Y:
                out.append((a, d))
        d += dt.timedelta(1)
    return out
BLOCK_NAME = {"2027-01-01": "元旦", "2027-02-04": "春節", "2027-02-27": "228 和平紀念日", "2027-04-03": "兒童節＋清明節",
              "2027-04-30": "勞動節", "2027-10-09": "國慶日", "2027-10-23": "臺灣光復節", "2027-12-24": "行憲紀念日",
              "2027-12-31": "2028 元旦"}
BLOCKS = blocks()
assert [iso(a) for a, _ in BLOCKS] == list(BLOCK_NAME), [iso(a) for a, _ in BLOCKS]
assert len(BLOCKS) == 9
SINGLES = [(D(k), n) for k, (n, t) in sorted(HOL.items()) if k.startswith(str(Y)) and t == "h"
           and not any(a <= D(k) <= b for a, b in BLOCKS) and D(k).weekday() < 5]
assert [n for _, n in SINGLES] == ["端午節", "中秋節", "教師節"], SINGLES

# 每月請假建議（和各篇連假文章、/2027/qingjia/ 的方案一致）：(月份們, 名稱, 請假日, 連休天數)
PLANS = [
    ((2,), "春節", ["2027-02-11", "2027-02-12"], 11),
    ((1, 2), "寒假接春節", ["2027-02-01", "2027-02-02", "2027-02-03"], 12),
    ((2, 3), "228", ["2027-03-02", "2027-03-03", "2027-03-04", "2027-03-05"], 9),
    ((4,), "兒童節＋清明", ["2027-04-07", "2027-04-08", "2027-04-09"], 9),
    ((4, 5), "勞動節", ["2027-04-26", "2027-04-27", "2027-04-28", "2027-04-29"], 9),
    ((6,), "端午節", ["2027-06-07", "2027-06-08", "2027-06-10", "2027-06-11"], 9),
    ((9,), "中秋節", ["2027-09-13", "2027-09-14", "2027-09-16", "2027-09-17"], 9),
    ((9,), "教師節", ["2027-09-27"], 4),
    ((10,), "國慶日", ["2027-10-12", "2027-10-13", "2027-10-14", "2027-10-15"], 9),
    ((10,), "光復節", ["2027-10-26", "2027-10-27", "2027-10-28", "2027-10-29"], 9),
    ((12,), "年底聖誕跨年", ["2027-12-27", "2027-12-28", "2027-12-29", "2027-12-30"], 10),
]
def span(leave):
    lv = set(leave); a = D(min(leave)); b = D(max(leave))
    while off(a - dt.timedelta(1), lv): a -= dt.timedelta(1)
    while off(b + dt.timedelta(1), lv): b += dt.timedelta(1)
    # 中間不能有上班日
    assert all(off(a + dt.timedelta(i), lv) for i in range((b - a).days + 1)), leave
    return a, b
for _, name, lv, n in PLANS:
    a, b = span(lv)
    assert (b - a).days + 1 == n, (name, (b - a).days + 1, n)

def short_date(d):
    return f"{d.year}/{d.month}/{d.day}" if d.year != Y else f"{d.month}/{d.day}"

def leave_text(lv):
    ds = [D(x) for x in lv]
    runs, cur = [], [ds[0]]
    for x in ds[1:]:
        if (x - cur[-1]).days == 1: cur.append(x)
        else: runs.append(cur); cur = [x]
    runs.append(cur)
    return "、".join(f"{r[0].month}/{r[0].day}" if len(r) == 1 else f"{r[0].month}/{r[0].day}～{r[-1].month}/{r[-1].day}" for r in runs)

def month_weeks(m):
    first = dt.date(Y, m, 1)
    nxt = dt.date(Y + (m == 12), m % 12 + 1, 1)
    lead = (first.weekday() + 1) % 7
    cells = [None] * lead + [first + dt.timedelta(i) for i in range((nxt - first).days)]
    cells += [None] * (-len(cells) % 7)
    return [cells[i:i + 7] for i in range(0, len(cells), 7)]

def cls(d):
    h = HOL.get(iso(d))
    if h: return "hol" if h[1] == "h" else "mk"
    return "we" if d.weekday() >= 5 else ""

def month_holidays(m):
    return [(D(k), n, t) for k, (n, t) in sorted(HOL.items()) if k.startswith(f"{Y}-{m:02d}")]

def month_workdays(m):
    return sum(1 for d in days if d.month == m and not off(d))
assert sum(month_workdays(m) for m in range(1, 13)) == WORK_DAYS
assert min(range(1, 13), key=month_workdays) == 2   # 下載頁 FAQ 寫「最少的是 2 月」

# ---------- 版型 ----------
CSS = """
@font-face{font-family:NTC;src:url("FONT/NotoSansTC-Medium.otf");font-weight:500}
@font-face{font-family:NTC;src:url("FONT/NotoSansTC-Bold.otf");font-weight:700}
@font-face{font-family:NTC;src:url("FONT/NotoSansTC-Black.otf");font-weight:900}
:root{--brand:#176B50;--brand-soft:#E7F4ED;--ink:#202B26;--muted:#5F6E66;--rule:#D5E0DA;--red:#C8102E;--red-soft:#FDE8EA;--mk:#D97745}
*{box-sizing:border-box;margin:0;padding:0}
html,body{font-family:NTC,sans-serif;font-weight:500;color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
.hol{color:var(--red);background:var(--red-soft);font-weight:900}
.mk{color:var(--red);background:var(--red-soft);font-weight:900;outline:1.5px dashed var(--mk);outline-offset:-1.5px}
.we{color:var(--red)}
.legend{display:flex;gap:14px;align-items:center;color:var(--muted)}
.legend i{display:inline-block;width:1.1em;height:1.1em;border-radius:3px;vertical-align:-.18em;margin-right:4px}
"""
CSS = CSS.replace("FONT/", "file:///" + FONT_DIR)

FOOT = "資料來源：行政院人事行政總處「中華民國 116 年政府行政機關辦公日曆表」。民間企業的補假日期依勞雇協商與公司公告。"

def legend():
    return ('<div class="legend"><span><i class="hol"></i>國定假日</span>'
            '<span><i class="mk"></i>補假</span><span><i style="border:1px solid var(--rule)"></i><b class="we">紅字</b>週末</span></div>')

YEAR_CSS = """
@page{size:A4 portrait;margin:0}
.page{width:210mm;height:297mm;padding:10mm 11mm 8mm;display:flex;flex-direction:column;gap:3.6mm;overflow:hidden}
.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.2mm solid var(--brand);padding-bottom:3mm}
.top h1{font-size:16mm;line-height:.9;font-weight:900;letter-spacing:-.5mm}
.top h1 small{font-size:8.5mm;margin-left:2.5mm;letter-spacing:0}
.top .sub{font-size:3.7mm;color:var(--muted);margin-top:2.2mm}
.top .site{text-align:right;font-size:3.4mm;color:var(--brand);font-weight:700;line-height:1.5}
.top .site b{display:block;font-size:5mm;font-weight:900}
.months{display:grid;grid-template-columns:repeat(3,1fr);gap:2.6mm 6mm}
.mini h2{font-size:4.2mm;font-weight:900;color:var(--brand);margin-bottom:1mm;display:flex;justify-content:space-between;align-items:baseline}
.mini h2 small{font-size:2.6mm;color:var(--muted);font-weight:700;letter-spacing:.3mm}
.mini table{width:100%;border-collapse:separate;border-spacing:.5mm;table-layout:fixed}
.mini th{font-size:2.6mm;color:var(--muted);font-weight:700;padding:.4mm 0}
.mini th:first-child,.mini th:last-child{color:var(--red)}
.mini td{font-size:3.1mm;text-align:center;height:4.5mm;border-radius:1mm;font-variant-numeric:tabular-nums}
.bottom{display:grid;grid-template-columns:1.35fr 1fr;gap:6mm;font-size:3.1mm;border-top:.3mm solid var(--rule);padding-top:3mm;flex:1}
.bottom h3{font-size:3.6mm;font-weight:900;color:var(--brand);margin-bottom:1.2mm}
.bottom ol{list-style:none;display:grid;gap:.4mm}
.bottom li{display:grid;grid-template-columns:25mm 1fr 9mm;gap:1mm}
.bottom li b{font-weight:700}
.bottom li span{color:var(--muted);text-align:right}
.bottom li em{font-style:normal;white-space:nowrap}
.bottom .kpi{display:flex;gap:3mm;margin-bottom:2.5mm}
.bottom .kpi div{flex:1;background:var(--brand-soft);border-radius:1.5mm;padding:1.6mm 2mm;color:var(--muted);font-size:2.6mm}
.bottom .kpi b{display:block;font-size:5.2mm;color:var(--brand);font-weight:900;line-height:1.15}
.legend{font-size:2.8mm;margin-top:2mm}
.foot{font-size:2.5mm;color:var(--muted);display:flex;justify-content:space-between;gap:4mm}
.foot span:last-child{white-space:nowrap}
"""

def mini(m):
    rows = "".join("<tr>" + "".join(f'<td class="{cls(d)}">{d.day}</td>' if d else "<td></td>" for d in w) + "</tr>" for w in month_weeks(m))
    rows += "<tr><td></td></tr>" * (6 - len(month_weeks(m)))
    return (f'<div class="mini"><h2>{m} 月<small>{EN[m-1].upper()}</small></h2><table><tr>'
            + "".join(f"<th>{c}</th>" for c in DOW) + f"</tr>{rows}</table></div>")

def year_html():
    blk = "".join(f"<li><b>{BLOCK_NAME[iso(a)]}</b><em>{short_date(a)}（{wd(a)}）～{short_date(b)}（{wd(b)}）</em><span>{(b-a).days+1} 天</span></li>" for a, b in BLOCKS)
    sg = "".join(f"<li><b>{n}</b><em>{md(d)}</em><span>單日</span></li>" for d, n in SINGLES)
    return f"""<!doctype html><meta charset="utf-8"><style>{CSS}{YEAR_CSS}</style>
<div class="page">
 <div class="top"><div><h1>{Y}<small>行事曆</small></h1><div class="sub">民國 116 年　依人事行政總處辦公日曆表標示放假日</div></div>
  <div class="site"><b>放假日曆</b>fangjiatw.com</div></div>
 <div class="months">{''.join(mini(m) for m in range(1, 13))}</div>
 <div class="bottom">
  <div><h3>9 個連假</h3><ol>{blk}</ol></div>
  <div><div class="kpi"><div><b>{OFF_DAYS} 天</b>全年放假日</div><div><b>{WORK_DAYS} 天</b>工作天</div><div><b>0 天</b>補班</div></div>
   <h3>沒有連假的節日</h3><ol>{sg}</ol>{legend()}</div>
 </div>
 <div class="foot"><span>{FOOT}</span><span>免費下載：fangjiatw.com/2027/calendar/</span></div>
</div>"""

MONTH_CSS = """
@page{size:A4 landscape;margin:0}
.page{width:297mm;height:210mm;padding:10mm 11mm 8mm;display:grid;grid-template-columns:1fr 66mm;grid-template-rows:auto 1fr auto;gap:4mm 7mm;page-break-after:always;overflow:hidden}
.top{grid-column:1/3;display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1.8mm solid var(--brand);padding-bottom:2.5mm}
.top h1{font-size:15mm;font-weight:900;line-height:.95}
.top h1 small{font-size:5mm;color:var(--muted);font-weight:700;margin-left:3mm;letter-spacing:.4mm}
.top h1 .yr{font-size:6.5mm;color:var(--brand);margin-right:2mm}
.top .site{text-align:right;font-size:3.2mm;color:var(--brand);font-weight:700;line-height:1.45}
.top .site b{display:block;font-size:4.6mm;font-weight:900}
table.cal{width:100%;height:100%;border-collapse:collapse;table-layout:fixed}
.cal th{font-size:3.6mm;color:var(--muted);font-weight:700;height:7mm;border-bottom:.4mm solid var(--ink)}
.cal th:first-child,.cal th:last-child{color:var(--red)}
.cal td{border:.3mm solid var(--rule);vertical-align:top;padding:1.4mm 1.8mm;position:relative}
.cal td.mk{outline:.5mm dashed var(--mk);outline-offset:-1.2mm}
.cal .n{font-size:6.2mm;font-weight:900;line-height:1;font-variant-numeric:tabular-nums}
.cal td:not(.hol):not(.mk):not(.we) .n{color:var(--ink)}
.cal .nm{position:absolute;left:1.8mm;right:1.6mm;bottom:1.4mm;font-size:2.9mm;line-height:1.25;font-weight:700}
.side{display:flex;flex-direction:column;gap:4mm;font-size:3.1mm;min-height:0}
.side h3{font-size:3.6mm;font-weight:900;color:var(--brand);margin-bottom:1.3mm}
.side ol{list-style:none;display:grid;gap:1mm}
.side li b{font-weight:700}
.side .none{color:var(--muted)}
.side .tip li{background:var(--brand-soft);border-radius:1.5mm;padding:1.6mm 2.2mm;line-height:1.45}
.side .tip li span{color:var(--muted);font-size:2.7mm;display:block}
.side .wd{display:flex;align-items:baseline;gap:2mm;color:var(--muted)}
.side .wd b{font-size:7mm;color:var(--brand);font-weight:900}
.memo{flex:1;background:repeating-linear-gradient(transparent 0 7.2mm,var(--rule) 7.2mm 7.5mm);border-top:.3mm solid var(--rule);min-height:20mm}
.foot{grid-column:1/3;font-size:2.5mm;color:var(--muted);display:flex;justify-content:space-between;gap:4mm;align-items:center}
.legend{font-size:2.7mm}
"""

def month_page(m):
    weeks = month_weeks(m)
    body = ""
    for w in weeks:
        body += "<tr>"
        for d in w:
            if not d: body += "<td></td>"; continue
            h = HOL.get(iso(d))
            nm = f'<span class="nm">{h[0]}</span>' if h else ""
            body += f'<td class="{cls(d)}"><span class="n">{d.day}</span>{nm}</td>'
        body += "</tr>"
    hs = month_holidays(m)
    hl = "".join(f"<li><b>{md(d)}</b>　{n}</li>" for d, n, t in hs) or '<li class="none">本月沒有國定假日</li>'
    bl = [(a, b) for a, b in BLOCKS if a.month == m or b.month == m and b.year == Y]
    bt = "".join(f"<li><b>{BLOCK_NAME[iso(a)]}</b>　{short_date(a)}～{short_date(b)}　{(b-a).days+1} 天</li>" for a, b in bl) or '<li class="none">本月沒有連假</li>'
    tips = ""
    for ms, name, lv, n in PLANS:
        if m in ms:
            a, b = span(lv)
            tips += f"<li><b>{name}：請 {len(lv)} 休 {n}</b><span>請 {leave_text(lv)}，{short_date(a)}～{short_date(b)} 連休</span></li>"
    tip_block = f'<div class="tip"><h3>請假建議</h3><ol>{tips}</ol></div>' if tips else ""
    return f"""<div class="page">
 <div class="top"><h1><span class="yr">{Y}</span>{m} 月<small>{EN[m-1].upper()}</small></h1><div class="site"><b>放假日曆</b>fangjiatw.com</div></div>
 <table class="cal"><tr>{''.join(f'<th>{c}</th>' for c in DOW)}</tr>{body}</table>
 <div class="side">
  <div><h3>本月放假</h3><ol>{hl}</ol></div>
  <div><h3>連假</h3><ol>{bt}</ol></div>
  {tip_block}
  <div class="wd">工作天<b>{month_workdays(m)}</b>天（週一到週五上班）</div>
  <div class="memo"></div>
 </div>
 <div class="foot"><span>{FOOT}請假建議以週休二日計算。</span>{legend()}</div>
</div>"""

def months_html():
    return f'<!doctype html><meta charset="utf-8"><style>{CSS}{MONTH_CSS}</style>' + "".join(month_page(m) for m in range(1, 13))

WALL_CSS = """
html,body{width:1080px;height:2340px;overflow:hidden}
.w{width:1080px;height:2340px;background:linear-gradient(180deg,#F4F9F6 0%,#E4F1EA 100%);padding:820px 72px 0;position:relative}
.card{background:#fff;border-radius:44px;padding:56px 48px 44px;box-shadow:0 20px 60px rgba(23,107,80,.12)}
.hd{display:flex;align-items:baseline;gap:18px;margin-bottom:30px}
.hd b{font-size:132px;font-weight:900;line-height:.9;color:var(--ink)}
.hd span{font-size:40px;font-weight:700;color:var(--muted);letter-spacing:4px}
.hd em{font-style:normal;margin-left:auto;font-size:40px;font-weight:900;color:var(--brand)}
table{width:100%;border-collapse:separate;border-spacing:8px;table-layout:fixed}
th{font-size:30px;color:var(--muted);font-weight:700;padding-bottom:6px}
th:first-child,th:last-child{color:var(--red)}
td{height:104px;text-align:center;font-size:46px;font-weight:700;border-radius:24px;font-variant-numeric:tabular-nums}
td.hol,td.mk{font-weight:900}
td.mk{outline:3px dashed var(--mk);outline-offset:-3px}
ol{list-style:none;margin-top:22px;border-top:2px solid var(--rule);padding-top:20px;display:grid;gap:10px;font-size:32px}
ol li{display:grid;grid-template-columns:1fr auto;gap:16px}
ol b{color:var(--red);font-weight:900}
ol span{color:var(--muted)}
ol .none{color:var(--muted);display:block}
.brand{margin-top:26px;text-align:right;font-size:26px;color:var(--brand);font-weight:700}
"""

def wall_html(m):
    rows = "".join("<tr>" + "".join(f'<td class="{cls(d)}">{d.day}</td>' if d else "<td></td>" for d in w) + "</tr>" for w in month_weeks(m))
    li = "".join(f"<li><div><b>{short_date(a)}～{short_date(b)}</b>　{BLOCK_NAME[iso(a)]}</div><span>連假 {(b-a).days+1} 天</span></li>"
                 for a, b in BLOCKS if a.month == m or (b.month == m and b.year == Y))
    li += "".join(f"<li><div><b>{md(d)}</b>　{n}</div><span>單日</span></li>" for d, n in SINGLES if d.month == m)
    li = li or '<li class="none">本月沒有國定假日</li>'
    return f"""<!doctype html><meta charset="utf-8"><style>{CSS}{WALL_CSS}</style>
<div class="w"><div class="card"><div class="hd"><b>{m}月</b><span>{EN[m-1].upper()}</span><em>{Y}</em></div>
<table><tr>{''.join(f'<th>{c}</th>' for c in DOW)}</tr>{rows}</table><ol>{li}</ol>
<div class="brand">放假日曆 fangjiatw.com</div></div></div>"""

# ---------- 輸出 ----------
def chrome(args, url, tmp):
    assert CHROME, "找不到 Chrome 或 Edge"
    prof = os.path.join(tmp, "profile")
    cmd = [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
           f"--user-data-dir={prof}", "--allow-file-access-from-files", "--virtual-time-budget=3000", *args, url]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if r.returncode: sys.exit(f"Chrome 失敗：{r.stderr[-800:]}")

def main():
    OUT.mkdir(parents=True, exist_ok=True); PREV.mkdir(parents=True, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="cal2027-")
    try:
        def page(name, html):
            p = Path(tmp) / name; p.write_text(html, encoding="utf-8"); return p.as_uri()
        y = page("year.html", year_html())
        chrome(["--no-pdf-header-footer", f"--print-to-pdf={OUT / 'fangjiatw-2027-calendar-year.pdf'}"], y, tmp)
        chrome([f"--screenshot={OUT / 'fangjiatw-2027-calendar-year.png'}", "--window-size=794,1123", "--force-device-scale-factor=2.5"], y, tmp)
        mo = page("months.html", months_html())
        chrome(["--no-pdf-header-footer", f"--print-to-pdf={OUT / 'fangjiatw-2027-calendar-monthly.pdf'}"], mo, tmp)
        # 單月 A4 預覽圖只給網頁用（每月 PDF 的第 2 頁）
        one = page("month02.html", f'<!doctype html><meta charset="utf-8"><style>{CSS}{MONTH_CSS}</style>' + month_page(2))
        shot = Path(tmp) / "month02.png"
        chrome([f"--screenshot={shot}", "--window-size=1123,794", "--force-device-scale-factor=1.6"], one, tmp)
        Image.open(shot).convert("RGB").resize((900, 636), Image.LANCZOS).save(PREV / "month-02.webp", quality=85)
        for m in range(1, 13):
            w = page(f"wall{m:02d}.html", wall_html(m))
            png = OUT / f"fangjiatw-2027-wallpaper-{m:02d}.png"
            chrome([f"--screenshot={png}", "--window-size=1080,2340", "--force-device-scale-factor=1"], w, tmp)
            im = Image.open(png); assert im.size == (1080, 2340), (png, im.size)
            im.convert("RGB").resize((360, 780), Image.LANCZOS).save(PREV / f"wall-{m:02d}.webp", quality=82)
        im = Image.open(OUT / "fangjiatw-2027-calendar-year.png")
        assert abs(im.size[0] - 1985) <= 2, im.size
        im.convert("RGB").resize((900, round(900 * im.size[1] / im.size[0])), Image.LANCZOS).save(PREV / "year.webp", quality=85)
        # 每月 PDF 頁數檢查
        pdf = (OUT / "fangjiatw-2027-calendar-monthly.pdf").read_bytes()
        pages = len(re.findall(rb"/Type\s*/Page[^s]", pdf))
        assert pages == 12, f"每月 PDF 應為 12 頁，實際 {pages}"
        ypdf = (OUT / "fangjiatw-2027-calendar-year.pdf").read_bytes()
        assert len(re.findall(rb"/Type\s*/Page[^s]", ypdf)) == 1, "全年 PDF 應為 1 頁"
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    for f in sorted(OUT.iterdir()):
        print(f"{f.name:45s} {f.stat().st_size/1024:8.0f} KB")
    write_page()
    print(f"全年放假 {OFF_DAYS} 天、工作天 {WORK_DAYS} 天、連假 {len(BLOCKS)} 段；預覽圖在 {PREV.relative_to(ROOT)}")

# ---------- 下載頁 /2027/calendar/ ----------
URL = "https://fangjiatw.com/2027/calendar/"
PUBLISHED, UPDATED = "2026-12-18", "2026-12-18"
TITLE = "2027 行事曆下載：A4 可列印 PDF、每月月曆與手機桌布"
DESC = "免費下載 2027 行事曆：A4 全年一頁、每月一頁可寫備忘的月曆 PDF，以及 12 張手機桌布。國定假日、補假依人事行政總處 116 年辦公日曆表標示，全年放假 121 天、沒有補班。"
FAQ = [
    ("2027 行事曆哪裡可以免費下載列印？",
     "這頁提供 3 種免費檔案：A4 直式全年一頁（PDF、PNG）、A4 橫式每月一頁共 12 頁（PDF），以及 12 張手機桌布（PNG）。國定假日和補假都依人事行政總處 116 年辦公日曆表標示，下載後直接用 A4 紙列印即可。"),
    ("2027 年放假幾天？有補班嗎？",
     f"依人事行政總處 116 年政府行政機關辦公日曆表，2027 年政府機關全年放假 {OFF_DAYS} 天（含週末），有 9 個 3 天以上的連假，全年沒有補班日。"),
    ("2027 年有幾個工作天？",
     f"以週一到週五上班計算，2027 年有 {WORK_DAYS} 個工作天（365 天扣掉 {OFF_DAYS} 天放假日）。工作天最少的是 2 月（{month_workdays(2)} 天），最多的是 "
     + "、".join(str(m) for m in range(1, 13) if month_workdays(m) == max(map(month_workdays, range(1, 13))))
     + f" 月（各 {max(map(month_workdays, range(1, 13)))} 天）。"),
    ("民間公司一定照這份行事曆放假嗎？",
     "不一定。辦公日曆表只適用政府機關。國定假日當天勞工都應放假；國定假日遇到勞工原本的例假或休息日時，雇主應另外補假，但補假日期可以勞雇協商，不一定和政府同一天，請以公司公告為準。"),
    ("下載的行事曆可以拿去公司或學校張貼嗎？",
     "可以。個人、家庭、公司或學校內部列印張貼都可以免費使用，請保留檔案下方的來源標示；請不要修改後轉售，或重新上傳成自己的下載檔。"),
]

def kb(name):
    return f"{(OUT / name).stat().st_size / 1024:.0f} KB"

def page_html():
    head = io.open(ROOT / "_src/header.html", encoding="utf-8").read().strip()
    fonts = io.open(ROOT / "_src/font-links.html", encoding="utf-8").read().strip()
    esc = lambda s: s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")
    import json
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "Article", "headline": TITLE, "description": DESC, "datePublished": PUBLISHED, "dateModified": UPDATED,
         "inLanguage": "zh-Hant-TW", "mainEntityOfPage": URL, "image": "https://fangjiatw.com/assets/cal2027/year.webp",
         "author": {"@type": "Organization", "name": "放假日曆", "url": "https://fangjiatw.com/"},
         "publisher": {"@type": "Organization", "name": "放假日曆", "url": "https://fangjiatw.com/"}},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "放假日曆", "item": "https://fangjiatw.com/"},
            {"@type": "ListItem", "position": 2, "name": "2027 行事曆下載", "item": URL}]},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FAQ]},
    ]}
    rows = ""
    for k, (n, t) in sorted(HOL.items()):
        if not k.startswith(str(Y)): continue
        d = D(k)
        rows += f'<tr><td>{d.month}/{d.day}</td><td>{wd(d)}</td><td>{n}</td><td>{"國定假日" if t == "h" else "補假"}</td></tr>'
    blk = "".join(f"<tr><td>{BLOCK_NAME[iso(a)]}</td><td>{short_date(a)}（{wd(a)}）～{short_date(b)}（{wd(b)}）</td><td>{(b-a).days+1} 天</td></tr>" for a, b in BLOCKS)
    wdr = "".join(f'<tr><td><a href="/2027/workdays/{m:02d}/">{m} 月</a></td><td>{month_workdays(m)} 天</td>'
                  f'<td>{"、".join(n for _, n, _t in month_holidays(m)) or "—"}</td></tr>' for m in range(1, 13))
    walls = "".join(f'<a href="/downloads/calendar-2027/fangjiatw-2027-wallpaper-{m:02d}.png" download>'
                    f'<img src="/assets/cal2027/wall-{m:02d}.webp" width="360" height="780" loading="lazy" alt="2027 年 {m} 月手機桌布預覽">{m} 月</a>'
                    for m in range(1, 13))
    faq = "\n".join(f"    <details><summary>{q}</summary><p>{a}</p></details>" for q, a in FAQ)
    upd = f'{PUBLISHED[:4]} 年 {int(PUBLISHED[5:7])} 月 {int(PUBLISHED[8:])} 日'
    return f"""<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="google-adsense-account" content="ca-pub-1876699539464325">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{TITLE}｜放假日曆</title>
<meta name="description" content="{esc(DESC)}">
<link rel="canonical" href="{URL}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="article">
<meta property="og:title" content="{TITLE}">
<meta property="og:description" content="{esc(DESC)}">
<meta property="og:url" content="{URL}">
{fonts}
<link rel="stylesheet" href="/assets/site.css?v=11">
<link rel="stylesheet" href="/assets/post.css?v=1">
<style>
.dl{{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));margin:14px 0}}
.dl-card{{border:1px solid var(--rule);border-radius:12px;background:var(--sheet);padding:16px;display:flex;flex-direction:column;gap:10px;min-width:0}}
.dl-card h3{{margin:0}}
.dl-card p{{margin:0;color:var(--muted);font-size:.92rem}}
.dl-card img{{width:100%;height:auto;border:1px solid var(--rule);border-radius:6px;background:#fff;display:block}}
.dl-btns{{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto}}
.btn-dl{{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 16px;border-radius:10px;background:var(--brand);color:var(--on-brand);font-weight:700;text-decoration:none}}
.btn-dl small{{font-weight:500;opacity:.85}}
.btn-dl.alt{{background:var(--brand-soft);color:var(--brand)}}
.walls{{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:12px;margin:12px 0}}
.walls a{{display:block;text-align:center;font-size:.88rem;color:var(--muted);text-decoration:none}}
.walls img{{width:100%;height:auto;border-radius:10px;border:1px solid var(--rule);display:block;margin-bottom:4px}}
</style>
<script type="application/ld+json">
{json.dumps(ld, ensure_ascii=False, indent=1)}
</script>
</head>
<body>
{head}

<main class="article post post-holiday">
  <div>
    <div class="crumb"><a href="/">放假日曆</a> › 2027 行事曆下載</div>
    <h1>2027 行事曆下載：<br>A4 可列印 PDF、每月月曆與手機桌布</h1>
    <div class="meta">發布日期：{upd} · 最後更新：{upd} · 資料來源：人事行政總處</div>
  </div>

  <div class="answer">
    2027 年行事曆免費下載：<b>A4 全年一頁</b>、<b>A4 每月一頁（12 頁，可寫備忘）</b>和 <b>12 張手機桌布</b>。國定假日與補假依人事行政總處 116 年辦公日曆表標示，2027 年政府機關全年放假 <b>{OFF_DAYS} 天</b>、<b>9 個連假</b>、<b>沒有補班</b>。
  </div>

  <section>
    <h2>選一份你要的 2027 行事曆</h2>
    <p>貼在冰箱或辦公桌，選全年一頁；想在每天的格子裡寫行程，選每月月曆；想隨手看今天是不是連假，把桌布設成手機鎖定畫面。</p>
    <div class="dl">
      <div class="dl-card">
        <h3>全年一頁（A4 直式）</h3>
        <img src="/assets/cal2027/year.webp" width="900" height="1273" alt="2027 全年行事曆 A4 直式預覽：12 個月份，國定假日以紅底標示、補假以橘色虛線框標示，下方列出 9 個連假與端午、中秋、教師節">
        <p>12 個月一次看完，下方列出 9 個連假和 3 個單日節日。</p>
        <div class="dl-btns">
          <a class="btn-dl" href="/downloads/calendar-2027/fangjiatw-2027-calendar-year.pdf" download>下載 PDF <small>{kb('fangjiatw-2027-calendar-year.pdf')}</small></a>
          <a class="btn-dl alt" href="/downloads/calendar-2027/fangjiatw-2027-calendar-year.png" download>下載 PNG 圖檔 <small>{kb('fangjiatw-2027-calendar-year.png')}</small></a>
        </div>
      </div>
      <div class="dl-card">
        <h3>每月一頁（A4 橫式，共 12 頁）</h3>
        <img src="/assets/cal2027/month-02.webp" width="900" height="636" loading="lazy" alt="2027 年 2 月月曆 A4 橫式預覽：大格子標出小年夜到春節補假，右側列出本月放假、連假、請假建議、工作天數與備忘欄">
        <p>格子大、可以寫行程。右側附本月放假、連假、請假建議、工作天數和備忘欄。</p>
        <div class="dl-btns">
          <a class="btn-dl" href="/downloads/calendar-2027/fangjiatw-2027-calendar-monthly.pdf" download>下載 PDF（12 頁）<small>{kb('fangjiatw-2027-calendar-monthly.pdf')}</small></a>
        </div>
      </div>
    </div>
    <h3>手機桌布（1080 × 2340，12 個月）</h3>
    <p>點月份直接下載。行事曆放在畫面中下方，上半部留給鎖定畫面的時鐘。</p>
    <div class="walls">{walls}</div>
    <p class="note">所有檔案都依人事行政總處公告的政府機關放假日標示。<b>民間企業的補假日期可能和政府不同</b>，請以公司公告為準。</p>
  </section>

  <section>
    <h2>怎麼印比較清楚？</h2>
    <ul>
      <li><b>紙張選 A4</b>，縮放選「實際大小」或「符合頁面大小」，四邊都有預留白邊，一般家用印表機不容易切到字。</li>
      <li><b>全年曆用直式、每月月曆用橫式</b>。PDF 已經設定好方向，直接列印即可。</li>
      <li><b>想省墨水可以印黑白</b>：國定假日有淺色底、補假有虛線框，黑白列印還是分得出來。</li>
      <li><b>每月月曆雙面列印</b>時選「短邊翻頁」，裝訂在上方翻起來比較順。</li>
      <li><b>設成手機桌布</b>：iPhone 打開照片 → 分享 → 「用作背景圖片」；Android 打開相簿 → 選單 → 「設為桌布」（各品牌名稱略有不同）。</li>
    </ul>
  </section>

  <section>
    <h2>2027 年 9 個連假一覽</h2>
    <div class="tbl"><table>
      <thead><tr><th>連假</th><th>日期</th><th>天數</th></tr></thead>
      <tbody>{blk}</tbody>
    </table></div>
    <p>端午節 6/9（三）、中秋節 9/15（三）、教師節 9/28（二）落在平日，沒有連假。教師節請 9/27（一）1 天，就能從 9/25 連休 4 天。每個連假最划算的請法，可以看 <a href="/2027/qingjia/">2027 請假攻略</a>。</p>
  </section>

  <section>
    <h2>2027 國定假日與補假日期</h2>
    <div class="tbl"><table>
      <thead><tr><th>日期</th><th>星期</th><th>名稱</th><th>類型</th></tr></thead>
      <tbody>{rows}</tbody>
    </table></div>
    <p class="note">12/31（五）放假，是因為 2028 年元旦落在星期六而提前一天補假，不需要另外補班。</p>
  </section>

  <section>
    <h2>行事曆上的放假日，適用哪些人？</h2>
    <div class="tbl"><table>
      <thead><tr><th>身分</th><th>怎麼看這份行事曆</th></tr></thead>
      <tbody>
        <tr><td>公務員</td><td>依辦公日曆表放假，補假日期就是行事曆上標的日期。</td></tr>
        <tr><td>週一到週五上班的勞工</td><td>國定假日當天放假；國定假日落在週末（原本約定的例假或休息日）時另外補假，補假日期依公司安排，不一定和政府同一天。</td></tr>
        <tr><td>週六也上班、輪班或排班的勞工</td><td>國定假日原本是工作日就當天放假；原本是例假或休息日就另外補假；經同意出勤，當天工資加倍發給。</td></tr>
        <tr><td>學生</td><td>國定假日放假，寒暑假、補課和段考依學校行事曆。2027 年寒假日期可以看 <a href="/2027/hanjia/">2027 寒假日期</a>。</td></tr>
      </tbody>
    </table></div>
  </section>

  <section>
    <h2>2027 每月工作天數</h2>
    <p>以週一到週五上班計算，全年 {WORK_DAYS} 個工作天。點月份可以看該月的工作天明細。</p>
    <div class="tbl"><table>
      <thead><tr><th>月份</th><th>工作天</th><th>當月放假</th></tr></thead>
      <tbody>{wdr}</tbody>
    </table></div>
  </section>

  <section>
    <h2>常見問題</h2>
{faq}
  </section>

  <section>
    <h2>印好行事曆，接著排請假</h2>
    <p>把行事曆貼好之後，先確認自己今年有幾天特休，再用請假計算器把整年的連假一次排好，熱門連假前後的特休可以早點跟主管講。</p>
    <div class="related">
      <a href="/#planner">請假攻略計算器<small>輸入特休天數，排出全年最長連休</small></a>
      <a href="/2027/qingjia/">2027 請假攻略<small>9 大連假、特休 3～14 天排法</small></a>
      <a href="/2027/chunjie/">2027 春節連假攻略<small>請 2 休 11 怎麼請</small></a>
      <a href="/2027/chunjie-services/">2027 過年銀行、郵局、股市怎麼放<small>封關 2/1、銀行 2/3 年前最後營業</small></a>
      <a href="/tools/annual-leave/">特休計算機<small>輸入到職日，算出今年有幾天特休</small></a>
      <a href="/2027/festivals/">2027 節日與 24 節氣<small>元宵、七夕、中元、冬至是幾號</small></a>
      <a href="/2027/tax-calendar/">2027 繳稅繳費行事曆<small>牌照稅、綜所稅、房屋稅、地價稅截止日</small></a>
      <a href="/2027/workdays/">2027 工作天數<small>每月、每季工作天一覽</small></a>
      <a href="/tools/workdays/">工作天數計算<small>任選兩個日期，扣掉國定假日</small></a>
    </div>
  </section>

  <section>
    <h2>資料來源</h2>
    <ul>
      <li><a href="https://www.dgpa.gov.tw/informationlist?uid=30" target="_blank" rel="noopener">行政院人事行政總處：政府行政機關辦公日曆表（116 年）</a></li>
      <li><a href="https://www.mol.gov.tw/1607/28162/28166/28218/28226/81488/" target="_blank" rel="noopener">勞動部：國定假日及補假</a></li>
      <li><a href="https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=D0020095" target="_blank" rel="noopener">全國法規資料庫：紀念日及節日實施條例</a>（第 3 條日期、第 4 條放假、第 8 條逢例假日補假）</li>
    </ul>
  </section>

  <section>
    <h2>更新紀錄</h2>
    <div class="tbl"><table>
      <thead><tr><th>日期</th><th>內容</th></tr></thead>
      <tbody>
        <tr><td>2026/12/18</td><td>發布：A4 全年曆、每月月曆 12 頁、手機桌布 12 張</td></tr>
      </tbody>
    </table></div>
  </section>
</main>

<footer><a href="/about/">關於我們</a> · <a href="/privacy/">隱私權政策</a> · <a href="/disclosure/">聯盟連結揭露</a><br>資料來源：行政院人事行政總處「中華民國 116 年政府行政機關辦公日曆表」、勞動部。本站僅供參考，實際放假以官方及公司公告為準。</footer>

<script src="/assets/post.js?v=1" defer></script>
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{{"token": "4c058fe6d8d047d290cd5fe7c73a3d15"}}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
"""

def write_page():
    out = ROOT / "2027" / "calendar" / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    html = page_html()
    # build_og.py 加過的 og:image 標籤要保留（重跑本腳本不會把它洗掉）
    if out.exists():
        old = out.read_text(encoding="utf-8")
        og = re.findall(r'<meta (?:property="og:image[^"]*"|name="twitter:card")[^>]*>\n', old)
        if og: html = html.replace('<meta property="og:url"', "".join(og) + '<meta property="og:url"', 1)
    io.open(out, "w", encoding="utf-8", newline="\n").write(html)
    print("寫入", out.relative_to(ROOT))

if __name__ == "__main__":
    if "--page" in sys.argv:   # 只重寫下載頁（檔案已存在時）
        write_page(); sys.exit()
    if "--html" in sys.argv:   # 只輸出 HTML 版型到指定資料夾，方便除錯
        d = Path(sys.argv[sys.argv.index("--html") + 1]); d.mkdir(parents=True, exist_ok=True)
        (d / "year.html").write_text(year_html(), encoding="utf-8")
        (d / "months.html").write_text(months_html(), encoding="utf-8")
        for m in (2, 4, 10, 12):
            (d / f"wall{m:02d}.html").write_text(wall_html(m), encoding="utf-8")
            (d / f"month{m:02d}.html").write_text(f'<!doctype html><meta charset="utf-8"><style>{CSS}{MONTH_CSS}</style>' + month_page(m), encoding="utf-8")
    else:
        main()
