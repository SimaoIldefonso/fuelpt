import uuid
from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List
from datetime import date, datetime
from enum import Enum


class BiologicalSexEnum(str, Enum):
    male = "male"
    female = "female"
    prefer_not_to_say = "prefer_not_to_say"


class SomatotypeEnum(str, Enum):
    ectomorph = "ectomorph"
    mesomorph = "mesomorph"
    endomorph = "endomorph"


class MetabolismSpeedEnum(str, Enum):
    fast = "fast"
    normal = "normal"
    slow = "slow"


class ActivityLevelEnum(str, Enum):
    sedentary = "sedentary"
    light = "light"
    moderate = "moderate"
    very = "very"
    extreme = "extreme"


class GoalEnum(str, Enum):
    muscle_gain = "muscle_gain"
    fat_loss = "fat_loss"
    recomposition = "recomposition"
    maintain = "maintain"


class SurplusStrategyEnum(str, Enum):
    aggressive = "aggressive"
    moderate = "moderate"
    conservative = "conservative"


# ── User ─────────────────────────────────────────────────────────────────────

class UserResponse(BaseModel):
    id: uuid.UUID
    name: str
    biological_sex: Optional[str] = None
    somatotype: Optional[str] = None
    metabolism_speed: Optional[str] = None
    birth_date: Optional[date] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)


# ── Preferences ──────────────────────────────────────────────────────────────

class PreferencesResponse(BaseModel):
    theme: str
    language: str
    notifications_enabled: bool
    dietary_restrictions: str       # JSON array string
    meals_per_day: int
    apple_watch_sync: bool
    adjust_calories_with_watch: bool
    notification_settings: str      # JSON object string

    model_config = ConfigDict(from_attributes=True)


class PreferencesUpdate(BaseModel):
    theme: Optional[str] = None
    language: Optional[str] = None
    notifications_enabled: Optional[bool] = None
    dietary_restrictions: Optional[str] = None   # JSON array string
    meals_per_day: Optional[int] = None
    apple_watch_sync: Optional[bool] = None
    adjust_calories_with_watch: Optional[bool] = None
    notification_settings: Optional[str] = None  # JSON object string


# ── Onboarding ───────────────────────────────────────────────────────────────

class OnboardingData(BaseModel):
    """Complete onboarding payload — sent once to /user/onboarding after setup."""
    # Personal
    name: str = Field(..., min_length=2, max_length=100)
    birth_date: date
    biological_sex: BiologicalSexEnum

    # Body metrics
    weight_kg: float = Field(..., gt=0, le=400)
    height_cm: float = Field(..., gt=0, le=300)
    body_fat_pct: Optional[float] = Field(None, ge=1, le=70)

    # Phenotype
    somatotype: SomatotypeEnum
    metabolism_speed: MetabolismSpeedEnum

    # Lifestyle
    activity_level: ActivityLevelEnum
    goal: GoalEnum
    surplus_strategy: SurplusStrategyEnum = SurplusStrategyEnum.moderate

    # Dietary
    dietary_restrictions: Optional[str] = "[]"   # JSON array string e.g. '["lactose_free"]'
    meals_per_day: int = Field(default=4, ge=1, le=8)

    model_config = ConfigDict(from_attributes=True)


# ── Targets ───────────────────────────────────────────────────────────────────

class NutritionTargetResponse(BaseModel):
    id: uuid.UUID
    calories_kcal: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    is_custom: bool
    valid_from: date
    valid_to: Optional[date]

    model_config = ConfigDict(from_attributes=True)


class NutritionTargetUpdate(BaseModel):
    calories_kcal: Optional[float] = None
    protein_g: Optional[float] = None
    carbs_g: Optional[float] = None
    fat_g: Optional[float] = None
    fiber_g: Optional[float] = None


# ── Body metrics ──────────────────────────────────────────────────────────────

class BodyMetricCreate(BaseModel):
    weight_kg: float = Field(..., gt=0)
    body_fat_pct: Optional[float] = Field(None, ge=1, le=70)
    activity_level: Optional[str] = None
    goal: Optional[str] = None
    surplus_strategy: Optional[str] = None


class BodyMetricResponse(BaseModel):
    id: uuid.UUID
    weight_kg: float
    height_cm: float
    body_fat_pct: Optional[float]
    activity_level: Optional[str]
    goal: Optional[str]
    surplus_strategy: Optional[str]
    recorded_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ── Profile aggregate ─────────────────────────────────────────────────────────

class ProfileResponse(BaseModel):
    user: UserResponse
    preferences: Optional[PreferencesResponse]
    current_target: Optional[NutritionTargetResponse]
    latest_body: Optional[BodyMetricResponse]
