"""
Seed ~50 alimentos portugueses comuns com macros por 100g.
Executar: cd backend && python -m seeds.foods
"""
import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import AsyncSessionLocal
from models.food import Food


FOODS_DATA = [
    # ── Proteínas animais ─────────────────────────────────────────────────────
    {"name": "Peito de Frango Grelhado", "category": "meat",       "calories": 165.0, "protein": 31.0,  "carbs": 0.0,  "fat": 3.6,  "fiber": 0.0},
    {"name": "Peito de Frango Cru",      "category": "meat",       "calories": 110.0, "protein": 23.0,  "carbs": 0.0,  "fat": 1.2,  "fiber": 0.0},
    {"name": "Carne de Vaca Magra",      "category": "meat",       "calories": 215.0, "protein": 26.0,  "carbs": 0.0,  "fat": 12.0, "fiber": 0.0},
    {"name": "Peru Grelhado",            "category": "meat",       "calories": 135.0, "protein": 29.0,  "carbs": 0.0,  "fat": 1.5,  "fiber": 0.0},
    {"name": "Lombo de Porco Magro",     "category": "meat",       "calories": 180.0, "protein": 25.0,  "carbs": 0.0,  "fat": 8.0,  "fiber": 0.0},
    {"name": "Salmão Grelhado",          "category": "fish",       "calories": 208.0, "protein": 20.0,  "carbs": 0.0,  "fat": 13.0, "fiber": 0.0},
    {"name": "Atum em Lata (escorrido)", "category": "fish",       "calories": 130.0, "protein": 28.0,  "carbs": 0.0,  "fat": 2.0,  "fiber": 0.0},
    {"name": "Bacalhau Cozido",          "category": "fish",       "calories": 105.0, "protein": 23.0,  "carbs": 0.0,  "fat": 1.0,  "fiber": 0.0},
    {"name": "Peixe Espada",             "category": "fish",       "calories": 109.0, "protein": 18.0,  "carbs": 0.0,  "fat": 4.0,  "fiber": 0.0},
    {"name": "Sardinha em Lata",         "category": "fish",       "calories": 208.0, "protein": 25.0,  "carbs": 0.0,  "fat": 11.0, "fiber": 0.0},
    {"name": "Camarão Cozido",           "category": "fish",       "calories": 99.0,  "protein": 21.0,  "carbs": 0.0,  "fat": 1.1,  "fiber": 0.0},
    {"name": "Ovo Inteiro",              "category": "dairy",      "calories": 155.0, "protein": 13.0,  "carbs": 1.1,  "fat": 11.0, "fiber": 0.0},
    {"name": "Clara de Ovo",             "category": "dairy",      "calories": 52.0,  "protein": 11.0,  "carbs": 0.7,  "fat": 0.2,  "fiber": 0.0},
    # ── Laticínios e proteínas lácteas ────────────────────────────────────────
    {"name": "Iogurte Grego Natural",    "category": "dairy",      "calories": 97.0,  "protein": 9.0,   "carbs": 4.0,  "fat": 5.0,  "fiber": 0.0},
    {"name": "Queijo Fresco",            "category": "dairy",      "calories": 90.0,  "protein": 10.0,  "carbs": 3.0,  "fat": 4.0,  "fiber": 0.0},
    {"name": "Queijo Cottage",           "category": "dairy",      "calories": 98.0,  "protein": 11.0,  "carbs": 3.4,  "fat": 4.3,  "fiber": 0.0},
    {"name": "Leite Meio-Gordo",         "category": "dairy",      "calories": 46.0,  "protein": 3.2,   "carbs": 4.8,  "fat": 1.5,  "fiber": 0.0},
    {"name": "Whey Protein (pó)",        "category": "other",      "calories": 380.0, "protein": 75.0,  "carbs": 10.0, "fat": 5.0,  "fiber": 0.0},
    {"name": "Requeijão",                "category": "dairy",      "calories": 105.0, "protein": 7.0,   "carbs": 5.0,  "fat": 6.0,  "fiber": 0.0},
    # ── Cereais e hidratos ────────────────────────────────────────────────────
    {"name": "Arroz Branco Cozido",      "category": "cereal",     "calories": 130.0, "protein": 2.7,   "carbs": 28.0, "fat": 0.3,  "fiber": 0.4},
    {"name": "Arroz Integral Cozido",    "category": "cereal",     "calories": 123.0, "protein": 2.6,   "carbs": 25.6, "fat": 1.0,  "fiber": 1.8},
    {"name": "Flocos de Aveia",          "category": "cereal",     "calories": 389.0, "protein": 16.9,  "carbs": 66.3, "fat": 6.9,  "fiber": 10.6},
    {"name": "Massa Cozida",             "category": "cereal",     "calories": 158.0, "protein": 5.8,   "carbs": 30.9, "fat": 0.9,  "fiber": 1.8},
    {"name": "Pão Integral",             "category": "cereal",     "calories": 247.0, "protein": 9.7,   "carbs": 46.0, "fat": 3.0,  "fiber": 6.8},
    {"name": "Batata Cozida",            "category": "cereal",     "calories": 86.0,  "protein": 1.9,   "carbs": 20.0, "fat": 0.1,  "fiber": 1.8},
    {"name": "Batata-Doce Cozida",       "category": "cereal",     "calories": 90.0,  "protein": 2.0,   "carbs": 21.0, "fat": 0.1,  "fiber": 3.3},
    {"name": "Quinoa Cozida",            "category": "cereal",     "calories": 120.0, "protein": 4.4,   "carbs": 21.3, "fat": 1.9,  "fiber": 2.8},
    {"name": "Lentilhas Cozidas",        "category": "cereal",     "calories": 116.0, "protein": 9.0,   "carbs": 20.0, "fat": 0.4,  "fiber": 7.9},
    {"name": "Feijão Preto Cozido",      "category": "cereal",     "calories": 132.0, "protein": 8.9,   "carbs": 23.7, "fat": 0.5,  "fiber": 8.7},
    {"name": "Grão-de-Bico Cozido",      "category": "cereal",     "calories": 164.0, "protein": 8.9,   "carbs": 27.4, "fat": 2.6,  "fiber": 7.6},
    {"name": "Pão de Centeio",           "category": "cereal",     "calories": 259.0, "protein": 8.5,   "carbs": 48.0, "fat": 3.3,  "fiber": 6.2},
    # ── Gorduras saudáveis ────────────────────────────────────────────────────
    {"name": "Azeite Virgem Extra",      "category": "other",      "calories": 822.0, "protein": 0.0,   "carbs": 0.0,  "fat": 91.0, "fiber": 0.0},
    {"name": "Amêndoas",                 "category": "other",      "calories": 579.0, "protein": 21.2,  "carbs": 21.7, "fat": 49.9, "fiber": 12.5},
    {"name": "Nozes",                    "category": "other",      "calories": 654.0, "protein": 15.2,  "carbs": 13.7, "fat": 65.2, "fiber": 6.7},
    {"name": "Abacate",                  "category": "fruit",      "calories": 160.0, "protein": 2.0,   "carbs": 9.0,  "fat": 15.0, "fiber": 7.0},
    {"name": "Manteiga de Amendoim",     "category": "other",      "calories": 588.0, "protein": 25.1,  "carbs": 20.0, "fat": 50.4, "fiber": 6.0},
    {"name": "Sementes de Chia",         "category": "other",      "calories": 486.0, "protein": 16.5,  "carbs": 42.1, "fat": 30.7, "fiber": 34.4},
    # ── Legumes ───────────────────────────────────────────────────────────────
    {"name": "Bróculos Cozidos",         "category": "vegetable",  "calories": 35.0,  "protein": 2.4,   "carbs": 7.2,  "fat": 0.4,  "fiber": 3.3},
    {"name": "Espinafres Cozidos",       "category": "vegetable",  "calories": 23.0,  "protein": 2.9,   "carbs": 3.8,  "fat": 0.3,  "fiber": 2.4},
    {"name": "Cenoura Crua",             "category": "vegetable",  "calories": 41.0,  "protein": 0.9,   "carbs": 9.6,  "fat": 0.2,  "fiber": 2.8},
    {"name": "Tomate",                   "category": "vegetable",  "calories": 18.0,  "protein": 0.9,   "carbs": 3.9,  "fat": 0.2,  "fiber": 1.2},
    {"name": "Pepino",                   "category": "vegetable",  "calories": 15.0,  "protein": 0.7,   "carbs": 3.6,  "fat": 0.1,  "fiber": 0.5},
    {"name": "Curgete Cozida",           "category": "vegetable",  "calories": 17.0,  "protein": 1.2,   "carbs": 3.6,  "fat": 0.3,  "fiber": 1.2},
    {"name": "Alface",                   "category": "vegetable",  "calories": 15.0,  "protein": 1.4,   "carbs": 2.9,  "fat": 0.2,  "fiber": 1.3},
    {"name": "Couve-Flor Cozida",        "category": "vegetable",  "calories": 25.0,  "protein": 1.9,   "carbs": 5.3,  "fat": 0.3,  "fiber": 2.0},
    # ── Fruta ─────────────────────────────────────────────────────────────────
    {"name": "Banana",                   "category": "fruit",      "calories": 89.0,  "protein": 1.1,   "carbs": 23.0, "fat": 0.3,  "fiber": 2.6},
    {"name": "Maçã",                     "category": "fruit",      "calories": 52.0,  "protein": 0.3,   "carbs": 14.0, "fat": 0.2,  "fiber": 2.4},
    {"name": "Laranja",                  "category": "fruit",      "calories": 47.0,  "protein": 0.9,   "carbs": 12.0, "fat": 0.1,  "fiber": 2.4},
    {"name": "Mirtilos",                 "category": "fruit",      "calories": 57.0,  "protein": 0.7,   "carbs": 14.5, "fat": 0.3,  "fiber": 2.4},
    {"name": "Morangos",                 "category": "fruit",      "calories": 32.0,  "protein": 0.7,   "carbs": 7.7,  "fat": 0.3,  "fiber": 2.0},
]


async def seed():
    async with AsyncSessionLocal() as session:
        # Check if already seeded
        from sqlalchemy.future import select as sel
        result = await session.execute(sel(Food).limit(1))
        if result.scalar_one_or_none():
            print("Base de dados já tem alimentos. A ignorar seed.")
            return

        for food_dict in FOODS_DATA:
            food = Food(
                name=food_dict["name"],
                category=food_dict.get("category"),
                calories=food_dict["calories"],
                protein=food_dict["protein"],
                carbs=food_dict["carbs"],
                fat=food_dict["fat"],
                fiber=food_dict.get("fiber", 0.0),
                source="system",
            )
            session.add(food)

        await session.commit()
        print(f"Seed concluído! {len(FOODS_DATA)} alimentos inseridos.")


if __name__ == "__main__":
    asyncio.run(seed())
