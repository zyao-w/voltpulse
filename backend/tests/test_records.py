from tests.conftest import record


def test_crud_roundtrip(client):
    created = client.post("/api/records", json=record())
    assert created.status_code == 201
    body = created.json()
    assert body["id"] and body["createdAt"].endswith("Z")
    assert body["odometerKm"] == 1250 and body["chargeType"] == "supercharger"

    assert client.get(f"/api/records/{body['id']}").json()["energyKwh"] == 45.5

    updated = client.put(f"/api/records/{body['id']}", json=record(energyKwh=50, note="更新"))
    assert updated.status_code == 200
    assert updated.json()["energyKwh"] == 50 and updated.json()["note"] == "更新"
    assert updated.json()["createdAt"] == body["createdAt"]

    assert client.delete(f"/api/records/{body['id']}").status_code == 204
    assert client.get(f"/api/records/{body['id']}").status_code == 404
    assert client.delete(f"/api/records/{body['id']}").status_code == 404


def test_list_filter_and_sort(client):
    client.post("/api/records", json=record(chargedAt="2026-12-01T10:00", odometerKm=1100, chargeType="supercharger"))
    client.post("/api/records", json=record(chargedAt="2026-12-05T10:00", odometerKm=1200, chargeType="public_ac"))
    client.post("/api/records", json=record(chargedAt="2026-12-09T10:00", odometerKm=1300, chargeType="public_dc"))

    asc = [r["odometerKm"] for r in client.get("/api/records").json()]
    desc = [r["odometerKm"] for r in client.get("/api/records?sort=desc").json()]
    assert asc == [1100, 1200, 1300] and desc == [1300, 1200, 1100]

    ac = client.get("/api/records?type=public_ac").json()
    assert [r["chargeType"] for r in ac] == ["public_ac"]
    assert len(client.get("/api/records?limit=2&offset=1").json()) == 2
    assert client.get("/api/records?type=bogus").status_code == 422


def test_validation_errors(client):
    cases = [
        record(socAfter=20, socBefore=25),  # SOC 沒增加
        record(socBefore=-1),
        record(socAfter=101),
        record(energyKwh=0),
        record(costNtd=-5),
        record(chargeType="home"),
        record(chargedAt="2026-12-01 10:00"),
        record(chargedAt="2026-13-40T10:00"),
        record(odometerKm=-1),
    ]
    for payload in cases:
        assert client.post("/api/records", json=payload).status_code == 422, payload
    assert client.get("/api/records").json() == []


def test_optional_fields_default(client):
    payload = record()
    for k in ("costNtd", "location", "note"):
        payload.pop(k)
    body = client.post("/api/records", json=payload).json()
    assert body["costNtd"] is None and body["location"] == "" and body["note"] == ""


def test_odometer_must_stay_between_neighbours(client):
    a = client.post("/api/records", json=record(chargedAt="2026-12-01T10:00", odometerKm=1000)).json()
    client.post("/api/records", json=record(chargedAt="2026-12-10T10:00", odometerKm=1500))

    below = client.post("/api/records", json=record(chargedAt="2026-12-05T10:00", odometerKm=900))
    assert below.status_code == 422
    assert below.json()["detail"][0]["loc"] == ["body", "odometerKm"]
    above = client.post("/api/records", json=record(chargedAt="2026-12-05T10:00", odometerKm=1600))
    assert above.status_code == 422
    assert client.post("/api/records", json=record(chargedAt="2026-12-05T10:00", odometerKm=1200)).status_code == 201

    # 編輯時不能越過下一筆
    assert client.put(f"/api/records/{a['id']}", json=record(chargedAt="2026-12-01T10:00", odometerKm=1300)).status_code == 422
    assert client.put(f"/api/records/{a['id']}", json=record(chargedAt="2026-12-01T10:00", odometerKm=1100)).status_code == 200


def test_first_record_must_not_be_below_initial_odometer(client):
    client.put(
        "/api/settings",
        json={"name": "Model Y", "batteryCapacityKwh": 78, "initialOdometerKm": 1200, "initialSocPercent": 90},
    )
    assert client.post("/api/records", json=record(odometerKm=1000)).status_code == 422
    assert client.post("/api/records", json=record(odometerKm=1300)).status_code == 201


def test_clear_records(client):
    client.post("/api/records", json=record())
    assert client.delete("/api/records").status_code == 204
    assert client.get("/api/records").json() == []
