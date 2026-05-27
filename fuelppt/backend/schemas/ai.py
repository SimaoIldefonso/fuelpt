from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List

class RecognizedFoodItem(BaseModel):
    name: str = Field(..., description="Name of the recognized food")
    quantity_g: Optional[float] = Field(None, description="Estimated quantity in grams")
    confidence: float = Field(..., ge=0, le=1.0, description="Confidence score of the recognition")
    calories_estimate: Optional[float] = None
    protein_estimate: Optional[float] = None
    carbs_estimate: Optional[float] = None
    fat_estimate: Optional[float] = None
    
    model_config = ConfigDict(from_attributes=True)

class FoodRecognitionResult(BaseModel):
    items: List[RecognizedFoodItem]
    image_processed: bool = True
    
    model_config = ConfigDict(from_attributes=True)

class FoodTextParseResult(BaseModel):
    items: List[RecognizedFoodItem]
    original_text: str
    
    model_config = ConfigDict(from_attributes=True)
