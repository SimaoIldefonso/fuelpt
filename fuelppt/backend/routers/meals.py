import uuid
import logging
from datetime import date, datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from database import get_db
from routers.auth import get_current_user
from models.user import User
from models.meal import Meal, MealItem
from models.food import Food
from schemas.meal import (
    MealCreate,
    MealResponse,
    MealItemCreate,
    MealItemUpdate,
    MealItemResponse,
)
from services.daily_summary import update_daily_summary

logger = logging.getLogger(__name__)
router = APIRouter()


def _calc_macros(food: Food, grams: float) -> dict:
    factor = grams / 100.0
    return {
        "calories": round(food.calories * factor, 2),
        "protein_g": round(food.protein * factor, 2),
        "carbs_g": round(food.carbs * factor, 2),
        "fat_g": round(food.fat * factor, 2),
        "fiber_g": round(food.fiber * factor, 2),
    }


def _meal_to_response(meal: Meal, items: list[MealItem], foods: dict[uuid.UUID, Food]) -> MealResponse:
    item_responses = []
    for item in items:
        food = foods.get(item.food_id)
        item_responses.append(MealItemResponse(
            id=item.id,
            food_id=item.food_id,
            food_name=food.name if food else "Desconhecido",
            quantity_grams=item.quantity_grams,
            calories=item.calories,
            protein_g=item.protein_g,
            carbs_g=item.carbs_g,
            fat_g=item.fat_g,
            fiber_g=item.fiber_g,
            input_method=item.input_method,
            ai_confidence=item.ai_confidence,
        ))
    return MealResponse(
        id=meal.id,
        meal_type=meal.meal_type,
        meal_date=meal.meal_date,
        notes=meal.notes,
        logged_at=meal.logged_at,
        total_calories=meal.total_calories,
        total_protein=meal.total_protein,
        total_carbs=meal.total_carbs,
        total_fat=meal.total_fat,
        total_fiber=meal.total_fiber,
        items=item_responses,
    )


