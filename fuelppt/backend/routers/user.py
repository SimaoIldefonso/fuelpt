import uuid
import logging
from datetime import date, datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from database import get_db
from routers.auth import get_current_user
from models.user import User, UserPreferences
from models.progress import BodyProfile, NutritionTarget
from schemas.user import (
    OnboardingData,
    UserUpdate,
    UserResponse,
    ProfileResponse,
    PreferencesResponse,
    PreferencesUpdate,
    NutritionTargetResponse,
    NutritionTargetUpdate,
    BodyMetricCreate,
    BodyMetricResponse,
)
from services import nutrition_calculator

logger = logging.getLogger(__name__)
router = APIRouter()


# ── Helpers ───────────────────────────────────────────────────────────────────

def _calculate_age(birth_date: date) -> int:
    today = date.today()
    age = today.year - birth_date.year
    if (today.month, today.day) < (birth_date.month, birth_date.day):
        age -= 1
    return age


async def _get_active_target(user_id: uuid.UUID, db: AsyncSession) -> Optional[NutritionTarget]:
    result = await db.execute(
        select(NutritionTarget)
        .where(NutritionTarget.user_id == user_id, NutritionTarget.valid_to.is_(None))
        .order_by(NutritionTarget.valid_from.desc())
        .limit(1)
    )
    return result.scalar_one_or_none()


async def _get_latest_body(user_id: uuid.UUID, db: AsyncSession) -> Optional[BodyProfile]:
    result = await db.execute(
        select(BodyProfile)
        .where(BodyProfile.user_id == user_id)
        .order_by(BodyProfile.recorded_at.desc())
        .limit(1)
    )
    return result.scalar_one_or_none()


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/profile", response_model=ProfileResponse)
async def get_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    prefs_result = await db.execute(
        select(UserPreferences).where(UserPreferences.user_id == current_user.id)
    )
    prefs = prefs_result.scalar_one_or_none()
    target = await _get_active_target(current_user.id, db)
    body = await _get_latest_body(current_user.id, db)

    return ProfileResponse(
        user=UserResponse.model_validate(current_user),
        preferences=PreferencesResponse.model_validate(prefs) if prefs else None,
        current_target=NutritionTargetResponse.model_validate(target) if target else None,
        latest_body=BodyMetricResponse.model_validate(body) if body else None,
    )


