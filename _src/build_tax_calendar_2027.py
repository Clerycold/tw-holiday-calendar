# 產生 /2027/tax-calendar/（2027 全年繳稅繳費行事曆）和 downloads/fangjiatw-2027-tax-calendar.ics。
# 執行（repo 根目錄）：python _src/build_tax_calendar_2027.py
#
# 資料來源（2026-12-19 查證）：
#   使用牌照稅：使用牌照稅法第 10 條（自用 4 月一次；營業用 4 月、10 月各半）
#   房屋稅：房屋稅條例（113/7/1 起房屋稅 2.0）：2 月末日為納稅義務基準日，5 月開徵；減免、自住申報在開徵前 40 日（3/22）
#   地價稅：土地稅法：8/31 為納稅義務基準日，11 月開徵；自用住宅 2‰ 申請在開徵前 40 日（9/22）
#   綜所稅、營所稅：所得稅法第 71 條，每年 5/1～5/31 結算申報；營所稅暫繳 9 月（第 67 條）
#   扣繳憑單：所得稅法第 92 條，1/1～1/31；115 年度申報期間國稅局公告為 116/1/1～2/1
#   營業稅：加值型及非加值型營業稅法第 35 條，每單月 15 日前申報上兩個月
#   公路養管費（原汽燃費，2026 年更名）：自用汽機車每年 7 月；營業車按季 3、6、9、12 月
#   滯納金：稅捐稽徵法第 20 條，每逾 3 日加徵 1%，最高 10%
# 期限末日遇假日順延到下一個上班日（行政程序法第 48 條），假日讀 assets/holiday.js（人事行政總處 116 年辦公日曆表）。
import datetime as dt, io, json, re
from pathlib import Path

Y = 2027
ROOT = Path(__file__).resolve().parent.parent
D = dt.date.fromisoformat
DOW = "日一二三四五六"
wd = lambda d: DOW[(d.weekday() + 1) % 7]
md = lambda d: f"{d.month}/{d.day}（{wd(d)}）"

JS = io.open(ROOT / "assets/holiday.js", encoding="utf-8").read()
HOL = {k: n for k, n, _ in re.findall(r'"(\d{4}-\d\d-\d\d)":\["([^"]+)","([hm])"\]', JS)}
def off(d): return d.weekday() >= 5 or d.isoformat() in HOL
def shift(d):
    while off(d): d += dt.timedelta(1)
    return d

# 分類：(代號, 名稱, 給誰看)
CATS = {"me": ("個人報稅", "每個有收入的人"), "home": ("房屋土地", "有房子、土地的人"),
        "car": ("汽機車", "有車的人"), "biz": ("公司行號", "老闆、會計")}

