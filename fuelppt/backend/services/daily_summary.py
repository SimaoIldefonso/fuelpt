import uuid
import logging
from datetime import date, datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from models.meal import Meal, MealItem
from models.progress import DailySummary, NutritionTarget
from models.activity import ActivityLog
from models.user import UserPreferences
from services.nutrition_calculator import get_adjusted_daily_target

logger = logging.getLogger(__name__)


async def get_or_create_summary(user_id: uuid.UUID, summary_date: date, db: AsyncSession) -> DailySummary:
    result = await db.execute(
        select(DailySummary).where(
            DailySummary.user_id == user_id,
            DailySummary.summary_date == summary_date,
        )
    )
    summary = result.scalar_one_or_none()
    if not summary:
        summary = DailySummary(user_id=user_id, summary_date=summary_date)
        db.add(summary)
        await db.flush()
    return summary


async def update_daily_summary(user_id: uuid.UUID, summary_date: date, db: AsyncSession) -> DailySummary:
    """Recalculate DailySummary by aggregating all MealItems for the day."""
    summary = await get_or_create_summary(user_id, summary_date, db)

    meals_result = await db.execute(
        select(Meal).where(Meal.user_id == user_id, Meal.meal_date == summary_date)
    )
    meals = meals_result.scalars().all()

    total_cal = 0.0
    total_prot = 0.0
    total_carbs = 0.0
    total_fat = 0.0
    total_fiber = 0.0
    meals_with_items = 0

    for meal in meals:
        items_result = await db.execute(
            select(MealItem).where(MealItem.meal_id == meal.id)
        )
        items = items_result.scalars().all()
        if items:
            meals_with_items += 1
        for item in items:
            total_cal += item.calories
            total_prot += item.protein_g
            total_carbs += item.carbs_g
            total_fat += item.fat_g
            total_fiber += item.fiber_g

    summary.total_calories = round(total_cal, 1)
    summary.total_protein = round(total_prot, 1)
    summary.total_carbs = round(total_carbs, 1)
    summary.total_fat = round(total_fat, 1)
    summary.total_fiber = round(total_fiber, 1)
    summary.meals_logged = meals_with_items

    # Active NutritionTarget
    target_result = await db.execute(
        select(NutritionTarget).where(
            NutritionTarget.user_id == user_id,
            NutritionTarget.valid_to.is_(None),
        ).limit(1)
    )
    target = target_result.scalar_one_or_none()

    if target:
        summary.target_calories = target.calories_kcal
        summary.target_protein = target.protein_g
        summary.target_carbs = target.carbs_g
        summary.target_fat = target.fat_g

    # Apple Watch data
    activity_result = await db.execute(
        select(ActivityLog).where(
            ActivityLog.user_id == user_id,
            ActivityLog.log_date == summary_date,
        ).limit(1)
    )
    activity = activity_result.scalar_one_or_none()

    prefs_result = await db.execute(
        select(UserPreferences).where(UserPreferences.user_id == user_id)
    )
    prefs = prefs_result.scalar_one_or_none()
    watch_sync = prefs.adjust_calories_with_watch if prefs else False

    if activity and watch_sync and target:
        summary.calories_burned = activity.active_calories_burned
        summary.adjusted_target_calories = get_adjusted_daily_target(
            target.calories_kcal, activity.active_calories_burned
        )
    elif target:
        summary.calories_burned = 0
        summary.adjusted_target_calories = int(target.calories_kcal)

    if target:
        summary.protein_target_met = summary.total_protein >= target.protein_g
        effective_target = summary.adjusted_target_calories or int(target.calories_kcal)
        summary.calorie_target_met = summary.total_calories >= effective_target * 0.9

    summary.last_updated = datetime.now(timezone.utc)
    db.add(summary)
    await db.flush()
    return summary