@router.post("/onboarding", response_model=ProfileResponse, status_code=status.HTTP_201_CREATED)
async def complete_onboarding(
    data: OnboardingData,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Save all onboarding data, calculate TDEE, create first NutritionTarget."""
    # Update user personal fields
    current_user.name = data.name
    current_user.birth_date = data.birth_date
    current_user.biological_sex = data.biological_sex.value
    current_user.somatotype = data.somatotype.value
    current_user.metabolism_speed = data.metabolism_speed.value
    current_user.updated_at = datetime.now(timezone.utc)
    db.add(current_user)

    # Create BodyProfile snapshot
    body = BodyProfile(
        user_id=current_user.id,
        weight_kg=data.weight_kg,
        height_cm=data.height_cm,
        body_fat_pct=data.body_fat_pct,
        activity_level=data.activity_level.value,
        goal=data.goal.value,
        surplus_strategy=data.surplus_strategy.value,
    )
    db.add(body)

    # Calculate targets
    age = _calculate_age(data.birth_date)
    bmr = nutrition_calculator.calculate_bmr(
        data.weight_kg, data.height_cm, age, data.biological_sex.value
    )
    tdee = nutrition_calculator.calculate_tdee(
        bmr, data.activity_level.value, data.somatotype.value, data.metabolism_speed.value
    )
    targets = nutrition_calculator.calculate_targets(
        tdee,
        data.goal.value,
        data.surplus_strategy.value,
        data.weight_kg,
        data.somatotype.value,
        data.body_fat_pct,
    )

    # Expire any existing active target
    existing_target = await _get_active_target(current_user.id, db)
    if existing_target:
        existing_target.valid_to = date.today()
        db.add(existing_target)

    nutrition_target = NutritionTarget(
        user_id=current_user.id,
        calories_kcal=targets["calories"],
        protein_g=targets["protein_g"],
        carbs_g=targets["carbs_g"],
        fat_g=targets["fat_g"],
        fiber_g=targets["fiber_g"],
        valid_from=date.today(),
    )
    db.add(nutrition_target)

    # Update preferences
    prefs_result = await db.execute(
        select(UserPreferences).where(UserPreferences.user_id == current_user.id)
    )
    prefs = prefs_result.scalar_one_or_none()
    if not prefs:
        prefs = UserPreferences(user_id=current_user.id)
        db.add(prefs)

    prefs.dietary_restrictions = data.dietary_restrictions or "[]"
    prefs.meals_per_day = data.meals_per_day

    await db.commit()
    await db.refresh(current_user)
    await db.refresh(body)
    await db.refresh(nutrition_target)
    await db.refresh(prefs)

    logger.info(f"Onboarding completo para {current_user.name}: {targets['calories']} kcal / {targets['protein_g']}g proteína")

    return ProfileResponse(
        user=UserResponse.model_validate(current_user),
        preferences=PreferencesResponse.model_validate(prefs),
        current_target=NutritionTargetResponse.model_validate(nutrition_target),
        latest_body=BodyMetricResponse.model_validate(body),
    )


@router.put("/profile", response_model=UserResponse)
async def update_profile(
    data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if data.name is not None:
        current_user.name = data.name
    current_user.updated_at = datetime.now(timezone.utc)
    db.add(current_user)
    await db.commit()
    await db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.post("/body-metrics", response_model=BodyMetricResponse, status_code=status.HTTP_201_CREATED)
async def add_body_metrics(
    data: BodyMetricCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Record new weight snapshot. Recalculates NutritionTarget if weight changed significantly."""
    latest = await _get_latest_body(current_user.id, db)

    body = BodyProfile(
        user_id=current_user.id,
        weight_kg=data.weight_kg,
        height_cm=latest.height_cm if latest else 175.0,
        body_fat_pct=data.body_fat_pct,
        activity_level=data.activity_level or (latest.activity_level if latest else None),
        goal=data.goal or (latest.goal if latest else None),
        surplus_strategy=data.surplus_strategy or (latest.surplus_strategy if latest else None),
    )
    db.add(body)

    # Recalculate targets if weight diff > 1 kg
    if latest and current_user.birth_date and abs(data.weight_kg - latest.weight_kg) >= 1.0:
        age = _calculate_age(current_user.birth_date)
        bmr = nutrition_calculator.calculate_bmr(
            data.weight_kg, latest.height_cm, age, current_user.biological_sex or "male"
        )
        tdee = nutrition_calculator.calculate_tdee(
            bmr,
            latest.activity_level or "moderate",
            current_user.somatotype or "mesomorph",
            current_user.metabolism_speed or "normal",
        )
        targets = nutrition_calculator.calculate_targets(
            tdee,
            latest.goal or "maintain",
            latest.surplus_strategy or "moderate",
            data.weight_kg,
            current_user.somatotype or "mesomorph",
            data.body_fat_pct,
        )
        existing = await _get_active_target(current_user.id, db)
        if existing:
            existing.valid_to = date.today()
            db.add(existing)

        new_target = NutritionTarget(
            user_id=current_user.id,
            calories_kcal=targets["calories"],
            protein_g=targets["protein_g"],
            carbs_g=targets["carbs_g"],
            fat_g=targets["fat_g"],
            fiber_g=targets["fiber_g"],
            valid_from=date.today(),
        )
        db.add(new_target)

    await db.commit()
    await db.refresh(body)
    return BodyMetricResponse.model_validate(body)


@router.get("/body-metrics", response_model=list[BodyMetricResponse])
async def get_body_metrics(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(BodyProfile)
        .where(BodyProfile.user_id == current_user.id)
        .order_by(BodyProfile.recorded_at.desc())
    )
    return [BodyMetricResponse.model_validate(b) for b in result.scalars().all()]


@router.get("/targets", response_model=NutritionTargetResponse)
async def get_targets(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target = await _get_active_target(current_user.id, db)
    if not target:
        raise HTTPException(status_code=404, detail="Sem metas configuradas. Completa o onboarding.")
    return NutritionTargetResponse.model_validate(target)


@router.put("/targets", response_model=NutritionTargetResponse)
async def update_targets(
    data: NutritionTargetUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target = await _get_active_target(current_user.id, db)
    if not target:
        raise HTTPException(status_code=404, detail="Sem metas ativas. Completa o onboarding.")

    if data.calories_kcal is not None:
        target.calories_kcal = data.calories_kcal
    if data.protein_g is not None:
        target.protein_g = data.protein_g
    if data.carbs_g is not None:
        target.carbs_g = data.carbs_g
    if data.fat_g is not None:
        target.fat_g = data.fat_g
    if data.fiber_g is not None:
        target.fiber_g = data.fiber_g
    target.is_custom = True

    db.add(target)
    await db.commit()
    await db.refresh(target)
    return NutritionTargetResponse.model_validate(target)


@router.get("/preferences", response_model=PreferencesResponse)
async def get_preferences(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(UserPreferences).where(UserPreferences.user_id == current_user.id)
    )
    prefs = result.scalar_one_or_none()
    if not prefs:
        prefs = UserPreferences(user_id=current_user.id)
        db.add(prefs)
        await db.commit()
        await db.refresh(prefs)
    return PreferencesResponse.model_validate(prefs)


@router.put("/preferences", response_model=PreferencesResponse)
async def update_preferences(
    data: PreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(UserPreferences).where(UserPreferences.user_id == current_user.id)
    )
    prefs = result.scalar_one_or_none()
    if not prefs:
        prefs = UserPreferences(user_id=current_user.id)
        db.add(prefs)

    for field, value in data.model_dump(exclude_none=True).items():
        setattr(prefs, field, value)

    await db.commit()
    await db.refresh(prefs)
    return PreferencesResponse.model_validate(prefs)
