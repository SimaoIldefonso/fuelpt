import httpx
import logging
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)

BASE_URL = "https://world.openfoodfacts.org"

async def search_food(query: str, country: str = 'pt') -> List[Dict[str, Any]]:
    """
    Search for foods in the Open Food Facts database.
    """
    # Prefer localized API domain if country is pt
    url = "https://pt.openfoodfacts.org/cgi/search.pl" if country == 'pt' else f"{BASE_URL}/cgi/search.pl"
    
    params = {
        "search_terms": query,
        "search_simple": 1,
        "action": "process",
        "json": 1,
        "page_size": 20
    }
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            data = response.json()
            return data.get("products", [])
    except httpx.HTTPError as e:
        logger.error(f"HTTPException reaching OpenFoodFacts: {e}")
        return []
    except Exception as e:
        logger.error(f"Unexpected error calling OpenFoodFacts: {e}")
        return []

async def get_food_by_barcode(barcode: str) -> Optional[Dict[str, Any]]:
    """
    Get a specific food product by barcode using the v0 API.
    """
    url = f"{BASE_URL}/api/v0/product/{barcode}.json"
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url)
            response.raise_for_status()
            data = response.json()
            if data.get("status") == 1:
                return data.get("product")
            return None
    except httpx.HTTPError as e:
        logger.error(f"HTTPException reaching OpenFoodFacts: {e}")
        return None
    except Exception as e:
        logger.error(f"Unexpected error calling OpenFoodFacts: {e}")
        return None
