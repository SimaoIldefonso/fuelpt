import json
import logging
from datetime import date, datetime, timezone
from typing import Optional, List

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from pydantic import BaseModel

from database import get_db
from routers.auth import get_current_user
from models.user import User, UserPreferences
from models.activity import ActivityLog, CoachMessage
from models.progress import DailySummary, NutritionTarget
from services.daily_summary import update_daily_summary

logger = logging.getLogger(__name__)
router = APIRouter()


class WorkoutData(BaseModel):
    type: str               # e.g. 'strength_training', 'running'
    duration_min: float
    calories: Optional[int] = None
    started_at: Optional[str] = None


class HealthKitSyncRequest(BaseModel):
    log_date: Optional[date] = None          # defaults to today
    active_calories: Optional[int] = None
    basal_calories: Optional[int] = None
    steps: Optional[int] = None
    hrv_ms: Optional[float] = None
    resting_hr: Optional[int] = None
    sleep_hours: Optional[float] = None
    workouts: List[WorkoutData] = []


@router.post("/sync", status_code=status.HTTP_200_OK)
async def sync_healthkit(
    data: HealthKitSyncRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    log_date = data.log_date or date.today()

    # Upsert ActivityLog for this date
    result = await db.execute(
        select(ActivityLog).where(
            ActivityLog.user_id == current_user.id,
            ActivityLog.log_date == log_date,
        ).limit(1)
    )
    activity = result.scalar_one_or_none()
    if not activity:
        activity = ActivityLog(user_id=current_user.id, log_date=log_date)
        db.add(activity)

    if data.active_calories is not None:
        activity.active_calories_burned = data.active_calories
    if data.basal_calories is not None:
        activity.basal_calories_burned = data.basal_calories
    if data.steps is not None:
        activity.steps = data.steps
    if data.hrv_ms is not None:
        activity.hrv_ms = data.hrv_ms
    if data.resting_hr is not None:
        activity.resting_heart_rate = data.resting_hr
    if data.sleep_hours is not None:
        activity.sleep_hours = data.sleep_hours
    if data.workouts:
        activity.workouts = json.dumps([w.model_dump() for w in data.workouts])

    activity.synced_at = datetime.now(timezone.utc)
    await db.flush()

    # Recalculate daily summary with new Watch data
    await update_daily_summary(current_user.id, log_date, db)

    # Generate post-workout coach messages for strength workouts
    strength_keywords = {"strength_training", "traditional_strength_training", "functional_strength_training", "crossfit", "weightlifting"}
    for workout in data.workouts:
        if any(kw in workout.type.lower() for kw in strength_keywords):
            # Get today's protein intake
            summary_result = await db.execute(
                select(DailySummary).where(
                    DailySummary.user_id == current_user.id,
                    DailySummary.summary_date == log_date,
                ).limit(1)
            )
            summary = summary_result.scalar_one_or_none()

            target_result = await db.execute(
                select(NutritionTarget).where(
                    NutritionTarget.user_id == current_user.id,
                    NutritionTarget.valid_to.is_(None),
                ).limit(1)
            )
            target = target_result.scalar_one_or_none()

            if target and summary:
                protein_remaining = max(0, target.protein_g - summary.total_protein)
                post_workout_protein = round(target.protein_g * 0.30)
                msg_content = (
                    f"Treino de força registado ({int(workout.duration_min)} min). "
                    f"Tens {protein_remaining:.0f}g de proteína por consumir hoje. "
                    f"Idealmente come {post_workout_protein}g de proteína nas próximas 90 minutos."
                )
                coach_msg = CoachMessage(
                    user_id=current_user.id,
                    role="coach",
                    content=msg_content,
                    message_type="post_workout",
                )
                db.add(coach_msg)

    await db.commit()
    return {"status": "synced", "log_date": log_date.isoformat()}


@router.get("/latest")
async def get_latest(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ActivityLog).where(ActivityLog.user_id == current_user.id)
        .order_by(ActivityLog.log_date.desc())
        .limit(1)
    )
    activity = result.scalar_one_or_none()
    if not activity:
        return {"data": None}

    return {
        "log_date": activity.log_date.isoformat(),
        "active_calories_burned": activity.active_calories_burned,
        "basal_calories_burned": activity.basal_calories_burned,
        "steps": activity.steps,
        "hrv_ms": activity.hrv_ms,
        "resting_heart_rate": activity.resting_heart_rate,
        "sleep_hours": activity.sleep_hours,
        "workouts": json.loads(activity.workouts or "[]"),
        "synced_at": activity.synced_at.isoformat(),
    }
