# 把共用 Header 與不阻擋顯示的字型設定套到已納入版本控制的公開頁面。
# 產生器（build-tools.mjs / build-concert.mjs）自己會讀 header.html，不用這支。
# 執行（repo 根目錄）：python _src/apply_header.py   可重複執行。
import io, re, subprocess
HEAD = io.open("_src/header.html", encoding="utf-8").read().strip()
FONTS = io.open("_src/font-links.html", encoding="utf-8").read().strip()
pat = re.compile(r'(?:<script>document\.documentElement\.classList\.add\("js"\)</script>\r?\n)*<header class="(?:top|site-head)">.*?</header>(?:\r?\n(?:<nav class="bottom-nav".*?</nav>|<script src="/assets/nav\.js[^"]*" defer></script>))*', re.S)
font_pat = re.compile(r'<link rel="preconnect" href="https://fonts\.googleapis\.com">\r?\n(?:<link rel="preconnect" href="https://fonts\.gstatic\.com" crossorigin>\r?\n)?<link rel="stylesheet" href="https://fonts\.googleapis\.com/[^"\n]+"[^>]*>(?:\r?\n<noscript><link rel="stylesheet" href="https://fonts\.googleapis\.com/[^"\n]+"></noscript>)?')
files = subprocess.check_output(["git", "ls-files", "-z", "--", "*.html"]).decode("utf-8").split("\0")
for f in files:
    if not f or f.startswith("_src/"): continue
    s = io.open(f, encoding="utf-8", newline="").read()
    t = s if f == "index.html" else pat.sub(lambda m: HEAD, s, count=1)
    t = font_pat.sub(lambda m: FONTS, t, count=1)
    if t != s:
        io.open(f, "w", encoding="utf-8", newline="").write(t); print("ok", f)
