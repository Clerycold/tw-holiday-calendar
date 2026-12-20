# 產生 /2027/festivals/（2027 傳統節日與 24 節氣日期一覽）和 downloads/fangjiatw-2027-festivals.ics。
# 執行（repo 根目錄）：python _src/build_festivals_2027.py
#
# 資料來源（2026-12-19 查證）：
#   農曆每月初一：香港天文台「2027(丁未 - 肖羊)年公曆與農曆日期對照表」，並與中央氣象署 2027 年日曆資料表的新月時刻核對
#   二十四節氣時刻：臺北市政府「116 年（西元 2027 年）曆象表」（東經 120 度平均太陽時＝臺灣時間），節的時刻與中央氣象署 2027cal.pdf 一致
# 程式另外用 Meeus《Astronomical Algorithms》的公式獨立計算太陽黃經與新月，日期對不上就中止；
# 也會和 assets/holiday.js（人事行政總處）的除夕、春節、清明、端午、中秋比對。
import datetime as dt, io, json, math, re
from pathlib import Path

Y = 2027
ROOT = Path(__file__).resolve().parent.parent
D = dt.date.fromisoformat
DOW = "日一二三四五六"
wd = lambda d: DOW[(d.weekday() + 1) % 7]
md = lambda d: f"{d.month}/{d.day}（{wd(d)}）"

# 農曆月份起日：(初一的國曆日期, 農曆年, 月, 是否閏月)
MONTHS = [
    ("2027-01-08", "丙午", 12, False), ("2027-02-06", "丁未", 1, False), ("2027-03-08", "丁未", 2, False),
    ("2027-04-07", "丁未", 3, False), ("2027-05-06", "丁未", 4, False), ("2027-06-05", "丁未", 5, False),
    ("2027-07-04", "丁未", 6, False), ("2027-08-02", "丁未", 7, False), ("2027-09-01", "丁未", 8, False),
    ("2027-09-30", "丁未", 9, False), ("2027-10-29", "丁未", 10, False), ("2027-11-28", "丁未", 11, False),
    ("2027-12-28", "丁未", 12, False), ("2028-01-26", "戊申", 1, False),
]
# 二十四節氣：(名稱, 太陽黃經, 臺灣時間)
TERMS = [
    ("小寒", 285, "2027-01-05 22:10"), ("大寒", 300, "2027-01-20 15:30"), ("立春", 315, "2027-02-04 09:46"),
    ("雨水", 330, "2027-02-19 05:33"), ("驚蟄", 345, "2027-03-06 03:40"), ("春分", 0, "2027-03-21 04:25"),
    ("清明", 15, "2027-04-05 08:17"), ("穀雨", 30, "2027-04-20 15:18"), ("立夏", 45, "2027-05-06 01:25"),
    ("小滿", 60, "2027-05-21 14:18"), ("芒種", 75, "2027-06-06 05:26"), ("夏至", 90, "2027-06-21 22:11"),
    ("小暑", 105, "2027-07-07 15:37"), ("大暑", 120, "2027-07-23 09:05"), ("立秋", 135, "2027-08-08 01:27"),
    ("處暑", 150, "2027-08-23 16:14"), ("白露", 165, "2027-09-08 04:28"), ("秋分", 180, "2027-09-23 14:02"),
    ("寒露", 195, "2027-10-08 20:17"), ("霜降", 210, "2027-10-23 23:33"), ("立冬", 225, "2027-11-07 23:39"),
    ("小雪", 240, "2027-11-22 21:16"), ("大雪", 255, "2027-12-07 16:38"), ("冬至", 270, "2027-12-22 10:42"),
]
TERM_NOTE = {
    "小寒": "進入一年最冷的時段", "大寒": "二十四節氣的最後一個，天氣寒冷", "立春": "春季開始，二十四節氣的第一個",
    "雨水": "降雨漸漸變多", "驚蟄": "春雷響起，冬眠的昆蟲甦醒", "春分": "白天和黑夜幾乎一樣長",
    "清明": "掃墓祭祖的時節，也是國定假日", "穀雨": "雨水滋潤穀物，春季最後一個節氣", "立夏": "夏季開始",
    "小滿": "穀物籽粒開始飽滿", "芒種": "有芒的穀類收割、播種的時節", "夏至": "北半球白天最長的一天",
    "小暑": "天氣開始炎熱", "大暑": "一年最熱的時段", "立秋": "秋季開始，但台灣此時通常還很熱",
    "處暑": "暑氣漸漸消退", "白露": "早晚溫差變大，開始出現露水", "秋分": "白天和黑夜幾乎一樣長",
    "寒露": "氣溫下降，露水變涼", "霜降": "秋季最後一個節氣，台灣平地很少見到霜", "立冬": "冬季開始，台灣習俗會「補冬」進補",
    "小雪": "北方開始下雪", "大雪": "降雪增多", "冬至": "北半球白天最短的一天，台灣習俗吃湯圓",
}
SEASON = {"春": ["立春", "雨水", "驚蟄", "春分", "清明", "穀雨"], "夏": ["立夏", "小滿", "芒種", "夏至", "小暑", "大暑"],
          "秋": ["立秋", "處暑", "白露", "秋分", "寒露", "霜降"], "冬": ["立冬", "小雪", "大雪", "冬至", "小寒", "大寒"]}

