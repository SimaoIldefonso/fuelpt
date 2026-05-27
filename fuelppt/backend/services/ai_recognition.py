import base64
import json
import logging
import re
from typing import Optional

import httpx
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from config import get_settings
from models.food import Food
from services.openfoodfacts import search_food

logger = logging.getLogger(__name__)
settings = get_settings()

# ── Prompts ───────────────────────────────────────────────────────────────────

_VISION_PROMPT = """Analisa esta imagem de comida e identifica todos os alimentos visíveis.

Responde APENAS com JSON válido, sem texto extra:
{
  "foods": [
    {"name": "frango grelhado", "estimated_grams": 150, "confidence": 0.9}
  ]
}

Regras:
- Usa nomes portugueses simples e comuns
- estimated_grams deve ser uma estimativa realista do que está visível no prato
- confidence entre 0.0 e 1.0
- Se não houver comida, retorna {"foods": []}"""

_TEXT_PROMPT_TPL = """O utilizador disse: "{text}"

Extrai todos os alimentos mencionados com as quantidades em gramas.
Responde APENAS com JSON válido:
{{
  "foods": [
    {{"name": "alimento em português", "grams": 200}}
  ]
}}

Se não houver quantidade explícita, usa porções tipicamente portuguesas:
frango/peixe/carne: 150g | arroz/massa cozida: 150g | legumes: 100g | fruta: 150g | pão: 50g | ovos: 55g (1 ovo)
Se não houver comida detetada, retorna {{"foods": []}}."""


# ── Ollama helpers ─────────────────────────────────────────────────────────────

def _parse_json_safe(raw: str) -> dict:
    """Try to extract valid JSON from potentially noisy LLM output."""
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        pass
    match = re.search(r'\{[\s\S]*\}', raw)
    if match:
        try:
            return json.loads(match.group())
        except json.JSONDecodeError:
            pass
    logger.warning("Could not parse JSON from LLM response: %s", raw[:200])
    return {"foods": []}


async def _ollama_vision(image_b64: str) -> dict:
    async with httpx.AsyncClient() as client:
        try:
            r = await client.post(
                f"{settings.OLLAMA_BASE_URL}/api/generate",
                json={
                    "model": settings.OLLAMA_VISION_MODEL,
                    "prompt": _VISION_PROMPT,
                    "images": [image_b64],
                    "stream": False,
                    "format": "json",
                },
                timeout=90.0,
            )
            r.raise_for_status()
            return _parse_json_safe(r.json().get("response", "{}"))
        except httpx.TimeoutException:
            logger.error("Ollama vision timed out")
            raise
        except Exception as e:
            logger.error("Ollama vision error: %s", e)
            raise


async def _ollama_text(text: str) -> dict:
    prompt = _TEXT_PROMPT_TPL.format(text=text)
    async with httpx.AsyncClient() as client:
        try:
            r = await client.post(
                f"{settings.OLLAMA_BASE_URL}/api/generate",
                json={
                    "model": settings.OLLAMA_CHAT_MODEL,
                    "prompt": prompt,
                    "stream": False,
                    "format": "json",
                },
                timeout=45.0,
            )
            r.raise_for_status()
            return _parse_json_safe(r.json().get("response", "{}"))
        except Exception as e:
            logger.error("Ollama text error: %s", e)
            raise


# ── Nutrition lookup ───────────────────────────────────────────────────────────

