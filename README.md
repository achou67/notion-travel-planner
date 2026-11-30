# Notion Travel Planner

可自架的 Notion 旅程規劃器。擁有者用 Google 登入，在 Notion 維護多趟旅程。旅伴用分享連結免登入查看單趟行程、備註、地圖和已設定的分帳連結。購物、行李和待確認清單各自存在使用者的瀏覽器，行程與文字備註也可以下載供離線查看。

## 畫面範例

### 旅程總覽

從同一頁查看多趟旅程，點旅程卡片進入每日行程。[開啟示範總覽](https://notion-travel-rebuild-mx2pdiow.vercel.app/)

![旅程總覽顯示海岸週末、城市散策與山間小旅行](docs/screenshots/trip-home.jpg)

### 每日行程與旅程工具

行程大綱和地圖放在一起，上方可開啟購物、行李、分帳、相簿與待確認清單。示範的分帳與相簿按鈕分別連到 Splitwise 首頁和 Wikimedia Commons 的公開相片分類。

![每日行程有兩個地圖標記，上方顯示購物、行李、分帳、相簿與待確認入口](docs/screenshots/daily-map.jpg)

<details>
<summary>查看免登入旅伴的行李清單</summary>

![旅伴行李清單，顯示已勾選的證件項目和完成進度](docs/screenshots/guest-packing.jpg)

</details>

## 先在本機試用

需要 Git、Node.js 22 或以上，以及 npm。

```sh
git clone https://github.com/achou67/notion-travel-planner.git
cd notion-travel-planner
npm run demo
```

開啟 [http://localhost:4173](http://localhost:4173)。點「海岸週末」可以看行程及清單，點「查看旅伴視角」可以測試免登入介面。這個模式只讀取內建的虛構行程，免安裝依賴，也免設定帳號或環境變數。若連接埠已被使用，可在執行前用終端機設定 `PORT`。按 `Ctrl+C` 停止示範，再執行下列檢查。

```sh
npm test
npm run build
```

測試涵蓋虛構行程、Notion 資料轉換與分流、地圖座標及分享連結簽章。建置成功會產出 `public/`。要測 Google 登入、實際讀取 Notion 或建立可撤銷的分享連結，請接續完成 Vercel 部署。

## 怎麼使用與分享

你在 Notion 編輯行程，在旅程網站總覽管理分享。旅伴點開有效的分享連結，免登入就能查看單趟行程。

```mermaid
flowchart TB
    Owner(["管理者"]) -->|編輯行程| Notion["Notion 資料庫"]
    Owner -->|Google 登入| Overview["網站總覽"]
    Notion -. 唯讀資料 .-> Overview
    Overview -->|分享單趟旅程| Share["單趟旅程分享頁"]
    Guest(["旅伴"]) -->|開連結，免登入| Share

    classDef person fill:#f1f5f9,stroke:#94a3b8,color:#1e293b,stroke-width:1px;
    classDef data fill:#ecfdf5,stroke:#6ee7b7,color:#064e3b,stroke-width:1.5px;
    classDef manage fill:#ede9fe,stroke:#a78bfa,color:#3b0764,stroke-width:1.5px;
    classDef shared fill:#fce7f3,stroke:#f472b6,color:#831843,stroke-width:1.5px;

    class Owner,Guest person;
    class Notion data;
    class Overview manage;
    class Share shared;
```

- **網站總覽**供管理者和選填的登入檢視者查看所有已接入的旅程。建立與收回分享連結由管理者操作。
- **單趟分享頁**供有效連結的持有人查看該趟行程。連結可轉寄，收回後，原連結就無法再載入行程。
- **Notion 資料庫**由你在 Notion 設定誰可以開啟或編輯。旅程網站透過唯讀整合取得行程。

## 部署到 Vercel

只想看看介面，執行上面的 `npm run demo` 就可以。要接上自己的行程，請準備 **GitHub、Vercel、Notion 和 Google Cloud** 帳號，再按這五步操作。

1. **部署一次。** Fork 本 repo，從 Vercel 的 **Add New → Project** 匯入。Framework Preset 選 **Other**，沿用 repo 的建置設定，先部署取得固定的 Production 網址。若要使用自有網域，這一步先加好。
2. **接上 Notion。** 建立「旅程總表」和「每日行程」兩個資料庫，授權給同一個唯讀整合，取得整合密鑰與兩個 data source ID。欄位規格見下方的「Notion 欄位與授權」。
3. **設定 Google 登入。** 建立 Web OAuth 用戶端，將正式網址加上 `/api/auth/callback/google` 填到 Google 的 **Authorized redirect URIs**。
4. **填入設定並重新部署。** 在 Vercel 連接 **Private Blob**，把 Notion、Google 和站點設定填到 **Production** 環境變數，再重新部署。變數對照表在下方。
5. **用一筆測試行程驗收。** Google 登入後確認看得到 Notion 行程，建立分享連結並用無痕視窗開啟。收回連結後再重整，確認連結已失效。

### 設定細節

<details>
<summary>Notion 欄位與授權</summary>

建立兩個 Notion 資料庫，分別放旅程總表和每日行程。可自訂資料庫名稱，欄位名稱和型別請照表填寫。將預設的標題欄位改名即可。

| 旅程總表欄位 | Notion 型別 | 範例或規則 |
| --- | --- | --- |
| 旅程名稱 | 標題（Title） | 測試海岸週末 |
| 旅程代號 | 文字（Text） | `test-coast`。2–81 字元、首字須為小寫英文字母或數字，其餘可用小寫英數與半形連字號。每趟唯一，`demo-coast`、`demo-city`、`demo-mountain` 為示範保留值 |
| 旅程日期 | 日期（Date） | 填一天或起訖日期，起訖相差最多 365 天 |
| 地點 | 文字（Text） | 海岸小鎮，選填 |
| 時區 | 文字（Text） | `Asia/Taipei` 等 IANA 時區，留白使用 UTC |
| 分帳連結 | 網址（URL） | 選填，可能出現在分享頁 |
| 相簿連結 | 網址（URL） | 選填 |

| 每日行程欄位 | Notion 型別 | 範例或規則 |
| --- | --- | --- |
| 行程名稱 | 標題（Title） | 車站集合 |
| 旅程 | 關聯（Relation） | 指向旅程總表，並選取「測試海岸週末」那一列 |
| 日期 | 日期（Date） | 位於對應旅程的日期範圍內 |
| 時間 | 文字（Text） | `10:00`，建議使用 `HH:mm` |
| 分類 | 單選（Select） | 交通、住宿、餐飲、景點、滑雪、其他 |
| 狀態 | 單選（Select） | 規劃中、已確認、未預定。使用「未預定」可以測試待確認入口 |
| 排序 | 數字（Number） | `10`，選填 |
| 地圖連結 | 網址（URL） | 選填。帶有 `q=緯度,經度` 或 `query=緯度,經度` 時可顯示地圖標記 |
| 備註 | 文字（Text） | 選填，可加入超連結 |

先新增一列虛構旅程和一列關聯到它的行程，作為部署驗收資料。接著完成 Notion 授權。

1. 在 [Notion Integrations](https://www.notion.so/profile/integrations) 建立同工作區的 **Internal integration**，能力只開 **Read content**。將整合密鑰填入 `TRAVEL_NOTION_TOKEN`。
2. 打開兩個原始資料庫，在各自右上角的 `⋯` 選單找到 **Connections**，選取剛建立的整合。兩邊都要授權，才能查到旅程關聯及每日行程。[Notion 整合設定](https://www.notion.com/help/create-integrations-with-the-notion-api)
3. 在兩個資料庫的設定選單中，選 **Manage data sources → Copy data source ID**。旅程總表的值填入 `TRAVEL_TRIPS_SOURCE_ID`，每日行程的值填入 `TRAVEL_EVENTS_SOURCE_ID`。請用按鈕複製的來源 ID，網址中的頁面、資料庫或檢視 ID 無法用於這裡。[Notion 資料來源識別碼說明](https://developers.notion.com/guides/get-started/upgrade-guide-2025-09-03)

</details>

<details>
<summary>Google OAuth 設定</summary>

1. 在自己的 Google Cloud 專案開啟 [Google Auth Platform](https://console.cloud.google.com/auth/overview)，設定 Branding 與 Audience。若使用 **External / Testing**，在 **Test users** 加入會登入的擁有者及選填的檢視者信箱。[Google OAuth 同意畫面設定](https://developers.google.com/workspace/guides/configure-oauth-consent)
2. 在 **Clients** 建立 **Web application** 類型的 OAuth 用戶端。在 **Authorized redirect URIs** 填入正式網域加上 `/api/auth/callback/google`，例如 `https://your-project.vercel.app/api/auth/callback/google`，路徑與網域都須完全符合。[Google OAuth 用戶端設定](https://developers.google.com/identity/protocols/oauth2/web-server)
3. 將 Client ID 及 Client Secret 分別填入 `TRAVEL_GOOGLE_CLIENT_ID`、`TRAVEL_GOOGLE_CLIENT_SECRET`。在 `TRAVEL_OWNER_EMAIL` 填會實際登入的 Google 信箱。

</details>

<details>
<summary>Private Blob 與環境變數</summary>

在自己的 Vercel 專案 **Storage** 建立 **Private Blob** 並連接到 **Production**。新連線通常由 Vercel 注入 OIDC 與 `BLOB_STORE_ID`。若專案使用舊式讀寫權杖，填 `BLOB_READ_WRITE_TOKEN`；若走 OIDC，請將該變數留空，由 SDK 使用專案連線。[Vercel Private Blob 設定](https://vercel.com/docs/vercel-blob/private-storage)

在 **Settings → Environment Variables** 設定下方對應值，環境選 **Production**。[環境變數範例](.env.example)

| 變數 | 來源或填法 |
| --- | --- |
| `TRAVEL_SITE_ORIGIN` | 固定正式網域，例如 `https://your-project.vercel.app`，無尾斜線或路徑 |
| `TRAVEL_NOTION_TOKEN` | Notion 內部整合密鑰 |
| `TRAVEL_TRIPS_SOURCE_ID` | 旅程總表的 data source ID |
| `TRAVEL_EVENTS_SOURCE_ID` | 每日行程的 data source ID |
| `TRAVEL_GOOGLE_CLIENT_ID` | Google OAuth Web Client ID |
| `TRAVEL_GOOGLE_CLIENT_SECRET` | Google OAuth Web Client Secret |
| `TRAVEL_SESSION_SECRET` | 本機產生的一組隨機值 |
| `TRAVEL_OWNER_EMAIL` | 擁有者 Google 信箱，可讀行程及管理分享 |
| `TRAVEL_VIEWER_EMAIL` | 選填，一個僅能登入查閱的 Google 信箱 |
| `TRAVEL_SITE_SIGNING_KEY` | 本機產生的另一組隨機值，須為 64 字元的十六進位字串 |
| `BLOB_STORE_ID` | OIDC 連線由 Vercel 管理，通常會自動加入 |
| `BLOB_READ_WRITE_TOKEN` | 僅權杖模式使用 |

以下指令執行兩次，將兩個不同結果分別填入 session secret 和 signing key。請直接把真實密鑰填進 Vercel 的環境變數，避免貼到 AI 對話、README 或提交紀錄。更新變數後，從 **Deployments** 重新部署到 Production，設定才會生效。[Vercel 環境變數說明](https://vercel.com/docs/environment-variables)

```sh
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

</details>

<details>
<summary>驗收清單與常見卡點</summary>

- 用無痕視窗開啟正式站首頁，確認顯示 Google 登入，而未登入時無法在首頁看到私人旅程。
- 用擁有者 Google 帳號登入，打開測試旅程，確認至少一筆 Notion 行程顯示在正確日期。
- 點「分享連結」並建立連結，將完整網址複製到另一個未登入的無痕視窗，確認可讀取這一趟行程。
- 回到擁有者畫面收回連結，重整旅伴頁，確認原連結已失效。

旅伴可以轉寄有效連結。已下載的離線行程會留在原裝置，直到使用者清除離線版本或網站資料。

| 症狀 | 先確認 |
| --- | --- |
| 部署後首頁仍顯示虛構旅程 | 是否使用固定正式網域、登入相關變數是否都填到 Production、設定後是否已重新部署。如果網址帶有 `?demo=1`，請用首頁原網址重試 |
| Google 顯示 `redirect_uri_mismatch` | Google 登記的 callback 是否精確等於 `TRAVEL_SITE_ORIGIN` + `/api/auth/callback/google` |
| 登入後沒看到旅程 | Notion 整合是否可讀兩個資料庫、複製的是 data source ID、欄位名稱與型別是否相符、旅程代號與日期是否有效 |
| 看得到旅程，卻沒有每日行程 | 行程列是否用 Relation 欄位選到這趟旅程，且日期在旅程範圍內 |
| 擁有者可以登入，但無法建立分享連結 | Private Blob 是否已連接 Production，以及 signing key 是否為 64 字元十六進位值 |
| 旅伴看見 Vercel 登入畫面 | 分享連結是否使用固定正式網域，以及該網域是否被 [Deployment Protection](https://vercel.com/docs/deployment-protection) 保護 |

</details>

## 可貼給 AI 助手的提示詞

```text
請協助我從這個 repo 架設一個我自己的 Notion Travel Planner。
先閱讀 README.md、.env.example 和 vercel.json，跑 npm test、npm run build，
再開本機 demo，確認首頁和旅伴示範頁能載入。
接著依 README 引導我在自己的 Vercel、Notion、Google Cloud 帳號完成設定。
需要登入、授權或輸入真實密鑰時，告訴我操作位置與變數名稱，由我在官方介面完成。
先用虛構測試資料驗證擁有者登入、讀取 Notion、旅伴免登入與收回連結。
最後列出正式網址，以及你實際驗過和尚待我驗證的步驟。
```

## 致謝

感謝 [roy55688](https://github.com/roy55688) 開源 [Notion Travel](https://github.com/roy55688/notion-travel)。本專案參考了原專案的 Notion 旅程呈現方式，並沿用、調整了部分行程頁樣式。相關樣式的原始著作權為 `Copyright (c) 2026 roy55688`。［[原專案 MIT 授權](https://github.com/roy55688/notion-travel/blob/main/LICENSE)］

## 授權

原創程式碼採 [MIT](LICENSE)。地圖使用 Leaflet 和 OpenStreetMap。第三方資源依各自授權提供。