# 事件：(代號, 分類, 名稱, 開始, 法定末日, 種類, 說明, 是否順延)
#   種類：pay＝繳納或申報期間（截止日順延）、apply＝申請期限（順延）、base＝基準日（不順延）
EV = [
    ("wh", "biz", "扣繳憑單申報", "2027-01-01", "2027-01-31", "pay",
     "公司申報 2026 年發給員工的薪資、獎金等扣繳憑單；員工報稅時用得到的所得資料就是從這裡來", True),
    ("vat1", "biz", "營業稅申報（11、12 月）", "2027-01-01", "2027-01-15", "pay", "每兩個月一期，單月 15 日前申報上兩個月的銷售額", True),
    ("hb", "home", "房屋稅基準日", "2027-02-28", "2027-02-28", "base",
     "這天房屋登記在誰名下，誰就要繳 2027 年期的全期房屋稅（課稅期間 2026/7/1～2027/6/30）", False),
    ("fuelq1", "car", "營業車公路養管費（第 1 季）", "2027-03-01", "2027-03-31", "pay", "營業用車按季繳，私家車不用看這項", False),
    ("vat2", "biz", "營業稅申報（1、2 月）", "2027-03-01", "2027-03-15", "pay", "", True),
    ("ha", "home", "房屋稅自住、減免申報期限", "2027-03-01", "2027-03-22", "apply",
     "房屋開徵前 40 日。這天前申報並核准，2027 年期房屋稅就能用自住稅率或減免；超過就要等明年", True),
    ("lic", "car", "使用牌照稅", "2027-04-01", "2027-04-30", "pay",
     "自用汽車、151cc 以上機車一年繳一次；營業用車這個月繳上期（一半）。2027 年 4/30 是勞動節補假，期限順延到下週一", True),
    ("it", "me", "綜合所得稅結算申報", "2027-05-01", "2027-05-31", "pay",
     "申報 2026 年（115 年度）的所得，要補稅的人也在這段期間繳清", True),
    ("ct", "biz", "營利事業所得稅結算申報", "2027-05-01", "2027-05-31", "pay", "公司申報 2026 年度營利事業所得稅", True),
    ("ht", "home", "房屋稅", "2027-05-01", "2027-05-31", "pay", "2027 年期房屋稅，課稅期間 2026/7/1～2027/6/30", True),
    ("vat3", "biz", "營業稅申報（3、4 月）", "2027-05-01", "2027-05-15", "pay", "", True),
    ("fuelq2", "car", "營業車公路養管費（第 2 季）", "2027-06-01", "2027-06-30", "pay", "", False),
    ("fuel", "car", "公路養管費（原汽燃費）", "2027-07-01", "2027-07-31", "pay",
     "自用汽車、機車一年繳一次；2026 年起改名，金額和繳法都沒變", False),
    ("vat4", "biz", "營業稅申報（5、6 月）", "2027-07-01", "2027-07-15", "pay", "", True),
    ("lb", "home", "地價稅基準日", "2027-08-31", "2027-08-31", "base", "這天土地登記在誰名下，誰就要繳 2027 年全年的地價稅", False),
    ("pre", "biz", "營利事業所得稅暫繳", "2027-09-01", "2027-09-30", "pay", "公司預繳 2027 年度營所稅", True),
    ("fuelq3", "car", "營業車公路養管費（第 3 季）", "2027-09-01", "2027-09-30", "pay", "", False),
    ("vat5", "biz", "營業稅申報（7、8 月）", "2027-09-01", "2027-09-15", "pay", "", True),
    ("la", "home", "地價稅自用住宅申請期限", "2027-09-01", "2027-09-22", "apply",
     "地價稅開徵前 40 日。這天前申請並核准，2027 年就用 2‰ 自用住宅稅率；一般用地從 10‰ 起跳", True),
    ("lic2", "car", "營業用車使用牌照稅（下期）", "2027-10-01", "2027-10-31", "pay", "只有營業用車要繳；自用車 4 月已經繳完全年", True),
    ("lt", "home", "地價稅", "2027-11-01", "2027-11-30", "pay", "2027 年地價稅，納稅義務人是 8/31 登記的土地所有權人", True),
    ("vat6", "biz", "營業稅申報（9、10 月）", "2027-11-01", "2027-11-15", "pay", "", True),
    ("fuelq4", "car", "營業車公路養管費（第 4 季）", "2027-12-01", "2027-12-31", "pay", "", False),
]
ROWS = []
for key, cat, name, s, e, kind, note, sh in EV:
    s, e = D(s), D(e)
    due = shift(e) if sh else e
    ROWS.append(dict(key=key, cat=cat, name=name, start=s, end=e, due=due, kind=kind, note=note, moved=due != e))
R = {r["key"]: r for r in ROWS}
# 放在哪個月：繳納期間看開始月份（牌照稅順延到 5/3 仍算 4 月），申請期限、基準日看當天
def mon(r): return r["start"].month if r["kind"] == "pay" else r["due"].month
def in_month(m, keys=None):
    return sorted((r for r in ROWS if mon(r) == m and (keys is None or r["key"] in keys)), key=lambda r: (r["due"], r["key"]))

def verify():
    # 期限順延結果要和官方已公告或可預期的日期一致
    expect = {"wh": "2027-02-01", "vat1": "2027-01-15", "vat3": "2027-05-17", "ha": "2027-03-22", "lic": "2027-05-03",
              "it": "2027-05-31", "ht": "2027-05-31", "la": "2027-09-22", "lic2": "2027-11-01", "lt": "2027-11-30",
              "pre": "2027-09-30", "fuel": "2027-07-31", "hb": "2027-02-28", "lb": "2027-08-31"}
    for k, v in expect.items():
        assert R[k]["due"] == D(v), (k, R[k]["due"], v)
    # 申請期限＝開徵前 40 日
    assert R["ht"]["start"] - R["ha"]["end"] == dt.timedelta(40)
    assert R["lt"]["start"] - R["la"]["end"] == dt.timedelta(40)
    # 房屋稅基準日是 2 月最後一天
    assert (R["hb"]["end"] + dt.timedelta(1)).month == 3
    # 末日當天如果是上班日就不該被順延；被順延的末日一定是假日
    for r in ROWS:
        if r["moved"]: assert off(r["end"]) and not off(r["due"]), r
    # 牌照稅 4/30 是勞動節補假（政府休息日）→ 順延 5/3
    assert HOL.get("2027-04-30") == "勞動節補假"
    # 公路養管費沒有自動順延：7/31（六）、12/31（元旦補假）頁面要提醒提早繳
    assert [r["key"] for r in ROWS if r["key"].startswith("fuel") and off(r["end"])] == ["fuel", "fuelq4"]
    # 春節 2/4～2/10 期間沒有任何截止日
    assert not any(D("2027-02-04") <= r["due"] <= D("2027-02-10") for r in ROWS)
    assert len(HOL) > 10 and HOL.get("2027-01-01") == "元旦"
