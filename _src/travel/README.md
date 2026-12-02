# 旅遊住宿專區（/travel/）

產生器：`_src/build-travel.mjs`。它會輸出 `/travel/` 總覽頁、每篇文章頁，並更新 `sitemap.xml` 裡的 `/travel/` 網址。
春節住宿（`/2027/chunjie-stay/`）和演唱會（`/concert/`）不是這支產生的，總覽頁的「既有住宿攻略」區塊會連過去。

**現階段不放任何聯盟連結**（Agoda、Klook、KKday、Booking 等的推薦連結、追蹤參數都不行），也不要自己加廣告版位。

## 流程

1. **草稿**：寫成 `_src/travel/drafts/<slug>.html`。正式 build 不讀 `drafts/`，不會上線。
2. **本機預覽草稿**（選用）：
   ```
   node _src/build-travel.mjs --drafts
   ```
   草稿頁會輸出到 `travel/<slug>/`，頁面上標「草稿・不會上線」、加 `noindex`，不會寫進 sitemap。
   用 `.claude/launch.json` 的 `site`（port 8123）看 `http://localhost:8123/travel/`，桌機和手機寬度都要看。
   > ⚠ **預覽完一定要再跑一次不帶參數的 `node _src/build-travel.mjs`**，把草稿頁從 `travel/` 清掉。
   > 沒重跑就 commit，草稿會跟著上線。commit 前用 `git status travel/` 確認沒有草稿資料夾。
3. **查證**：逐項核對數字、日期、交通方式、票價和「資料來源」的原文一致；查不到出處的句子刪掉。
4. **發布**：把檔案從 `drafts/` 搬到 `_src/travel/`，`verified` 改成查證當天，然後：
   ```
   node _src/build-travel.mjs
   ```
   本機預覽確認後再 commit、push（要等使用者說可以上線），並到 Search Console 要求建立索引。
5. **更新**：資訊變動時改內文、改 `verified`，重跑 build。
6. **下架**：刪掉 `_src/travel/` 裡的檔案再重跑；頁面和 sitemap 網址會一起拿掉。

`travel/` 資料夾每次 build 都會整個重建，**不要手改 `travel/` 裡的檔案**，改了下次 build 就沒了。

## 檔案格式

檔名就是網址：`_src/travel/chunjie-2027-kenting.html` → `/travel/chunjie-2027-kenting/`（只能用小寫英數和 `-`）。

```
---
title: 2027 春節墾丁怎麼住｜恆春、墾丁大街、南灣住宿區域比較
short: 2027 春節墾丁住宿
desc: 40～160 字的摘要，會用在搜尋結果和 /travel/ 列表。
cat: 目的地攻略
published: 2026-12-10
verified: 2026-12-10
answer: 一段結論，先講答案。可以用 <b>粗體</b> 標重點。
sources:
  - 交通部觀光署：墾丁國家公園 | https://www.ktnp.gov.tw/...
  - 台鐵時刻表 | https://www.railway.gov.tw/...
faq:
  - 問題一？ | 答案一。
related: /2027/chunjie/, /2027/chunjie-stay/
---
  <section>
    <h2>小標題</h2>
    <p>內文……</p>
  </section>
```

| 欄位 | 必填 | 說明 |
|---|---|---|
| `title` | ✓ | 頁面 H1 和搜尋標題。第一個 `｜` 前後會在 H1 斷行。 |
| `seo_title` | | 選填。搜尋結果用的短標題；H1 仍用 `title`。 |
| `short` | ✓ | 短標題，用在麵包屑、列表、相關文章卡片。 |
| `desc` | ✓ | 40～160 字。 |
| `cat` | ✓ | 只能是 `連假規劃`、`目的地攻略`、`訂房技巧`。總覽頁依這個分組。 |
| `published` / `verified` | ✓ | `YYYY-MM-DD`；`verified` 不能早於 `published`。頁面上顯示為「最後更新」。 |
| `answer` | ✓ | 結論框，放在標題下方。 |
| `sources` | ✓ | 至少一個，每行「名稱 \| https://…」，網址必須 https。優先列官方（交通部、觀光署、台鐵、高鐵、場館官網）。 |
| `faq` | | 每行「問題 \| 答案」。會同時輸出 FAQPage 結構化資料。 |
| `related` | | 站內頁面網址，逗號分隔，以 `/` 開頭和結尾，例如 `/2027/chunjie/, /concert/`；也可以連 `/travel/<另一篇>/`。卡片標題自動讀該頁 `<title>`，網址不存在會報錯。 |

文章頁會自動附上：麵包屑、分類標籤、發布與更新日期、FAQ、資料來源、「相關攻略」（`related`）、
「其他旅遊住宿文章」（同分類優先，最多 4 篇），以及 Article／BreadcrumbList／FAQPage 結構化資料。

內文可以用網站既有的 `.tbl`（表格外框）、`.note`（灰色小字補充）、`.related`（卡片連結）樣式。

## 產生器會擋下的錯誤

- 缺必填欄位、`cat` 不在三個分類內、日期格式錯、`desc` 長度不對
- `sources` 沒有或不是 https、`faq` 格式錯、`related` 找不到站內頁面
- 文中留有 `TODO`、`待查`、`??`（避免半成品上線）
- 同一個檔名同時在 `_src/travel/` 和 `drafts/`

## 寫作原則

- 不寫沒有出處的數字（票價、車程、房價區間）。不知道就不寫。
- 房價會變動，寫「區間」或「趨勢」並註明查詢日期，不要寫成保證價格。
- 不放聯盟連結、不寫「限時優惠」「必訂」這類推銷字眼。
- 標題講清楚「哪個連假、哪裡、要解決什麼問題」。

## 其他

- 社群縮圖：有 `assets/og/travel-<slug>.png` 就用它，沒有就先用首頁縮圖（`/assets/og/home.png`）。
- 總覽頁的介紹文字、「既有住宿攻略」清單寫在 `build-travel.mjs` 開頭的 `GUIDES`／`CAT_NOTE`；改了這些要一併更新 `HUB_UPDATED` 日期（sitemap 的 lastmod 會用到）。