# 傳統節日：(名稱, 農曆年, 月, 日 或 "last", 說明)
FESTS = [
    ("臘八", "丙午", 12, 8, "喝臘八粥"),
    ("尾牙", "丙午", 12, 16, "商家一年最後一次祭拜土地公，公司尾牙宴常辦在這段時間"),
    ("送神", "丙午", 12, 24, "送灶神上天"),
    ("小年夜", "丙午", 12, 28, "國定假日"),
    ("除夕", "丙午", 12, "last", "國定假日；2027 年農曆十二月只有 29 天，除夕是廿九"),
    ("春節（初一）", "丁未", 1, 1, "國定假日，羊年開始"),
    ("天公生", "丁未", 1, 9, "玉皇大帝誕辰，剛好是西洋情人節"),
    ("元宵節", "丁未", 1, 15, "吃湯圓、賞花燈"),
    ("頭牙", "丁未", 2, 2, "土地公誕辰，商家一年第一次祭拜土地公"),
    ("媽祖誕辰", "丁未", 3, 23, "各地媽祖廟遶境、進香"),
    ("端午節", "丁未", 5, 5, "國定假日，吃粽子、划龍舟"),
    ("開鬼門", "丁未", 7, 1, "農曆七月（俗稱鬼月）開始"),
    ("七夕", "丁未", 7, 7, "七夕情人節；2027 年和父親節、立秋同一天"),
    ("中元節", "丁未", 7, 15, "中元普渡"),
    ("關鬼門", "丁未", 7, "last", "農曆七月最後一天"),
    ("中秋節", "丁未", 8, 15, "國定假日，賞月、吃月餅"),
    ("重陽節", "丁未", 9, 9, "敬老、登高；和寒露同一天"),
]
HOLIDAY_FESTS = {"小年夜": "小年夜", "除夕": "除夕", "春節（初一）": "春節 初一", "端午節": "端午節", "中秋節": "中秋節"}
CN = "初一 初二 初三 初四 初五 初六 初七 初八 初九 初十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十 廿一 廿二 廿三 廿四 廿五 廿六 廿七 廿八 廿九 三十".split()
MN = ["", "正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"]

def month_len(i):
    return (D(MONTHS[i + 1][0]) - D(MONTHS[i][0])).days
def lunar(d):
    for i in range(len(MONTHS) - 1):
        a = D(MONTHS[i][0])
        if a <= d < D(MONTHS[i + 1][0]):
            return MONTHS[i][1], MONTHS[i][2], (d - a).days + 1
    raise ValueError(d)