async def _refresh_meal_totals(meal: Meal, db: AsyncSession):
    items_result = await db.execute(select(MealItem).where(MealItem.meal_id == meal.id))
    items = items_result.scalars().all()
    meal.total_calories = round(sum(i.calories for i in items), 1)
    meal.total_protein = round(sum(i.protein_g for i in items), 1)
    meal.total_carbs = round(sum(i.carbs_g for i in items), 1)
    meal.total_fat = round(sum(i.fat_g for i in items), 1)
    meal.total_fiber = round(sum(i.fiber_g for i in items), 1)
    db.add(meal)


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/", response_model=list[MealResponse])
async def get_meals(
    meal_date: Optional[date] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target_date = meal_date or date.today()
    meals_result = await db.execute(
        select(Meal).where(Meal.user_id == current_user.id, Meal.meal_date == target_date)
        .order_by(Meal.logged_at)
    )
    meals = meals_result.scalars().all()

    responses = []
    for meal in meals:
        items_result = await db.execute(select(MealItem).where(MealItem.meal_id == meal.id))
        items = items_result.scalars().all()
        food_ids = {i.food_id for i in items}
        foods_result = await db.execute(select(Food).where(Food.id.in_(food_ids)))
        foods = {f.id: f for f in foods_result.scalars().all()}
        responses.append(_meal_to_response(meal, items, foods))

    return responses


@router.post("/", response_model=MealResponse, status_code=status.HTTP_201_CREATED)
async def create_meal(
    data: MealCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    meal_date = data.meal_date or date.today()
    meal = Meal(
        user_id=current_user.id,
        meal_type=data.meal_type.value,
        meal_date=meal_date,
        notes=data.notes,
    )
    db.add(meal)
    await db.commit()
    await db.refresh(meal)
    return _meal_to_response(meal, [], {})


@router.delete("/{meal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_meal(
    meal_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Meal).where(Meal.id == meal_id, Meal.user_id == current_user.id)
    )
    meal = result.scalar_one_or_none()
    if not meal:
        raise HTTPException(status_code=404, detail="Refeição não encontrada")
    meal_date = meal.meal_date
    await db.delete(meal)
    await db.commit()
    await update_daily_summary(current_user.id, meal_date, db)
    await db.commit()


@router.post("/{meal_id}/items", response_model=MealItemResponse, status_code=status.HTTP_201_CREATED)
async def add_meal_item(
    meal_id: uuid.UUID,
    data: MealItemCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    meal_result = await db.execute(
        select(Meal).where(Meal.id == meal_id, Meal.user_id == current_user.id)
    )
    meal = meal_result.scalar_one_or_none()
    if not meal:
        raise HTTPException(status_code=404, detail="Refeição não encontrada")

    food_result = await db.execute(select(Food).where(Food.id == data.food_id))
    food = food_result.scalar_one_or_none()
    if not food:
        raise HTTPException(status_code=404, detail="Alimento não encontrado")

    macros = _calc_macros(food, data.quantity_grams)
    item = MealItem(
        meal_id=meal_id,
        food_id=data.food_id,
        quantity_grams=data.quantity_grams,
        calories=macros["calories"],
        protein_g=macros["protein_g"],
        carbs_g=macros["carbs_g"],
        fat_g=macros["fat_g"],
        fiber_g=macros["fiber_g"],
        input_method=data.input_method,
        ai_confidence=data.ai_confidence,
    )
    db.add(item)

    # Update food usage stats
    food.use_count += 1
    food.last_used_at = datetime.now(timezone.utc)
    db.add(food)

    await db.flush()
    await _refresh_meal_totals(meal, db)
    await db.flush()
    await update_daily_summary(current_user.id, meal.meal_date, db)
    await db.commit()
    await db.refresh(item)

    return MealItemResponse(
        id=item.id,
        food_id=item.food_id,
        food_name=food.name,
        quantity_grams=item.quantity_grams,
        calories=item.calories,
        protein_g=item.protein_g,
        carbs_g=item.carbs_g,
        fat_g=item.fat_g,
        fiber_g=item.fiber_g,
        input_method=item.input_method,
        ai_confidence=item.ai_confidence,
    )


@router.put("/{meal_id}/items/{item_id}", response_model=MealItemResponse)
async def update_meal_item(
    meal_id: uuid.UUID,
    item_id: uuid.UUID,
    data: MealItemUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    meal_result = await db.execute(
        select(Meal).where(Meal.id == meal_id, Meal.user_id == current_user.id)
    )
    meal = meal_result.scalar_one_or_none()
    if not meal:
        raise HTTPException(status_code=404, detail="Refeição não encontrada")

    item_result = await db.execute(
        select(MealItem).where(MealItem.id == item_id, MealItem.meal_id == meal_id)
    )
    item = item_result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Item não encontrado")

    food_result = await db.execute(select(Food).where(Food.id == item.food_id))
    food = food_result.scalar_one_or_none()

    macros = _calc_macros(food, data.quantity_grams)
    item.quantity_grams = data.quantity_grams
    item.calories = macros["calories"]
    item.protein_g = macros["protein_g"]
    item.carbs_g = macros["carbs_g"]
    item.fat_g = macros["fat_g"]
    item.fiber_g = macros["fiber_g"]
    db.add(item)

    await db.flush()
    await _refresh_meal_totals(meal, db)
    await db.flush()
    await update_daily_summary(current_user.id, meal.meal_date, db)
    await db.commit()
    await db.refresh(item)

    return MealItemResponse(
        id=item.id,
        food_id=item.food_id,
        food_name=food.name if food else "Desconhecido",
        quantity_grams=item.quantity_grams,
        calories=item.calories,
        protein_g=item.protein_g,
        carbs_g=item.carbs_g,
        fat_g=item.fat_g,
        fiber_g=item.fiber_g,
        input_method=item.input_method,
        ai_confidence=item.ai_confidence,
    )


@router.delete("/{meal_id}/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_meal_item(
    meal_id: uuid.UUID,
    item_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    meal_result = await db.execute(
        select(Meal).where(Meal.id == meal_id, Meal.user_id == current_user.id)
    )
    meal = meal_result.scalar_one_or_none()
    if not meal:
        raise HTTPException(status_code=404, detail="Refeição não encontrada")

    item_result = await db.execute(
        select(MealItem).where(MealItem.id == item_id, MealItem.meal_id == meal_id)
    )
    item = item_result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Item não encontrado")

    await db.delete(item)
    await db.flush()
    await _refresh_meal_totals(meal, db)
    await db.flush()
    await update_daily_summary(current_user.id, meal.meal_date, db)
    await db.commit()
