import uuid
from pydantic import BaseModel, ConfigDict, Field
from typing import Optional
from datetime import datetime


class FoodCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    brand: Optional[str] = Field(None, max_length=100)
    barcode: Optional[str] = Field(None, max_length=50)
    category: Optional[str] = None
    serving_size_g: float = Field(default=100.0, gt=0)
    calories_per_100g: float = Field(..., ge=0)
    protein_per_100g: float = Field(..., ge=0)
    carbs_per_100g: float = Field(..., ge=0)
    fat_per_100g: float = Field(..., ge=0)
    fiber_per_100g: float = Field(default=0.0, ge=0)


class FoodUpdate(BaseModel):
    name: Optional[str] = None
    brand: Optional[str] = None
    category: Optional[str] = None
    serving_size_g: Optional[float] = None
    calories_per_100g: Optional[float] = None
    protein_per_100g: Optional[float] = None
    carbs_per_100g: Optional[float] = None
    fat_per_100g: Optional[float] = None
    fiber_per_100g: Optional[float] = None


class FoodResponse(BaseModel):
    id: uuid.UUID
    name: str
    brand: Optional[str] = None
    barcode: Optional[str] = None
    category: Optional[str] = None
    serving_size_g: float
    calories: float
    protein: float
    carbs: float
    fat: float
    fiber: float
    source: str
    use_count: int

    model_config = ConfigDict(from_attributes=True)


class FoodSearchResult(BaseModel):
    id: Optional[uuid.UUID] = None
    name: str
    brand: Optional[str] = None
    calories: float
    protein: float
    carbs: float
    fat: float
    fiber: float = 0.0
    source: str = "local"

    model_config = ConfigDict(from_attributes=True)
