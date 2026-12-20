"""產生 /downloads/ 的 Excel 範本。
執行（repo 根目錄）：PYTHONPATH=C:/Users/Administrator/tools/pylib python _src/build_xlsx.py
國定假日清單從 assets/tools/calc.js 讀取，和網站工具共用同一份資料。
"""
import json, subprocess, datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.workbook.properties import CalcProperties

OUT = "downloads"
HOL = json.loads(subprocess.check_output(
    ["node", "-e", "process.stdout.write(JSON.stringify(require('./assets/tools/calc.js').TW_HOL))"]))

INPUT = PatternFill("solid", fgColor="FFF4C2")   # 黃底：請填寫
HEAD = PatternFill("solid", fgColor="0F7B6C")
OUTF = PatternFill("solid", fgColor="DFF3EF")    # 綠底：自動計算
thin = Side(style="thin", color="D0D0D0")
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
FONT = "Microsoft JhengHei"
MONEY = '#,##0'
DATE = 'yyyy/m/d'


def book():
    wb = Workbook()
    wb.calculation = CalcProperties(fullCalcOnLoad=True, calcMode="autoNoTable", iterate=True, iterateCount=100, iterateDelta=0.001)
    return wb


def base(ws, title, note):
    ws.sheet_view.showGridLines = False
    ws["A1"] = title
    ws["A1"].font = Font(name=FONT, size=16, bold=True)
    ws["A2"] = note
    ws["A2"].font = Font(name=FONT, size=10, color="6B6F78")
    ws["A3"] = "黃底格子請填寫，綠底格子會自動計算。來源：放假日曆 fangjiatw.com/tools/"
    ws["A3"].font = Font(name=FONT, size=10, color="6B6F78")


def style(ws, ref, fill=None, fmt=None, bold=False, color=None):
    for row in ws[ref] if ":" in ref else [[ws[ref]]]:
        for c in row:
            c.font = Font(name=FONT, bold=bold, color=color)
            c.border = BOX
            if fill: c.fill = fill
            if fmt: c.number_format = fmt


def header(ws, row, labels, widths=None):
    for i, t in enumerate(labels):
        c = ws.cell(row=row, column=i + 1, value=t)
        c.font = Font(name=FONT, bold=True, color="FFFFFF")
        c.fill = HEAD
        c.border = BOX
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    for i, w in enumerate(widths or []):
        ws.column_dimensions[chr(65 + i)].width = w


def holiday_sheet(wb, title="假日"):
    ws = wb.create_sheet(title)
    ws["A1"], ws["B1"] = "日期", "名稱"
    style(ws, "A1:B1", HEAD, bold=True, color="FFFFFF")
    for i, (k, name) in enumerate(sorted(HOL.items()), start=2):
        ws.cell(row=i, column=1, value=dt.date.fromisoformat(k)).number_format = DATE
        ws.cell(row=i, column=2, value=name)
    ws.column_dimensions["A"].width = 14
    ws.column_dimensions["B"].width = 18
    ws["D1"] = "政府行政機關辦公日曆表 2026～2027 年的國定假日與補假。民間企業補假日期可能不同，請依公司公告增刪。"
    ws["D1"].font = Font(name=FONT, size=10, color="6B6F78")
    return ws


# ---------------- 1. 所得稅 ----------------
def income_tax():
    wb = book(); ws = wb.active; ws.title = "試算"
    base(ws, "115 年度綜合所得稅試算（116 年 5 月申報）",
         "簡化試算：全部合併計稅，未含分開計稅、股利、儲蓄投資等項目；基本生活費依 115 年度每人 220,000 元計算。")
    ws.column_dimensions["A"].width = 34; ws.column_dimensions["B"].width = 16; ws.column_dimensions["C"].width = 44
    rows = [
        # (label, value/formula, kind, note)
        ("申報身分", "單身", "in", "選「單身」或「已婚」"),
        ("本人全年薪資", 600000, "in", ""),
        ("配偶全年薪資", 0, "in", "單身填 0"),
        ("其他所得（利息、租金等）", 0, "in", "全戶合計"),
        ("一般免稅人數", 1, "in", "本人、配偶及一般受扶養親屬（未滿 70 歲、已成年）"),
        ("70 歲以上或未成年子女人數", 0, "in", "免稅額 151,500 元的人數（含本人、配偶）"),
        ("其中 6 歲以下子女人數", 0, "in", "幼兒學前特別扣除額"),
        ("列舉扣除額合計", 0, "in", "沒有就填 0，會自動比較標準扣除額"),
        ("全年房租", 0, "in", "全家無自有房屋、租屋自住才填；扣除上限 18 萬"),
        ("已被扣繳的稅款", 0, "in", "看扣繳憑單，算退補稅用"),
        (None,),
        ("所得總額", "=B6+B7+B8", "out", ""),
        ("免稅額", "=B9*101000+B10*151500", "out", ""),
        ("一般扣除額（標準或列舉取大）", '=MAX(IF(B5="已婚",272000,136000),B12)', "out", ""),
        ("薪資所得特別扣除額", "=MIN(B6,227000)+MIN(B7,227000)", "out", ""),
        ("幼兒學前＋房屋租金特別扣除額", '=IF(B11>0,150000+(B11-1)*225000,0)+MIN(B13,180000)', "out", "只有租金扣除額有排富"),
        ("基本生活費差額（含租金扣除時）", "=MAX(0,220000*(B9+B10)-(B17+B18+B20))", "out", ""),
        ("淨額（含幼兒、租金扣除）", "=MAX(0,B16-B17-B18-B19-B20-B21)", "out", ""),
        ("適用以上扣除後稅率", "=VLOOKUP(B22,級距!$A$2:$C$6,2,TRUE)", "out", ""),
        ("綜合所得淨額", "=IF(B23>=0.2,MAX(0,B16-B19-MAX(220000*(B9+B10),B17+B18+B20-MIN(B13,180000))),B22)", "out", "稅率達 20% 時，去掉租金扣除後重算差額"),
        ("適用稅率", "=VLOOKUP(B24,級距!$A$2:$C$6,2,TRUE)", "out", ""),
        ("應納稅額", "=ROUND(MAX(0,B24*B25-VLOOKUP(B24,級距!$A$2:$C$6,3,TRUE)),0)", "out", ""),
        ("退稅（正數）／補稅（負數）", "=B14-B26", "out", ""),
    ]
    r = 5
    for item in rows:
        if item[0] is None:
            r += 1; continue
        label, val, kind, note = item
        ws.cell(row=r, column=1, value=label); ws.cell(row=r, column=2, value=val); ws.cell(row=r, column=3, value=note)
        style(ws, f"A{r}", bold=(kind == "out" and label in ("應納稅額", "退稅（正數）／補稅（負數）")))
        fmt = "0%" if "稅率" in label else (None if label == "申報身分" or "人數" in label else MONEY)
        style(ws, f"B{r}", INPUT if kind == "in" else OUTF, fmt)
        ws.cell(row=r, column=3).font = Font(name=FONT, size=10, color="6B6F78")
        r += 1
    ws["B26"].font = Font(name=FONT, bold=True, size=13)
    dv = DataValidation(type="list", formula1='"單身,已婚"', allow_blank=False); ws.add_data_validation(dv); dv.add("B5")
    pass  # 房租改為輸入金額
    ws.freeze_panes = "A5"

    lv = wb.create_sheet("級距")
    header(lv, 1, ["淨額下限", "稅率", "累進差額"], [14, 10, 12])
    for i, (lo, rate, d) in enumerate([(0, .05, 0), (610001, .12, 42700), (1380001, .2, 153100), (2770001, .3, 430100), (5190001, .4, 949100)], start=2):
        lv.cell(row=i, column=1, value=lo).number_format = MONEY
        lv.cell(row=i, column=2, value=rate).number_format = "0%"
        lv.cell(row=i, column=3, value=d).number_format = MONEY
    lv["E1"] = "115 年度課稅級距（財政部公告）。應納稅額 ＝ 淨額 × 稅率 − 累進差額。"
    wb.save(f"{OUT}/fangjiatw-income-tax-115.xlsx")


