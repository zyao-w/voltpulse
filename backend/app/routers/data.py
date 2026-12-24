from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import crud, schemas
from app.deps import get_db

router = APIRouter(prefix="/data", tags=["data"])


@router.get("/export", response_model=schemas.DataExport, summary="Export settings and all records (for backups)")
def export_data(db: Session = Depends(get_db)):
    return crud.export_data(db)


@router.put("/import", response_model=schemas.ImportResult, summary="Import and replace all current data (also used to move old browser data)")
def import_data(body: schemas.DataImport, db: Session = Depends(get_db)) -> schemas.ImportResult:
    return schemas.ImportResult(records=crud.import_data(db, body))