verify()

# ---------- .ics ----------
def ics():
    L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//fangjiatw.com//2027 tax calendar//ZH-TW", "CALSCALE:GREGORIAN",
         "X-WR-CALNAME:2027 繳稅繳費行事曆（放假日曆）", "X-WR-TIMEZONE:Asia/Taipei"]
    def esc(s): return s.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;")
    for r in ROWS:
        d = r["due"]
        if r["kind"] == "pay":
            title = f"【截止】{r['name']}"
            desc = f"繳納（申報）期間 {r['start'].month}/{r['start'].day}～{d.month}/{d.day}。{r['note']}"
            if r["moved"]: desc = desc.rstrip("。") + f"。原訂 {r['end'].month}/{r['end'].day} 遇假日順延"
        elif r["kind"] == "apply":
            title = f"【申請期限】{r['name'].replace('申報期限', '').replace('申請期限', '')}"
            desc = r["note"]
        else:
            title = r["name"]; desc = r["note"]
        desc = desc.rstrip("。") + "。詳細說明：https://fangjiatw.com/2027/tax-calendar/"
        L += ["BEGIN:VEVENT", f"UID:2027-tax-{r['key']}@fangjiatw.com", "DTSTAMP:20261219T000000Z",
              f"DTSTART;VALUE=DATE:{d:%Y%m%d}", f"DTEND;VALUE=DATE:{d + dt.timedelta(1):%Y%m%d}",
              f"SUMMARY:{esc(title)}", f"DESCRIPTION:{esc(desc)}", f"CATEGORIES:{CATS[r['cat']][0]}", "TRANSP:TRANSPARENT"]
        if r["kind"] != "base":   # 截止日前 3 天早上 9 點提醒（全天活動從 0 點起算）
            L += ["BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:{esc(title)}", "TRIGGER:-P2DT15H", "END:VALARM"]
        L.append("END:VEVENT")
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
URL = "https://fangjiatw.com/2027/tax-calendar/"
OG_IMG = "https://fangjiatw.com/assets/og/2027-tax-calendar.png"
PUBLISHED = UPDATED = "2026-12-19"
TITLE = "2027 繳稅行事曆：牌照稅、綜所稅、房屋稅、地價稅幾月繳"
DESC = (f"2027 牌照稅 4/1～{md(R['lic']['due'])}、綜所稅與房屋稅 5/1～{md(R['it']['due'])}、"
        f"公路養管費（汽燃費）7 月、地價稅 11/1～{md(R['lt']['due'])}。整理全年繳稅繳費截止日、"
        f"房屋稅 3/22 與地價稅 9/22 省稅申請期限，附手機行事曆提醒檔。")

def span(r):
    s, d = r["start"], r["due"]
    if r["kind"] == "base": return md(d)
    if r["kind"] == "apply": return f"{md(d)} 前"
    return f"{s.month}/{s.day}～{md(d)}"

def faq():
    return [
        ("2027 牌照稅什麼時候繳？", f"自用汽車和 151cc 以上機車的使用牌照稅，2027 年繳納期間是 4/1～{md(R['lic']['due'])}，一年繳一次。原本截止日是 4/30，但 2027 年勞動節 5/1 是週六，政府 4/30（五）補假，所以期限順延到下週一。營業用車分兩期，4 月繳上期、10 月繳下期（2027 年 10/31 是週日，期限順延到 {md(R['lic2']['due'])}）。"),
        ("2027 報稅時間是什麼時候？", f"2027 年綜合所得稅結算申報期間是 5/1～{md(R['it']['due'])}，申報的是 2026 年（115 年度）的所得。5/31 是週一，不會順延。要補稅的人在申報期間內繳清。"),
        ("房屋稅和綜所稅都在 5 月嗎？", f"對，兩個都是 5/1～{md(R['ht']['due'])}。房屋稅是地方稅，繳款書會寄到家；綜所稅要自己上網或臨櫃申報。5 月同時要準備兩筆錢，最好提早規劃。"),
        ("地價稅幾月繳？", f"地價稅每年 11 月繳，2027 年是 11/1～{md(R['lt']['due'])}。要繳的人是 8/31 那天土地登記在名下的所有權人，就算 9 月就把房子賣掉，2027 年的地價稅還是由你繳。"),
        ("汽燃費還要繳嗎？", "要。汽燃費從 2026 年起改名為「公路養管費」（公路使用養護安全管理費），金額、繳費時間和管道都沒有改。自用汽車和機車每年 7 月繳，營業車按季在 3、6、9、12 月繳。"),
        ("錯過繳稅期限會怎樣？", "稅捐逾期繳納，每逾 3 天加徵 1% 滯納金，最高加到 10%；逾期 30 天還沒繳會移送行政執行。公路養管費逾期未繳，會被處 300～3,000 元罰鍰。"),
        ("沒收到繳款書是不是就不用繳？", "不是。房屋稅、地價稅、牌照稅這類地方稅，沒收到繳款書也要在期限內繳。可以向房屋、土地或車籍所在地的縣市稅捐稽徵處申請補發，也可以申請自動轉帳扣款，以後就不怕忘記。"),
    ]