# ---------------- 2. 特休 ----------------
def annual_leave():
    wb = book(); ws = wb.active; ws.title = "特休"
    base(ws, "員工特休天數計算表（勞基法第 38 條，週年制）", "填入姓名、到職日與月薪，會自動算出年資、今年特休、下次增加日與未休特休工資。")
    header(ws, 5, ["姓名", "到職日", "計算日", "年資（月）", "年資", "目前特休（天）", "下次增加日", "下次特休（天）", "月薪", "已休（天）", "未休（天）", "未休工資"],
           [12, 12, 12, 10, 14, 12, 12, 12, 12, 10, 10, 12])
    samples = [("王小明", dt.date(2020, 8, 31), 45000, 5), ("陳小華", dt.date(2024, 3, 15), 38000, 2), ("林大同", dt.date(2013, 1, 2), 60000, 10)]
    for i in range(20):
        r = 6 + i
        if i < len(samples):
            n, d, s, used = samples[i]
            ws.cell(row=r, column=1, value=n); ws.cell(row=r, column=2, value=d); ws.cell(row=r, column=9, value=s); ws.cell(row=r, column=10, value=used)
        ws[f"C{r}"] = f'=IF(B{r}="","",TODAY())'
        ws[f"D{r}"] = f'=IF(B{r}="","",DATEDIF(B{r},C{r},"M"))'
        ws[f"E{r}"] = f'=IF(B{r}="","",INT(D{r}/12)&" 年 "&MOD(D{r},12)&" 個月")'
        ws[f"F{r}"] = f'=IF(B{r}="","",IF(D{r}<6,0,IF(D{r}<12,3,IF(D{r}<24,7,IF(D{r}<36,10,IF(D{r}<60,14,IF(D{r}<120,15,MIN(30,6+INT(D{r}/12)))))))))'
        ws[f"G{r}"] = f'=IF(B{r}="","",IF(D{r}<6,EDATE(B{r},6),EDATE(B{r},(INT(D{r}/12)+1)*12)))'
        m = f"IF(D{r}<6,6,(INT(D{r}/12)+1)*12)"
        ws[f"H{r}"] = f'=IF(B{r}="","",IF({m}<12,3,IF({m}<24,7,IF({m}<36,10,IF({m}<60,14,IF({m}<120,15,MIN(30,6+INT({m}/12))))))))'
        ws[f"K{r}"] = f'=IF(B{r}="","",MAX(0,F{r}-J{r}))'
        ws[f"L{r}"] = f'=IF(OR(B{r}="",I{r}=""),"",ROUND(I{r}/30*K{r},0))'
        for col, fill, fmt in [("A", INPUT, None), ("B", INPUT, DATE), ("C", OUTF, DATE), ("D", OUTF, None), ("E", OUTF, None), ("F", OUTF, None),
                               ("G", OUTF, DATE), ("H", OUTF, None), ("I", INPUT, MONEY), ("J", INPUT, None), ("K", OUTF, None), ("L", OUTF, MONEY)]:
            style(ws, f"{col}{r}", fill, fmt)
    ws.freeze_panes = "B6"
    ws["A27"] = "特休天數：滿 6 個月 3 天、1 年 7 天、2 年 10 天、3 年 14 天、5 年 15 天，滿 10 年起每年加 1 天，最多 30 天。未休工資以月薪 ÷ 30 估算。"
    ws["A27"].font = Font(name=FONT, size=10, color="6B6F78")
    wb.save(f"{OUT}/fangjiatw-annual-leave.xlsx")


