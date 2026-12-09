# 生活時事圖卡（新版，1200×630）：左邊「標語＋重點數字」，右邊時事插圖。
# 資料全部從文章檔開頭欄位讀（hook、badge、stats、imgsrc、verified），不在這裡手打數字；檢查規則在 news-checks.mjs。
# 插圖：_src/news/illust/<slug>.(png|jpg|jpeg|jfif|webp)，由 Gemini 網頁版生成（提示詞見同資料夾 PROMPTS.md）；沒有插圖就畫暫代圖示。
# 輸出 <輸出資料夾>/<slug>.webp（文內圖）、.jpg（og:image）、-thumb.webp（列表與首頁縮圖 640×360）。
# 執行（repo 根目錄）：PYTHONPATH=C:/Users/Administrator/tools/pylib python _src/build_news_card.py [輸出資料夾] [slug ...]
import os, re, sys, glob
from PIL import Image, ImageDraw, ImageChops
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_news_img import F, W, H, PAPER, INK, MUTED, RULE, WHITE, BRAND, BRAND_SOFT, ACCENT, ACCENT_SOFT, icon, paste, arrow

SRC, ILLUST = "_src/news", "_src/news/illust"
LEFT, RIGHT_X = 64, 776          # 左欄起點；右欄（插圖）起點
LW = RIGHT_X - 40 - LEFT          # 左欄寬度
PLACEHOLDER = {"職場勞工": "people", "財稅理財": "coins"}

def front(slug):
    """讀文章開頭欄位（格式同 build-news.mjs：key: value，清單用「  - a | b」）。"""
    raw = open(f"{SRC}/{slug}.html", encoding="utf-8").read().replace("\r\n", "\n")
    m = re.match(r"^---\n([\s\S]*?)\n---\n", raw)
    a, lst = {"stats": []}, None
    for line in m.group(1).split("\n"):
        it = re.match(r"^\s+-\s+(.*)$", line)
        if it and lst: a[lst].append([x.strip() for x in re.split(r"\s*\|\s*", it.group(1))]); continue
        kv = re.match(r"^(\w+):\s*(.*)$", line)
        if not kv: continue
        lst = kv.group(1) if kv.group(1) in ("stats", "sources", "faq") else None
        if lst and lst not in a: a[lst] = []
        if not lst: a[kv.group(1)] = kv.group(2).strip()
    return a

def wrap(d, text, maxw):
    """標語最多兩行：先試一行，再試在標點或空白處斷成兩行（兩行盡量等長），字級從大到小試。"""
    for size in (64, 58, 52, 46):
        f = F("Black", size)
        if d.textlength(text, font=f) <= maxw: return f, [text]
        best = None
        for i, ch in enumerate(text):
            if ch in "，！？、：；":   # 只在標點斷行，數字和單位才不會被拆開（例如「1.5 / 個月」）
                l1, l2 = text[:i + 1].rstrip(), text[i + 1:].strip()
                w1, w2 = d.textlength(l1, font=f), d.textlength(l2, font=f)
                if max(w1, w2) <= maxw and (best is None or max(w1, w2) < best[0]): best = (max(w1, w2), [l1, l2])
        if best: return f, best[1]
    raise SystemExit(f"標語放不下或沒有可斷行的標點（，！？、：；）：{text}")

