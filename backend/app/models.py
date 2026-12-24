from sqlalchemy import CheckConstraint, Float, Integer, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class ChargingRecord(Base):
    __tablename__ = "charging_records"
    __table_args__ = (
        CheckConstraint("soc_before BETWEEN 0 AND 100", name="ck_soc_before"),
        CheckConstraint("soc_after BETWEEN 0 AND 100", name="ck_soc_after"),
        CheckConstraint("energy_kwh > 0", name="ck_energy_positive"),
        CheckConstraint("odometer_km >= 0", name="ck_odometer_non_negative"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    # 本地時間字串 YYYY-MM-DDTHH:mm，可直接字串排序
    charged_at: Mapped[str] = mapped_column(String(16), index=True)
    odometer_km: Mapped[float] = mapped_column(Float)
    soc_before: Mapped[float] = mapped_column(Float)
    soc_after: Mapped[float] = mapped_column(Float)
    energy_kwh: Mapped[float] = mapped_column(Float)
    cost_ntd: Mapped[float | None] = mapped_column(Float, nullable=True)
    charge_type: Mapped[str] = mapped_column(String(20), index=True)
    location: Mapped[str] = mapped_column(String(60), default="")
    note: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[str] = mapped_column(String(32))
    updated_at: Mapped[str] = mapped_column(String(32))


class VehicleSettings(Base):
    """單一車輛設定，永遠只有 id = 1 一列。"""

    __tablename__ = "vehicle_settings"
    __table_args__ = (CheckConstraint("id = 1", name="ck_single_row"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    name: Mapped[str] = mapped_column(String(40))
    battery_capacity_kwh: Mapped[float] = mapped_column(Float)
    initial_odometer_km: Mapped[float] = mapped_column(Float)
    initial_soc_percent: Mapped[float] = mapped_column(Float)