# ---------------- 3. 加班費 ----------------
def overtime():
    wb = book(); ws = wb.active; ws.title = "加班紀錄"
    base(ws, "加班費計算表（勞基法第 24、39 條）", "填入月薪後，每次加班記一列：日期、類型、時數，會自動算出加班費與當月合計。")
    ws["A5"], ws["B5"] = "月薪", 36000
    ws["A6"], ws["B6"] = "時薪（月薪 ÷ 240）", "=B5/240"
    ws["A7"], ws["B7"] = "本月加班費合計", "=SUM(D11:D60)"
    style(ws, "A5:A7", bold=True); style(ws, "B5", INPUT, MONEY); style(ws, "B6", OUTF, '#,##0.00'); style(ws, "B7", OUTF, MONEY)
    ws["B7"].font = Font(name=FONT, bold=True, size=13)
    header(ws, 10, ["日期", "類型", "時數", "加班費", "說明"], [14, 12, 8, 12, 44])
    samples = [(dt.date(2027, 3, 2), "平日", 3), (dt.date(2027, 3, 6), "休息日", 9), (dt.date(2027, 4, 5), "國定假日", 10)]
    for i in range(50):
        r = 11 + i
        if i < len(samples):
            d, t, h = samples[i]
            ws.cell(row=r, column=1, value=d); ws.cell(row=r, column=2, value=t); ws.cell(row=r, column=3, value=h)
        h = f"MIN(C{r},12)"
        ws[f"D{r}"] = (f'=IF(OR(B{r}="",C{r}=""),"",ROUND($B$6*IF(B{r}="平日",MIN(C{r},2)*4/3+MAX(MIN(C{r},4)-2,0)*5/3,'
                       f'IF(B{r}="休息日",MIN({h},2)*4/3+MAX(MIN({h},8)-2,0)*5/3+MAX({h}-8,0)*8/3,'
                       f'IF(B{r}="國定假日",8+MIN(MAX({h}-8,0),2)*4/3+MAX(MIN(MAX({h}-8,0),4)-2,0)*5/3,0))),0))')
        ws[f"E{r}"] = (f'=IF(B{r}="平日","前 2 小時 ×1⅓，第 3～4 小時 ×1⅔（每天最多 4 小時）",IF(B{r}="休息日","前 2 小時 ×1⅓，3～8 小時 ×1⅔，9～12 小時 ×2⅔",'
                       f'IF(B{r}="國定假日","加發 1 日工資，超過 8 小時同平日加班","")))')
        style(ws, f"A{r}", INPUT, DATE); style(ws, f"B{r}", INPUT); style(ws, f"C{r}", INPUT); style(ws, f"D{r}", OUTF, MONEY); style(ws, f"E{r}")
        ws[f"E{r}"].font = Font(name=FONT, size=9, color="6B6F78")
    dv = DataValidation(type="list", formula1='"平日,休息日,國定假日"', allow_blank=True); ws.add_data_validation(dv); dv.add("B11:B60")
    ws["A8"] = "國定假日、補假日期可對照「假日」工作表；民間企業補假日期可能不同。"
    ws["A8"].font = Font(name=FONT, size=10, color="6B6F78")
    ws.freeze_panes = "A11"
    holiday_sheet(wb)
    wb.save(f"{OUT}/fangjiatw-overtime.xlsx")


# ---------------- 4. 工作天數 ----------------
def workdays():
    wb = book(); ws = wb.active; ws.title = "工作天數"
    base(ws, "工作天數計算表（扣除台灣國定假日，2026～2027）", "填入開始日與結束日，自動扣掉週末與「假日」工作表裡的國定假日、補假。")
    header(ws, 5, ["項目", "開始日", "結束日", "工作天數（週休二日）", "工作天數（只休週日）", "日曆天數"], [20, 12, 12, 16, 16, 10])
    samples = [("2027 年 2 月", dt.date(2027, 2, 1), dt.date(2027, 2, 28)), ("2026 全年", dt.date(2026, 1, 1), dt.date(2026, 12, 31)),
               ("2027 全年", dt.date(2027, 1, 1), dt.date(2027, 12, 31))]
    for i in range(15):
        r = 6 + i
        if i < len(samples):
            n, a, b = samples[i]
            ws.cell(row=r, column=1, value=n); ws.cell(row=r, column=2, value=a); ws.cell(row=r, column=3, value=b)
        ws[f"D{r}"] = f'=IF(OR(B{r}="",C{r}=""),"",NETWORKDAYS(B{r},C{r},假日!$A$2:$A$200))'
        ws[f"E{r}"] = f'=IF(OR(B{r}="",C{r}=""),"",_xlfn.NETWORKDAYS.INTL(B{r},C{r},"0000001",假日!$A$2:$A$200))'
        ws[f"F{r}"] = f'=IF(OR(B{r}="",C{r}=""),"",C{r}-B{r}+1)'
        style(ws, f"A{r}", INPUT); style(ws, f"B{r}", INPUT, DATE); style(ws, f"C{r}", INPUT, DATE)
        for c in "DEF": style(ws, f"{c}{r}", OUTF)
    ws["A23"] = "幾個工作天後是哪天？"; ws["A23"].font = Font(name=FONT, bold=True)
    header_row = 24
    for i, t in enumerate(["起始日", "工作天數", "到期日", "星期"]):
        c = ws.cell(row=header_row, column=i + 1, value=t); c.font = Font(name=FONT, bold=True, color="FFFFFF"); c.fill = HEAD; c.border = BOX
    ws["A25"], ws["B25"] = dt.date(2027, 2, 1), 10
    ws["C25"] = '=IF(OR(A25="",B25=""),"",WORKDAY(A25,B25,假日!$A$2:$A$200))'
    ws["D25"] = '=IF(C25="","",MID("日一二三四五六",WEEKDAY(C25),1))'
    style(ws, "A25", INPUT, DATE); style(ws, "B25", INPUT); style(ws, "C25", OUTF, DATE); style(ws, "D25", OUTF)
    ws["A27"] = "NETWORKDAYS 包含開始日與結束日；WORKDAY 從起始日的下一個工作天開始數。2026、2027 年沒有補班日。"
    ws["A27"].font = Font(name=FONT, size=10, color="6B6F78")
    holiday_sheet(wb)
    wb.save(f"{OUT}/fangjiatw-workdays.xlsx")


