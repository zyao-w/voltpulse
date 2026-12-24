from typing import Literal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app import crud, schemas
from app.deps import get_db

router = APIRouter(prefix="/records", tags=["records"])


@router.get("", response_model=list[schemas.RecordOut], summary="List charge records")
def list_records(
    charge_type: schemas.ChargeType | None = Query(default=None, alias="type", description="Filter by charge type"),
    sort: Literal["asc", "desc"] = Query(default="asc", description="Sort by charge time"),
    limit: int | None = Query(default=None, ge=1, le=10_000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    return crud.list_records(db, charge_type, sort, limit, offset)


@router.post("", response_model=schemas.RecordOut, status_code=status.HTTP_201_CREATED, summary="Create a charge record")
def create_record(body: schemas.RecordInput, db: Session = Depends(get_db)):
    return crud.create_record(db, body)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT, summary="Delete all charge records")
def clear_records(db: Session = Depends(get_db)) -> Response:
    crud.clear_records(db)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{record_id}", response_model=schemas.RecordOut, summary="Get one charge record")
def get_record(record_id: str, db: Session = Depends(get_db)):
    return crud.get_record_or_404(db, record_id)


@router.put("/{record_id}", response_model=schemas.RecordOut, summary="Update a charge record")
def update_record(record_id: str, body: schemas.RecordInput, db: Session = Depends(get_db)):
    return crud.update_record(db, record_id, body)


@router.delete("/{record_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a charge record")
def delete_record(record_id: str, db: Session = Depends(get_db)) -> Response:
    crud.delete_record(db, record_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
