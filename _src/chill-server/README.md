# 等放假小島多人後端

靜態遊戲位於 `../../chill/`，後端提供真正的 WebSocket 房間；每房最多 20 個連線。大家看得到位置、造型、坐下、釣魚、揮手、跑圈和各自的放假倒數。浪花只帶走倒數結束的玩家，重連不會讓該玩家復活，重新進入網頁才會恢復。

## 本機試玩

```powershell
cd site/_src/chill-server
npm ci
npm run dev
```

開啟 `http://127.0.0.1:8137/chill/?room=breeze`。用另一個分頁或瀏覽器開相同房間網址，就能互相看到；點上方在線人數可修改暱稱、換房間、複製房間連結。這個網址只在本機可用。

伺服器同時提供遊戲靜態檔與 `/_island/ws`，不需要再開 Python/http-server。未連上伺服器時會清楚顯示重連狀態，單人操作仍可使用。

## Cloudflare 公開版

正式網址：https://fangjiatw-island.holiday-island-multiplayer.workers.dev/chill/?room=breeze

2026-12-10 已部署。遊戲靜態檔與多人 WebSocket 後端由同一個 Worker 提供；`multiplayer-config.js` 保持空的 `endpoint`，會自動連到目前網址。分享相同的 `room` 連結即可進入同一座島，首頁 `/` 也會保留房間參數並轉入 `/chill/`。

目前部署版本：`8235a6cf-66b1-4d47-8227-5d68c2da7c44`（2026-12-10 更新個人放假模式）。已在公開站台以兩個獨立 Chromium 瀏覽器設定檔加入同一個隨機測試房間，驗證台北／紐約時區的自動切換、修改個人排程及手動放假互不影響，重新整理保留手動狀態，並確認伺服器時鐘不受裝置時間影響。公開 HTTPS/WSS 整合測試、本機 27 項測試及公開瀏覽器驗收皆通過；4 個更新的公開靜態檔 SHA-256 與部署產物一致。

## 更新部署

```powershell
npx wrangler login
npm run deploy
```

`npm run deploy` 會先執行 `build-assets.mjs`，只打包遊戲需要的 11 個公開檔案，再上傳靜態檔與 Worker。原始碼、測試、依賴與其他尚未發布的文章不會上傳。`.worker-assets/` 為可重新產生的輸出資料夾。

若之後也要把原網站的 `chill/` 發布到 `fangjiatw.com`，可將該網站的 `../../chill/multiplayer-config.js` 設為：

```js
window.ISLAND_MULTIPLAYER_CONFIG={
  endpoint:'wss://fangjiatw-island.holiday-island-multiplayer.workers.dev/_island/ws'
};
```

再依原網站既有流程發布 `chill/`。目前未更動原網站部署。預設允許 Worker 本身同源、`https://fangjiatw.com` 和 `https://www.fangjiatw.com` 連線；若要使用其他正式網域，請一併修改 `wrangler.jsonc` 的 `ALLOWED_ORIGINS`。

