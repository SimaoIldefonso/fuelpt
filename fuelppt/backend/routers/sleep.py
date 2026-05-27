from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models.user import User
from routers.auth import get_current_user
from services.sleep_analysis import get_sleep_trend, get_latest_sleep

router = APIRouter(tags=["Sono"])


@router.get("/trend")
async def sleep_trend(
    days: int = Query(default=7, ge=1, le=30),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return last N days of sleep data with quality scores."""
    return await get_sleep_trend(current_user.id, days, db)


@router.get("/latest")
async def latest_sleep(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return most recent night's sleep analysis."""
    result = await get_latest_sleep(current_user.id, db)
    if result is None:
        return None
    return result
