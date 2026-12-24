# ---------- build：用 uv 安裝鎖定版本的依賴 ----------
FROM python:3.12-slim AS build

COPY --from=ghcr.io/astral-sh/uv:0.8 /uv /usr/local/bin/uv

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PROJECT_ENVIRONMENT=/opt/venv

WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project


# ---------- runtime ----------
FROM python:3.12-slim

ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    DATABASE_URL="sqlite:////data/voltpulse.db"

# 以非 root 使用者執行；/data 存放 SQLite（請掛載 volume 以保留資料）
RUN useradd --system --uid 10001 --no-create-home app \
    && mkdir /data && chown app:app /data

COPY --from=build /opt/venv /opt/venv
WORKDIR /app
COPY app ./app

USER app
VOLUME ["/data"]
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=2).status == 200 else 1)"

# 只用 1 個 worker：登入失敗計數存在記憶體中，多 worker 會各算各的。
# 在反向代理（Cloudflare、Nginx、Traefik…）後面時，設定環境變數 FORWARDED_ALLOW_IPS
# 為代理的 IP，登入節流才會依真實來源 IP 計算。
CMD ["uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000"]
