# VoltPulse

[English](README.md) | **繁體中文**

幫你記錄電動車每一次充電的個人日誌。

## 這是什麼？

每次充電時，只要輸入四個數字：目前的總里程、充電前和充電後的電量（%），以及充進去的度數（kWh）。剩下的交給 VoltPulse：它會算出你的車每 100 公里用多少電、每公里花多少錢、每個月的變化，再用霓虹風格的圖表呈現。

它由你自己架設（在自己的電腦或一台小伺服器上），你是唯一的使用者。資料存在一個你自己擁有的 SQLite 檔案裡。

![Dashboard](docs/screenshots/dashboard.jpg)

## 功能特色

- **快速輸入充電紀錄**：自動帶入上一次的總里程和充電後電量，也可以只輸入這次新增的里程。儲存前會即時預覽區間里程、推估耗電和能耗。
- **Dashboard 首頁**：總里程、最新電量、累積充電量與費用、平均能耗、每公里成本、本月里程與花費，以及每月圖表。
- **充電歷史**：依日期排序、依充電類型篩選（超級充電、公共 AC、公共 DC），可查看詳細、編輯、刪除。
- **統計分析**：近 12 個月趨勢、最高與最低能耗、充電類型比例與電價比較。
- **私人使用**：單一使用者，帳號密碼放在環境變數，所有 API 都要 Bearer token，登入失敗有次數限制。
- **資料自己掌握**：可匯出成 JSON、匯入還原，也能載入範例資料試用。
- **雙語介面**：支援英文與繁體中文，可在「設定」頁切換。選擇會記在瀏覽器裡，第一次使用時依瀏覽器語言決定。API 的錯誤訊息也會跟著語言。
- **支援手機**：電腦和手機都能使用，圖表是自繪的 SVG，沒有用圖表套件。

| 充電歷史 | 統計分析 |
|---|---|
| ![充電歷史](docs/screenshots/history.jpg) | ![統計分析](docs/screenshots/analytics.jpg) |

## 技術架構

| 部分 | 使用技術 |
|---|---|
| 前端 | Vue 3、Vite、TypeScript、Pinia、Vue Router |
| 後端 | FastAPI、SQLAlchemy、SQLite、PyJWT |
| 工具 | uv、Vitest、pytest、Docker |

## 快速開始

### 事前準備

