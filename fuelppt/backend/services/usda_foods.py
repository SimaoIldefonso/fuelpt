from __future__ import annotations
import logging
import httpx
from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

USDA_BASE_URL = "https://api.nal.usda.gov/fdc/v1"

_NUTRIENT_IDS = {
    "calories": [1008],      # Energy (kcal)
    "protein": [1003],       # Protein
    "carbs": [1005],         # Carbohydrates
    "fat": [1004],           # Total lipids
    "fiber": [1079],         # Fiber
}


def _extract_nutrients(food_nutrients: list[dict]) -> dict:
    """Extract macro values from USDA nutrient list."""
    index: dict[int, float] = {}
    for n in food_nutrients:
        nid = n.get("nutrientId") or (n.get("nutrient", {}).get("id"))
        amt = n.get("value") or n.get("amount") or 0.0
        if nid:
            index[int(nid)] = float(amt)

    def _get(ids: list[int]) -> float:
        for nid in ids:
            if nid in index:
                return round(index[nid], 2)
        return 0.0

    return {
        "calories": _get(_NUTRIENT_IDS["calories"]),
        "protein": _get(_NUTRIENT_IDS["protein"]),
        "carbs": _get(_NUTRIENT_IDS["carbs"]),
        "fat": _get(_NUTRIENT_IDS["fat"]),
        "fiber": _get(_NUTRIENT_IDS["fiber"]),
    }


def _parse_food(item: dict) -> dict:
    nutrients = _extract_nutrients(
        item.get("foodNutrients") or item.get("nutrients") or []
    )
    return {
        "name": item.get("description") or item.get("lowercaseDescription", ""),
        "brand": item.get("brandOwner") or item.get("brandName") or "",
        "barcode": item.get("gtinUpc"),
        "source": "usda",
        **nutrients,
    }


async def search_usda(query: str, limit: int = 8) -> list[dict]:
    """Search USDA FoodData Central. Returns list of food dicts."""
    api_key = getattr(settings, "USDA_API_KEY", "DEMO_KEY")
    params = {
        "query": query,
        "api_key": api_key,
        "dataType": "SR Legacy,Foundation,Branded",
        "pageSize": limit,
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{USDA_BASE_URL}/foods/search", params=params)
            resp.raise_for_status()
            data = resp.json()
            return [_parse_food(f) for f in data.get("foods", [])]
    except Exception as exc:
        logger.warning(f"USDA search failed: {exc}")
        return []