def illust(slug, cat, size):
    files = [f for e in ("png", "jpg", "jpeg", "jfif", "webp") for f in glob.glob(f"{ILLUST}/{slug}.{e}")]
    if not files:   # 暫代：淺綠底＋分類圖示
        im = Image.new("RGB", (size, size), BRAND_SOFT)
        paste(im, icon(PLACEHOLDER.get(cat, "calendar"), size // 2), size // 4, size // 4)
        return im, False
    im = Image.open(files[0]).convert("RGB")
    # Gemini 的圖四周常留很多白：找出主體範圍（和左上角底色差異大的像素），外加 8% 邊距，再置中補成正方形
    bg = im.getpixel((4, 4))
    diff = Image.eval(ImageChops.difference(im, Image.new("RGB", im.size, bg)).convert("L"), lambda v: 255 if v > 24 else 0)
    x0, y0, x1, y1 = diff.getbbox() or (0, 0, *im.size)
    s = int(max(x1 - x0, y1 - y0) * 1.16); cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    sq = Image.new("RGB", (s, s), bg)
    sq.paste(im, (s // 2 - cx, s // 2 - cy))           # 超出原圖的部分是底色，不會出現黑邊
    return sq.resize((size, size), Image.LANCZOS), True

def rounded(im, r):
    mask = Image.new("L", (im.width * 4, im.height * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, mask.width, mask.height], radius=r * 4, fill=255)
    return mask.resize(im.size, Image.LANCZOS)

def draw(slug, out):
    a = front(slug)
    im = Image.new("RGB", (W, H), PAPER); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 14], fill=BRAND)

    # 上排：分類標籤＋生效日
    kf = F("Bold", 24)
    kw = d.textlength("生活時事整理", font=kf) + 36
    d.rounded_rectangle([LEFT, 44, LEFT + kw, 88], radius=22, fill=BRAND_SOFT)
    d.text((LEFT + kw / 2, 66), "生活時事整理", font=kf, fill=BRAND, anchor="mm")
    bx = LEFT + kw + 14; bw = d.textlength(a["badge"], font=kf) + 36 + 30
    d.rounded_rectangle([bx, 44, bx + bw, 88], radius=22, fill=ACCENT)
    paste(im, icon("calendar", 24), bx + 16, 54)
    d.text((bx + 16 + 30, 66), a["badge"], font=kf, fill=WHITE, anchor="lm")

    # 標語（橘色大字，最多兩行）
    hf, lines = wrap(d, a["hook"], LW)
    lh = hf.size * 1.18
    y = 112 + (2 - len(lines)) * lh / 2   # 一行時往下置中，讓數字卡位置固定
    for i, ln in enumerate(lines):
        d.text((LEFT, y + hf.size + i * lh), ln, font=hf, fill=ACCENT, anchor="ls")

    # 重點數字卡（1～2 張）
    top, bot, gap = 292, 500, 20
    n = len(a["stats"]); cw = (LW - gap * (n - 1)) / n
    uf = F("Bold", 30)
    def fits(sz):
        return all(d.textlength(new, font=F("Black", sz)) + 8 + d.textlength(unit, font=uf) <= cw - 56 for _, _, new, unit in a["stats"])
    size = next((s for s in (84, 76, 68, 60, 52) if fits(s)), None)
    if not size: raise SystemExit(f"{slug}：stats 新值加單位太長，最小字級也放不下，請縮短")
    for label, old, new, unit in a["stats"]:   # 舊值＋單位＋箭頭也要放得下
        if old and d.textlength(f"{old} {unit}".strip(), font=F("Medium", 30)) + 14 + 48 > cw - 56:
            raise SystemExit(f"{slug}：stats「{label}」的舊值太長放不下，請縮短")
    for i, (label, old, new, unit) in enumerate(a["stats"]):
        x0 = LEFT + i * (cw + gap); x1 = x0 + cw
        d.rounded_rectangle([x0 + 4, top + 6, x1 + 4, bot + 6], radius=18, fill=RULE)
        d.rounded_rectangle([x0, top, x1, bot], radius=18, fill=WHITE, outline=RULE, width=2)
        d.rounded_rectangle([x0, top, x0 + 10, bot], radius=5, fill=BRAND)
        d.rectangle([x0 + 5, top, x0 + 10, bot], fill=BRAND)
        lf2 = next((F("Bold", z) for z in (28, 26, 24, 22) if d.textlength(label, font=F("Bold", z)) <= cw - 48), None)
        if not lf2: raise SystemExit(f"{slug}：stats 標籤太長放不下，請縮短：{label}")
        d.text((x0 + 32, top + 52), label, font=lf2, fill=INK, anchor="ls")
        if old:
            of = F("Medium", 30); t = f"{old} {unit}".strip()
            ow = d.textlength(t, font=of)
            d.text((x0 + 32, top + 106), t, font=of, fill=MUTED, anchor="ls")
            d.line([x0 + 30, top + 95, x0 + 34 + ow, top + 95], fill=MUTED, width=3)
            arrow(d, x0 + 32 + ow + 14, top + 95, ACCENT)
        nf = F("Black", size); by = top + (186 if old else 162)   # 沒有舊值時數字往上，不留空洞
        d.text((x0 + 32, by), new, font=nf, fill=BRAND, anchor="ls")
        d.text((x0 + 32 + d.textlength(new, font=nf) + 8, by), unit, font=uf, fill=BRAND, anchor="ls")

    # 右欄插圖：圓角方框
    S = W - 64 - RIGHT_X
    pic, real = illust(slug, a.get("cat"), S)
    py = 44 + (500 - 44 - S) // 2 + 6
    d.rounded_rectangle([RIGHT_X + 4, py + 6, RIGHT_X + S + 4, py + S + 6], radius=28, fill=RULE)
    im.paste(pic, (RIGHT_X, py), rounded(pic, 28))

    # 頁尾：品牌＋來源與查證日
    d.line([LEFT, 536, W - 64, 536], fill=RULE, width=2)
    lf = F("Black", 36)
    d.text((LEFT, 580), "放假", font=lf, fill=INK, anchor="lm")
    d.text((LEFT + d.textlength("放假", font=lf), 580), "日曆", font=lf, fill=BRAND, anchor="lm")
    d.text((LEFT + d.textlength("放假日曆", font=lf) + 20, 582), "fangjiatw.com", font=F("Medium", 24), fill=MUTED, anchor="lm")
    v = a["verified"].replace("-", "/").replace("/0", "/")
    d.text((W - 64, 582), f"資料來源：{a['imgsrc']}　查證 {v}", font=F("Medium", 24), fill=MUTED, anchor="rm")
    im.save(out, quality=90, method=6)
    im.save(out[:-5] + ".jpg", quality=90, optimize=True, progressive=True)
    # 列表頁與首頁縮圖：中間裁成 16:9（左右各裁 40px，內容都在安全範圍內）再縮成 640×360
    cw = round(H * 16 / 9); x = (W - cw) // 2
    im.crop((x, 0, x + cw, H)).resize((640, 360), Image.LANCZOS).save(out[:-5] + "-thumb.webp", quality=82, method=6)
    return real

if __name__ == "__main__":
    outdir = sys.argv[1] if len(sys.argv) > 1 else "assets/news"
    slugs = sys.argv[2:] or sorted(os.path.basename(p)[:-5] for p in glob.glob(f"{SRC}/*.html") if "\nhook:" in open(p, encoding="utf-8").read())
    os.makedirs(outdir, exist_ok=True)
    for s in slugs:
        real = draw(s, os.path.join(outdir, s + ".webp"))
        print("ok" if real else "ok（插圖未放，用暫代圖示）", s)
