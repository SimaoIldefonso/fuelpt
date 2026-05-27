from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List
from datetime import date, datetime

class CoachMessageBase(BaseModel):
    content: str = Field(..., min_length=1)

class CoachMessageCreate(CoachMessageBase):
    pass

class CoachMessageResponse(CoachMessageBase):
    id: int
    user_id: int
    is_from_coach: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class CoachAlertResponse(BaseModel):
    id: int
    user_id: int
    message: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class WeeklyReportResponse(BaseModel):
    id: int
    user_id: int
    start_date: date
    end_date: date
    avg_calories: float
    avg_protein: float
    avg_carbs: float
    avg_fat: float
    adherence_score: float
    coach_feedback: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
