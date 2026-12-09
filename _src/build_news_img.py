# 生活時事圖卡的共用設定與小圖示（字型、配色、icon、箭頭）。圖卡本身由 _src/build_news_card.py 產生，資料寫在各篇文章開頭欄位。
import os, sys
from PIL import Image, ImageDraw, ImageFont

FONT_DIR = "C:/Users/Administrator/tools/fonts/"
W, H = 1200, 630
PAPER, INK, MUTED, RULE, WHITE = "#F8FAF8", "#202B26", "#5F6E66", "#E1E9E4", "#FFFFFF"
BRAND, BRAND_SOFT, ACCENT, ACCENT_SOFT = "#176B50", "#E7F4ED", "#A8521F", "#FBEDE3"
F = lambda w, s: ImageFont.truetype(FONT_DIR + f"NotoSansTC-{w}.otf", s)

# ---- 圖示：在 4 倍大的透明畫布上畫，再縮小貼上（PIL 本身不做反鋸齒）----
GOLD, GOLD_DARK = "#E9B44C", "#B9832A"

def icon(name, size, bg=False):
    S = size * 4; im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    u = S / 100   # 以 0～100 的座標作畫
    R = lambda *a: [v * u for v in a]
    if bg or name in ("coins", "clock"):   # 卡片右上角的大圖示：淺綠圓底
        d.ellipse(R(0, 0, 100, 100), fill=BRAND_SOFT)
    if name == "coins":
        for k, y in enumerate((62, 50, 38)):
            d.ellipse(R(24, y, 76, y + 22), fill=GOLD_DARK)
            d.rectangle(R(24, y + 4, 76, y + 11), fill=GOLD_DARK)
            d.ellipse(R(24, y - 7, 76, y + 15), fill=GOLD, outline=GOLD_DARK, width=int(2 * u))
        d.text((50 * u, 41 * u), "$", font=F("Black", int(16 * u)), fill=GOLD_DARK, anchor="mm")
    elif name == "clock":
        d.ellipse(R(20, 20, 80, 80), fill=WHITE, outline=BRAND, width=int(6 * u))
        for a, b in (((50, 29), (50, 36)), ((50, 64), (50, 71)), ((29, 50), (36, 50)), ((64, 50), (71, 50))):
            d.line(R(*a, *b), fill=MUTED, width=int(3 * u))
        d.line(R(50, 50, 50, 33), fill=BRAND, width=int(6 * u))
        d.line(R(50, 50, 63, 58), fill=ACCENT, width=int(6 * u))
        d.ellipse(R(45, 45, 55, 55), fill=BRAND)
    elif name == "trend":
        d.line(R(8, 80, 36, 52, 54, 66, 86, 28), fill=ACCENT, width=int(11 * u), joint="curve")
        d.polygon(R(64, 22, 94, 18, 90, 48), fill=ACCENT)
    elif name == "bill":
        d.rounded_rectangle(R(4, 24, 96, 78), radius=8 * u, fill=BRAND)
        d.rounded_rectangle(R(12, 32, 88, 70), radius=5 * u, outline=BRAND_SOFT, width=int(3 * u))
        d.ellipse(R(38, 37, 62, 65), fill=BRAND_SOFT)
    elif name == "people":
        for cx, c in ((34, MUTED), (64, BRAND)):
            d.ellipse(R(cx - 13, 14, cx + 13, 40), fill=c)
            d.pieslice(R(cx - 26, 46, cx + 26, 112), 180, 360, fill=c)
    elif name == "calendar":
        d.rounded_rectangle(R(10, 18, 90, 92), radius=10 * u, fill=WHITE)
        d.rectangle(R(10, 34, 90, 40), fill=ACCENT)
        for x in (30, 70): d.rounded_rectangle(R(x - 5, 6, x + 5, 28), radius=4 * u, fill=WHITE)
        for x in (24, 44, 64):
            for y in (50, 68): d.rectangle(R(x, y, x + 12, y + 11), fill=ACCENT)
    return im.resize((size, size), Image.LANCZOS)

def paste(im, ic, x, y):
    im.paste(ic, (int(x), int(y)), ic)

def pill(d, x, y, text, font, fg, bg, anchor_right=False):
    w = d.textlength(text, font=font) + 40
    if anchor_right: x -= w
    d.rounded_rectangle([x, y, x + w, y + 48], radius=24, fill=bg)
    d.text((x + w / 2, y + 24), text, font=font, fill=fg, anchor="mm")
    return w

def arrow(d, x, y, color):
    d.line([x, y, x + 34, y], fill=color, width=6)
    d.polygon([(x + 30, y - 12), (x + 48, y), (x + 30, y + 12)], fill=color)