def solar(year, m, day):
    for i, (s, yy, mm, leap) in enumerate(MONTHS[:-1]):
        if yy == year and mm == m and not leap:
            n = month_len(i) if day == "last" else day
            assert 1 <= n <= month_len(i)
            return D(s) + dt.timedelta(n - 1)
    raise ValueError((year, m, day))
def lunar_label(d):
    yy, m, n = lunar(d)
    return f"{MN[m]}{CN[n-1]}" + ("（丙午年）" if yy == "丙午" else "")

# ---------- 獨立驗算（Meeus）----------
R = math.radians
DT = 69.5 / 86400
def jd_of(t):
    a = (14 - t.month) // 12; y = t.year + 4800 - a; m = t.month + 12 * a - 3
    return t.day + (153 * m + 2) // 5 + 365 * y + y // 4 - y // 100 + y // 400 - 32045 - 0.5 + (t.hour + t.minute / 60) / 24
def from_jd(jd):
    return dt.datetime(2000, 1, 1, 12) + dt.timedelta(days=jd - 2451545.0)
def sun_lon(jde):
    T = (jde - 2451545.0) / 36525
    L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T
    M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T
    C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * math.sin(R(M)) + (0.019993 - 0.000101 * T) * math.sin(R(2 * M)) + 0.000289 * math.sin(R(3 * M))
    return (L0 + C - 0.00569 - 0.00478 * math.sin(R(125.04 - 1934.136 * T))) % 360
def term_utc(lon, guess):
    jd = jd_of(guess)
    for _ in range(60):
        d = (lon - sun_lon(jd + DT) + 540) % 360 - 180
        if abs(d) < 1e-8: break
        jd += d / 360 * 365.2422
    return from_jd(jd)
def new_moon_utc(k):
    T = k / 1236.85
    JDE = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T - 0.00000015 * T ** 3
    E = 1 - 0.002516 * T - 0.0000074 * T * T
    M = R(2.5534 + 29.10535670 * k - 0.0000014 * T * T)
    Mp = R(201.5643 + 385.81693528 * k + 0.0107582 * T * T + 0.00001238 * T ** 3)
    F = R(160.7108 + 390.67050284 * k - 0.0016118 * T * T - 0.00000227 * T ** 3)
    Om = R(124.7746 - 1.56375588 * k + 0.0020672 * T * T)
    s = math.sin
    c = (-0.40720 * s(Mp) + 0.17241 * E * s(M) + 0.01608 * s(2 * Mp) + 0.01039 * s(2 * F) + 0.00739 * E * s(Mp - M)
         - 0.00514 * E * s(Mp + M) + 0.00208 * E * E * s(2 * M) - 0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F)
         + 0.00056 * E * s(2 * Mp + M) - 0.00042 * s(3 * Mp) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F)
         - 0.00024 * E * s(2 * Mp - M) - 0.00017 * s(Om) - 0.00007 * s(Mp + 2 * M) + 0.00004 * s(2 * Mp - 2 * F)
         + 0.00004 * s(3 * M) + 0.00003 * s(Mp + M - 2 * F) + 0.00003 * s(2 * Mp + 2 * F) - 0.00003 * s(Mp + M + 2 * F)
         + 0.00003 * s(Mp - M + 2 * F) - 0.00002 * s(Mp - M - 2 * F) - 0.00002 * s(3 * Mp + M) + 0.00002 * s(4 * Mp))
    A = [299.77 + 0.107408 * k - 0.009173 * T * T, 251.88 + 0.016321 * k, 251.83 + 26.651886 * k, 349.42 + 36.412478 * k,
         84.66 + 18.206239 * k, 141.74 + 53.303771 * k, 207.14 + 2.453732 * k, 154.84 + 7.306860 * k, 34.52 + 27.261239 * k,
         207.19 + 0.121824 * k, 291.34 + 1.844379 * k, 161.72 + 24.198154 * k, 239.56 + 25.513099 * k, 331.55 + 3.592518 * k]
    co = [325, 165, 164, 126, 110, 62, 60, 56, 47, 42, 40, 37, 35, 23]
    c += sum(a * 1e-6 * s(R(x)) for a, x in zip(co, A))
    return from_jd(JDE + c - DT)

