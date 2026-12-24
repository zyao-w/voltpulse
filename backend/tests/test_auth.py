import time

import jwt

from tests.conftest import PASSWORD, USERNAME


def login(c, username=USERNAME, password=PASSWORD):
    return c.post("/api/auth/login", json={"username": username, "password": password})


def test_health_is_public(raw_client):
    assert raw_client.get("/api/health").json() == {"status": "ok"}


def test_login_success_returns_bearer_token(raw_client):
    res = login(raw_client)
    assert res.status_code == 200
    body = res.json()
    assert body["token_type"] == "bearer" and body["expires_in"] > 0
    me = raw_client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.json() == {"username": USERNAME}


def test_login_rejects_wrong_credentials(raw_client):
    assert login(raw_client, password="nope-nope-nope").status_code == 401
    assert login(raw_client, username="other").status_code == 401


def test_protected_endpoints_require_token(raw_client):
    for method, url in [
        ("get", "/api/records"),
        ("post", "/api/records"),
        ("get", "/api/settings"),
        ("get", "/api/data/export"),
        ("get", "/api/auth/me"),
    ]:
        res = getattr(raw_client, method)(url)
        assert res.status_code == 401, url
        assert res.headers["www-authenticate"] == "Bearer"


def test_rejects_garbage_and_foreign_tokens(raw_client, settings):
    h = lambda t: {"Authorization": f"Bearer {t}"}  # noqa: E731
    assert raw_client.get("/api/records", headers=h("garbage")).status_code == 401
    forged = jwt.encode({"sub": USERNAME, "exp": time.time() + 600}, "y" * 48, algorithm="HS256")
    assert raw_client.get("/api/records", headers=h(forged)).status_code == 401
    none_alg = jwt.encode({"sub": USERNAME, "exp": time.time() + 600}, "", algorithm="none")
    assert raw_client.get("/api/records", headers=h(none_alg)).status_code == 401


def test_expired_token_rejected(raw_client, settings):
    expired = jwt.encode(
        {"sub": USERNAME, "exp": time.time() - 10}, settings.jwt_secret.get_secret_value(), algorithm="HS256"
    )
    res = raw_client.get("/api/records", headers={"Authorization": f"Bearer {expired}"})
    assert res.status_code == 401


def test_token_for_other_subject_rejected(raw_client, settings):
    token = jwt.encode(
        {"sub": "someone-else", "exp": time.time() + 600}, settings.jwt_secret.get_secret_value(), algorithm="HS256"
    )
    assert raw_client.get("/api/records", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_login_throttle_locks_after_repeated_failures(raw_client):
    for _ in range(3):
        assert login(raw_client, password="bad-password").status_code == 401
    locked = login(raw_client)  # 即使密碼正確也要被鎖
    assert locked.status_code == 429
    assert int(locked.headers["retry-after"]) > 0


def test_login_throttle_can_be_disabled(settings):
    from fastapi.testclient import TestClient

    from app.main import create_app

    off = settings.model_copy(update={"login_throttle_enabled": False})
    with TestClient(create_app(off)) as c:
        for _ in range(10):  # 遠超過 login_max_attempts
            assert login(c, password="bad-password").status_code == 401
        assert login(c).status_code == 200  # 不會被鎖


def _login_from(c, ip, password="bad-password"):
    return c.post(
        "/api/auth/login",
        json={"username": USERNAME, "password": password},
        headers={"CF-Connecting-IP": ip},
    )


def test_throttle_uses_configured_client_ip_header(settings):
    from fastapi.testclient import TestClient

    from app.main import create_app

    cf = settings.model_copy(update={"client_ip_header": "CF-Connecting-IP"})
    with TestClient(create_app(cf)) as c:
        for _ in range(3):
            assert _login_from(c, "203.0.113.7").status_code == 401
        assert _login_from(c, "203.0.113.7", PASSWORD).status_code == 429  # 這個 IP 被鎖
        assert _login_from(c, "198.51.100.9", PASSWORD).status_code == 200  # 其他 IP 不受影響


def test_invalid_or_missing_client_ip_header_falls_back_to_peer(settings):
    from fastapi.testclient import TestClient

    from app.main import create_app

    cf = settings.model_copy(update={"client_ip_header": "CF-Connecting-IP"})
    with TestClient(create_app(cf)) as c:
        for ip in ("not-an-ip", "also-bad", "still-bad"):  # 無效值一律算到連線來源上
            assert _login_from(c, ip).status_code == 401
        assert _login_from(c, "bogus", PASSWORD).status_code == 429  # 連線來源已被鎖
        assert _login_from(c, "203.0.113.7", PASSWORD).status_code == 200  # 合法的另一個 IP 不受影響


def test_error_messages_follow_accept_language(settings):
    from fastapi.testclient import TestClient

    from app.main import create_app

    off = settings.model_copy(update={"login_throttle_enabled": False})  # 避免多次嘗試被鎖住
    with TestClient(create_app(off)) as raw_client:
        _check_language(raw_client)


def _check_language(raw_client):
    body = {"username": USERNAME, "password": "wrong-password"}
    zh = raw_client.post("/api/auth/login", json=body, headers={"Accept-Language": "zh-TW"})
    en = raw_client.post("/api/auth/login", json=body, headers={"Accept-Language": "en"})
    none = raw_client.post("/api/auth/login", json=body)
    fr = raw_client.post("/api/auth/login", json=body, headers={"Accept-Language": "fr-FR,fr;q=0.9"})
    assert zh.json()["detail"] == "帳號或密碼錯誤"
    assert en.json()["detail"] == "Incorrect username or password"
    assert none.json()["detail"] == en.json()["detail"] == fr.json()["detail"]  # 不支援的語言用英文

    zh_unauth = raw_client.get("/api/records", headers={"Accept-Language": "zh-Hant-TW,zh;q=0.9"})
    assert zh_unauth.json()["detail"] == "未登入或憑證無效"


def test_validation_messages_follow_accept_language(client):
    from tests.conftest import record

    client.post("/api/records", json=record(odometerKm=1000))
    bad = record(chargedAt="2026-12-05T10:00", odometerKm=900)
    zh = client.post("/api/records", json=bad, headers={"Accept-Language": "zh-TW"})
    en = client.post("/api/records", json=bad, headers={"Accept-Language": "en"})
    assert zh.json()["detail"][0]["msg"] == "不可小於上一筆里程 1000 km"
    assert en.json()["detail"][0]["msg"] == "Cannot be lower than the previous record (1000 km)"
    assert client.get("/api/records/nope", headers={"Accept-Language": "zh-TW"}).json()["detail"] == "找不到這筆充電紀錄"
