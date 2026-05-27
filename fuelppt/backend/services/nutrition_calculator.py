import math
from typing import Dict, Tuple, Optional

def calculate_bmr(weight_kg: float, height_cm: float, age: int, biological_sex: str) -> float:
    """
    Calculates the Basal Metabolic Rate (BMR) using the Mifflin-St Jeor equation.
    """
    base = 10 * weight_kg + 6.25 * height_cm - 5 * age
    if biological_sex.lower() in ['m', 'male', 'masculino']:
        return base + 5
    elif biological_sex.lower() in ['f', 'female', 'feminino']:
        return base - 161
    else:
        # Fallback average
        return base - 78

def calculate_tdee(bmr: float, activity_level: str, somatotype: str, metabolism_speed: str) -> float:
    """
    Calculates the Total Daily Energy Expenditure (TDEE).
    Modifiers: sedentary=1.2, light=1.375, moderate=1.55, active=1.725, very_active=1.9
    Mesomorph + fast metabolism gets a small adjustment.
    """
    activity_multipliers = {
        'sedentary': 1.2,
        'light': 1.375,
        'moderate': 1.55,
        'active': 1.725,
        'very_active': 1.9,
    }
    
    activity_level_lower = activity_level.lower()
    multiplier = activity_multipliers.get(activity_level_lower, 1.0)
    
    tdee = bmr * multiplier
    
    # Adjustments
    if somatotype.lower() == 'mesomorph' and metabolism_speed.lower() == 'fast':
        tdee *= 1.05  # 5% boost for fast metabolic mesomorphs
        
    return tdee

def calculate_tdee_from_watch(avg_7day_calories_burned: float) -> float:
    """
    Uses the 7-day average of active calories burned from a smartwatch.
    Assuming the watch provides total TDEE.
    """
    return avg_7day_calories_burned

def calculate_targets(tdee: float, goal: str, surplus_strategy: str, weight_kg: float, somatotype: str, body_fat_pct: Optional[float] = None) -> Dict[str, float]:
    """
    Calculates target macros and calories based on goal and somatotype.
    Goals: 'cut', 'maintain', 'bulk'
    Surplus strategies: 'moderate' (e.g. lean bulk ~+250-300 kcal), 'aggressive'
    """
    calories = tdee
    if goal == 'bulk':
        if surplus_strategy == 'moderate':
            calories += 300
        elif surplus_strategy == 'aggressive':
            calories += 500
        else:
            calories += 300
    elif goal == 'cut':
        if surplus_strategy == 'moderate':
            calories -= 300
        elif surplus_strategy == 'aggressive':
            calories -= 500
        else:
            calories -= 300

    # Protein: 2.0 to 2.2g/kg
    protein_g = weight_kg * 2.2 if somatotype.lower() == 'mesomorph' else weight_kg * 2.0
    
    # Fat: 20-30% of total calories
    fat_cals = calories * 0.25
    fat_g = fat_cals / 9.0
    
    # Carbs: remaining calories
    protein_cals = protein_g * 4.0
    remaining_cals = calories - protein_cals - fat_cals
    carbs_g = remaining_cals / 4.0 if remaining_cals > 0 else 0
    
    return {
        'calories': round(calories),
        'protein_g': round(protein_g),
        'carbs_g': round(carbs_g),
        'fat_g': round(fat_g),
        'fiber_g': 30
    }

def get_adjusted_daily_target(base_calories: float, active_calories_burned: float) -> int:
    """
    Adjusts the daily target by adding a percentage (75%) of the active calories burned.
    """
    return int(base_calories + (active_calories_burned * 0.75))

def calculate_macro_percentages(protein_g: float, carbs_g: float, fat_g: float) -> Dict[str, float]:
    """
    Calculates the percentage of calories from each macro.
    """
    p_cals = protein_g * 4
    c_cals = carbs_g * 4
    f_cals = fat_g * 9
    total = p_cals + c_cals + f_cals
    
    if total == 0:
        return {'protein_pct': 0, 'carbs_pct': 0, 'fat_pct': 0}
        
    return {
        'protein_pct': round((p_cals / total) * 100, 2),
        'carbs_pct': round((c_cals / total) * 100, 2),
        'fat_pct': round((f_cals / total) * 100, 2)
    }

def validate_food_macros(calories: float, protein_g: float, carbs_g: float, fat_g: float) -> Tuple[bool, float]:
    """
    Validates if stated calories approximately match calculated macros (within 5% margin).
    Returns (is_valid, calculated_calories).
    """
    calculated = (protein_g * 4) + (carbs_g * 4) + (fat_g * 9)
    if calories == 0:
        return (calculated == 0, calculated)
    
    diff_pct = abs(calculated - calories) / max(calories, calculated)
    return (diff_pct <= 0.05, calculated)
