from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import crud, schemas
from app.deps import get_db

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("", response_model=schemas.VehicleSettingsSchema, summary="取得車輛設定")
def read_settings(db: Session = Depends(get_db)) -> schemas.VehicleSettingsSchema:
    return crud.get_settings(db)


@router.put("", response_model=schemas.VehicleSettingsSchema, summary="更新車輛設定")
def update_settings(
    body: schemas.VehicleSettingsSchema, db: Session = Depends(get_db)
) -> schemas.VehicleSettingsSchema:
    return crud.save_settings(db, body)