async def _enrich(name: str, grams: float, db: AsyncSession, confidence: float = 1.0) -> dict:
    """
    Enrich a food name with nutritional data.
    Priority: local DB → OpenFoodFacts → zeros (user can correct).
    """
    # 1. Local DB — try first word match first, then partial
    first_word = name.split()[0]
    result = await db.execute(
        select(Food)
        .where(Food.name.ilike(f"%{first_word}%"))
        .order_by(Food.use_count.desc())
        .limit(5)
    )
    candidates = result.scalars().all()

    best: Optional[Food] = None
    nl = name.lower()
    for c in candidates:
        if nl in c.name.lower() or c.name.lower() in nl:
            best = c
            break
    if not best and candidates:
        best = candidates[0]

    if best:
        f = grams / 100.0
        return {
            "food_id": str(best.id),
            "name": best.name,
            "grams": grams,
            "calories": round(best.calories * f, 1),
            "protein": round(best.protein * f, 1),
            "carbs": round(best.carbs * f, 1),
            "fat": round(best.fat * f, 1),
            "calories_per_100g": best.calories,
            "protein_per_100g": best.protein,
            "carbs_per_100g": best.carbs,
            "fat_per_100g": best.fat,
            "fiber_per_100g": best.fiber,
            "source": "local",
            "confidence": confidence,
        }

    # 2. OpenFoodFacts
    try:
        off = await search_food(name)
        if off:
            p = off[0]
            n = p.get("nutriments", {})
            cal = float(n.get("energy-kcal_100g") or n.get("energy_100g") or 0)
            prot = float(n.get("proteins_100g") or 0)
            carbs = float(n.get("carbohydrates_100g") or 0)
            fat = float(n.get("fat_100g") or 0)
            fiber = float(n.get("fiber_100g") or 0)
            f = grams / 100.0
            return {
                "food_id": None,
                "name": p.get("product_name") or name,
                "grams": grams,
                "calories": round(cal * f, 1),
                "protein": round(prot * f, 1),
                "carbs": round(carbs * f, 1),
                "fat": round(fat * f, 1),
                "calories_per_100g": cal,
                "protein_per_100g": prot,
                "carbs_per_100g": carbs,
                "fat_per_100g": fat,
                "fiber_per_100g": fiber,
                "source": "openfoodfacts",
                "confidence": confidence,
            }
    except Exception as e:
        logger.warning("OpenFoodFacts lookup failed for '%s': %s", name, e)

    # 3. Unknown — return zeros
    return {
        "food_id": None,
        "name": name,
        "grams": grams,
        "calories": 0.0,
        "protein": 0.0,
        "carbs": 0.0,
        "fat": 0.0,
        "calories_per_100g": 0.0,
        "protein_per_100g": 0.0,
        "carbs_per_100g": 0.0,
        "fat_per_100g": 0.0,
        "fiber_per_100g": 0.0,
        "source": "unknown",
        "confidence": confidence,
    }


# ── Public API ─────────────────────────────────────────────────────────────────

async def recognize_food_from_image(image_bytes: bytes, db: AsyncSession) -> list[dict]:
    b64 = base64.b64encode(image_bytes).decode()
    parsed = await _ollama_vision(b64)
    items = parsed.get("foods", [])
    results = []
    for item in items:
        name = (item.get("name") or "").strip()
        if not name:
            continue
        grams = float(item.get("estimated_grams") or 100)
        confidence = float(item.get("confidence") or 0.8)
        results.append(await _enrich(name, grams, db, confidence))
    return results


async def parse_food_text(text: str, db: AsyncSession) -> list[dict]:
    parsed = await _ollama_text(text)
    items = parsed.get("foods", [])
    results = []
    for item in items:
        name = (item.get("name") or "").strip()
        if not name:
            continue
        grams = float(item.get("grams") or 100)
        results.append(await _enrich(name, grams, db, confidence=1.0))
    return results


_LABEL_PROMPT = """This is a nutrition label from a food product. Extract the nutritional information.

Respond ONLY with valid JSON, no extra text:
{
  "name": "product name",
  "serving_size_g": 100,
  "calories_per_100g": 250.0,
  "protein_per_100g": 15.0,
  "carbs_per_100g": 30.0,
  "fat_per_100g": 8.0,
  "fiber_per_100g": 3.0
}

Rules:
- All values must be per 100g (convert from serving size if needed)
- If you cannot read a value clearly, use null
- Use the product name from the label
- If this is not a nutrition label, return {"error": "not a label"}"""


async def analyze_nutrition_label(image_bytes: bytes, db: AsyncSession) -> dict:
    """
    Extract nutritional info from a nutrition label photo.
    Returns a FoodCreate-compatible dict ready to POST to /foods/.
    """
    b64 = base64.b64encode(image_bytes).decode()

    async with httpx.AsyncClient() as client:
        try:
            r = await client.post(
                f"{settings.OLLAMA_BASE_URL}/api/generate",
                json={
                    "model": settings.OLLAMA_VISION_MODEL,
                    "prompt": _LABEL_PROMPT,
                    "images": [b64],
                    "stream": False,
                    "format": "json",
                },
                timeout=90.0,
            )
            r.raise_for_status()
            result = _parse_json_safe(r.json().get("response", "{}"))
        except httpx.ConnectError:
            raise ValueError("Ollama não está disponível. Assegura que está a correr e que o modelo llava está instalado.")
        except httpx.TimeoutException:
            raise ValueError("O modelo de visão demorou demasiado. Tenta novamente.")
        except Exception as e:
            logger.error("Label analysis error: %s", e)
            raise ValueError(f"Erro ao analisar rótulo: {e}")

    if "error" in result:
        raise ValueError("A imagem não parece ser um rótulo nutricional.")

    return {
        "name": result.get("name") or "Alimento personalizado",
        "serving_size_g": result.get("serving_size_g"),
        "calories_per_100g": float(result.get("calories_per_100g") or 0),
        "protein_per_100g": float(result.get("protein_per_100g") or 0),
        "carbs_per_100g": float(result.get("carbs_per_100g") or 0),
        "fat_per_100g": float(result.get("fat_per_100g") or 0),
        "fiber_per_100g": float(result.get("fiber_per_100g") or 0),
        "source": "label_scan",
    }
