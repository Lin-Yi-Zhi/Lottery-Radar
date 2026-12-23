# 刮刮樂雷達 Lottery Radar

開啟 index.html，或用靜態伺服器部署。頁面採原生 HTML、CSS 和 JavaScript，桌面導覽、手機下方導覽與右上選單皆可切換頁面。個人資料不送出，收藏、比較與主題使用 localStorage。

## 資料更新
- Node.js 22 以上從根目錄執行 npm run update。免安裝其他套件。來源為 [台灣彩券遊戲](https://www.taiwanlottery.com/instant/games/) 與 [歷史資訊](https://www.taiwanlottery.com/instant/history/) 使用的 Instant/List、Instant/Result、News/Detail。
- 每週一 10:00（台北）由本機 Codex 執行 node weekly.js。需開機、Codex 執行中、網路與 GitHub 寫入權限。可手動執行同一指令補跑。月份快照保留每月最後一次成功更新。GitHub 雲端對台彩連線曾收到 HTTP 403，因此 Actions 僅在推送與週一 14:25 核對快照完整性及時效，不會重寫資料日期。
- data/lottery.json 為原始公開欄位的整理版。線上頁面向本公開專案 main 讀取最新快照，失敗或逾時則用隨部署附上的 data/local.js。若專案改名或設為私人，請調整 js/app.js 的 init()。程式碼更新仍需重新部署。
- 已核對過的獎項按期別和公告識別碼快取。若官方更正同一篇公告，請移除對應期別的 prizes 並重新整理。官方改版時檢查 scraper.js 的 parse()。未通過張數及公告率核對的獎級保持空白。
- 每期依原始全批計算，非即時銷售或未售票頭獎位置。稅前現金返還率不計實物贈品。第 5049 期實物獎另列於詳細頁。每月統計採發行年月；歷史庫始於 2024 年。個性配對和隨機選券均不改變機率。

## 前端維護
各頁在根目錄，主要程式在 js/app.js，介面在 css/site.css，票券為原創示意插畫。幸運卡使用 Canvas 在本機生成，分享依瀏覽器能力提供檔案分享或下載。請使用正式 HTTPS 網址測試跨頁收藏與分享。
