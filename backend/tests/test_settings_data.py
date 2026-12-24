from tests.conftest import record

SETTINGS = {"name": "Model Y Performance", "batteryCapacityKwh": 78, "initialOdometerKm": 1200, "initialSocPercent": 92}


def test_settings_default_and_update(client):
    default = client.get("/api/settings").json()
    assert default["name"] == "Model Y Performance" and default["batteryCapacityKwh"] == 78

    assert client.put("/api/settings", json=SETTINGS).json() == SETTINGS
    assert client.get("/api/settings").json() == SETTINGS


def test_settings_validation(client):
    for bad in (
        {**SETTINGS, "batteryCapacityKwh": 0},
        {**SETTINGS, "initialSocPercent": 120},
        {**SETTINGS, "initialOdometerKm": -1},
        {**SETTINGS, "name": ""},
    ):
        assert client.put("/api/settings", json=bad).status_code == 422


def test_export_import_roundtrip(client):
    client.put("/api/settings", json=SETTINGS)
    client.post("/api/records", json=record(chargedAt="2026-12-01T10:00", odometerKm=1300))
    client.post("/api/records", json=record(chargedAt="2026-12-09T10:00", odometerKm=1500))
    exported = client.get("/api/data/export").json()
    assert exported["version"] == 1 and len(exported["records"]) == 2

    client.delete("/api/records")
    res = client.put("/api/data/import", json=exported)
    assert res.json() == {"records": 2}
    again = client.get("/api/data/export").json()
    assert again == exported  # id 與時間戳都保留


def test_import_replaces_existing_data(client):
    client.post("/api/records", json=record(odometerKm=9999))
    payload = {"version": 1, "settings": SETTINGS, "records": [{**record(odometerKm=1300), "id": "legacy-1"}]}
    assert client.put("/api/data/import", json=payload).json() == {"records": 1}
    rows = client.get("/api/records").json()
    assert [r["id"] for r in rows] == ["legacy-1"]


def test_import_is_atomic_and_validates(client):
    client.post("/api/records", json=record(odometerKm=1300))
    bad_order = {
        "version": 1,
        "settings": SETTINGS,
        "records": [
            record(chargedAt="2026-12-01T10:00", odometerKm=1500),
            record(chargedAt="2026-12-05T10:00", odometerKm=1400),
        ],
    }
    assert client.put("/api/data/import", json=bad_order).status_code == 422
    dup = {
        "version": 1,
        "settings": SETTINGS,
        "records": [{**record(odometerKm=1300), "id": "a"}, {**record(chargedAt="2026-12-02T10:00", odometerKm=1400), "id": "a"}],
    }
    assert client.put("/api/data/import", json=dup).status_code == 422
    below_initial = {"version": 1, "settings": SETTINGS, "records": [record(odometerKm=100)]}
    assert client.put("/api/data/import", json=below_initial).status_code == 422
    assert len(client.get("/api/records").json()) == 1  # 原資料未被動到
