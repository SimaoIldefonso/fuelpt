import uuid
import json
import logging
from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from database import get_db
from routers.auth import get_current_user
from models.user import User
from models.meal import Meal, MealItem
from models.food import Food
from models.progress import DailySummary, NutritionTarget
from models.activity import ActivityLog, CoachMessage
from services.daily_summary import get_or_create_summary, update_daily_summary

logger = logging.getLogger(__name__)
router = APIRouter()


async def _get_streak(user_id: uuid.UUID, db: AsyncSession) -> int:
    """Count consecutive days with at least one logged meal."""
    streak = 0
    check_date = date.today()
    while True:
        result = await db.execute(
            select(DailySummary).where(
                DailySummary.user_id == user_id,
                DailySummary.summary_date == check_date,
                DailySummary.meals_logged > 0,
            )
        )
        if not result.scalar_one_or_none():
            break
        streak += 1
        check_date -= timedelta(days=1)
        if streak > 365:
            break
    return streak


def _summary_to_dict(s: DailySummary) -> dict:
    return {
        "summary_date": s.summary_date.isoformat(),
        "total_calories": s.total_calories,
        "total_protein": s.total_protein,
        "total_carbs": s.total_carbs,
        "total_fat": s.total_fat,
        "total_fiber": s.total_fiber,
        "target_calories": s.target_calories,
        "target_protein": s.target_protein,
        "target_carbs": s.target_carbs,
        "target_fat": s.target_fat,
        "calories_burned": s.calories_burned,
        "adjusted_target_calories": s.adjusted_target_calories,
        "protein_target_met": s.protein_target_met,
        "calorie_target_met": s.calorie_target_met,
        "meals_logged": s.meals_logged,
    }


def _meal_to_dict(meal: Meal, items: list, foods: dict) -> dict:
    items_data = []
    for item in items:
        food = foods.get(item.food_id)
        items_data.append({
            "id": str(item.id),
            "food_id": str(item.food_id),
            "food_name": food.name if food else "Desconhecido",
            "quantity_grams": item.quantity_grams,
            "calories": item.calories,
            "protein_g": item.protein_g,
            "carbs_g": item.carbs_g,
            "fat_g": item.fat_g,
            "fiber_g": item.fiber_g,
        })
    return {
        "id": str(meal.id),
        "meal_type": meal.meal_type,
        "meal_date": meal.meal_date.isoformat(),
        "logged_at": meal.logged_at.isoformat(),
        "total_calories": meal.total_calories,
        "total_protein": meal.total_protein,
        "total_carbs": meal.total_carbs,
        "total_fat": meal.total_fat,
        "total_fiber": meal.total_fiber,
        "items": items_data,
    }


@router.get("/today")
async def get_today(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()

    # Ensure summary is up-to-date
    summary = await update_daily_summary(current_user.id, today, db)
    await db.commit()

    # Meals with items
    meals_result = await db.execute(
        select(Meal).where(Meal.user_id == current_user.id, Meal.meal_date == today)
        .order_by(Meal.logged_at)
    )
    meals = meals_result.scalars().all()

    meals_data = []
    for meal in meals:
        items_result = await db.execute(select(MealItem).where(MealItem.meal_id == meal.id))
        items = items_result.scalars().all()
        food_ids = {i.food_id for i in items}
        if food_ids:
            foods_result = await db.execute(select(Food).where(Food.id.in_(food_ids)))
            foods = {f.id: f for f in foods_result.scalars().all()}
        else:
            foods = {}
        meals_data.append(_meal_to_dict(meal, items, foods))

    # Activity / Apple Watch
    activity_result = await db.execute(
        select(ActivityLog).where(
            ActivityLog.user_id == current_user.id,
            ActivityLog.log_date == today,
        ).limit(1)
    )
    activity = activity_result.scalar_one_or_none()
    activity_data = None
    if activity:
        activity_data = {
            "active_calories_burned": activity.active_calories_burned,
            "basal_calories_burned": activity.basal_calories_burned,
            "steps": activity.steps,
            "hrv_ms": activity.hrv_ms,
            "resting_heart_rate": activity.resting_heart_rate,
            "workouts": json.loads(activity.workouts or "[]"),
        }

    # Coach alerts (latest from today)
    alerts_result = await db.execute(
        select(CoachMessage).where(
            CoachMessage.user_id == current_user.id,
            CoachMessage.message_type == "alert",
        ).order_by(CoachMessage.created_at.desc()).limit(3)
    )
    alerts = [
        {"content": m.content, "created_at": m.created_at.isoformat()}
        for m in alerts_result.scalars().all()
    ]

    streak = await _get_streak(current_user.id, db)

    return {
        "summary": _summary_to_dict(summary),
        "meals": meals_data,
        "activity": activity_data,
        "coach_alerts": alerts,
        "streak_days": streak,
    }


@router.get("/week")
async def get_week(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    summaries = []
    for i in range(7):
        d = today - timedelta(days=i)
        result = await db.execute(
            select(DailySummary).where(
                DailySummary.user_id == current_user.id,
                DailySummary.summary_date == d,
            )
        )
        s = result.scalar_one_or_none()
        if s:
            summaries.append(_summary_to_dict(s))
        else:
            summaries.append({"summary_date": d.isoformat(), "total_calories": 0, "total_protein": 0, "total_carbs": 0, "total_fat": 0})

    # Averages
    days_with_data = [s for s in summaries if s["total_calories"] > 0]
    avg_calories = round(sum(s["total_calories"] for s in days_with_data) / max(len(days_with_data), 1), 1)
    avg_protein = round(sum(s["total_protein"] for s in days_with_data) / max(len(days_with_data), 1), 1)

    return {
        "days": list(reversed(summaries)),
        "averages": {"calories": avg_calories, "protein": avg_protein},
    }


@router.get("/month")
async def get_month(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    today = date.today()
    result = await db.execute(
        select(DailySummary).where(
            DailySummary.user_id == current_user.id,
            DailySummary.summary_date >= today.replace(day=1),
        ).order_by(DailySummary.summary_date)
    )
    summaries = [_summary_to_dict(s) for s in result.scalars().all()]
    return {"days": summaries}
