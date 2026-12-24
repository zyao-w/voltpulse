"""Bearer token（JWT）驗證與登入節流。"""

import hmac
import ipaddress
import threading
import time
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import Settings
from app.i18n import msg

bearer_scheme = HTTPBearer(auto_error=False, description="Call POST /api/auth/login first to get an access_token")


def client_ip(request: Request, header_name: str = "") -> str:
    """登入節流用的來源 IP。

    設定了 `header_name`（例如 CF-Connecting-IP）且標頭內容是合法 IP 時採用它，
    否則退回連線來源。標頭可被任何直接連到後端的人偽造，所以只有在後端只接受
    來自該代理（如 Cloudflare）的流量時才應該設定。
    """
    if header_name:
        raw = request.headers.get(header_name, "").split(",")[0].strip()
        try:
            return str(ipaddress.ip_address(raw))
        except ValueError:
            pass
    return request.client.host if request.client else "unknown"


def verify_credentials(settings: Settings, username: str, password: str) -> bool:
    """以固定時間比較帳密；兩項都比較完才回傳，避免從回應時間推測哪一項正確。"""
    user_ok = hmac.compare_digest(username.encode(), settings.auth_username.encode())
    pass_ok = hmac.compare_digest(password.encode(), settings.auth_password.get_secret_value().encode())
    return user_ok and pass_ok


def create_access_token(settings: Settings, username: str) -> tuple[str, int]:
    now = datetime.now(timezone.utc)
    expires = timedelta(minutes=settings.access_token_expire_minutes)
    payload = {"sub": username, "iat": now, "exp": now + expires}
    token = jwt.encode(payload, settings.jwt_secret.get_secret_value(), algorithm=settings.jwt_algorithm)
    return token, int(expires.total_seconds())


def _unauthorized(key: str = "auth.unauthorized") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=msg(key),
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> str:
    if credentials is None:
        raise _unauthorized()
    settings: Settings = request.app.state.settings
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.jwt_secret.get_secret_value(),
            algorithms=[settings.jwt_algorithm],
            options={"require": ["exp", "sub"]},
        )
    except jwt.ExpiredSignatureError:
        raise _unauthorized("auth.expired") from None
    except jwt.InvalidTokenError:
        raise _unauthorized() from None
    # 帳號被改掉後，舊 token 立即失效
    if not hmac.compare_digest(str(payload["sub"]).encode(), settings.auth_username.encode()):
        raise _unauthorized()
    return str(payload["sub"])


class LoginThrottle:
    """依來源 IP 限制登入失敗次數（記憶體內，重啟後歸零）。"""

    def __init__(self, max_attempts: int, lock_seconds: int, enabled: bool = True) -> None:
        self.enabled = enabled
        self.max_attempts = max_attempts
        self.lock_seconds = lock_seconds
        self._failures: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def _recent(self, key: str, now: float) -> list[float]:
        recent = [t for t in self._failures.get(key, []) if now - t < self.lock_seconds]
        if recent:
            self._failures[key] = recent
        else:
            self._failures.pop(key, None)
        return recent

    def check(self, key: str) -> None:
        if not self.enabled:
            return
        now = time.monotonic()
        with self._lock:
            recent = self._recent(key, now)
            if len(recent) >= self.max_attempts:
                retry = max(1, int(self.lock_seconds - (now - recent[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=msg("auth.too_many_attempts"),
                    headers={"Retry-After": str(retry)},
                )

    def fail(self, key: str) -> None:
        if not self.enabled:
            return
        with self._lock:
            self._failures.setdefault(key, []).append(time.monotonic())

    def reset(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)
