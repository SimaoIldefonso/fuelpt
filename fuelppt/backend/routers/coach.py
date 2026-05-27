import logging
from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from pydantic import BaseModel

from database import get_db
from routers.auth import get_current_user
from models.user import User
from models.activity import CoachMessage
from services.coach_service import send_coach_message, generate_daily_alerts

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/coach", tags=["Coach IA"])


class ChatRequest(BaseModel):
    message: str


@router.post("/messages")
async def send_message(
    body: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    reply = await send_coach_message(current_user, body.message, db)
    await db.commit()
    return {"reply": reply, "message_type": "chat"}


@router.get("/messages")
async def get_messages(
    limit: int = 50,
    offset: int = 0,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(CoachMessage).where(CoachMessage.user_id == current_user.id)
        .order_by(CoachMessage.created_at.desc())
        .offset(offset).limit(limit)
    )
    messages = result.scalars().all()
    return [
        {
            "id": str(m.id),
            "role": m.role,
            "content": m.content,
            "message_type": m.message_type,
            "created_at": m.created_at.isoformat(),
        }
        for m in reversed(messages)
    ]


@router.get("/alerts")
async def get_alerts(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    alerts = await generate_daily_alerts(current_user, db)
    await db.commit()
    return {"alerts": alerts}


@router.get("/food-suggestions")
async def get_food_suggestions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Suggest foods based on remaining daily macros."""
    from datetime import date as d
    from models.progress import DailySummary, NutritionTarget
    from models.food import Food

    today = d.today()
    summary_result = await db.execute(
        select(DailySummary).where(
            DailySummary.user_id == current_user.id,
            DailySummary.summary_date == today,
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

    if not target:
        return {"suggestions": [], "reason": "Sem metas configuradas"}

    protein_remaining = target.protein_g - (summary.total_protein if summary else 0)
    calories_remaining = (target.calories_kcal) - (summary.total_calories if summary else 0)

    # Prioritise protein if more than 20g missing
    if protein_remaining > 20:
        # High protein/calorie ratio foods
        foods_result = await db.execute(
            select(Food).where(Food.protein > 15).order_by(Food.protein.desc()).limit(5)
        )
        reason = f"Ainda precisas de {protein_remaining:.0f}g de proteína"
    else:
        # Balanced or carb-focused
        foods_result = await db.execute(
            select(Food).order_by(Food.use_count.desc()).limit(5)
        )
        reason = f"Ainda tens {calories_remaining:.0f} kcal disponíveis"

    foods = foods_result.scalars().all()
    suggestions = [
        {
            "id": str(f.id),
            "name": f.name,
            "calories_per_100g": f.calories,
            "protein_per_100g": f.protein,
            "carbs_per_100g": f.carbs,
            "fat_per_100g": f.fat,
        }
        for f in foods
    ]
    return {"suggestions": suggestions, "reason": reason, "protein_remaining": protein_remaining, "calories_remaining": calories_remaining}
