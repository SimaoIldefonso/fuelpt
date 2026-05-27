import uuid
from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List
from datetime import date, datetime
from enum import Enum


class MealTypeEnum(str, Enum):
    breakfast = "breakfast"
    lunch = "lunch"
    dinner = "dinner"
    snack1 = "snack1"
    snack2 = "snack2"
    other = "other"


# ── Meal Item ─────────────────────────────────────────────────────────────────

class MealItemCreate(BaseModel):
    food_id: uuid.UUID
    quantity_grams: float = Field(..., gt=0, le=5000)
    input_method: Optional[str] = None     # 'photo','voice','search','barcode','manual'
    ai_confidence: Optional[float] = None  # 0.0-1.0


class MealItemUpdate(BaseModel):
    quantity_grams: float = Field(..., gt=0, le=5000)


class MealItemResponse(BaseModel):
    id: uuid.UUID
    food_id: uuid.UUID
    food_name: str
    quantity_grams: float
    calories: float
    protein_g: float
    carbs_g: float
    fat_g: float
    fiber_g: float
    input_method: Optional[str]
    ai_confidence: Optional[float]

    model_config = ConfigDict(from_attributes=True)


# ── Meal ──────────────────────────────────────────────────────────────────────

class MealCreate(BaseModel):
    meal_type: MealTypeEnum
    meal_date: Optional[date] = None   # defaults to today if omitted
    notes: Optional[str] = None


class MealResponse(BaseModel):
    id: uuid.UUID
    meal_type: str
    meal_date: date
    notes: Optional[str]
    logged_at: datetime
    total_calories: float
    total_protein: float
    total_carbs: float
    total_fat: float
    total_fiber: float
    items: List[MealItemResponse] = []

    model_config = ConfigDict(from_attributes=True)


# ── Daily summary ─────────────────────────────────────────────────────────────

class DailySummaryResponse(BaseModel):
    summary_date: date
    total_calories: float
    total_protein: float
    total_carbs: float
    total_fat: float
    total_fiber: float
    target_calories: float
    target_protein: float
    target_carbs: float
    target_fat: float
    calories_burned: int
    adjusted_target_calories: int
    protein_target_met: bool
    calorie_target_met: bool
    meals_logged: int

    model_config = ConfigDict(from_attributes=True)