# ---------------- 5. 勞健保勞退 ----------------
INS = json.loads(subprocess.check_output(
    ["node", "-e", "const I=require('./assets/tools/calc.js').INS116;process.stdout.write(JSON.stringify({li:I.li.map(([c,g])=>[c===Infinity?null:c,g]),nhi:I.nhi,pension:I.pension,liRate:I.liRate}))"]))
LI_END, NHI_END, PEN_END = len(INS["li"]) + 1, len(INS["nhi"]) + 1, len(INS["pension"]) + 1   # 級距工作表最後一列
LI_PCT = f"{round(INS['liRate'] * 100, 2):g}%"   # 勞保普通事故費率（116 年 12%）


def insurance():
    wb = book(); ws = wb.active; ws.title = "勞健保"
    base(ws, "116 年勞保、健保、勞退計算表（2027 年 1 月 1 日起）",
         "一般全職受僱勞工適用。月薪請填含固定津貼的經常性薪資；職災保險由公司全額負擔，未列入。")
    heads = ["員工", "月薪", "健保眷屬", "勞退自提%", "適用就保", "勞保級距", "健保級距", "勞退級距",
             "勞保自付", "就保自付", "健保自付", "勞退自提", "個人合計", "約實領",
             "勞保公司", "就保公司", "健保公司", "勞退公司6%", "公司合計", "人事成本"]
    header(ws, 5, heads, [10, 10, 8, 9, 8, 10, 10, 10, 9, 9, 9, 9, 10, 10, 9, 9, 9, 10, 10, 11])
    samples = [("王小明", 36000, 0, 0, "是"), ("陳小華", 52000, 2, 6, "是"), ("林大同", 120000, 1, 0, "是")]
    for i in range(30):
        r = 6 + i
        if i < len(samples):
            for c, v in zip("ABCDE", samples[i]): ws[f"{c}{r}"] = v
        e = f'B{r}=""'
        ws[f"F{r}"] = f'=IF({e},"",VLOOKUP(B{r},級距!$A$2:$B${LI_END},2,TRUE))'
        ws[f"G{r}"] = f'=IF({e},"",IF(B{r}>級距!$C${NHI_END},級距!$C${NHI_END},INDEX(級距!$C$2:$C${NHI_END},MATCH(TRUE,INDEX(級距!$C$2:$C${NHI_END}>=B{r},0),0))))'
        ws[f"H{r}"] = f'=IF({e},"",IF(B{r}>級距!$D${PEN_END},級距!$D${PEN_END},INDEX(級距!$D$2:$D${PEN_END},MATCH(TRUE,INDEX(級距!$D$2:$D${PEN_END}>=B{r},0),0))))'
        ws[f"I{r}"] = f'=IF({e},"",ROUND(F{r}*{LI_PCT}*20%,0))'
        ws[f"J{r}"] = f'=IF({e},"",IF(E{r}="否",0,ROUND(F{r}*1%*20%,0)))'
        ws[f"K{r}"] = f'=IF({e},"",ROUND(G{r}*5.17%*30%,0)*(1+MIN(3,N(C{r}))))'
        ws[f"L{r}"] = f'=IF({e},"",ROUND(H{r}*MIN(6,N(D{r}))/100,0))'
        ws[f"M{r}"] = f'=IF({e},"",I{r}+J{r}+K{r}+L{r})'
        ws[f"N{r}"] = f'=IF({e},"",B{r}-M{r})'
        ws[f"O{r}"] = f'=IF({e},"",ROUND(F{r}*{LI_PCT}*70%,0))'
        ws[f"P{r}"] = f'=IF({e},"",IF(E{r}="否",0,ROUND(F{r}*1%*70%,0)))'
        ws[f"Q{r}"] = f'=IF({e},"",ROUND(G{r}*5.17%*60%*1.56,0))'
        ws[f"R{r}"] = f'=IF({e},"",ROUND(H{r}*6%,0))'
        ws[f"S{r}"] = f'=IF({e},"",O{r}+P{r}+Q{r}+R{r})'
        ws[f"T{r}"] = f'=IF({e},"",B{r}+S{r})'
        for c in "ABCDE": style(ws, f"{c}{r}", INPUT, MONEY if c == "B" else None)
        for c in "FGHIJKLMNOPQRST": style(ws, f"{c}{r}", OUTF, MONEY)
    dv = DataValidation(type="list", formula1='"是,否"', allow_blank=True); ws.add_data_validation(dv); dv.add("E6:E35")
    dv2 = DataValidation(type="list", formula1='"0,1,2,3"', allow_blank=True); ws.add_data_validation(dv2); dv2.add("C6:C35")
    ws.freeze_panes = "C6"
    ws["A37"] = f"勞保 {LI_PCT}＋就保 1%（勞工 20%、公司 70%）；健保 5.17%（勞工 30% × 本人＋眷屬，最多 3 口；公司 60% × 1.56）；勞退公司 6%、自提 0～6%。適用就保填「否」：65 歲以上、已領勞保老年給付或外籍人士等。"
    ws["A37"].font = Font(name=FONT, size=10, color="6B6F78")

    grade_sheet(wb)
    wb.save(f"{OUT}/fangjiatw-insurance-116.xlsx")


def grade_sheet(wb):
    lv = wb.create_sheet("級距")
    header(lv, 1, ["勞保月薪下限", "勞保投保薪資", "健保投保金額", "勞退月提繳工資"], [14, 14, 14, 16])
    lo = 0
    for i, (cap, g) in enumerate(INS["li"], start=2):
        lv.cell(row=i, column=1, value=lo).number_format = MONEY
        lv.cell(row=i, column=2, value=g).number_format = MONEY
        lo = (cap or 0) + 1
    for i, g in enumerate(INS["nhi"], start=2): lv.cell(row=i, column=3, value=g).number_format = MONEY
    for i, g in enumerate(INS["pension"], start=2): lv.cell(row=i, column=4, value=g).number_format = MONEY
    lv["F1"] = "來源：勞保局勞工保險投保薪資分級表、勞工退休金月提繳分級表、健保署投保金額分級表，皆自 116 年 1 月 1 日起適用。"


