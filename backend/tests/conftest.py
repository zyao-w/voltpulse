import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

USERNAME = "owner"
PASSWORD = "correct-horse-battery"


@pytest.fixture()
def settings() -> Settings:
    return Settings(
        _env_file=None,
        auth_username=USERNAME,
        auth_password=PASSWORD,
        jwt_secret="x" * 48,
        database_url="sqlite://",
        login_max_attempts=3,
        login_lock_seconds=60,
    )


@pytest.fixture()
def raw_client(settings: Settings):
    with TestClient(create_app(settings)) as c:
        yield c


@pytest.fixture()
def client(raw_client: TestClient) -> TestClient:
    """已登入的 client。"""
    res = raw_client.post("/api/auth/login", json={"username": USERNAME, "password": PASSWORD})
    raw_client.headers["Authorization"] = f"Bearer {res.json()['access_token']}"
    return raw_client


def record(**overrides) -> dict:
    base = {
        "chargedAt": "2026-12-01T10:00",
        "odometerKm": 1250,
        "socBefore": 25,
        "socAfter": 80,
        "energyKwh": 45.5,
        "costNtd": 450,
        "chargeType": "supercharger",
        "location": "台北內湖",
        "note": "",
    }
    base.update(overrides)
    return base
