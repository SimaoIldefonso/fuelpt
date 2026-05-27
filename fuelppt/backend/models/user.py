import uuid
from datetime import date, datetime, timezone
from sqlalchemy import String, Boolean, DateTime, Date, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(100), default="")
    pin_hash: Mapped[str] = mapped_column(String(255), default="")
    birth_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    biological_sex: Mapped[str | None] = mapped_column(String(30), nullable=True)  # 'male','female','prefer_not_to_say'
    somatotype: Mapped[str | None] = mapped_column(String(20), nullable=True)       # 'ectomorph','mesomorph','endomorph'
    metabolism_speed: Mapped[str | None] = mapped_column(String(20), nullable=True) # 'fast','normal','slow'
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    preferences: Mapped["UserPreferences"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")


class UserPreferences(Base):
    __tablename__ = "user_preferences"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    theme: Mapped[str] = mapped_column(String(10), default="system")
    language: Mapped[str] = mapped_column(String(10), default="pt-PT")
    notifications_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    dietary_restrictions: Mapped[str] = mapped_column(Text, default="[]")          # JSON array string
    meals_per_day: Mapped[int] = mapped_column(default=4)
    apple_watch_sync: Mapped[bool] = mapped_column(Boolean, default=True)
    adjust_calories_with_watch: Mapped[bool] = mapped_column(Boolean, default=True)
    notification_settings: Mapped[str] = mapped_column(Text, default="{}")          # JSON object string

    user: Mapped["User"] = relationship(back_populates="preferences")