# ---------------- 6. 薪資條 ----------------
def payroll():
    wb = book(); ws = wb.active; ws.title = "薪資條"
    base(ws, "116 年薪資條試算表（2027 年）",
         "所得稅預扣方式填「稅額表」或「5%」。月薪 90,501 元以上且用稅額表時，請在「稅額表金額」填入扣繳稅額表的金額。")
    heads = ["員工", "月薪", "加班費", "本月獎金", "今年已領獎金", "健保眷屬", "勞退自提%", "適用就保", "預扣方式", "稅額表金額", "其他扣款",
             "勞保級距", "健保級距", "勞退級距", "勞保＋就保", "健保", "勞退自提", "薪資預扣稅", "獎金預扣稅", "補充保費", "扣款合計", "實領"]
    header(ws, 5, heads, [10, 10, 9, 10, 11, 8, 9, 8, 9, 10, 9, 10, 10, 10, 10, 9, 9, 10, 10, 9, 10, 11])
    samples = [("王小明", 40000, 3000, 0, 0, 0, 0, "是", "稅額表", "", 0),
               ("陳小華", 45000, 0, 200000, 0, 1, 6, "是", "5%", "", 500),
               ("林大同", 100000, 0, 0, 0, 2, 0, "是", "稅額表", 1500, 0)]
    for i in range(30):
        r = 6 + i
        if i < len(samples):
            for c, v in zip("ABCDEFGHIJK", samples[i]):
                if v != "": ws[f"{c}{r}"] = v
        e = f'B{r}=""'
        ws[f"L{r}"] = f'=IF({e},"",VLOOKUP(B{r},級距!$A$2:$B${LI_END},2,TRUE))'
        ws[f"M{r}"] = f'=IF({e},"",IF(B{r}>級距!$C${NHI_END},級距!$C${NHI_END},INDEX(級距!$C$2:$C${NHI_END},MATCH(TRUE,INDEX(級距!$C$2:$C${NHI_END}>=B{r},0),0))))'
        ws[f"N{r}"] = f'=IF({e},"",IF(B{r}>級距!$D${PEN_END},級距!$D${PEN_END},INDEX(級距!$D$2:$D${PEN_END},MATCH(TRUE,INDEX(級距!$D$2:$D${PEN_END}>=B{r},0),0))))'
        ws[f"O{r}"] = f'=IF({e},"",ROUND(L{r}*{LI_PCT}*20%,0)+IF(H{r}="否",0,ROUND(L{r}*1%*20%,0)))'
        ws[f"P{r}"] = f'=IF({e},"",ROUND(M{r}*5.17%*30%,0)*(1+MIN(3,N(F{r}))))'
        ws[f"Q{r}"] = f'=IF({e},"",ROUND(N{r}*MIN(6,N(G{r}))/100,0))'
        ws[f"R{r}"] = f'=IF({e},"",IF(I{r}="5%",IF(ROUND(B{r}*5%,0)>2000,ROUND(B{r}*5%,0),0),IF(B{r}>=90501,N(J{r}),0)))'
        ws[f"S{r}"] = f'=IF({e},"",IF(N(D{r})>=90501,ROUND(D{r}*5%,0),0))'
        ws[f"T{r}"] = f'=IF({e},"",ROUND((MAX(0,N(E{r})+N(D{r})-4*M{r})-MAX(0,N(E{r})-4*M{r}))*2.11%,0))'
        ws[f"U{r}"] = f'=IF({e},"",O{r}+P{r}+Q{r}+R{r}+S{r}+T{r}+N(K{r}))'
        ws[f"V{r}"] = f'=IF({e},"",B{r}+N(C{r})+N(D{r})-U{r})'
        for c in "ABCDEFGHIJK": style(ws, f"{c}{r}", INPUT, MONEY if c in "BCDEJK" else None)
        for c in "LMNOPQRSTUV": style(ws, f"{c}{r}", OUTF, MONEY)
        ws[f"V{r}"].font = Font(name=FONT, bold=True)
    for rng, opts in [("H6:H35", '"是,否"'), ("I6:I35", '"稅額表,5%"'), ("F6:F35", '"0,1,2,3"')]:
        dv = DataValidation(type="list", formula1=opts, allow_blank=True); ws.add_data_validation(dv); dv.add(rng)
    ws.freeze_panes = "C6"
    ws["A37"] = ("加班費每月 46 小時內免稅、不計入投保薪資；獎金單次達 90,501 元預扣 5%；今年獎金累計超過健保投保金額 4 倍的部分扣 2.11% 補充保費。"
                 "預扣稅只是先繳，報稅時多退少補。")
    ws["A37"].font = Font(name=FONT, size=10, color="6B6F78")
    grade_sheet(wb)
    wb.save(f"{OUT}/fangjiatw-payroll-116.xlsx")


# ---------------- 7. 資遣費 ----------------
def months_f(a, b):
    """a 起算、b 不含，滿幾個月（和 calc.js monthsBetween 相同：EDATE 月底對齊）"""
    k0 = f"((YEAR({b})-YEAR({a}))*12+MONTH({b})-MONTH({a}))"
    return f"IF({b}<={a},0,{k0}-IF(EDATE({a},{k0})>{b},1,0))"