def verify():
    tw = lambda t: t + dt.timedelta(hours=8)
    for name, lon, t in TERMS:
        off = dt.datetime.fromisoformat(t)
        calc = tw(term_utc(lon, off - dt.timedelta(hours=8)))
        assert calc.date() == off.date(), (name, calc, off)
        assert abs((calc - off).total_seconds()) < 20 * 60, (name, calc, off)   # 和官方時刻差 20 分鐘內
    k0 = round((Y - 2000) * 12.3685) - 2
    nms = sorted(tw(new_moon_utc(k)).date() for k in range(k0, k0 + 18))
    for s, *_ in MONTHS:
        assert D(s) in nms, ("初一不是新月日", s)
    for i in range(len(MONTHS) - 1):
        assert month_len(i) in (29, 30), MONTHS[i]
    # 和人事總處假日比對
    js = io.open(ROOT / "assets/holiday.js", encoding="utf-8").read()
    HOL = {k: n for k, n, _ in re.findall(r'"(\d{4}-\d\d-\d\d)":\["([^"]+)","([hm])"\]', js)}
    for name, yy, m, day, _ in FESTS:
        if name in HOLIDAY_FESTS:
            d = solar(yy, m, day)
            assert HOL.get(d.isoformat()) == HOLIDAY_FESTS[name], (name, d, HOL.get(d.isoformat()))
    qm = next(t for n, _, t in TERMS if n == "清明")[:10]
    assert HOL.get(qm) == "清明節", qm
    # 2027 年沒有閏月
    assert not any(leap for *_, leap in MONTHS)

verify()
FEST_ROWS = [(n, solar(yy, m, day), note) for n, yy, m, day, note in FESTS]
TERM_ROWS = [(n, lon, dt.datetime.fromisoformat(t)) for n, lon, t in TERMS]
fd = {n: d for n, d, _ in FEST_ROWS}
td = {n: t.date() for n, _, t in TERM_ROWS}
assert fd["七夕"] == td["立秋"] == D("2027-08-08") and fd["重陽節"] == td["寒露"]
GHOST = (fd["開鬼門"], fd["關鬼門"])
WEIYA_2028 = solar("丁未", 12, 16)
assert WEIYA_2028 == D("2028-01-12")

# ---------- .ics ----------
def ics():
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//fangjiatw.com//2027 festivals//ZH-TW", "CALSCALE:GREGORIAN",
         "X-WR-CALNAME:2027 傳統節日與二十四節氣（放假日曆）", "X-WR-TIMEZONE:Asia/Taipei"]
    def ev(uid, d, title, desc):
        L.extend(["BEGIN:VEVENT", f"UID:{uid}@fangjiatw.com", "DTSTAMP:20261219T000000Z",
                  f"DTSTART;VALUE=DATE:{d:%Y%m%d}", f"DTEND;VALUE=DATE:{d + dt.timedelta(1):%Y%m%d}",
                  f"SUMMARY:{title}", f"DESCRIPTION:{desc}", "TRANSP:TRANSPARENT", "END:VEVENT"])
    for i, (n, d, note) in enumerate(FEST_ROWS):
        ev(f"2027-fest-{i:02d}", d, n, f"農曆{lunar_label(d)}。{note}")
    for i, (n, lon, t) in enumerate(TERM_ROWS):
        ev(f"2027-term-{i:02d}", t.date(), f"{n}（節氣）", f"{t:%H:%M} 交節（臺灣時間），太陽黃經 {lon}°。{TERM_NOTE[n]}")
    L.append("END:VCALENDAR")
    def fold(line):   # RFC 5545：每行最多 75 位元組
        out, cur = [], b""
        for ch in line:
            b = ch.encode("utf-8")
            if len(cur) + len(b) > 74: out.append(cur); cur = b" " + b
            else: cur += b
        out.append(cur)
        return b"\r\n".join(out)
    return b"\r\n".join(fold(l) for l in L) + b"\r\n"

