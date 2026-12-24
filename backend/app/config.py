"""應用程式設定。帳號、密碼與 JWT 密鑰只從環境變數（或本機 .env）讀取。"""

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # --- 登入帳密（單一使用者，存放在環境變數） ---
    auth_username: str = Field(min_length=1)
    auth_password: SecretStr = Field(min_length=8)

    # --- JWT ---
    jwt_secret: SecretStr
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = Field(default=60 * 24 * 7, ge=1)

    # --- 資料庫 ---
    database_url: str = "sqlite:///./data/voltpulse.db"

    # --- CORS：以逗號分隔 ---
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # --- 登入暴力破解防護（依來源 IP 計算登入失敗次數） ---
    login_throttle_enabled: bool = True
    # 從哪個請求標頭取得真實 client IP，例如 Cloudflare 的 CF-Connecting-IP。
    # 留空則使用連線來源（經 uvicorn 的 FORWARDED_ALLOW_IPS 處理過的 IP）。
    client_ip_header: str = ""
    login_max_attempts: int = Field(default=5, ge=1)
    login_lock_seconds: int = Field(default=300, ge=1)

    enable_docs: bool = True

    @field_validator("jwt_secret")
    @classmethod
    def _secret_long_enough(cls, v: SecretStr) -> SecretStr:
        if len(v.get_secret_value()) < 32:
            raise ValueError("JWT_SECRET must be at least 32 characters")
        return v

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]
