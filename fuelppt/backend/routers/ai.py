import logging

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from models.user import User
from routers.auth import get_current_user
from services.ai_recognition import parse_food_text, recognize_food_from_image, analyze_nutrition_label

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/ai", tags=["AI Recognition"])

_MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB


class TextParseRequest(BaseModel):
    text: str


@router.post("/recognize-food")
async def recognize_food(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Send a food photo → LLaVA identifies foods → enrich with nutritional data.
    Returns a list of candidate foods the user can confirm/adjust quantities for.
    """
    content = await file.read()
    if len(content) > _MAX_IMAGE_BYTES:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                            detail="Imagem demasiado grande (máx 10 MB)")

    try:
        foods = await recognize_food_from_image(content, db)
    except Exception as e:
        logger.error("Food recognition failed: %s", e)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY,
                            detail="Serviço de reconhecimento indisponível. Verifica se o Ollama está a correr com o modelo llava.")

    return {"foods": foods, "count": len(foods), "type": "photo"}


@router.post("/parse-text")
async def parse_text(
    body: TextParseRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Send a natural language food description → Ollama parses foods + quantities.
    Example: "comi 200g de frango com 150g de arroz e uma salada"
    """
    text = body.text.strip()
    if not text:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                            detail="Texto vazio")
    if len(text) > 500:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                            detail="Texto demasiado longo (máx 500 caracteres)")

    try:
        foods = await parse_food_text(text, db)
    except Exception as e:
        logger.error("Text parsing failed: %s", e)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY,
                            detail="Serviço de IA indisponível. Verifica se o Ollama está a correr.")

    return {"foods": foods, "count": len(foods)}


@router.post("/analyze-label")
async def analyze_label(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Send a photo of a nutrition label → AI extracts macros per 100g.
    Returns a FoodCreate-compatible dict for the user to review and save.
    """
    content = await file.read()
    if len(content) > _MAX_IMAGE_BYTES:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                            detail="Imagem demasiado grande (máx 10 MB)")

    try:
        result = await analyze_nutrition_label(content, db)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))
    except Exception as e:
        logger.error("Label analysis failed: %s", e)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY,
                            detail="Serviço de visão indisponível. Verifica se o Ollama está a correr com o modelo llava.")

    return result
