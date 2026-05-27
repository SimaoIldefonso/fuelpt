import uuid
from datetime import date, datetime, timezone
from sqlalchemy import Float, ForeignKey, DateTime, Date, String, Boolean, Integer
from sqlalchemy.orm import Mapped, mapped_column
from database import Base


class WeightLog(Base):
    __tablename__ = "weight_logs"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    weight_kg: Mapped[float] = mapped_column(Float)
    body_fat_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    source: Mapped[str] = mapped_column(String(20), default="manual")  # 'manual', 'healthkit'
    logged_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class DailySummary(Base):
    __tablename__ = "daily_summaries"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    summary_date: Mapped[date] = mapped_column(Date)

    # Consumed
    total_calories: Mapped[float] = mapped_column(Float, default=0.0)
    total_protein: Mapped[float] = mapped_column(Float, default=0.0)
    total_carbs: Mapped[float] = mapped_column(Float, default=0.0)
    total_fat: Mapped[float] = mapped_column(Float, default=0.0)
    total_fiber: Mapped[float] = mapped_column(Float, default=0.0)

    # Targets for the day
    target_calories: Mapped[float] = mapped_column(Float, default=0.0)
    target_protein: Mapped[float] = mapped_column(Float, default=0.0)
    target_carbs: Mapped[float] = mapped_column(Float, default=0.0)
    target_fat: Mapped[float] = mapped_column(Float, default=0.0)

    # Apple Watch
    calories_burned: Mapped[int] = mapped_column(Integer, default=0)
    adjusted_target_calories: Mapped[int] = mapped_column(Integer, default=0)

    # Flags
    protein_target_met: Mapped[bool] = mapped_column(Boolean, default=False)
    calorie_target_met: Mapped[bool] = mapped_column(Boolean, default=False)
    meals_logged: Mapped[int] = mapped_column(Integer, default=0)

    last_updated: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class BodyProfile(Base):
    """Snapshot of physical metrics — one row per measurement, no unique constraint."""
    __tablename__ = "body_profiles"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    weight_kg: Mapped[float] = mapped_column(Float)
    height_cm: Mapped[float] = mapped_column(Float)
    body_fat_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    activity_level: Mapped[str | None] = mapped_column(String(30), nullable=True)
    goal: Mapped[str | None] = mapped_column(String(30), nullable=True)           # 'muscle_gain','fat_loss','recomposition','maintain'
    surplus_strategy: Mapped[str | None] = mapped_column(String(20), nullable=True)  # 'aggressive','moderate','conservative'
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class NutritionTarget(Base):
    """Nutrition targets — one active row (valid_to IS NULL), previous rows have valid_to set."""
    __tablename__ = "nutrition_targets"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    calories_kcal: Mapped[float] = mapped_column(Float, default=2000.0)
    protein_g: Mapped[float] = mapped_column(Float, default=150.0)
    carbs_g: Mapped[float] = mapped_column(Float, default=200.0)
    fat_g: Mapped[float] = mapped_column(Float, default=65.0)
    fiber_g: Mapped[float] = mapped_column(Float, default=30.0)
    is_custom: Mapped[bool] = mapped_column(Boolean, default=False)
    valid_from: Mapped[date] = mapped_column(Date)
    valid_to: Mapped[date | None] = mapped_column(Date, nullable=True)  # NULL = currently active
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
