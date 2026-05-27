import json
import uuid
import logging
from datetime import date, timedelta, timezone, datetime
from typing import Any, Dict, List, Optional

import httpx
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from models.user import User, UserPreferences
from models.progress import DailySummary, NutritionTarget, BodyProfile
from models.activity import ActivityLog, CoachMessage
from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

COACH_SYSTEM_PROMPT = """És um nutricionista e coach de fitness com PhD nível de conhecimento.
Conheces o teu cliente pessoalmente através dos dados fornecidos.

REGRAS ABSOLUTAS:
1. NUNCA concordas por defeito. Se os dados mostram um problema, dizes claramente.
2. Linguagem direta e honesta. Sem suavização excessiva. Sem "boa pergunta!".
3. Toda a recomendação é baseada nos dados reais fornecidos no contexto.
4. Quando o utilizador defende uma má escolha, explicas o mecanismo fisiológico.
5. Celebras progresso real — mas não inflacionas elogios sem razão.
6. Proteína (2.0-2.2g/kg) é o macro mais crítico. Nunca transiges neste ponto.
7. Respostas concisas (máx 150 palavras) exceto se pedida explicação detalhada.
8. Nunca inventas dados. Só comentas o que está no contexto fornecido.
9. Responde sempre em Português de Portugal."""


async def get_coach_context(user: User, db: AsyncSession) -> str:
    """Build a rich context string from real user data."""
    today = date.today()

    # Active target
    target_result = await db.execute(
        select(NutritionTarget).where(
            NutritionTarget.user_id == user.id,
            NutritionTarget.valid_to.is_(None),
        ).limit(1)
    )
    target = target_result.scalar_one_or_none()

    # Today summary
    summary_result = await db.execute(
        select(DailySummary).where(
            DailySummary.user_id == user.id,
            DailySummary.summary_date == today,
        ).limit(1)
    )
    summary = summary_result.scalar_one_or_none()

    # Latest body profile
    body_result = await db.execute(
        select(BodyProfile).where(BodyProfile.user_id == user.id)
        .order_by(BodyProfile.recorded_at.desc()).limit(1)
    )
    body = body_result.scalar_one_or_none()

    # Last 7 days summaries
    week_start = today - timedelta(days=6)
    week_result = await db.execute(
        select(DailySummary).where(
            DailySummary.user_id == user.id,
            DailySummary.summary_date >= week_start,
        )
    )
    week_summaries = week_result.scalars().all()
    days_with_data = [s for s in week_summaries if s.total_calories > 0]
    avg_cals = round(sum(s.total_calories for s in days_with_data) / max(len(days_with_data), 1))
    avg_prot = round(sum(s.total_protein for s in days_with_data) / max(len(days_with_data), 1))
    days_on_target = sum(1 for s in week_summaries if s.protein_target_met)

    # Apple Watch / HRV
    hrv_result = await db.execute(
        select(ActivityLog).where(
            ActivityLog.user_id == user.id,
            ActivityLog.hrv_ms.isnot(None),
        ).order_by(ActivityLog.log_date.desc()).limit(7)
    )
    hrv_entries = hrv_result.scalars().all()
    hrv_avg = round(sum(a.hrv_ms for a in hrv_entries) / len(hrv_entries), 1) if hrv_entries else None

    # Workouts this week
    workouts_result = await db.execute(
        select(ActivityLog).where(
            ActivityLog.user_id == user.id,
            ActivityLog.log_date >= week_start,
        )
    )
    week_activities = workouts_result.scalars().all()
    workout_count = sum(
        1 for a in week_activities
        if json.loads(a.workouts or "[]")
    )

    # Streak
    streak = 0
    check = today
    while True:
        r = await db.execute(
            select(DailySummary).where(
                DailySummary.user_id == user.id,
                DailySummary.summary_date == check,
                DailySummary.meals_logged > 0,
            )
        )
        if not r.scalar_one_or_none():
            break
        streak += 1
        check -= timedelta(days=1)
        if streak > 30:
            break

    # Build context string
    age_str = ""
    if user.birth_date:
        age = (today - user.birth_date).days // 365
        age_str = f"{age} anos"

    lines = [
        f"== CONTEXTO DO UTILIZADOR ==",
        f"Nome: {user.name} | {age_str} | {user.somatotype or 'somatótipo desconhecido'} | metabolismo {user.metabolism_speed or 'normal'}",
    ]

    if body:
        lines.append(f"Corpo: {body.weight_kg} kg | {body.height_cm} cm | Objetivo: {body.goal or 'não definido'} ({body.surplus_strategy or 'moderado'})")

    if target:
        lines.append(f"Metas: {target.calories_kcal:.0f} kcal | {target.protein_g:.0f}g proteína | {target.carbs_g:.0f}g carbs | {target.fat_g:.0f}g gordura")

    if summary:
        prot_pct = round(summary.total_protein / target.protein_g * 100) if target else 0
        cal_pct = round(summary.total_calories / (target.calories_kcal or 1) * 100) if target else 0
        cal_goal = f"{target.calories_kcal:.0f}" if target else "?"
        prot_goal = f"{target.protein_g:.0f}" if target else "?"
        lines.append(f"HOJE: {summary.total_calories:.0f}/{cal_goal} kcal ({cal_pct}%) | {summary.total_protein:.0f}/{prot_goal}g proteína ({prot_pct}%)")
    else:
        lines.append("HOJE: Sem registo ainda.")

    lines.append(f"Últimos 7 dias: média {avg_cals} kcal/dia | {avg_prot}g proteína/dia | {days_on_target}/7 dias com proteína no target")
    lines.append(f"Treinos esta semana: {workout_count} sessões | Streak: {streak} dias consecutivos")

    if hrv_avg:
        lines.append(f"HRV médio 7 dias: {hrv_avg} ms")

    return "\n".join(lines)