def severance():
    wb = book(); ws = wb.active; ws.title = "資遣費"
    base(ws, "資遣費計算表（勞基法第 16、17 條、勞工退休金條例第 11、12 條）",
         "填入到職日、離職日（最後工作日）、月平均工資與適用制度，自動算出新舊制年資、資遣費和預告期間。")
    header(ws, 5, ["姓名", "到職日", "離職日", "月平均工資", "適用制度", "改選新制日（併用才填）", "總年資", "舊制年資", "新制年資",
                   "舊制（月）", "新制（月）", "資遣費", "預告天數", "預告期間工資", "正常工時日薪"],
           [10, 12, 12, 12, 10, 13, 16, 16, 16, 10, 10, 12, 10, 13, 14])
    ws.row_dimensions[5].height = 32
    samples = [("王小明", dt.date(2023, 1, 1), dt.date(2026, 7, 15), 30000, "新制", None),
               ("陳小華", dt.date(2023, 1, 1), dt.date(2026, 7, 15), 30000, "舊制", None),
               ("林大同", dt.date(1998, 3, 1), dt.date(2026, 10, 31), 50000, "併用", dt.date(2005, 7, 1))]
    for i in range(30):
        r = 6 + i
        if i < len(samples):
            n, h, l, a, sc, sw = samples[i]
            for col, v in zip("ABCDEF", (n, h, l, a, sc, sw)):
                if v is not None: ws[f"{col}{r}"] = v
        e = f"(C{r}+1)"
        ws[f"P{r}"] = f'=IF(OR(B{r}="",C{r}=""),"",IF(E{r}="舊制",{e},IF(E{r}="併用",MIN(MAX(B{r},IF(F{r}="",DATE(2005,7,1),F{r})),{e}),B{r})))'
        ws[f"Q{r}"] = f'=IF(P{r}="","",{months_f(f"B{r}", f"P{r}")})'
        ws[f"R{r}"] = f'=IF(P{r}="","",IF(P{r}<=B{r},0,P{r}-EDATE(B{r},Q{r})))'
        ws[f"S{r}"] = f'=IF(P{r}="","",{months_f(f"P{r}", e)})'
        ws[f"T{r}"] = f'=IF(P{r}="","",IF({e}<=P{r},0,{e}-EDATE(P{r},S{r})))'
        ws[f"U{r}"] = f'=IF(P{r}="","",{months_f(f"B{r}", e)})'
        ws[f"V{r}"] = f'=IF(P{r}="","",IF({e}<=B{r},0,{e}-EDATE(B{r},U{r})))'
        txt = lambda m, d: f'INT({m}{r}/12)&" 年 "&MOD({m}{r},12)&" 月 "&{d}{r}&" 天"'
        ws[f"G{r}"] = f'=IF(P{r}="","",{txt("U", "V")})'
        ws[f"H{r}"] = f'=IF(P{r}="","",{txt("Q", "R")})'
        ws[f"I{r}"] = f'=IF(P{r}="","",{txt("S", "T")})'
        ws[f"J{r}"] = f'=IF(P{r}="","",INT(Q{r}/12)+(MOD(Q{r},12)+IF(R{r}>0,1,0))/12)'
        ws[f"K{r}"] = f'=IF(P{r}="","",MIN(6,(S{r}+T{r}/30)/12*0.5))'
        ws[f"L{r}"] = f'=IF(OR(P{r}="",D{r}=""),"",ROUND(D{r}*(J{r}+K{r}),0))'
        ws[f"M{r}"] = f'=IF(P{r}="","",IF(U{r}<3,0,IF(U{r}<12,10,IF(U{r}<36,20,30))))'
        ws[f"N{r}"] = f'=IF(OR(P{r}="",D{r}="",O{r}<=0),"",ROUND(MAX(D{r}/30,O{r})*M{r},0))'
        for col, fill, fmt in [("A", INPUT, None), ("B", INPUT, DATE), ("C", INPUT, DATE), ("D", INPUT, MONEY), ("E", INPUT, None), ("F", INPUT, DATE),
                               ("G", OUTF, None), ("H", OUTF, None), ("I", OUTF, None), ("J", OUTF, '0.000'), ("K", OUTF, '0.000'),
                               ("L", OUTF, MONEY), ("M", OUTF, None), ("N", OUTF, MONEY), ("O", INPUT, MONEY)]:
            style(ws, f"{col}{r}", fill, fmt)
        ws[f"L{r}"].font = Font(name=FONT, bold=True)
    for col in "PQRSTUV":
        ws.column_dimensions[col].hidden = True
    dv = DataValidation(type="list", formula1='"新制,舊制,併用"', allow_blank=True); ws.add_data_validation(dv); dv.add("E6:E35")
    ws.freeze_panes = "B6"
    notes = ["新制：每滿 1 年 0.5 個月平均工資，未滿 1 年按比例（零頭天數 ÷ 30 換算成月），最高 6 個月。2005/7/1 以後到職一律新制。",
             "舊制：每滿 1 年 1 個月平均工資，剩餘月數按比例，未滿 1 個月以 1 個月計，沒有上限。併用：改選新制日之前用舊制、之後用新制。",
             "要試算當天才預告時的工資，請在 O 欄填最近一個月正常工時換算的日薪。試算取正常工時日薪與月平均工資 ÷ 30 中較高者。",
             "適用制度空白時視為新制。年資算到離職日當天。P～V 欄是隱藏的計算欄，請勿刪除。"]
    for i, t in enumerate(notes):
        ws[f"A{37 + i}"] = t
        ws[f"A{37 + i}"].font = Font(name=FONT, size=10, color="6B6F78")
    wb.save(f"{OUT}/fangjiatw-severance.xlsx")


# ---------------- 8. 勞退退休金 ----------------
PEN = json.loads(subprocess.check_output(
    ["node", "-e", "process.stdout.write(JSON.stringify(require('./assets/tools/calc.js').PEN))"]))


