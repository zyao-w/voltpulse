# VoltPulse · 特斯拉充電紀錄

```
voltpulse-ui/
├── frontend/   Vue 3 + Vite + TypeScript + Pinia + Vue Router（霓虹 HUD 風格 UI，自繪 SVG 圖表）
└── backend/    FastAPI + SQLAlchemy + SQLite（單一使用者，Bearer token / JWT）
```

## 快速開始
```bash
# 終端機 1：後端（需要 Python 3.11+ 與 uv）
cd backend
cp .env.example .env      # 填 AUTH_USERNAME / AUTH_PASSWORD / JWT_SECRET
uv sync
uv run uvicorn app.main:create_app --factory --reload --port 8000
uv run pytest             # 測試

# 終端機 2：前端
cd frontend
npm install
npm run dev               # http://localhost:5173，/api 由 Vite 轉發到 127.0.0.1:8000
npm run build             # vue-tsc 型別檢查 + 打包
npm test                  # 單元測試
```
後端互動文件：http://localhost:8000/docs（Authorize 貼上 token）。缺少必要環境變數時後端會拒絕啟動。

## 計算方式
```
區間里程     = 本次總里程 − 上一筆總里程
SOC 推估耗電 = (上次充電後 SOC − 本次充電前 SOC) / 100 × 電池容量
平均能耗     = 推估耗電 / 區間里程 × 100   (kWh/100km)
```
第一筆紀錄以「設定」中的初始里程與初始 SOC 作為基準。

## 程式結構
| 位置 | 內容 |
|---|---|
| `frontend/src/types/index.ts` | 所有型別（Domain、表單、統計、圖表、API） |
| `frontend/src/utils/calc.ts` | 能耗與統計計算（純函式） |
| `frontend/src/utils/validation.ts` | 表單驗證 |
| `frontend/src/api/` | API 客戶端（自動帶 Bearer token，401 時導回登入） |
| `frontend/src/stores/` | `auth.ts` 登入狀態；`charging.ts` 從 API 載入的資料與衍生統計 |
| `frontend/src/views/` | Login、Dashboard、AddRecord（新增 / 編輯）、History、Analytics、Settings |
| `backend/app/schemas.py` | 請求 / 回應結構（camelCase，與前端型別對應） |
| `backend/app/crud.py` | 資料存取與業務規則（里程順序驗證、匯入匯出） |
| `backend/app/security.py` | JWT 驗證與登入節流 |
| `backend/app/routers/` | auth、settings、records、data |

## 後端設定（環境變數）
| 名稱 | 必填 | 說明 |
|---|---|---|
| `AUTH_USERNAME` | ✓ | 登入帳號 |
| `AUTH_PASSWORD` | ✓ | 登入密碼（至少 8 字元） |
| `JWT_SECRET` | ✓ | 簽章密鑰（至少 32 字元）。更換後所有已發出的 token 失效 |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | | 預設 10080（7 天） |
| `DATABASE_URL` | | 預設 `sqlite:///./data/voltpulse.db` |
| `CORS_ORIGINS` | | 逗號分隔，預設 Vite dev server |
| `ENABLE_DOCS` | | 預設 `true`，正式環境可設 `false` |
| `LOGIN_THROTTLE_ENABLED` | | 是否依來源 IP 限制登入失敗次數，預設 `true`；設 `false` 完全關閉 |
| `CLIENT_IP_HEADER` | | 從哪個標頭取真實 client IP，放在 Cloudflare 後面設 `CF-Connecting-IP`。預設留空＝用連線來源 |
| `LOGIN_MAX_ATTEMPTS` / `LOGIN_LOCK_SECONDS` | | 開啟時有效：預設同一 IP 連續失敗 5 次鎖 300 秒 |

產生密鑰：`python -c "import secrets; print(secrets.token_urlsafe(48))"`

## API（皆在 `/api` 底下，除 health 與 login 外都需要 `Authorization: Bearer <token>`）
| Method | Path | 說明 |
|---|---|---|
| GET | `/health` | 健康檢查（公開） |
| POST | `/auth/login` | `{username, password}` → `{access_token, token_type, expires_in}`（公開） |
| GET | `/auth/me` | 目前登入者 |
| GET / PUT | `/settings` | 車輛設定 |
| GET | `/records` | 列表，`?type=supercharger\|public_ac\|public_dc&sort=asc\|desc&limit=&offset=` |
| POST | `/records` | 新增，201 |
| GET / PUT / DELETE | `/records/{id}` | 單筆讀取 / 更新 / 刪除（204） |
| DELETE | `/records` | 清除所有紀錄 |
| GET | `/data/export` | 匯出設定與所有紀錄 |
| PUT | `/data/import` | 整批取代目前資料（可用來搬移舊版 localStorage 的備份 JSON） |

驗證規則：`socAfter > socBefore`、SOC 0–100、`energyKwh > 0`、`costNtd ≥ 0`、`chargedAt` 格式 `YYYY-MM-DDTHH:mm`；里程必須介於時間上前後兩筆之間（沒有前一筆時不得小於初始里程）。驗證失敗回 422：`{"detail": [{"loc": ["body", "odometerKm"], "msg": "...", "type": "..."}]}`。前端與後端各有一份驗證，後端為最終依據。

## 登入與資料搬移
- 未登入會導向 `/#/login`；token 過期或被後端拒絕時自動登出並回到登入頁。
- 舊版存在瀏覽器 localStorage 的資料：登入後到「設定 → 資料管理」會出現「上傳到伺服器」按鈕。
- 前後端部署在不同網域時：前端設 `VITE_API_BASE_URL`（見 `frontend/.env.example`），後端把前端網址加進 `CORS_ORIGINS`。

## 前端 Docker
```bash
cd frontend
docker build -t voltpulse-frontend .          # 同網域部署：需在 nginx.conf 啟用 /api 轉發
docker build --build-arg VITE_API_BASE_URL=https://api.example.com/api -t voltpulse-frontend .   # 不同網域
docker run -p 8080:8080 voltpulse-frontend
```
不同網域時，還要在 `frontend/nginx.conf` 的 `connect-src` 加上後端網址。

## 後端 Docker（Python 3.12）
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
- SQLite 檔在容器內的 `/data/voltpulse.db`，一定要掛 volume，否則容器重建後資料會消失。
- 只跑 1 個 worker（登入失敗計數存在記憶體中）。
- 放在 Cloudflare 後面時，設 `CLIENT_IP_HEADER=CF-Connecting-IP`，登入節流就依真實使用者 IP 計算。這個標頭任何人直接連到後端都能偽造，所以後端必須只接受來自 Cloudflare 的流量（Cloudflare Tunnel，或防火牆只允許 Cloudflare 的 IP 段）。
- 其他反向代理（Nginx、Traefik）則設 `FORWARDED_ALLOW_IPS=<代理的 IP>`，讓 uvicorn 採用 `X-Forwarded-For`。
- 前後端不同網域時：後端的 `CORS_ORIGINS` 填前端網址；前端 build 帶 `VITE_API_BASE_URL`，且 `frontend/nginx.conf` 的 `connect-src` 要加上後端網址。

## 安全備註
- 帳密以固定時間比較；登入失敗依來源 IP 計次（記憶體內，重啟歸零）。服務在反向代理後面時所有請求會是同一個 IP，需在代理層處理真實 IP 或限流。
- 請用 HTTPS 部署，否則 token 與密碼會以明文傳輸。
- 前端把 token 存在 localStorage，XSS 可以讀取它；本專案沒有第三方腳本，風險有限，但仍要留意。
