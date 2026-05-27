import uuid
from datetime import date, datetime, timezone
from sqlalchemy import String, Float, ForeignKey, DateTime, Date, Text, Integer
from sqlalchemy.orm import Mapped, mapped_column
from database import Base


class ActivityLog(Base):
    """Daily health data synced from Apple Watch / HealthKit."""
    __tablename__ = "activity_logs"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    log_date: Mapped[date] = mapped_column(Date)

    # Calories
    active_calories_burned: Mapped[int] = mapped_column(Integer, default=0)
    basal_calories_burned: Mapped[int] = mapped_column(Integer, default=0)

    # Activity
    steps: Mapped[int] = mapped_column(Integer, default=0)

    # Recovery metrics
    hrv_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    resting_heart_rate: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sleep_hours: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Workouts as JSON string — e.g. '[{"type":"strength","duration_min":65,"calories":380,"started_at":"..."}]'
    workouts: Mapped[str] = mapped_column(Text, default="[]")

    source: Mapped[str] = mapped_column(String(20), default="healthkit")
    synced_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class CoachMessage(Base):
    __tablename__ = "coach_messages"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    role: Mapped[str] = mapped_column(String(10))   # 'user' or 'coach'
    content: Mapped[str] = mapped_column(Text)
    message_type: Mapped[str] = mapped_column(String(30), default="chat")  # 'chat','alert','weekly_report','post_workout'
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