def pension():
    wb = book(); ws = wb.active; ws.title = "勞退試算"
    base(ws, "勞退新制退休金試算表（勞工退休金條例）",
         "填入年齡、月薪與提繳比例，逐年估算勞退個人專戶累積金額，並依勞保局公式算出月退休金。")
    ws.column_dimensions["A"].width = 22
    inputs = [("目前年齡", 30, None), ("預計請領年齡（60～70）", 65, None), ("目前月薪", 40000, MONEY), ("專戶目前累積金額", 0, MONEY),
              ("已提繳年資（年）", 0, None), ("自提比例（0～6%）", 0, '0%'), ("雇主提繳比例（至少 6%）", 0.06, '0%'),
              ("薪資年成長率", 0.0144, '0.00%'), ("投資報酬率（年）", 0.03, '0.00%')]
    for i, (label, v, fmt) in enumerate(inputs):
        r = 5 + i
        ws[f"A{r}"], ws[f"B{r}"] = label, v
        style(ws, f"A{r}", bold=True); style(ws, f"B{r}", INPUT, fmt)
    outs = [("再提繳年數", "=MAX(0,B6-B5)", None),
            ("請領時專戶累積", '=IF(B15=0,B8,ROUND(INDEX(G26:G85,B15),0))', MONEY),
            ("其中：不自提時", '=IF(B15=0,B8,ROUND(INDEX(H26:H85,B15),0))', MONEY),
            ("平均餘命（年）", "=VLOOKUP(MIN(85,MAX(60,B6)),平均餘命!A2:B27,2,FALSE)", None),
            ("期初年金現值因子", f"=(1-(1+{PEN['rate']})^-B18)/(12*((1+{PEN['rate']})^(1/12)-1))*(1+{PEN['rate']})^(1/12)", '0.000000000'),
            ("月退休金", '=IF(B9+B15>=15,ROUND(B16/B19/12,0),"年資未滿 15 年，只能一次領")', MONEY),
            ("月退休金（不自提）", '=IF(B9+B15>=15,ROUND(B17/B19/12,0),"-")', MONEY),
            ("每年提繳累積係數", "=IF(B13=0,12,((1+((1+B13)^(1/12)-1))^12-1)/((1+B13)^(1/12)-1))", '0.000000')]
    for i, (label, f, fmt) in enumerate(outs):
        r = 15 + i
        ws[f"A{r}"], ws[f"B{r}"] = label, f
        style(ws, f"A{r}", bold=True); style(ws, f"B{r}", OUTF, fmt)
    ws["B16"].font = Font(name=FONT, bold=True, size=13); ws["B20"].font = Font(name=FONT, bold=True, size=13)
    ws.column_dimensions["B"].width = 16
    header(ws, 25, ["年度序", "年齡", "月薪", "月提繳工資", "雇主月提繳", "自提月提繳", "年底累積", "不自提累積"])
    for c, w in zip("CDEFGH", [12, 12, 12, 12, 14, 14]):
        ws.column_dimensions[c].width = w
    for i in range(60):
        r = 26 + i
        ws[f"A{r}"] = f'=IF({i}<$B$15,{i},"")'
        ws[f"B{r}"] = f'=IF(A{r}="","",$B$5+A{r})'
        ws[f"C{r}"] = f'=IF(A{r}="","",$B$7*(1+$B$12)^A{r})'
        ws[f"D{r}"] = f'=IF(A{r}="","",IFERROR(INDEX(級距!$D$2:$D${PEN_END},MATCH(TRUE,INDEX(級距!$D$2:$D${PEN_END}>=C{r},0),0)),150000))'
        ws[f"E{r}"] = f'=IF(A{r}="","",ROUND(D{r}*MAX(6%,$B$11),0))'
        ws[f"F{r}"] = f'=IF(A{r}="","",ROUND(D{r}*MIN(6%,$B$10),0))'
        prev_g = "$B$8" if i == 0 else f"G{r - 1}"
        prev_h = "$B$8" if i == 0 else f"H{r - 1}"
        ws[f"G{r}"] = f'=IF(A{r}="","",{prev_g}*(1+$B$13)+(E{r}+F{r})*$B$22)'
        ws[f"H{r}"] = f'=IF(A{r}="","",{prev_h}*(1+$B$13)+E{r}*$B$22)'
        for col, fmt in [("A", None), ("B", None), ("C", MONEY), ("D", MONEY), ("E", MONEY), ("F", MONEY), ("G", MONEY), ("H", MONEY)]:
            style(ws, f"{col}{r}", OUTF, fmt)
    notes = ["月退休金 ＝ 專戶金額 ÷ 期初年金現值因子 ÷ 12（勞保局公式，利率 1.1473%，平均餘命依 111 年全國簡易生命表，113 年 4 月 1 日起適用）。",
             "提繳年資滿 15 年才能選月退休金，未滿只能一次領。月退休金領到平均餘命為止，每季發給。",
             "每月提繳以月底存入、按月複利估算；實際收益每年不同，勞退基金另有不低於 2 年期定存利率的保證收益。"]
    for i, t in enumerate(notes):
        ws[f"D{5 + i}"] = t
        ws[f"D{5 + i}"].font = Font(name=FONT, size=10, color="6B6F78")
    lf = wb.create_sheet("平均餘命")
    header(lf, 1, ["請領年齡", "月退採計平均餘命（年）"], [12, 22])
    for i, (age, t) in enumerate(sorted(PEN["life"].items(), key=lambda x: int(x[0])), start=2):
        lf.cell(row=i, column=1, value=int(age)); lf.cell(row=i, column=2, value=t)
    lf["D1"] = "來源：勞保局「月退休金之平均餘命」（111 年全國簡易生命表，113 年 4 月 1 日起適用）。85 歲以上以 85 歲計。"
    grade_sheet(wb)
    wb.save(f"{OUT}/fangjiatw-pension.xlsx")


# ---------------- 9. 勞保老年年金 ----------------
def rule_f(x):
    """一次給付月數：前 15 年每年 1 個月，超過的部分每年 2 個月"""
    return f"IF(({x})<=15,({x}),15+2*(({x})-15))"