- Node.js 22 以上
- Python 3.11 以上，以及 [uv](https://docs.astral.sh/uv/)

### 1. 啟動後端

```bash
cd backend
cp .env.example .env     # 然後編輯：設定 AUTH_USERNAME、AUTH_PASSWORD、JWT_SECRET
uv sync
uv run uvicorn app.main:create_app --factory --reload --port 8000
```

用下面的指令產生 `JWT_SECRET`：

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

缺少必要的環境變數時，伺服器會拒絕啟動。API 文件在 http://localhost:8000/docs。

### 2. 啟動前端

```bash
cd frontend
npm install
npm run dev
```

開啟 http://localhost:5173，用你在 `.env` 設定的帳號密碼登入。開發時 Vite 會把 `/api` 轉發到 `127.0.0.1:8000`，不需要額外設定。

小提示：第一次使用時，到「設定 → 資料管理 → 載入範例資料」，就能看到有資料的畫面。

### 執行測試

```bash
cd backend && uv run pytest
cd frontend && npm test
```

## 數值怎麼算

```
區間里程 = 本次總里程 − 上一筆總里程
推估耗電 = (上次充電後 SOC − 本次充電前 SOC) / 100 × 電池容量
平均能耗 = 推估耗電 / 區間里程 × 100        (kWh/100km)
```

第一筆紀錄以「設定」裡的初始里程與初始 SOC 作為基準。電池容量也要在設定裡填（請查車輛規格表，不少中型電動車約 75–80 kWh）。

## 設定

後端的設定都是環境變數（或寫在 `backend/.env`）。

| 變數 | 必填 | 說明 |
|---|---|---|
| `AUTH_USERNAME` | 是 | 登入帳號 |
| `AUTH_PASSWORD` | 是 | 登入密碼，至少 8 個字元 |
| `JWT_SECRET` | 是 | token 簽章密鑰，至少 32 個字元。更換後所有人都會被登出 |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | | token 有效時間，預設 10080（7 天） |
| `DATABASE_URL` | | 預設 `sqlite:///./data/voltpulse.db` |
| `CORS_ORIGINS` | | 前端網址，逗號分隔。預設是 Vite 開發伺服器 |
| `ENABLE_DOCS` | | 是否提供 `/docs`，預設 `true`，正式環境建議 `false` |
| `LOGIN_THROTTLE_ENABLED` | | 是否依來源 IP 限制登入失敗次數，預設 `true` |
| `LOGIN_MAX_ATTEMPTS`、`LOGIN_LOCK_SECONDS` | | 預設失敗 5 次，鎖 300 秒 |
| `CLIENT_IP_HEADER` | | 存放真實 client IP 的標頭，例如 Cloudflare 後面用 `CF-Connecting-IP` |

前端（build 時）：後端在不同網域時，用 `VITE_API_BASE_URL` 指向後端；留空就是呼叫同網域的 `/api`。見 `frontend/.env.example`。

## 部署

前端和後端各有一個 Dockerfile，可以分開部署，包括放在不同網域。

**後端**（Python 3.12）：

```bash
cd backend
docker build -t voltpulse-backend .
docker run -d --name voltpulse-backend -p 8000:8000 \
  -v voltpulse-data:/data \
  -e AUTH_USERNAME=admin -e AUTH_PASSWORD='長密碼' -e JWT_SECRET='至少32字元' \
  -e CORS_ORIGINS=https://voltpulse.example.com \
  -e ENABLE_DOCS=false \
  voltpulse-backend
```

- 一定要在 `/data` 掛 volume。SQLite 檔放在那裡，沒掛的話容器重建後資料會消失。
- 刻意只跑 1 個 worker，因為登入失敗的計數存在記憶體裡。

**前端**（nginx）：

```bash
cd frontend
docker build --build-arg VITE_API_BASE_URL=https://api.example.com/api -t voltpulse-frontend .
docker run -p 8080:8080 voltpulse-frontend
```

前後端在不同網域時，三個地方要對齊：後端的 `CORS_ORIGINS` 填前端網址、前端 build 時帶 `VITE_API_BASE_URL`、`frontend/nginx.conf` 的 `connect-src` 加上後端網址。如果改成同一個網域，就把 `nginx.conf` 裡註解掉的 `/api/` 轉發區塊打開。

## 安全備註

- 正式環境請用 HTTPS，否則密碼和 token 會以明文傳輸。
- 放在 Cloudflare 後面時，設 `CLIENT_IP_HEADER=CF-Connecting-IP`，登入限制才會依真實 IP 計算。任何能直接連到後端的人都可以偽造這個標頭，所以後端只能接受來自 Cloudflare 的流量（用 Cloudflare Tunnel，或用防火牆只放行 Cloudflare 的 IP 段）。
- 放在其他反向代理後面時，把 `FORWARDED_ALLOW_IPS` 設成代理的 IP，讓 uvicorn 採用 `X-Forwarded-For`。後端可以被直接連到時，不要設成 `*`。
- 前端把 token 存在 `localStorage`，任何跨站腳本漏洞都讀得到它。這個 App 不載入第三方腳本，可以降低風險。


## API 概覽

所有端點都在 `/api` 底下。除了 `health` 和 `auth/login`，都需要 `Authorization: Bearer <token>`。互動式文件在 `/docs`。

| Method | Path | 說明 |
|---|---|---|
| GET | `/health` | 健康檢查（公開） |
| POST | `/auth/login` | 送出 `{username, password}`，回傳 `{access_token, token_type, expires_in}`（公開） |
| GET | `/auth/me` | 目前登入者 |
| GET、PUT | `/settings` | 車輛設定 |
| GET | `/records` | 列表，查詢參數：`type`、`sort`、`limit`、`offset` |
| POST | `/records` | 新增 |
| GET、PUT、DELETE | `/records/{id}` | 讀取、更新、刪除單筆 |
| DELETE | `/records` | 刪除所有紀錄 |
| GET | `/data/export` | 匯出設定與紀錄 |
| PUT | `/data/import` | 以給定的 JSON 取代所有資料 |

送出 `Accept-Language` 標頭（`en` 或 `zh-TW`）就能取得該語言的錯誤訊息，前端會自動帶上。

伺服器會驗證每一筆紀錄：SOC 介於 0 到 100 且 `socAfter > socBefore`、`energyKwh > 0`、里程必須落在前一筆與後一筆之間。錯誤會以 FastAPI 標準格式回傳 HTTP 422。

## 專案結構

```
voltpulse-ui/
├── frontend/
│   └── src/
│       ├── api/          API 客戶端（帶 token、處理 401）
│       ├── components/   圖表、表單欄位、卡片
│       ├── stores/       登入狀態與充電資料（Pinia）
│       ├── utils/        計算、驗證、格式化
│       ├── views/        Login、Dashboard、AddRecord、History、Analytics、Settings
│       └── types/        所有 TypeScript 型別
├── backend/
│   └── app/
│       ├── routers/      auth、settings、records、data
│       ├── schemas.py    請求與回應結構（camelCase，與前端型別一致）
│       ├── crud.py       資料存取與業務規則
│       └── security.py   JWT 與登入節流
└── docs/screenshots/
```

兩邊的欄位名稱都是 camelCase。要改欄位時，請同時改 `frontend/src/types/index.ts` 和 `backend/app/schemas.py`。

## 授權

VoltPulse 以 [PolyForm Noncommercial License 1.0.0](LICENSE) 授權。

- 你可以把它用於**個人與其他非商業用途**，例如記錄自己的車、興趣專案、學習與研究，也能修改和分享。
- **不可**用於商業用途，例如當成付費服務提供，或放進商業產品。需要商業授權，請聯絡 [wang@zyao.link](mailto:wang@zyao.link)。

這是「原始碼公開」授權，不是 OSI 認可的開源授權。
