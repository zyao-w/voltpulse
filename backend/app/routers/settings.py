from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import crud, schemas
from app.deps import get_db

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("", response_model=schemas.VehicleSettingsSchema, summary="Get vehicle settings")
def read_settings(db: Session = Depends(get_db)) -> schemas.VehicleSettingsSchema:
    return crud.get_settings(db)


@router.put("", response_model=schemas.VehicleSettingsSchema, summary="Update vehicle settings")
def update_settings(
    body: schemas.VehicleSettingsSchema, db: Session = Depends(get_db)
) -> schemas.VehicleSettingsSchema:
    return crud.save_settings(db, body)
