from __future__ import annotations
import math
from datetime import date, timedelta
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from models.activity import ActivityLog


def calculate_sleep_score(
    duration_h: float,
    bedtime_consistency_min: float = 0.0,
    hrv_ms: Optional[float] = None,
    resting_hr: Optional[float] = None,
    user_baseline_hrv: Optional[float] = None,
    user_baseline_rhr: Optional[float] = None,
) -> dict:
    """Return a 0–100 sleep quality score with component breakdown."""

    # Duration score (40 pts): 7–9h ideal
    if duration_h >= 7 and duration_h <= 9:
        dur_score = 40
    elif duration_h < 7:
        dur_score = max(0, int(40 * (duration_h / 7)))
    else:
        excess = duration_h - 9
        dur_score = max(0, int(40 * (1 - excess / 3)))

    # Consistency score (20 pts): stddev of bedtime hours
    if bedtime_consistency_min <= 30:
        con_score = 20
    elif bedtime_consistency_min >= 90:
        con_score = 0
    else:
        con_score = max(0, int(20 * (1 - (bedtime_consistency_min - 30) / 60)))

    # HRV score (20 pts): compared to personal baseline
    hrv_score = 10  # neutral if no baseline
    if hrv_ms is not None and user_baseline_hrv is not None and user_baseline_hrv > 0:
        ratio = hrv_ms / user_baseline_hrv
        if ratio >= 1.0:
            hrv_score = 20
        elif ratio >= 0.75:
            hrv_score = int(20 * (ratio - 0.75) / 0.25)
        else:
            hrv_score = 0
    elif hrv_ms is None:
        hrv_score = 10

    # RHR score (20 pts): lower than baseline → good
    rhr_score = 10  # neutral if no baseline
    if resting_hr is not None and user_baseline_rhr is not None and user_baseline_rhr > 0:
        ratio = resting_hr / user_baseline_rhr
        if ratio <= 1.0:
            rhr_score = 20
        elif ratio <= 1.10:
            rhr_score = int(20 * (1.10 - ratio) / 0.10)
        else:
            rhr_score = 0
    elif resting_hr is None:
        rhr_score = 10

    total = dur_score + con_score + hrv_score + rhr_score

    if total >= 80:
        label = "Excelente"
    elif total >= 60:
        label = "Bom"
    elif total >= 40:
        label = "Razoável"
    else:
        label = "Fraco"

    return {
        "score": total,
        "duration_score": dur_score,
        "consistency_score": con_score,
        "hrv_score": hrv_score,
        "rhr_score": rhr_score,
        "label": label,
    }


async def get_sleep_trend(user_id, days: int, db: AsyncSession) -> list[dict]:
    """Return last N days of sleep data with quality scores."""
    since = date.today() - timedelta(days=days)
    stmt = (
        select(ActivityLog)
        .where(ActivityLog.user_id == user_id, ActivityLog.log_date >= since)
        .order_by(ActivityLog.log_date.asc())
    )
    result = await db.execute(stmt)
    logs = result.scalars().all()

    if not logs:
        return []

    # Compute personal baselines from available data
    hrv_values = [l.hrv_ms for l in logs if l.hrv_ms is not None]
    rhr_values = [l.resting_heart_rate for l in logs if l.resting_heart_rate is not None]
    baseline_hrv = sum(hrv_values) / len(hrv_values) if hrv_values else None
    baseline_rhr = sum(rhr_values) / len(rhr_values) if rhr_values else None

    entries = []
    for log in logs:
        if log.sleep_hours is None:
            continue
        analysis = calculate_sleep_score(
            duration_h=log.sleep_hours,
            hrv_ms=log.hrv_ms,
            resting_hr=log.resting_heart_rate,
            user_baseline_hrv=baseline_hrv,
            user_baseline_rhr=baseline_rhr,
        )
        entries.append({
            "date": log.log_date.isoformat(),
            "hours": log.sleep_hours,
            "score": analysis["score"],
            "hrv_ms": log.hrv_ms,
            "resting_hr": log.resting_heart_rate,
            "label": analysis["label"],
            "components": {
                "duration": analysis["duration_score"],
                "consistency": analysis["consistency_score"],
                "hrv": analysis["hrv_score"],
                "rhr": analysis["rhr_score"],
            },
        })

    return entries


async def get_latest_sleep(user_id, db: AsyncSession) -> dict | None:
    """Return most recent night with sleep data and analysis."""
    stmt = (
        select(ActivityLog)
        .where(ActivityLog.user_id == user_id, ActivityLog.sleep_hours.isnot(None))
        .order_by(ActivityLog.log_date.desc())
        .limit(1)
    )
    result = await db.execute(stmt)
    log = result.scalar_one_or_none()

    if not log:
        return None

    # Compute baseline from last 30 days
    since = log.log_date - timedelta(days=30)
    stmt2 = select(ActivityLog).where(
        ActivityLog.user_id == user_id,
        ActivityLog.log_date >= since,
    )
    hist = (await db.execute(stmt2)).scalars().all()
    hrv_vals = [h.hrv_ms for h in hist if h.hrv_ms is not None]
    rhr_vals = [h.resting_heart_rate for h in hist if h.resting_heart_rate is not None]
    baseline_hrv = sum(hrv_vals) / len(hrv_vals) if hrv_vals else None
    baseline_rhr = sum(rhr_vals) / len(rhr_vals) if rhr_vals else None

    analysis = calculate_sleep_score(
        duration_h=log.sleep_hours,
        hrv_ms=log.hrv_ms,
        resting_hr=log.resting_heart_rate,
        user_baseline_hrv=baseline_hrv,
        user_baseline_rhr=baseline_rhr,
    )

    return {
        "date": log.log_date.isoformat(),
        "hours": log.sleep_hours,
        "score": analysis["score"],
        "hrv_ms": log.hrv_ms,
        "resting_hr": log.resting_heart_rate,
        "label": analysis["label"],
        "components": analysis,
    }
