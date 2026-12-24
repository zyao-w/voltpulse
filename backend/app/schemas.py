"""API 的請求 / 回應結構。欄位使用 camelCase，與前端 src/types/index.ts 完全一致。"""

import re
from datetime import datetime
from enum import Enum
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
        str_strip_whitespace=True,
    )


class ChargeType(str, Enum):
    supercharger = "supercharger"
    public_ac = "public_ac"
    public_dc = "public_dc"


# --------------------------------------------------------------------- auth


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=128)
    password: str = Field(min_length=1, max_length=256)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = Field(description="Lifetime in seconds")


class MeResponse(BaseModel):
    username: str


# ----------------------------------------------------------------- settings


class VehicleSettingsSchema(CamelModel):
    name: Annotated[str, StringConstraints(min_length=1, max_length=40)]
    battery_capacity_kwh: float = Field(gt=0, le=300)
    initial_odometer_km: float = Field(ge=0)
    initial_soc_percent: float = Field(ge=0, le=100)


# ------------------------------------------------------------------ records

_LOCAL_DT = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")


class RecordInput(CamelModel):
    charged_at: str = Field(description="Local time, YYYY-MM-DDTHH:mm")
    odometer_km: float = Field(ge=0)
    soc_before: float = Field(ge=0, le=100)
    soc_after: float = Field(ge=0, le=100)
    energy_kwh: float = Field(gt=0)
    cost_ntd: float | None = Field(default=None, ge=0)
    charge_type: ChargeType
    location: str = Field(default="", max_length=60)
    note: str = Field(default="", max_length=300)

    @field_validator("charged_at")
    @classmethod
    def _valid_local_datetime(cls, v: str) -> str:
        if not _LOCAL_DT.match(v):
            raise ValueError("Must be in the format YYYY-MM-DDTHH:mm")
        try:
            datetime.strptime(v, "%Y-%m-%dT%H:%M")
        except ValueError as exc:
            raise ValueError("Not a valid date and time") from exc
        return v

    @model_validator(mode="after")
    def _soc_increases(self) -> "RecordInput":
        if self.soc_after <= self.soc_before:
            raise ValueError("socAfter must be higher than socBefore")
        return self


class RecordOut(RecordInput):
    id: str
    created_at: str
    updated_at: str


class RecordImport(RecordInput):
    """匯入時沿用前端（localStorage）既有的 id 與時間戳。"""

    id: Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{1,64}$")] | None = None
    created_at: str | None = None
    updated_at: str | None = None


class DataExport(CamelModel):
    version: int = 1
    settings: VehicleSettingsSchema
    records: list[RecordOut]


class DataImport(CamelModel):
    version: int = Field(default=1, ge=1, le=1)
    settings: VehicleSettingsSchema
    records: list[RecordImport] = Field(max_length=10_000)


class ImportResult(BaseModel):
    records: int
