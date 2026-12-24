from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import Settings
from app.i18n import LanguageMiddleware
from app.database import build_engine, build_session_factory
from app.models import Base
from app.routers import auth, data, records, settings as settings_router
from app.security import LoginThrottle, get_current_user


def create_app(settings: Settings | None = None) -> FastAPI:
    """以 `uvicorn app.main:create_app --factory` 啟動。"""
    settings = settings or Settings()  # 缺少必要環境變數時會在這裡直接失敗
    engine = build_engine(settings.database_url)
    Base.metadata.create_all(engine)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        yield
        engine.dispose()

    app = FastAPI(
        title="VoltPulse API",
        version="1.0.0",
        description="Charging log backend. Every endpoint except /api/health and /api/auth/login requires `Authorization: Bearer <token>`.",
        docs_url="/docs" if settings.enable_docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if settings.enable_docs else None,
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.session_factory = build_session_factory(engine)
    app.state.login_throttle = LoginThrottle(
        settings.login_max_attempts, settings.login_lock_seconds, enabled=settings.login_throttle_enabled
    )

    app.add_middleware(LanguageMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
        allow_credentials=False,
    )

    @app.get("/api/health", tags=["system"], summary="Health check")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(auth.router, prefix="/api")
    protected = [Depends(get_current_user)]
    app.include_router(settings_router.router, prefix="/api", dependencies=protected)
    app.include_router(records.router, prefix="/api", dependencies=protected)
    app.include_router(data.router, prefix="/api", dependencies=protected)
    return app
