# 生活時事整理（/news/）

## 流程

> **進度表：`drafts/PROGRESS.md`**（只在本機，不進 git）。開工前先讀；下面每一步做完都要更新它（已發布／草稿／待查／commit／索引狀態），其他視窗才知道做到哪。

1. **草稿**：每週排程（或手動）把候選題目寫成 `_src/news/drafts/<slug>.html`。
   `drafts/` 裡的檔案產生器完全不讀，不會上線。
2. **查證**：人工逐項核對草稿裡的數字、日期、適用對象，和「資料來源」列的官方原文一致。
   查不到官方出處的句子刪掉，不要留。
3. **發布**：把檔案從 `drafts/` 搬到 `_src/news/`，把 `verified` 改成查證當天，然後：
   ```
   PYTHONPATH=C:/Users/Administrator/tools/pylib python _src/build_news_card.py
   node _src/build-news.mjs
   PYTHONPATH=C:/Users/Administrator/tools/pylib python _src/build_og.py
   ```
   本機預覽確認後再 commit、push，並到 Search Console 要求建立索引。
   最後把這篇從 PROGRESS.md 的「草稿」移到「已發布」，填上 commit 和索引狀態。
4. **更新**：政策有新公告時，改內文、改 `verified` 日期，重跑上面兩行。
5. **下架**：直接刪掉 `_src/news/` 裡的檔案再重跑；頁面和 sitemap 網址會一起拿掉。

首頁的「生活時事整理」區塊要滿 5 篇才會出現；最新一篇的 `verified` 超過 30 天，首頁區塊會自動隱藏（文章頁不受影響）。

## 圖卡（必填）

每篇文章開頭都有一張圖卡（左邊標語＋重點數字，右邊時事插圖），列表頁和首頁的縮圖也從它裁出來。沒有圖卡，產生器會報錯。

1. 在文章欄位加 `hook`、`badge`、`imgsrc`、`stats`（格式見下方範例）。
   - `hook`：一句吸睛標語，最多 24 字，要斷行的地方放標點（，！？、）。**標語和 stats 上的每個數字都必須在 answer 或內文找得到**，否則報錯；「震驚、必看、內幕、竟然」等騙點擊字眼也會報錯。
   - `stats`：1～2 張數字卡，`標籤 | 舊值 | 新值 | 單位`，沒有新舊對照時舊值留空。
2. 插圖：照 `illust/PROMPTS.md` 的格式寫提示詞，用 Gemini 網頁版生成，圖裡不能有文字。縮成最長邊 1024px 的 JPG 存成 `illust/<slug>.jpg` 再進 git（原始大圖備份在 repo 外的 `../illust-originals/`）。
3. 產生圖卡（會輸出 assets/news/<slug>.webp、.jpg、-thumb.webp）：
   ```
   PYTHONPATH=C:/Users/Administrator/tools/pylib python _src/build_news_card.py
   ```
4. 圖片替代文字由 build-news.mjs 依標語和數字自動產生，不用手寫。檢查規則的測試：`node --test _src/news-checks.test.mjs`。

## 檔案格式

檔名就是網址：`_src/news/2027-minimum-wage.html` → `/news/2027-minimum-wage/`（只能用小寫英數和 `-`）。

```
---
title: 2027 基本工資調整｜月薪、時薪多少？哪些人受影響
short: 2027 基本工資調整重點
desc: 40～160 字的摘要，會用在搜尋結果、列表頁和首頁卡片。
cat: 職場勞工
published: 2026-11-12
verified: 2026-11-12
answer: 一段結論，先講答案。可以用 <b>粗體</b> 標重點數字。
tools: take-home-pay, insurance
hook: 月薪首度破 3 萬！每月多 1,400 元
badge: 2027/1/1 起生效
imgsrc: 勞動部、行政院
stats:
  - 每月最低工資 | 29,500 | 30,900 | 元
  - 每小時最低工資 | 196 | 205 | 元
sources:
  - 勞動部新聞稿：115 年基本工資審議結果 | https://www.mol.gov.tw/...
  - 基本工資審議辦法 | https://law.moj.gov.tw/...
faq:
  - 問題一？ | 答案一。
---
  <section>
    <h2>小標題</h2>
    <p>內文……</p>
  </section>
```

- `cat`：只能是 `職場勞工` 或 `財稅理財`。
- `tools`：`tools/` 底下的資料夾名稱，至少一個；文章會自動附上「算算看對你的影響」。
- `sources`：至少一個，網址必須是 https。優先列政府機關原文，媒體報導只當補充。
- 內文可以用網站既有的 `.tbl`（表格外框）、`.stat`、`.note` 樣式。
- 文中不能留 `TODO`、`待查`、`??`，產生器看到會直接報錯，避免半成品上線。

## 寫作原則

- 只寫已經公告的內容；「研議中」「可能」的消息要明寫是草案，並附出處。
- 不寫沒有出處的數字。不知道就不寫。
- 標題講清楚「誰、什麼時候、變多少」，不要用「驚爆」「必看」這類字眼。