# ---------- 頁面 ----------
URL = "https://fangjiatw.com/2027/festivals/"
PUBLISHED = UPDATED = "2026-12-19"
TITLE = "2027 節日與 24 節氣日期一覽：元宵、尾牙、七夕、中元、冬至"
DESC = ("2027 元宵節 2/20（六）、七夕 8/8（日）、中元節 8/16（一）、冬至 12/22（三），鬼月 8/2～8/31。"
        "整理尾牙、送神、天公生、頭牙等傳統節日的國曆日期，以及 24 節氣交節時間，附手機行事曆檔。")

def faq():
    return [
        ("2027 元宵節是幾月幾號？", f"2027 年元宵節（農曆正月十五）是國曆 {md(fd['元宵節'])}。元宵節不是國定假日，當天正常上班上課。"),
        ("2027 七夕情人節是哪一天？", f"2027 年七夕（農曆七月初七）是國曆 {md(fd['七夕'])}，剛好和父親節、立秋同一天。"),
        ("2027 鬼月是什麼時候？", f"2027 年農曆七月從國曆 {md(GHOST[0])} 開始，到 {md(GHOST[1])} 結束，共 {(GHOST[1]-GHOST[0]).days+1} 天；中元節（農曆七月十五）是 {md(fd['中元節'])}。"),
        ("2027 冬至是幾號？幾點？", f"2027 年冬至是 {md(td['冬至'])}，交節時間是臺灣時間上午 {TERM_ROWS[-1][2]:%H:%M}。冬至是北半球白天最短的一天，台灣習俗吃湯圓。"),
        ("2027 年尾牙是哪一天？", f"農曆十二月十六是尾牙。2027 年 1 月的尾牙（丙午年）是 {md(fd['尾牙'])}；丁未年的尾牙落在 2028 年 {md(WEIYA_2028)}。公司尾牙宴不一定辦在當天，以公司公告為準。"),
        ("2027 年有閏月嗎？", "沒有。2027 年（農曆丁未年）沒有閏月，下一個閏月是 2028 年的閏五月。"),
        ("羊年從哪一天開始？", f"民俗上多以農曆正月初一換生肖，2027 年是國曆 {md(fd['春節（初一）'])} 起進入羊年；命理上則常以立春 {md(td['立春'])} 為分界。"),
    ]

