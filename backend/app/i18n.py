"""API 錯誤訊息的多語系（en / zh-TW）。

語言由請求的 `Accept-Language` 決定（前端會送出目前選的語言），沒有或無法辨識時用英文。
"""

from contextvars import ContextVar

from starlette.types import ASGIApp, Receive, Scope, Send

DEFAULT_LANGUAGE = "en"

MESSAGES: dict[str, dict[str, str]] = {
    "en": {
        "auth.invalid_credentials": "Incorrect username or password",
        "auth.too_many_attempts": "Too many failed sign-in attempts. Please try again later.",
        "auth.unauthorized": "Not signed in, or the credentials are invalid",
        "auth.expired": "Your session has expired. Please sign in again.",
        "record.not_found": "Charge record not found",
        "record.odometer_below_previous": "Cannot be lower than the previous record ({value} km)",
        "record.odometer_below_initial": "Cannot be lower than the initial odometer ({value} km)",
        "record.odometer_above_next": "Cannot be higher than the next record ({value} km)",
        "import.duplicate_id": "The imported data contains duplicate ids",
        "import.odometer_order": "The odometer at {at} ({odometer} km) is lower than the previous record or the initial value ({floor} km)",
    },
    "zh-TW": {
        "auth.invalid_credentials": "帳號或密碼錯誤",
        "auth.too_many_attempts": "登入失敗次數過多，請稍後再試",
        "auth.unauthorized": "未登入或憑證無效",
        "auth.expired": "登入已過期，請重新登入",
        "record.not_found": "找不到這筆充電紀錄",
        "record.odometer_below_previous": "不可小於上一筆里程 {value} km",
        "record.odometer_below_initial": "不可小於初始里程 {value} km",
        "record.odometer_above_next": "不可大於下一筆里程 {value} km",
        "import.duplicate_id": "匯入資料中有重複的 id",
        "import.odometer_order": "{at} 的里程 {odometer} km 小於前一筆（或初始）里程 {floor} km",
    },
}

_language: ContextVar[str] = ContextVar("language", default=DEFAULT_LANGUAGE)


def pick_language(header: str | None) -> str:
    """從 Accept-Language 挑出支援的語言：中文系 → zh-TW，其餘 → en。"""
    for part in (header or "").split(","):
        tag = part.split(";")[0].strip().lower()
        if tag.startswith("zh"):
            return "zh-TW"
        if tag.startswith("en"):
            return "en"
    return DEFAULT_LANGUAGE


def msg(key: str, **params: object) -> str:
    template = MESSAGES[_language.get()][key]
    return template.format(**params) if params else template


class LanguageMiddleware:
    """把每個請求的語言放進 ContextVar，讓深層函式不用一路傳遞 request。"""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = dict(scope["headers"])
        token = _language.set(pick_language(headers.get(b"accept-language", b"").decode("latin-1")))
        try:
            await self.app(scope, receive, send)
        finally:
            _language.reset(token)