每個房間使用一個 SQLite-backed Durable Object，透過 WebSocket Hibernation 保存連線及玩家附件。程式已包含房間容量、訊息大小與頻率限制、座標／移動速度驗證、心跳、斷線移除和指數退避重連。參考 [Cloudflare WebSocket Hibernation 範例](https://developers.cloudflare.com/durable-objects/examples/websocket-hibernation-server/)。

## 檢查

```powershell
npm test
npm run test:vacation
npm run check:worker
```

`check:worker` 僅打包預檢，不會發布。可用 `npm run dev:worker` 在本機啟動與正式環境相同的 Durable Object 實作（預設 port 8138）。

另開終端機，可以對本機 Worker 執行同一組真實連線整合測試：

```powershell
$env:ISLAND_TEST_BASE='http://127.0.0.1:8138'
node --test test/integration.test.mjs
Remove-Item Env:ISLAND_TEST_BASE
```

公開版也可用相同方式檢查，將 `ISLAND_TEST_BASE` 改成 `https://fangjiatw-island.holiday-island-multiplayer.workers.dev`。測試會建立獨立的隨機房間，結束後關閉所有測試連線。

## 個人放假模式

「玩家設定 → 放假時間設定」可設定每週開始與結束的星期、時間，預設為週五 18:00 至週一 08:00。依玩家裝置本地時區計算，島上會顯示目前狀態、下一次切換的星期、時間及日期；預設倒數為「我的放假時間」。未設定、格式錯誤、超出範圍或開始結束完全相同的儲存資料，都回退至預設值。表單會阻止儲存無效時間，並提供「恢復預設」。

目前遊戲免登入，玩家偏好依既有架構儲存在本機瀏覽器，不提供跨裝置帳號同步。同一瀏覽器的分頁共用該玩家偏好；不同瀏覽器設定檔／裝置各自獨立。新資料使用 `holiday-island-vacation-v1`，內容是 `schedule` 與 `override`，不傳入房間或伺服器。瀏覽器禁止儲存時，本次遊玩仍套用設定，並顯示無法持久儲存的提示。

切換邏輯：

- 每秒及視窗重新取得焦點／回到前景時，以 `Date.now()` 和本地 `Date` 重新計算；進入小島、睡眠喚醒或錯過數個切換時間時，直接套用當下正確狀態。
- 開始時間包含在放假區間內，結束時間不包含；支援跨週及同一天不同時間。使用日曆日期運算維持本地鐘面時間，不以固定 168 小時推算。夏令時間不存在的時刻往後平移，重複的時刻採第一次出現。
- 「立即開始放假」持續到下一個排程結束；「結束放假」持續到下一個排程開始。手動狀態重新整理後保留，到期自動恢復每週排程；也可按「恢復每週排程」提早恢復。儲存新排程會清除手動狀態。
- 放假開始套用原有月光、星光及咖啡店燈光；結束回到日光。原有日夜切換按鈕仍可暫時調整景色，下次放假狀態變更時再套用排程景色。釣魚、坐長椅、跑圈保持可用，個人排程不觸發人物永久退場的浪花。
- 原有台灣假日／今天下班／自訂時間倒數與 8 秒浪花體驗保留為可選功能。原有伺服器 `networkNow()` 校時、WebSocket 協定及房間狀態管理未變更；個人排程不使用伺服器偏移，也不發布為多人倒數。專案目前沒有世界王或全服任務模組，共用活動應繼續使用原有伺服器時間來源。

驗收方式：

1. 開兩個獨立瀏覽器設定檔進同一房間，分別設定不同排程；跨過其中一人的開始／結束時間，確認只有該玩家的景色及狀態切換。
2. 分別使用台北、紐約等裝置時區，確認顯示的是各自本地的每週時間。週五 18:00 開始、週一 08:00 結束，重新載入及切回背景分頁後仍正確。
3. 操作立即開始／結束，重新整理驗證保留，再驗證覆寫到期或按恢復排程。放假中仍能釣魚、坐長椅、跑圈。
4. 清除儲存資料或寫入錯誤 JSON／無效星期，確認使用預設且可重新設定；嘗試儲存開始結束完全相同的排程，確認表單阻擋。
5. 執行 `npm run test:vacation`（排程、時區、夏令時間、手動覆寫與既有浪花共 18 項）、`npm test`（多人測試 9 項）及 `npm run check:worker`（僅打包，不部署）。

真實 Chromium 自動驗收另外提供 `node --test test/vacation-browser.mjs`，涵蓋同房間不同時區玩家互不影響、排程切換、重新整理、表單驗證、手機版面、損壞資料及儲存權限失敗。需先有 Playwright 及 Chromium；可用 `ISLAND_PLAYWRIGHT_PATH` 指定既有 Playwright 模組絕對路徑，`ISLAND_CHROMIUM_PATH` 指定瀏覽器執行檔。這些驗收工具不會打包上線，不增加遊戲執行時依賴或付費服務。此功能已包含於上述公開部署版本。

對公開版重跑瀏覽器驗收時，指定 `ISLAND_TEST_BASE`；每次使用隨機房間，測試結束關閉所有瀏覽器連線：

```powershell
$env:ISLAND_TEST_BASE='https://fangjiatw-island.holiday-island-multiplayer.workers.dev'
node --test test/vacation-browser.mjs
Remove-Item Env:ISLAND_TEST_BASE
```