def page_html():
    head = io.open(ROOT / "_src/header.html", encoding="utf-8").read().strip()
    fonts = io.open(ROOT / "_src/font-links.html", encoding="utf-8").read().strip()
    esc = lambda s: s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")
    F = faq()
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "Article", "headline": TITLE, "description": DESC, "datePublished": PUBLISHED, "dateModified": UPDATED,
         "inLanguage": "zh-Hant-TW", "mainEntityOfPage": URL,
         "author": {"@type": "Organization", "name": "放假日曆", "url": "https://fangjiatw.com/"},
         "publisher": {"@type": "Organization", "name": "放假日曆", "url": "https://fangjiatw.com/"}},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "放假日曆", "item": "https://fangjiatw.com/"},
            {"@type": "ListItem", "position": 2, "name": "2027 節日與 24 節氣", "item": URL}]},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in F]},
    ]}
    fest = "".join(f'<tr><td><b>{n}</b></td><td>{md(d)}</td><td>{lunar_label(d)}</td><td>{"放假" if n in HOLIDAY_FESTS else "不放假"}</td><td>{note}</td></tr>'
                   for n, d, note in FEST_ROWS)
    order = [n for s in SEASON.values() for n in s]
    trow = {n: (lon, t) for n, lon, t in TERM_ROWS}
    terms = ""
    for s, names in SEASON.items():
        for i, n in enumerate(names):
            lon, t = trow[n]
            terms += (f'<tr>{f"<td rowspan=6><b>{s}</b></td>" if i == 0 else ""}<td><b>{n}</b></td><td>{md(t.date())}</td>'
                      f'<td>{t:%H:%M}</td><td>{lon}°</td><td>{TERM_NOTE[n]}</td></tr>')
    assert sorted(order) == sorted(trow)
    faq_html = "\n".join(f"    <details><summary>{q}</summary><p>{a}</p></details>" for q, a in F)
    up = f"{int(PUBLISHED[:4])} 年 {int(PUBLISHED[5:7])} 月 {int(PUBLISHED[8:])} 日"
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
<meta property="og:title" content="2027 節日與 24 節氣日期一覽｜元宵、七夕、中元、冬至">
<meta property="og:description" content="{esc(DESC)}">
<meta property="og:url" content="{URL}">
{fonts}
<link rel="stylesheet" href="/assets/site.css?v=13">
<link rel="stylesheet" href="/assets/post.css?v=2">
<style>
.kpis{{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:4px 0}}
.kpis div{{border:1px solid var(--rule);border-radius:6px;padding:12px;background:var(--sheet)}}
.kpis b{{display:block;font-size:1.6em;line-height:1.2}}
.kpis small{{color:var(--muted)}}
.btn-dl{{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 16px;border-radius:10px;background:var(--brand);color:var(--on-brand);font-weight:700;text-decoration:none}}
.btn-dl small{{font-weight:500;opacity:.85}}
</style>
<script type="application/ld+json">
{json.dumps(ld, ensure_ascii=False, indent=1)}
</script>
</head>
<body>
{head}

