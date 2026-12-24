"""資料存取與業務規則（里程順序驗證等）。"""

import uuid
from datetime import datetime, timezone
from typing import Literal

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app import models, schemas
from app.i18n import msg

DEFAULT_SETTINGS = schemas.VehicleSettingsSchema(
    name="Model Y Performance",
    battery_capacity_kwh=78,
    initial_odometer_km=0,
    initial_soc_percent=100,
)


def now_iso() -> str:
    """與 JavaScript `toISOString()` 相同格式，例如 2026-12-24T08:53:56.123Z。"""
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def invalid(field: str, message: str) -> HTTPException:
    """產生與 FastAPI 驗證錯誤相同結構的 422，前端可用同一套邏輯顯示。"""
    return HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail=[{"loc": ["body", field], "msg": message, "type": "value_error"}],
    )


# ----------------------------------------------------------------- settings


def get_settings(db: Session) -> schemas.VehicleSettingsSchema:
    row = db.get(models.VehicleSettings, 1)
    return schemas.VehicleSettingsSchema.model_validate(row) if row else DEFAULT_SETTINGS


def save_settings(db: Session, data: schemas.VehicleSettingsSchema) -> schemas.VehicleSettingsSchema:
    save_settings_row(db, data)
    db.commit()
    return data


# ------------------------------------------------------------------ records


def list_records(
    db: Session,
    charge_type: schemas.ChargeType | None,
    sort: Literal["asc", "desc"],
    limit: int | None,
    offset: int,
) -> list[models.ChargingRecord]:
    stmt = select(models.ChargingRecord)
    if charge_type is not None:
        stmt = stmt.where(models.ChargingRecord.charge_type == charge_type.value)
    order = (models.ChargingRecord.charged_at, models.ChargingRecord.odometer_km, models.ChargingRecord.id)
    stmt = stmt.order_by(*(c.desc() if sort == "desc" else c.asc() for c in order))
    if limit is not None:
        stmt = stmt.limit(limit)
    if offset:
        stmt = stmt.offset(offset)
    return list(db.scalars(stmt))


def get_record_or_404(db: Session, record_id: str) -> models.ChargingRecord:
    record = db.get(models.ChargingRecord, record_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=msg("record.not_found"))
    return record


def _neighbors(
    db: Session, charged_at: str, exclude_id: str | None
) -> tuple[models.ChargingRecord | None, models.ChargingRecord | None]:
    R = models.ChargingRecord
    prev_stmt = select(R).where(R.charged_at <= charged_at)
    next_stmt = select(R).where(R.charged_at > charged_at)
    if exclude_id is not None:
        prev_stmt = prev_stmt.where(R.id != exclude_id)
        next_stmt = next_stmt.where(R.id != exclude_id)
    previous = db.scalars(prev_stmt.order_by(R.charged_at.desc(), R.odometer_km.desc()).limit(1)).first()
    following = db.scalars(next_stmt.order_by(R.charged_at.asc(), R.odometer_km.asc()).limit(1)).first()
    return previous, following


def _check_position(db: Session, data: schemas.RecordInput, exclude_id: str | None) -> None:
    """里程必須落在前後兩筆紀錄之間（沒有前一筆時以初始里程為下限）。"""
    previous, following = _neighbors(db, data.charged_at, exclude_id)
    floor = previous.odometer_km if previous else get_settings(db).initial_odometer_km
    if data.odometer_km < floor:
        key = "record.odometer_below_previous" if previous else "record.odometer_below_initial"
        raise invalid("odometerKm", msg(key, value=f"{floor:g}"))
    if following and data.odometer_km > following.odometer_km:
        raise invalid("odometerKm", msg("record.odometer_above_next", value=f"{following.odometer_km:g}"))


def _apply(row: models.ChargingRecord, data: schemas.RecordInput) -> None:
    row.charged_at = data.charged_at
    row.odometer_km = data.odometer_km
    row.soc_before = data.soc_before
    row.soc_after = data.soc_after
    row.energy_kwh = data.energy_kwh
    row.cost_ntd = data.cost_ntd
    row.charge_type = data.charge_type.value
    row.location = data.location
    row.note = data.note


def create_record(db: Session, data: schemas.RecordInput) -> models.ChargingRecord:
    _check_position(db, data, exclude_id=None)
    now = now_iso()
    row = models.ChargingRecord(id=str(uuid.uuid4()), created_at=now, updated_at=now)
    _apply(row, data)
    db.add(row)
    db.commit()
    return row


def update_record(db: Session, record_id: str, data: schemas.RecordInput) -> models.ChargingRecord:
    row = get_record_or_404(db, record_id)
    _check_position(db, data, exclude_id=record_id)
    _apply(row, data)
    row.updated_at = now_iso()
    db.commit()
    return row


def delete_record(db: Session, record_id: str) -> None:
    db.delete(get_record_or_404(db, record_id))
    db.commit()


def clear_records(db: Session) -> None:
    db.execute(delete(models.ChargingRecord))
    db.commit()


# ------------------------------------------------------------ export/import


def export_data(db: Session) -> schemas.DataExport:
    rows = list_records(db, None, "asc", None, 0)
    return schemas.DataExport(
        settings=get_settings(db),
        records=[schemas.RecordOut.model_validate(r) for r in rows],
    )


def import_data(db: Session, payload: schemas.DataImport) -> int:
    """以匯入內容完整取代目前資料；任何一筆不合法就整批拒絕。"""
    ids = [r.id for r in payload.records if r.id]
    if len(ids) != len(set(ids)):
        raise invalid("records", msg("import.duplicate_id"))

    ordered = sorted(payload.records, key=lambda r: (r.charged_at, r.odometer_km))
    floor = payload.settings.initial_odometer_km
    for r in ordered:
        if r.odometer_km < floor:
            raise invalid(
                "records",
                msg("import.odometer_order", at=r.charged_at, odometer=f"{r.odometer_km:g}", floor=f"{floor:g}"),
            )
        floor = r.odometer_km

    try:
        db.execute(delete(models.ChargingRecord))
        save_settings_row(db, payload.settings)
        now = now_iso()
        for r in ordered:
            row = models.ChargingRecord(
                id=r.id or str(uuid.uuid4()),
                created_at=r.created_at or now,
                updated_at=r.updated_at or now,
            )
            _apply(row, r)
            db.add(row)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return len(ordered)


def save_settings_row(db: Session, data: schemas.VehicleSettingsSchema) -> None:
    """不 commit 的設定寫入，供匯入的同一個交易使用。"""
    row = db.get(models.VehicleSettings, 1) or models.VehicleSettings(id=1)
    row.name = data.name
    row.battery_capacity_kwh = data.battery_capacity_kwh
    row.initial_odometer_km = data.initial_odometer_km
    row.initial_soc_percent = data.initial_soc_percent
    db.add(row)
