from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from database import get_db

router = APIRouter()

@router.get("/weight")
async def get_weight_progress(db: AsyncSession = Depends(get_db)):
    """
    Retorna o progresso de peso.
    """
    return [{"date": "2024-05-01", "weight": 75.0}, {"date": "2024-05-08", "weight": 74.5}]

@router.post("/weight")
async def log_weight(weight_data: dict, db: AsyncSession = Depends(get_db)):
    """
    Adiciona um log de peso.
    """
    return {"message": "Weight logged successfully", "data": weight_data}