MONTH_NOTE = {
    1: "公司申報扣繳憑單（2/1 截止），報稅用的薪資所得資料就是從這裡來",
    2: "春節 2/4～2/10 連假期間沒有截止日",
    6: "一般家庭沒有要繳的稅；營業車繳第 2 季公路養管費",
    7: "綜所稅首批退稅往年在 7 月底入帳（2026 年是 7/31）",
    10: "自用車不用繳；營業用車繳下期牌照稅",
    12: "一般家庭沒有要繳的稅；營業車繳第 4 季公路養管費",
}

def page_html():
    head = io.open(ROOT / "_src/header.html", encoding="utf-8").read().strip()
    fonts = io.open(ROOT / "_src/font-links.html", encoding="utf-8").read().strip()
    esc = lambda s: s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")
    F = faq()
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "Article", "headline": TITLE, "description": DESC, "datePublished": PUBLISHED, "dateModified": UPDATED,
         "inLanguage": "zh-Hant-TW", "mainEntityOfPage": URL, "image": OG_IMG,
         "author": {"@type": "Organization", "name": "放假日曆", "url": "https://fangjiatw.com/"},
         "publisher": {"@type": "Organization", "name": "放假日曆", "url": "https://fangjiatw.com/"}},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "放假日曆", "item": "https://fangjiatw.com/"},
            {"@type": "ListItem", "position": 2, "name": "2027 繳稅行事曆", "item": URL}]},
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in F]},
    ]}
    # 全年一眼看：12 格，只放一般人最常用的（個人、房屋土地、自用車）
    MAIN = {"hb", "ha", "lic", "it", "ht", "fuel", "lb", "la", "lt"}
    grid = ""
    for m in range(1, 13):
        items = in_month(m, MAIN)
        lis = "".join(f'<li class="c-{r["cat"]}"><b>{r["name"].replace("申報期限", "申報").replace("申請期限", "申請")}</b>'
                      f'<span>{"截止 " if r["kind"] == "pay" else ""}{r["due"].month}/{r["due"].day}{"（順延）" if r["moved"] else ""}</span></li>' for r in items)
        note = f'<p class="mnote">{MONTH_NOTE[m]}</p>' if m in MONTH_NOTE else ""
        big = " big" if any(r["kind"] == "pay" and r["cat"] != "biz" for r in items) else ""
        grid += f'<div class="mon{big}"><h3>{m} 月</h3>{"<ul>" + lis + "</ul>" if lis else ""}{note}</div>'
    # 逐月明細
    rows = ""
    for m in range(1, 13):
        items = in_month(m)
        for i, r in enumerate(items):
            tag = {"pay": "繳納／申報", "apply": "申請期限", "base": "基準日"}[r["kind"]]
            moved = f'<br><small>原 {r["end"].month}/{r["end"].day} 遇假日順延</small>' if r["moved"] else ""
            if r["key"].startswith("fuel") and off(r["end"]):
                last = r["end"] - dt.timedelta(1)
                while off(last): last -= dt.timedelta(1)
                why = HOL.get(r["end"].isoformat(), "週" + wd(r["end"]))
                moved = f"<br><small>{r['end'].month}/{r['end'].day} 是{why}，建議 {last.month}/{last.day} 前繳</small>"
            rows += (f'<tr class="c-{r["cat"]}">{f"<td rowspan={len(items)}><b>{m} 月</b></td>" if i == 0 else ""}'
                     f'<td><span class="tag">{CATS[r["cat"]][0]}</span></td><td><b>{r["name"]}</b><br><small>{tag}</small></td>'
                     f'<td>{span(r)}{moved}</td><td>{r["note"] or "—"}</td></tr>')
    faq_html = "\n".join(f"    <details><summary>{q}</summary><p>{a}</p></details>" for q, a in F)
    up = f"{int(PUBLISHED[:4])} 年 {int(PUBLISHED[5:7])} 月 {int(PUBLISHED[8:])} 日"
    vat = "、".join(md(R[f"vat{i}"]["due"]) for i in range(1, 7))
    n_alarm = sum(r["kind"] != "base" for r in ROWS)
    moved_list = "、".join(f"{r['name']} {r['end'].month}/{r['end'].day}（{HOL.get(r['end'].isoformat(), '週' + wd(r['end']))}）→ {md(r['due'])}" for r in ROWS if r["moved"])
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
<meta property="og:title" content="2027 繳稅行事曆｜牌照稅 4 月、綜所稅房屋稅 5 月、地價稅 11 月">
<meta property="og:description" content="{esc(DESC)}">
<meta property="og:image" content="{OG_IMG}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:url" content="{URL}">
{fonts}
<link rel="stylesheet" href="/assets/site.css?v=13">
<link rel="stylesheet" href="/assets/post.css?v=2">
<style>
.tc{{--me:var(--brand);--home:#2370B4;--car:var(--makeup);--biz:var(--muted)}}
@media (prefers-color-scheme:dark){{:root:not([data-theme="light"]) .tc{{--home:#7DB8F0}}}}
:root[data-theme="dark"] .tc{{--home:#7DB8F0}}
.c-me{{--k:var(--me)}}.c-home{{--k:var(--home)}}.c-car{{--k:var(--car)}}.c-biz{{--k:var(--biz)}}
.kpis{{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:4px 0}}
.kpis div{{border:1px solid var(--rule);border-top:4px solid var(--k);border-radius:6px;padding:12px;background:var(--sheet)}}
.kpis b{{display:block;font-size:1.45em;line-height:1.25}}
.kpis small{{color:var(--muted)}}
.legend{{display:flex;flex-wrap:wrap;gap:6px 14px;margin:6px 0 10px;font-size:.9rem;color:var(--muted)}}
.legend span::before{{content:"";display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--k);margin-right:6px;vertical-align:-1px}}
.year{{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}}
.mon{{border:1px solid var(--rule);border-radius:8px;padding:10px 12px;background:var(--sheet);min-height:92px}}
.mon.big{{border-color:color-mix(in srgb,var(--brand) 45%,var(--rule))}}
.mon h3{{margin:0 0 6px;font-size:1rem}}
.mon ul{{list-style:none;margin:0;padding:0;display:grid;gap:5px}}
.mon li{{border-left:3px solid var(--k);padding-left:7px;line-height:1.35;font-size:.9rem}}
.mon li b{{display:block;font-weight:700}}
.mon li span{{color:var(--muted);font-size:.85rem}}
.mon ul+.mnote{{margin-top:6px}}
.mnote{{margin:0;color:var(--muted);font-size:.85rem;line-height:1.45}}
.tag{{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.8rem;font-weight:700;white-space:nowrap;color:var(--k);background:color-mix(in srgb,var(--k) 12%,transparent)}}
tr[class^="c-"] td:nth-child(n){{vertical-align:top}}
.btn-dl{{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 16px;border-radius:10px;background:var(--brand);color:var(--on-brand);font-weight:700;text-decoration:none}}
.btn-dl small{{font-weight:500;opacity:.85}}
</style>
<script type="application/ld+json">
{json.dumps(ld, ensure_ascii=False, indent=1)}
</script>
</head>
<body>
{head}

<main class="article post post-news tc">
  <div>
    <div class="crumb"><a href="/">放假日曆</a> › 2027 繳稅行事曆</div>
    <h1>2027 繳稅繳費行事曆：<br>牌照稅、綜所稅、房屋稅、地價稅幾月繳</h1>
    <div class="meta">發布日期：{up} · 最後更新：{up} · 資料來源：財政部、交通部公路局、相關稅法</div>
  </div>

  <div class="answer">
    2027 年一般家庭要記的四段：<b>牌照稅 4/1～{md(R['lic']['due'])}</b>、<b>綜所稅與房屋稅 5/1～{md(R['it']['due'])}</b>（同一個月兩筆）、<b>公路養管費（原汽燃費）7/1～{md(R['fuel']['due'])}</b>、<b>地價稅 11/1～{md(R['lt']['due'])}</b>。想省房屋稅、地價稅，要在 <b>{md(R['ha']['due'])}</b> 和 <b>{md(R['la']['due'])}</b> 前申請自住優惠。
  </div>

  <section>
    <h2>2027 年最重要的繳費截止日</h2>
    <div class="kpis">
      <div class="c-car"><b>{md(R['lic']['due'])}</b><small>使用牌照稅（4 月）</small></div>
      <div class="c-me"><b>{md(R['it']['due'])}</b><small>綜合所得稅申報（5 月）</small></div>
      <div class="c-home"><b>{md(R['ht']['due'])}</b><small>房屋稅（5 月）</small></div>
      <div class="c-car"><b>{md(R['fuel']['due'])}</b><small>公路養管費（7 月）</small></div>
      <div class="c-home"><b>{md(R['lt']['due'])}</b><small>地價稅（11 月）</small></div>
    </div>
  </section>

  <p>台灣的稅費大多跟著固定月份走：房子、土地、車子的稅是政府寄繳款書來，按時繳就好；綜所稅要自己申報；真正容易錯過、又會影響稅額的，是房屋稅與地價稅的<b>自住優惠申請期限</b>。這頁把 2027 年每個月要注意的稅費排成一張表，期限遇到週末、國定假日的順延也已經算好，最後附上可以匯入手機的提醒檔。</p>

  <section>
    <h2>2027 全年繳稅月曆一眼看</h2>
    <div class="legend"><span class="c-me">個人報稅</span><span class="c-home">房屋土地</span><span class="c-car">汽機車</span><span class="c-biz">公司行號（只在明細表）</span></div>
    <div class="year">{grid}</div>
    <p class="note">這張只放一般家庭會遇到的項目；公司行號的營業稅、營所稅、營業車季繳，請看下面的逐月明細。</p>
  </section>

  <section>
    <h2>2027 每月繳稅繳費明細</h2>
    <div class="tbl"><table>
      <thead><tr><th>月份</th><th>分類</th><th>項目</th><th>期間／期限</th><th>說明</th></tr></thead>
      <tbody>{rows}</tbody>
    </table></div>
    <p class="note">期限末日遇到週末或國定假日，順延到下一個上班日，表中已經算好。2027 年被順延的有：{moved_list}。最容易忽略的是牌照稅：4/30（五）是勞動節補假，截止日變成 {md(R['lic']['due'])}。公路養管費沒有一般的順延規定，末日遇假日請提早繳。</p>
  </section>

  <section>
    <h2>省稅關鍵：3/22 房屋稅、9/22 地價稅自住申請</h2>
    <p>房屋稅和地價稅的稅率差很多，關鍵在有沒有<b>申請</b>自住優惠，戶籍遷進去不會自動適用。</p>
    <ul>
      <li><b>房屋稅：{md(R['ha']['due'])} 前申報</b>。2024 年 7 月起房屋稅 2.0 上路，非自住房屋稅率提高；本人、配偶及未成年子女全國合計 3 戶以內、有設籍而且沒有出租或營業的房屋，可以申請自住稅率（全國只有一戶、房屋現值在一定金額以下的，稅率更低）。在開徵前 40 日（3/22）前申報並核准，2027 年期就能適用，超過就從 2028 年期開始。</li>
      <li><b>地價稅：{md(R['la']['due'])} 前申請</b>。自用住宅用地稅率 2‰，一般用地從 10‰ 起跳，差距至少 5 倍。條件包括本人、配偶或直系親屬在那裡設籍、沒有出租或營業，都市土地 300 平方公尺、非都市土地 700 平方公尺內；本人、配偶和未成年受扶養親屬以一處為限。</li>
      <li><b>基準日決定誰繳</b>：房屋稅看 {md(R['hb']['due'])}、地價稅看 {md(R['lb']['due'])} 那天的登記所有權人，當天名下有房地就要繳全期，不按持有天數分攤。買賣房子時，買賣雙方常會在契約裡約定怎麼分攤，簽約前可以先問清楚。</li>
    </ul>
    <p>已經核准過、使用情形沒有改變的人，不用每年重新申請。想先估地價稅大概多少，可以看<a href="/2026/land-value-tax/">地價稅試算與繳納說明</a>。</p>
  </section>

  <section>
    <h2>每月、每兩個月要繳的</h2>
    <ul>
      <li><b>營業稅</b>：一般營業人每兩個月一期，單月 15 日前申報上兩個月。2027 年截止日是 {vat}。</li>
      <li><b>健保費</b>：由公司或公會代扣的人不用自己繳；自己投保（例如失業期間在區公所投保）的人，健保署每月寄繳款單，在次月底前繳。</li>
      <li><b>國民年金</b>：沒有參加勞保、公保等的 25～65 歲國民會被納保，勞保局每兩個月寄一次繳款單。</li>
      <li><b>營業車公路養管費</b>：計程車、貨車等營業用車按季繳，每年 3、6、9、12 月。</li>
    </ul>
  </section>

  <section>
    <h2>不固定時間、有事才要申報的稅</h2>
    <div class="tbl"><table>
      <thead><tr><th>情況</th><th>要申報的稅</th><th>期限</th></tr></thead>
      <tbody>
        <tr><td>賣房子、土地</td><td>房地合一所得稅</td><td>完成移轉登記的隔天起 30 天內</td></tr>
        <tr><td>賣土地</td><td>土地增值稅</td><td>訂約後 30 天內申報移轉現值</td></tr>
        <tr><td>買房子</td><td>契稅</td><td>立契後 30 天內</td></tr>
        <tr><td>送錢、送房子給別人</td><td>贈與稅</td><td>一年內贈與總額超過免稅額時，贈與後 30 天內</td></tr>
        <tr><td>家人過世</td><td>遺產稅</td><td>過世後 6 個月內</td></tr>
      </tbody>
    </table></div>
    <p class="note">贈與稅每人每年有 244 萬元免稅額（財政部每年依物價指數檢討，以當年公告為準）。房地產交易的稅很複雜，金額大時建議請地政士或會計師協助。</p>
  </section>

  <section>
    <h2>晚繳會怎樣？</h2>
    <ul>
      <li><b>稅（綜所稅、房屋稅、地價稅、牌照稅等）</b>：每逾 3 天加徵 1% 滯納金，最高加到 10%；逾期 30 天還沒繳，移送法務部行政執行署強制執行。</li>
      <li><b>公路養管費</b>：逾期沒繳，依公路法處 300～3,000 元罰鍰。</li>
      <li><b>牌照稅沒繳還開車上路</b>：被查到要另外處罰，不只是補稅。</li>
    </ul>
    <p>怕忘記的話，房屋稅、地價稅、牌照稅可以向稅捐處申請<b>自動轉帳繳稅</b>，到期直接從帳戶扣款。繳稅管道也很多：超商（金額 3 萬元以下）、信用卡、行動支付、網路 ATM、臨櫃都可以，信用卡繳稅可能有手續費，以發卡銀行公告為準。</p>
  </section>

  <section>
    <h2>把繳稅截止日加進手機行事曆</h2>
    <p>下載行事曆檔（.ics），就能把上面 {len(ROWS)} 個日期一次加進 Google 日曆、iPhone 或 Outlook。其中 {n_alarm} 個截止日與申請期限設有<b>3 天前早上 9 點提醒</b>。</p>
    <p><a class="btn-dl" href="/downloads/fangjiatw-2027-tax-calendar.ics" download>下載 2027 繳稅行事曆 <small>.ics</small></a></p>
    <ul>
      <li><b>iPhone</b>：用 Safari 下載後點檔案，選「加入全部」，提醒會一起匯入。</li>
      <li><b>Google 日曆</b>：用電腦開 Google 日曆 → 設定 → 匯入與匯出 → 選擇檔案 → 匯入。建議先新增一個「繳稅」日曆再匯入。Google 日曆匯入時不會帶入檔案裡的提醒，要在那個日曆的設定裡加「全天活動通知」。</li>
      <li><b>Outlook</b>：檔案 → 開啟與匯出 → 匯入／匯出 → 匯入 iCalendar（.ics）。</li>
    </ul>
    <p class="note">公司行號的營業稅、營所稅、營業車項目也在檔案裡，不需要可以匯入後刪掉；活動名稱前面有分類，方便辨認。</p>
  </section>

  <section>
    <h2>常見問題</h2>
{faq_html}
  </section>

  <section>
    <h2>繳稅日排好了，接著算稅額</h2>
    <p>5 月報稅前，可以先用試算工具估一下要繳還是會退；年終獎金、薪資扣繳也會影響最後的稅額。</p>
    <div class="related">
      <a href="/tools/income-tax/">所得稅試算<small>115 年度綜所稅，2027 年 5 月報稅用</small></a>
      <a href="/news/2027-tax-filing-changes/">2027 報稅新制<small>基本生活費 22 萬、未成年子女免稅額加 5 成</small></a>
      <a href="/news/year-end-bonus-tax-refund/">年終被扣 5% 稅，報稅會退嗎<small>預扣怎麼抵、扣繳憑單何時拿</small></a>
      <a href="/2026/land-value-tax/">地價稅試算與繳納<small>公告地價、自用住宅 2‰</small></a>
      <a href="/2027/calendar/">2027 行事曆下載<small>A4 列印 PDF、每月月曆、手機桌布</small></a>
      <a href="/2027/festivals/">2027 節日與 24 節氣<small>元宵、七夕、中元、冬至是幾號</small></a>
    </div>
  </section>

  <section>
    <h2>資料來源</h2>
    <ul>
      <li><a href="https://www.etax.nat.gov.tw/etwmain/tax-info/understanding/tax-saving-manual/local/vehicle-license-tax/ZZWWn1r" target="_blank" rel="noopener">財政部稅務入口網：使用牌照稅</a>（使用牌照稅法第 10 條，4 月開徵，營業用車 4 月、10 月分兩次）</li>
      <li><a href="https://www.etax.nat.gov.tw/etwmain/tax-info/understanding/tax-saving-manual/local/house-tax/jwmKAqG" target="_blank" rel="noopener">財政部稅務入口網：房屋稅</a>（2 月末日為納稅義務基準日、5 月開徵）</li>
      <li><a href="https://www.etax.nat.gov.tw/etwmain/announcement/news/RPvYRgz" target="_blank" rel="noopener">財政部稅務入口網新聞：房屋稅自住優惠申報期限</a>（開徵前 40 日）</li>
      <li><a href="https://www.etax.nat.gov.tw/etwmain/announcement/news/OMoYQ2E" target="_blank" rel="noopener">財政部稅務入口網新聞：地價稅納稅義務基準日與自用住宅申請</a>（8/31 基準日、9/22 前申請）</li>
      <li><a href="https://www.etax.nat.gov.tw/etwmain/tax-info/understanding/tax-q-and-a/national/individual-income-tax/withheld-rule/rule/BZYB5p2" target="_blank" rel="noopener">財政部稅務入口網：扣繳憑單申報期限</a>（所得稅法第 92 條）</li>
      <li><a href="https://www.etax.nat.gov.tw/etwmain/attachments/194b24p" target="_blank" rel="noopener">財政部：115 年稅務行事曆</a>（綜所稅、營所稅、營業稅等申報期間與順延方式）</li>
      <li><a href="https://www.ey.gov.tw/Page/88F151FFCE5C741E/d2f4d254-63e2-426e-a7e5-897be1c50a77" target="_blank" rel="noopener">行政院：汽燃費更名為公路養管費</a>、<a href="https://www.mvdis.gov.tw/" target="_blank" rel="noopener">監理服務網</a>（繳費查詢）</li>
      <li><a href="https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=G0340001&amp;flno=20" target="_blank" rel="noopener">全國法規資料庫：稅捐稽徵法第 20 條</a>（滯納金）</li>
      <li><a href="https://www.dgpa.gov.tw/informationlist?uid=30" target="_blank" rel="noopener">行政院人事行政總處：116 年政府行政機關辦公日曆表</a>（假日順延依據）</li>
    </ul>
    <p class="note">財政部 116 年稅務行事曆正式公告後，本站會再核對一次。實際應繳金額與期限以繳款書和主管機關公告為準。</p>
  </section>

  <section>
    <h2>更新紀錄</h2>
    <div class="tbl"><table>
      <thead><tr><th>日期</th><th>內容</th></tr></thead>
      <tbody>
        <tr><td>2026/12/19</td><td>發布：2027 全年繳稅繳費 {len(ROWS)} 個日期（含假日順延）、房屋稅與地價稅自住申請期限、晚繳罰則、行事曆提醒檔下載</td></tr>
      </tbody>
    </table></div>
  </section>
</main>

<footer><a href="/about/">關於我們</a> · <a href="/privacy/">隱私權政策</a> · <a href="/disclosure/">聯盟連結揭露</a><br>資料來源：財政部、交通部公路局、全國法規資料庫、行政院人事行政總處。本站僅供參考，實際稅額與期限以繳款書及稅務機關公告為準。</footer>

<script src="/assets/post.js?v=2" defer></script>
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{{"token": "4c058fe6d8d047d290cd5fe7c73a3d15"}}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
"""

def main():
    (ROOT / "downloads").mkdir(exist_ok=True)
    (ROOT / "downloads/fangjiatw-2027-tax-calendar.ics").write_bytes(ics())
    out = ROOT / "2027/tax-calendar/index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    io.open(out, "w", encoding="utf-8", newline="\n").write(page_html())
    for r in sorted(ROWS, key=lambda r: r["due"]): print(f"{r['due']} {wd(r['due'])} {'*' if r['moved'] else ' '} {r['name']}")
    print("寫入", out.relative_to(ROOT), "與 downloads/fangjiatw-2027-tax-calendar.ics；驗算通過")

if __name__ == "__main__":
    main()
