from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app import crud, schemas
from app.deps import get_db

router = APIRouter(prefix="/data", tags=["data"])


@router.get("/export", response_model=schemas.DataExport, summary="匯出設定與所有紀錄（備份用）")
def export_data(db: Session = Depends(get_db)):
    return crud.export_data(db)


@router.put("/import", response_model=schemas.ImportResult, summary="匯入並完整取代目前資料（可用來搬移前端 localStorage 資料）")
def import_data(body: schemas.DataImport, db: Session = Depends(get_db)) -> schemas.ImportResult:
    return schemas.ImportResult(records=crud.import_data(db, body))
