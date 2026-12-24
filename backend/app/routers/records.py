from typing import Literal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app import crud, schemas
from app.deps import get_db

router = APIRouter(prefix="/records", tags=["records"])


@router.get("", response_model=list[schemas.RecordOut], summary="充電紀錄列表")
def list_records(
    charge_type: schemas.ChargeType | None = Query(default=None, alias="type", description="依充電類型篩選"),
    sort: Literal["asc", "desc"] = Query(default="asc", description="依充電時間排序"),
    limit: int | None = Query(default=None, ge=1, le=10_000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    return crud.list_records(db, charge_type, sort, limit, offset)


@router.post("", response_model=schemas.RecordOut, status_code=status.HTTP_201_CREATED, summary="新增充電紀錄")
def create_record(body: schemas.RecordInput, db: Session = Depends(get_db)):
    return crud.create_record(db, body)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT, summary="清除所有充電紀錄")
def clear_records(db: Session = Depends(get_db)) -> Response:
    crud.clear_records(db)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{record_id}", response_model=schemas.RecordOut, summary="單筆充電紀錄")
def get_record(record_id: str, db: Session = Depends(get_db)):
    return crud.get_record_or_404(db, record_id)


@router.put("/{record_id}", response_model=schemas.RecordOut, summary="更新充電紀錄")
def update_record(record_id: str, body: schemas.RecordInput, db: Session = Depends(get_db)):
    return crud.update_record(db, record_id, body)


@router.delete("/{record_id}", status_code=status.HTTP_204_NO_CONTENT, summary="刪除充電紀錄")
def delete_record(record_id: str, db: Session = Depends(get_db)) -> Response:
    crud.delete_record(db, record_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
