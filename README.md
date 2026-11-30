# Notion Travel Planner

可自架的 Notion 旅程規劃器。旅程擁有者用 Google 登入，並在 Notion 維護行程。拿到有效分享連結的旅伴可免登入查看單趟行程。

- 多旅程首頁、每日行程、備註與地圖連結。
- 購物、行李和待確認清單存於目前瀏覽器。每位旅伴可維護自己的清單。
- 可選擇下載行程與文字備註，供同一裝置離線查看。
- 授權擁有者可以建立及收回旅伴分享連結。

## 本機試用

需要 Node.js 22 或以上。執行 `npm run demo`，再開啟 [http://localhost:4173](http://localhost:4173)。示範只使用虛構資料，免安裝套件，也免設定 Notion 或 Google。首頁的「查看旅伴視角」可試用免登入分享畫面。

## 部署到 Vercel

1. 匯入自己的 repo，採用預設的 Other 框架設定。專案內的 `vercel.json` 已定義建置指令與路由。
2. 在 Notion 建立兩個資料庫，按照下表命名欄位。建立只需讀取內容的內部整合，授權它讀取兩個資料來源。將兩個 **data source ID**（資料來源 ID）填入環境變數。
3. 建立 Google OAuth Web 用戶端，將 `https://你的網域/api/auth/callback/google` 加為授權的重新導向 URI，並依 Google 的發布設定授權自己的測試帳號。
4. 在 Vercel 建立 **Private** Blob Store 並連接專案。按照 `.env.example` 填寫 Production 環境變數。 `TRAVEL_SITE_ORIGIN` 使用完整 HTTPS origin，不加路徑或尾斜線。 `TRAVEL_OWNER_EMAIL` 是允許管理分享的 Google 帳號。選填的 `TRAVEL_VIEWER_EMAIL` 可登入查閱旅程。
5. 用下方指令產生兩組不同的隨機值，分別填入 `TRAVEL_SESSION_SECRET` 和 `TRAVEL_SITE_SIGNING_KEY`。部署後以擁有者登入並打開旅程，即可建立分享連結。

```sh
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

| 旅程資料庫欄位 | Notion 型別 |
| --- | --- |
| 旅程名稱 | 標題 |
| 旅程代號 | 文字，唯一短網址代號，限小寫英數與連字號，`demo-coast` 保留給示範 |
| 旅程日期 | 日期，支援起訖 |
| 地點 | 文字 |
| 時區 | 文字，例如 `Europe/Paris`，預設 UTC |
| 分帳連結、相簿連結 | 網址，選填 |

| 行程資料庫欄位 | Notion 型別 |
| --- | --- |
| 行程名稱 | 標題 |
| 旅程 | 關聯到旅程資料庫 |
| 日期 | 日期 |
| 時間 | 文字，建議 `HH:mm` |
| 分類 | 單選，交通、住宿、餐飲、景點、滑雪或其他 |
| 狀態 | 單選，例如規劃中、已確認或未預定 |
| 排序 | 數字，選填 |
| 地圖連結 | 網址，選填。若連結含經緯度查詢參數，頁面可顯示地圖標記 |
| 備註 | 文字，支援其中的超連結 |

持有分享連結的人可以轉寄它。分享頁會提供旅程名稱、日期、行程、備註、地圖及已設定的分帳連結。收回分享會使原連結失效。已下載的離線行程會留在該裝置，直到使用者清除離線版本或清除網站資料。

## 授權

原創程式碼採 [MIT](LICENSE)。地圖使用 Leaflet 和 OpenStreetMap。第三方資源依各自授權提供。
