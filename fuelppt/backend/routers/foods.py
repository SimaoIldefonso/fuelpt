from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import List, Optional
import uuid

from database import get_db
from models.food import Food, FoodFavorite
from schemas.food import FoodCreate, FoodResponse, FoodSearchResult
from services.openfoodfacts import search_food, get_food_by_barcode
from services.usda_foods import search_usda

router = APIRouter(tags=["foods"])

def parse_off_product(product: dict) -> dict:
    """Helper map to parse OpenFoodFacts product info into consistent format."""
    nutriments = product.get("nutriments", {})
    return {
        "name": product.get("product_name", "Desconhecido"),
        "brand": product.get("brands", ""),
        "barcode": product.get("code"),
        "calories": nutriments.get("energy-kcal_100g", 0.0),
        "protein": nutriments.get("proteins_100g", 0.0),
        "carbs": nutriments.get("carbohydrates_100g", 0.0),
        "fat": nutriments.get("fat_100g", 0.0),
        "source": "api"
    }

def _food_to_dict(food: Food, source: str = "local") -> dict:
    return {
        "id": str(food.id),
        "name": food.name,
        "brand": food.brand,
        "barcode": food.barcode,
        "calories": food.calories,
        "protein": food.protein,
        "carbs": food.carbs,
        "fat": food.fat,
        "fiber": food.fiber,
        "serving_size_g": food.serving_size_g,
        "source": source,
    }


@router.get("/recent", response_model=List[dict])
async def get_recent_foods(db: AsyncSession = Depends(get_db)):
    """Return most recently used / most popular system foods."""
    # Recently used (by the user, non-zero use_count)
    stmt = select(Food).where(Food.use_count > 0).order_by(Food.last_used_at.desc().nullslast()).limit(8)
    result = await db.execute(stmt)
    recent = result.scalars().all()

    # Pad with most popular system foods if < 8 results
    if len(recent) < 8:
        recent_ids = {f.id for f in recent}
        stmt2 = (
            select(Food)
            .where(Food.id.notin_(recent_ids))
            .order_by(Food.use_count.desc())
            .limit(8 - len(recent))
        )
        result2 = await db.execute(stmt2)
        recent = list(recent) + result2.scalars().all()

    return [_food_to_dict(f) for f in recent]


@router.get("/", response_model=List[dict])
async def search_foods(
    query: str = Query(..., min_length=2),
    db: AsyncSession = Depends(get_db)
):
    """Search local DB then Open Food Facts."""
    stmt = select(Food).where(Food.name.ilike(f"%{query}%")).limit(15)
    result = await db.execute(stmt)
    local_foods = result.scalars().all()

    results = [_food_to_dict(f) for f in local_foods]

    # OpenFoodFacts fallback
    if len(results) < 5:
        off_results = await search_food(query)
        for product in off_results[:10]:
            results.append(parse_off_product(product))

    # USDA FoodData Central fallback
    if len(results) < 5:
        usda_results = await search_usda(query, limit=8)
        for food in usda_results:
            results.append(food)

    return results

@router.get("/barcode/{barcode}", response_model=dict)
async def get_by_barcode(barcode: str, db: AsyncSession = Depends(get_db)):
    """
    Look up a product by barcode. Prefer local database, fallback to OpenFoodFacts.
    """
    # 1. Search Local Database
    stmt = select(Food).where(Food.barcode == barcode).limit(1)
    result = await db.execute(stmt)
    local_food = result.scalar_one_or_none()
    
    if local_food:
        return {
            "id": str(local_food.id),
            "name": local_food.name,
            "brand": local_food.brand,
            "barcode": local_food.barcode,
            "calories": local_food.calories,
            "protein": local_food.protein,
            "carbs": local_food.carbs,
            "fat": local_food.fat,
            "source": "local"
        }
        
    # 2. Fallback to OpenFoodFacts
    off_product = await get_food_by_barcode(barcode)
    if not off_product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Alimento não encontrado pelo código de barras."
        )
        
    return parse_off_product(off_product)

@router.post("/", response_model=dict, status_code=status.HTTP_201_CREATED)
async def create_custom_food(food_in: FoodCreate, db: AsyncSession = Depends(get_db)):
    """
    Save a custom food item to the local database.
    """
    new_food = Food(
        name=food_in.name,
        brand=food_in.brand,
        barcode=food_in.barcode,
        calories=food_in.calories_per_100g,
        protein=food_in.protein_per_100g,
        carbs=food_in.carbs_per_100g,
        fat=food_in.fat_per_100g
    )
    
    db.add(new_food)
    await db.commit()
    await db.refresh(new_food)
    return {
        "id": str(new_food.id),
        "name": new_food.name,
        "calories": new_food.calories,
        "protein": new_food.protein,
        "carbs": new_food.carbs,
        "fat": new_food.fat
    }

@router.post("/{food_id}/favorite", status_code=status.HTTP_200_OK)
async def toggle_favorite(
    food_id: uuid.UUID,
    user_id: uuid.UUID, # Ideally injected via current_user dependency in a real app, passing direct for now
    db: AsyncSession = Depends(get_db)
):
    """
    Toggle a food item in the user's favorites list.
    """
    # Note: Requires user_id from token/auth in real scenario
    stmt1 = select(Food).where(Food.id == food_id)
    result1 = await db.execute(stmt1)
    if not result1.scalar_one_or_none():
         raise HTTPException(status_code=404, detail="Food item not found")
         
    stmt2 = select(FoodFavorite).where(
        FoodFavorite.food_id == food_id, 
        FoodFavorite.user_id == user_id
    )
    result2 = await db.execute(stmt2)
    favorite = result2.scalar_one_or_none()
    
    if favorite:
        # Remove
        await db.delete(favorite)
        await db.commit()
        return {"status": "removed"}
    else:
        # Add
        new_fav = FoodFavorite(food_id=food_id, user_id=user_id)
        db.add(new_fav)
        await db.commit()
        return {"status": "added"}