<main class="article post post-holiday">
  <div>
    <div class="crumb"><a href="/">放假日曆</a> › 2027 節日與 24 節氣</div>
    <h1>2027 節日與 24 節氣日期一覽：<br>元宵、尾牙、七夕、中元、冬至是幾號</h1>
    <div class="meta">發布日期：{up} · 最後更新：{up} · 資料來源：中央氣象署、臺北市政府、香港天文台</div>
  </div>

  <div class="answer">
    2027 年<b>元宵節 {md(fd['元宵節'])}</b>、<b>七夕 {md(fd['七夕'])}</b>、<b>中元節 {md(fd['中元節'])}</b>、<b>冬至 {md(td['冬至'])}</b>。鬼月（農曆七月）是 <b>{md(GHOST[0])}～{md(GHOST[1])}</b>。這些節日除了除夕、春節、端午、中秋，<b>都不放假</b>。
  </div>

  <section>
    <h2>2027 年最常被問的節日日期</h2>
    <div class="kpis">
      <div><b>{fd['尾牙'].month}/{fd['尾牙'].day}（{wd(fd['尾牙'])}）</b><small>尾牙（農曆十二月十六）</small></div>
      <div><b>{fd['元宵節'].month}/{fd['元宵節'].day}（{wd(fd['元宵節'])}）</b><small>元宵節（正月十五）</small></div>
      <div><b>{fd['七夕'].month}/{fd['七夕'].day}（{wd(fd['七夕'])}）</b><small>七夕（七月初七）</small></div>
      <div><b>{fd['中元節'].month}/{fd['中元節'].day}（{wd(fd['中元節'])}）</b><small>中元節（七月十五）</small></div>
      <div><b>{td['冬至'].month}/{td['冬至'].day}（{wd(td['冬至'])}）</b><small>冬至 {TERM_ROWS[-1][2]:%H:%M} 交節</small></div>
    </div>
  </section>

  <p>傳統節日跟著農曆走，每年的國曆日期都不一樣：今年的元宵節在 2 月，明年可能就跑到 3 月。這頁把 2027 年常用的農曆節日換算成國曆，再附上 24 節氣的交節時間，排拜拜、訂餐廳、規劃活動時可以直接查。日期依中央氣象署與香港天文台的曆法資料整理，並用天文公式重新驗算過。</p>

  <section>
    <h2>2027 傳統節日國曆日期一覽</h2>
    <div class="tbl"><table>
      <thead><tr><th>節日</th><th>國曆</th><th>農曆</th><th>放假</th><th>說明</th></tr></thead>
      <tbody>{fest}</tbody>
    </table></div>
    <p class="note">「放假」指政府行政機關辦公日曆表的放假日。2027 年 1 月的臘八、尾牙、送神屬於農曆丙午年（馬年）年底；丁未年（羊年）的尾牙在 2028 年 {md(WEIYA_2028)}。</p>
  </section>

  <section>
    <h2>2027 鬼月是哪幾天？</h2>
    <p><b>2027 年農曆七月從 {md(GHOST[0])} 到 {md(GHOST[1])}，共 {(GHOST[1]-GHOST[0]).days+1} 天。</b>民間習俗把農曆七月初一稱為開鬼門、七月最後一天稱為關鬼門，中元節（七月十五）是 {md(fd['中元節'])}。</p>
    <p>很多公司和店家會在農曆七月挑一天辦中元普渡，不一定是中元節當天，可以留意公司或社區的公告。搬家、買車、婚嫁要不要避開鬼月，是個人和家庭的習俗選擇，各家做法不同。</p>
  </section>

  <section>
    <h2>2027 二十四節氣日期與交節時間</h2>
    <p>節氣是依太陽在黃道上的位置（太陽黃經）劃分的，所以國曆日期每年只差一兩天。下表的交節時間是臺灣時間。</p>
    <div class="tbl"><table>
      <thead><tr><th>季節</th><th>節氣</th><th>國曆</th><th>交節時間</th><th>太陽黃經</th><th>說明</th></tr></thead>
      <tbody>{terms}</tbody>
    </table></div>
    <p class="note">表中依春夏秋冬排列；國曆上，小寒（1/5）、大寒（1/20）是 2027 年的頭兩個節氣。清明是節氣也是國定假日，2027 年和兒童節一起放 4/3～4/6 連假。</p>
  </section>

  <section>
    <h2>把節日和節氣加進手機行事曆</h2>
    <p>下載行事曆檔（.ics），就能把上面 {len(FEST_ROWS)} 個節日和 24 個節氣一次加進 Google 日曆、iPhone 或 Outlook，每天打開行事曆就看得到。</p>
    <p><a class="btn-dl" href="/downloads/fangjiatw-2027-festivals.ics" download>下載 2027 節日與節氣行事曆 <small>.ics</small></a></p>
    <ul>
      <li><b>iPhone</b>：用 Safari 下載後點檔案，選「加入全部」。</li>
      <li><b>Google 日曆</b>：用電腦開 Google 日曆 → 設定 → 匯入與匯出 → 選擇檔案 → 匯入。建議先新增一個「節日」日曆再匯入，不想看時整個關掉就好。</li>
      <li><b>Outlook</b>：檔案 → 開啟與匯出 → 匯入／匯出 → 匯入 iCalendar（.ics）。</li>
    </ul>
    <p class="note">所有活動都是整天活動、標示為「空閒」，不會佔用你的行程時間。</p>
  </section>

  <section>
    <h2>常見問題</h2>
{faq_html}
  </section>

  <section>
    <h2>節日查好了，接著排假期</h2>
    <p>農曆節日大多不放假，真正能休息的是國定假日和連假。想把 2027 年的連假一次排好，可以看全年行事曆和請假攻略。</p>
    <div class="related">
      <a href="/2027/calendar/">2027 行事曆下載<small>A4 列印 PDF、每月月曆、手機桌布</small></a>
      <a href="/2027/qingjia/">2027 請假攻略<small>9 大連假、特休 3～14 天排法</small></a>
      <a href="/2027/chunjie/">2027 春節連假攻略<small>除夕 2/5，請 2 休 11</small></a>
      <a href="/2027/chunjie-services/">2027 過年銀行、郵局、股市怎麼放<small>封關 2/1、開紅盤 2/11</small></a>
      <a href="/#planner">請假攻略計算器<small>輸入特休天數，排出最長連休</small></a>
      <a href="/tools/roc-year/">民國西元換算、生肖查詢<small>幾年次、足歲虛歲，1、2 月出生看春節分界</small></a>
      <a href="/tools/lunar/">農曆國曆轉換<small>農曆生日今年是幾號、每月初一十五對照表</small></a>
      <a href="/2027/tax-calendar/">2027 繳稅繳費行事曆<small>牌照稅 4 月、綜所稅房屋稅 5 月、地價稅 11 月</small></a>
    </div>
  </section>

  <section>
    <h2>資料來源</h2>
    <ul>
      <li><a href="https://www.cwa.gov.tw/Data/astronomy/2027cal.pdf" target="_blank" rel="noopener">交通部中央氣象署：2027 年日曆資料表</a>（節氣、月相時刻）</li>
      <li><a href="https://www-ws.gov.taipei/001/Upload/439/relfile/21703/3425086/26a88cec-7828-4623-995c-ea7b402723cc.pdf" target="_blank" rel="noopener">臺北市政府：116 年（西元 2027 年）曆象表</a>（二十四節氣交節時刻，東經 120 度標準時）</li>
      <li><a href="https://www.hko.gov.hk/tc/gts/time/calendar/text/files/T2027c.txt" target="_blank" rel="noopener">香港天文台：2027 年公曆與農曆日期對照表</a>（農曆日期換算）</li>
      <li><a href="https://www.dgpa.gov.tw/informationlist?uid=30" target="_blank" rel="noopener">行政院人事行政總處：政府行政機關辦公日曆表（116 年）</a>（放假日）</li>
    </ul>
    <p class="note">本站另以 Meeus《Astronomical Algorithms》的太陽黃經與新月公式獨立計算，所有日期都和上述資料一致。</p>
  </section>

  <section>
    <h2>更新紀錄</h2>
    <div class="tbl"><table>
      <thead><tr><th>日期</th><th>內容</th></tr></thead>
      <tbody>
        <tr><td>2026/12/19</td><td>發布：2027 傳統節日 {len(FEST_ROWS)} 個、二十四節氣日期與交節時間、鬼月日期、行事曆檔下載</td></tr>
      </tbody>
    </table></div>
  </section>
