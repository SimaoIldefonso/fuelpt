import pytest
import math
from services.nutrition_calculator import (
    calculate_bmr, 
    calculate_tdee, 
    calculate_targets,
    get_adjusted_daily_target,
    calculate_macro_percentages,
    validate_food_macros
)

def test_diogo_profile():
    # Profile: Diogo (82kg, 182cm, 25 anos, masculino, mesomorfo, fast metabolism, moderadamente ativo, lean bulk moderado)
    weight = 82
    height = 182
    age = 25
    sex = 'm'
    
    # 1. BMR
    bmr = calculate_bmr(weight, height, age, sex)
    # 10*82 + 6.25*182 - 5*25 + 5 = 820 + 1137.5 - 125 + 5 = 1837.5
    assert math.isclose(bmr, 1837.5)
    
    # 2. TDEE
    # moderate = 1.55
    # mesomorph + fast = 1.05 multiplier
    tdee = calculate_tdee(bmr, 'moderate', 'mesomorph', 'fast')
    expected_tdee = 1837.5 * 1.55 * 1.05
    assert math.isclose(tdee, expected_tdee)
    
    # 3. Targets (Lean Bulk Moderado)
    targets = calculate_targets(tdee, 'bulk', 'moderate', weight, 'mesomorph')
    assert targets['calories'] == round(expected_tdee + 300)
    assert targets['protein_g'] == round(82 * 2.2)
    assert targets['fiber_g'] == 30
    
def test_get_adjusted_daily_target():
    base = 2500
    active = 400
    # 2500 + 400 * 0.75 = 2800
    assert get_adjusted_daily_target(base, active) == 2800

def test_calculate_macro_percentages():
    # 100g P (400), 100g C (400), 50g F (450) -> 1250 total
    pcts = calculate_macro_percentages(100, 100, 50)
    assert pcts['protein_pct'] == round(400/1250 * 100, 2)
    assert pcts['carbs_pct'] == round(400/1250 * 100, 2)
    assert pcts['fat_pct'] == round(450/1250 * 100, 2)

def test_validate_food_macros():
    # 10p, 10c, 5f => 40 + 40 + 45 = 125 kcal
    valid, calc = validate_food_macros(125, 10, 10, 5)
    assert valid is True
    assert calc == 125
    
    # Acceptable margin (5%) => 125 * 1.04 = 130
    valid, calc = validate_food_macros(130, 10, 10, 5)
    assert valid is True
    
    # Outside margin
    valid, calc = validate_food_macros(150, 10, 10, 5)
    assert valid is False