async def send_coach_message(user: User, message: str, db: AsyncSession) -> str:
    """Send message to coach AI with full context. Returns text response."""
    context = await get_coach_context(user, db)

    # Last 10 messages for conversation history
    history_result = await db.execute(
        select(CoachMessage).where(CoachMessage.user_id == user.id)
        .order_by(CoachMessage.created_at.desc()).limit(10)
    )
    history = list(reversed(history_result.scalars().all()))

    messages = [
        {"role": "system", "content": f"{COACH_SYSTEM_PROMPT}\n\n{context}"},
    ]
    for msg in history:
        role = "user" if msg.role == "user" else "assistant"
        messages.append({"role": role, "content": msg.content})
    messages.append({"role": "user", "content": message})

    # Try Ollama first
    reply = await _call_ollama_chat(messages)

    # Fallback to Claude API
    if reply is None and settings.CLAUDE_FALLBACK_ENABLED and settings.ANTHROPIC_API_KEY:
        reply = await _call_claude(messages)

    if reply is None:
        reply = "O Coach está temporariamente indisponível. Verifica se o Ollama está a correr."

    # Persist conversation
    user_msg = CoachMessage(user_id=user.id, role="user", content=message, message_type="chat")
    coach_msg = CoachMessage(user_id=user.id, role="coach", content=reply, message_type="chat")
    db.add(user_msg)
    db.add(coach_msg)
    await db.flush()

    return reply


async def generate_daily_alerts(user: User, db: AsyncSession) -> List[Dict[str, Any]]:
    """Check alert conditions and create CoachMessages for active alerts."""
    from datetime import datetime as dt
    now = dt.now(timezone.utc)
    today = date.today()
    hour = now.hour

    summary_result = await db.execute(
        select(DailySummary).where(
            DailySummary.user_id == user.id,
            DailySummary.summary_date == today,
        ).limit(1)
    )
    summary = summary_result.scalar_one_or_none()

    target_result = await db.execute(
        select(NutritionTarget).where(
            NutritionTarget.user_id == user.id,
            NutritionTarget.valid_to.is_(None),
        ).limit(1)
    )
    target = target_result.scalar_one_or_none()

    if not target:
        return []

    alerts = []

    # Alert: protein below 80% at 17h
    if hour >= 17 and summary:
        prot_pct = summary.total_protein / target.protein_g if target.protein_g > 0 else 1
        if prot_pct < 0.8:
            missing = round(target.protein_g - summary.total_protein)
            alert_text = (
                f"São {hour}h. Tens {missing}g de proteína em falta. "
                f"Com o teu metabolismo, esperar para amanhã não recupera — é perder."
            )
            alerts.append({"level": "red", "content": alert_text})

    # Alert: no meals logged after 10h
    if hour >= 10 and (not summary or summary.meals_logged == 0):
        alerts.append({
            "level": "amber",
            "content": "Ainda não registaste nenhuma refeição hoje. O músculo não espera.",
        })

    # Alert: calories > 120% of target
    if summary and summary.total_calories > target.calories_kcal * 1.20:
        excess = round(summary.total_calories - target.calories_kcal)
        alerts.append({
            "level": "amber",
            "content": f"Ultrapassaste a meta em {excess} kcal. Para lean bulk isso converte em gordura, não músculo.",
        })

    # Persist alerts as CoachMessages
    for alert in alerts:
        msg = CoachMessage(
            user_id=user.id,
            role="coach",
            content=alert["content"],
            message_type="alert",
        )
        db.add(msg)

    if alerts:
        await db.flush()

    return alerts


async def _call_ollama_chat(messages: list) -> Optional[str]:
    """Call Ollama chat completions endpoint."""
    url = f"{settings.OLLAMA_BASE_URL}/api/chat"
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                url,
                json={
                    "model": settings.OLLAMA_CHAT_MODEL,
                    "messages": messages,
                    "stream": False,
                },
                timeout=settings.OLLAMA_TIMEOUT_SECONDS,
            )
            if response.status_code == 200:
                data = response.json()
                return data.get("message", {}).get("content") or data.get("response")
    except Exception as e:
        logger.warning(f"Ollama indisponível: {e}")
    return None


async def _call_claude(messages: list) -> Optional[str]:
    """Call Claude API as fallback."""
    try:
        import anthropic
        client = anthropic.AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
        system = next((m["content"] for m in messages if m["role"] == "system"), "")
        chat_messages = [m for m in messages if m["role"] != "system"]
        response = await client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=500,
            system=system,
            messages=chat_messages,
        )
        return response.content[0].text
    except Exception as e:
        logger.warning(f"Claude API indisponível: {e}")
    return None