</main>

<footer><a href="/about/">關於我們</a> · <a href="/privacy/">隱私權政策</a> · <a href="/disclosure/">聯盟連結揭露</a><br>資料來源：交通部中央氣象署、臺北市政府、香港天文台、行政院人事行政總處。本站僅供參考，民俗活動日期以各宮廟與單位公告為準。</footer>

<script src="/assets/post.js?v=2" defer></script>
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{{"token": "4c058fe6d8d047d290cd5fe7c73a3d15"}}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
"""

def main():
    (ROOT / "downloads").mkdir(exist_ok=True)
    (ROOT / "downloads/fangjiatw-2027-festivals.ics").write_bytes(ics())
    out = ROOT / "2027/festivals/index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    html = page_html()
    if out.exists():   # 保留 build_og.py 加的 og:image 標籤
        og = re.findall(r'<meta (?:property="og:image[^"]*"|name="twitter:card")[^>]*>\n', out.read_text(encoding="utf-8"))
        if og: html = html.replace('<meta property="og:url"', "".join(og) + '<meta property="og:url"', 1)
    io.open(out, "w", encoding="utf-8", newline="\n").write(html)
    for n, d, _ in FEST_ROWS: print(f"{n:8s} {d} {wd(d)} {lunar_label(d)}")
    print("寫入", out.relative_to(ROOT), "與 downloads/fangjiatw-2027-festivals.ics；驗算通過")

if __name__ == "__main__":
    main()