def labor_insurance_pension():
    wb = book(); ws = wb.active; ws.title = "勞保年金試算"
    base(ws, "勞保老年年金試算表（勞工保險條例第 58～59 條）",
         "填入出生年次、勞保年資、平均月投保薪資和請領年齡，自動算出 A／B 式擇優的月領年金、提前或延後增減給、老年一次金與一次請領比較。")
    ws.column_dimensions["A"].width = 41; ws.column_dimensions["B"].width = 18
    inputs = [("出生年次（民國）", 79, None), ("目前年齡", 36, None), ("目前勞保年資（年，可含小數）", 12, '0.0'),
              ("平均月投保薪資（最高 45,800）", 45800, MONEY), ("預計請領年齡", 65, None),
              ("持續工作加保到請領年齡（是／否）", "是", None), ("98/1/1 前已有勞保年資（是／否）", "否", None),
              ("一次請領平均月投保薪資（前 3 年）", None, MONEY), ("目前已累積的逾 60 歲年資", 0, '0.0')]
    for i, (label, v, fmt) in enumerate(inputs):
        r = 5 + i
        ws[f"A{r}"], ws[f"B{r}"] = label, v
        style(ws, f"A{r}", bold=True); style(ws, f"B{r}", INPUT, fmt)
    for ref in ("B10", "B11"):
        dv = DataValidation(type="list", formula1='"是,否"', allow_blank=False); ws.add_data_validation(dv); dv.add(ref)
    pre = "(B15-B22)"
    outs = [("法定請領年齡", "=IF(B5<=46,60,MIN(65,60+B5-46))", None),
            ("請領時勞保年資", '=B7+IF(B10="是",MAX(0,B9-B6),0)', '0.0'),
            ("提前（－）／延後（＋）年數", "=B9-B14", None),
            ("增減給比例", "=IF(B15>=15,MAX(-5,MIN(5,B16))*4%,0)", '0%'),
            ("A 式：× 年資 × 0.775% ＋ 3,000", "=ROUND(MIN(B8,45800)*B15*0.775%+3000,0)", MONEY),
            ("B 式：× 年資 × 1.55%", "=ROUND(MIN(B8,45800)*B15*1.55%,0)", MONEY),
            ("每月老年年金（終身）", '=IF(B15<15,"請核對國保年資",IF(B16<-5,"最早 "&(B14-5)&" 歲請領",'
                                  'ROUND(MAX(MIN(B8,45800)*B15*0.775%+3000,MIN(B8,45800)*B15*1.55%)*(1+B17),0)))', MONEY),
            ("老年一次金（年資未滿 15 年）", '=IF(OR(B15>=15,B15<=0),"-",IF(B9<B14,"滿 "&B14&" 歲請領",ROUND(MIN(B8,45800)*B15,0)))', MONEY),
            ("請領時累計的逾 60 歲年資", '=MIN(MAX(0,B13),B7,MAX(0,B6-60))+IF(B10="是",MAX(0,B9-MAX(B6,60)),0)', '0.0'),
            ("一次請領給付月數", f"=MIN(IF(B22>0,50,45),MIN(45,{rule_f(pre)})+{rule_f(pre + '+MIN(5,B22)')}-{rule_f(pre)})", '0.0'),
            ("一次請領老年給付", '=IF(AND(B11="是",B12>0,OR(AND(B9>=60,B15>=1),AND(B9>=55,B15>=15),AND(B9>=50,B15>=25))),ROUND(MIN(B12,45800)*B23,0),"-")', MONEY),
            ("回本年數（一次金 ÷ 每年年金）", '=IF(COUNT(B24,B20)=2,ROUND(B24/B20/12,1),"-")', '0.0')]
    for i, (label, f, fmt) in enumerate(outs):
        r = 14 + i
        ws[f"A{r}"], ws[f"B{r}"] = label, f
        style(ws, f"A{r}", bold=True); style(ws, f"B{r}", OUTF, fmt)
    ws["B20"].font = Font(name=FONT, bold=True, size=13)
    ws["D4"], ws["E4"], ws["F4"] = "請領年齡", "增減給", "每月年金（年資同 B15）"
    for c in ("D4", "E4", "F4"):
        ws[c].font = Font(name=FONT, bold=True, color="FFFFFF"); ws[c].fill = HEAD; ws[c].border = BOX
    ws.column_dimensions["D"].width = 10; ws.column_dimensions["E"].width = 10; ws.column_dimensions["F"].width = 22
    for i in range(16):
        r = 5 + i
        ws[f"D{r}"] = f"=$B$14-5+{i}"
        ws[f"E{r}"] = f'=IF(D{r}>$B$14+5,"",MAX(-5,MIN(5,D{r}-$B$14))*4%)'
        ws[f"F{r}"] = (f'=IF(OR($B$15<15,D{r}>$B$14+5),"-",ROUND(MAX(MIN($B$8,45800)*$B$15*0.775%+3000,'
                       f'MIN($B$8,45800)*$B$15*1.55%)*(1+E{r}),0))')
        style(ws, f"D{r}", OUTF); style(ws, f"E{r}", OUTF, '0%'); style(ws, f"F{r}", OUTF, MONEY)
    notes = ["法定請領年齡：46 年次以前 60 歲，47 年次 61 歲，之後每年次加 1 歲，51 年次以後 65 歲。年資滿 15 年可提前最多 5 年請領，每年減給 4%；延後每年增給 4%，最多 20%。",
             "年金與老年一次金取加保期間最高 60 個月平均。一次請領請在 B12 另填退保當月起前 3 年平均。",
             "一次請領：年資前 15 年每年 1 個月，超過 15 年的部分每年 2 個月，最高 45 個月；60 歲以後年資最多計 5 年，合計最高 50 個月。",
             "本表按一般退職年齡及年資試算。併計國保、同一投保單位年資或其他一次請領資格，請查勞保局。",
             "右表按 B15 的同一年資比較各年齡的月領金額。試算未計入物價調整，實際金額以勞保局核定為準。"]
    for i, t in enumerate(notes):
        ws[f"A{28 + i}"] = t
        ws[f"A{28 + i}"].font = Font(name=FONT, size=10, color="6B6F78")
    wb.save(f"{OUT}/fangjiatw-labor-insurance-pension.xlsx")


if __name__ == "__main__":
    import os
    os.makedirs(OUT, exist_ok=True)
    income_tax(); annual_leave(); overtime(); workdays(); insurance(); payroll(); severance(); pension(); labor_insurance_pension()
    print("ok", sorted(os.listdir(OUT)))
