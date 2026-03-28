from __future__ import annotations

from typing import Any, Dict, Iterable, List, Optional

MEAL_DISTRIBUTION = {
    "Breakfast": {"protein": 0.25, "carbs": 0.30, "fat": 0.25},
    "Lunch": {"protein": 0.30, "carbs": 0.30, "fat": 0.30},
    "Dinner": {"protein": 0.30, "carbs": 0.30, "fat": 0.30},
    "Snack": {"protein": 0.15, "carbs": 0.10, "fat": 0.15},
}


def _to_lower_set(values: Optional[Iterable[str]]) -> set[str]:
    if not values:
        return set()
    return {value.strip().lower() for value in values if value and value.strip()}


def _is_food_allowed(food: Dict[str, Any], restrictions: Optional[Iterable[str]]) -> bool:
    restriction_set = _to_lower_set(restrictions)
    if not restriction_set:
        return True

    tags = _to_lower_set(food.get("tags", []))

    if "vegetarian" in restriction_set and "vegetarian" not in tags:
        return False
    if "no dairy" in restriction_set and "dairy" in tags:
        return False
    if "no pork" in restriction_set and "pork" in tags:
        return False

    return True


def _food_totals_for_grams(food: Dict[str, Any], grams: float) -> Dict[str, float]:
    factor = grams / 100
    per_100g = food["per_100g"]

    return {
        "calories": round(per_100g["calories"] * factor, 2),
        "protein": round(per_100g["protein"] * factor, 2),
        "carbs": round(per_100g["carbs"] * factor, 2),
        "fat": round(per_100g["fat"] * factor, 2),
    }


def _build_item(food: Dict[str, Any], grams: float) -> Dict[str, Any]:
    totals = _food_totals_for_grams(food, grams)
    return {
        "id": food["id"],
        "name": food["name"],
        "category": food["category"],
        "grams": round(grams, 1),
        "calories": totals["calories"],
        "protein": totals["protein"],
        "carbs": totals["carbs"],
        "fat": totals["fat"],
    }


def _find_food_by_id(food_id: str, foods: List[Dict[str, Any]]) -> Dict[str, Any]:
    for food in foods:
        if food["id"] == food_id:
            return food
    raise ValueError(f"Food '{food_id}' was not found.")


def _pick_food(
    foods: List[Dict[str, Any]],
    category: str,
    restrictions: Optional[Iterable[str]] = None,
    exclude_ids: Optional[set[str]] = None,
) -> Dict[str, Any]:
    exclude_ids = exclude_ids or set()

    for food in foods:
        if food["id"] in exclude_ids:
            continue
        if food["category"] != category:
            continue
        if _is_food_allowed(food, restrictions):
            return food

    raise ValueError(f"No foods available for category '{category}' after filtering.")


def _grams_for_macro_target(food: Dict[str, Any], macro: str, macro_target_g: float) -> float:
    macro_per_100g = float(food["per_100g"].get(macro, 0))
    if macro_target_g <= 0 or macro_per_100g <= 0:
        return float(food.get("common_serving_g", 100))

    return (macro_target_g / macro_per_100g) * 100


def generate_meal_plan(
    calorie_target: float,
    macro_targets: Dict[str, float],
    foods: List[Dict[str, Any]],
    dietary_restrictions: Optional[Iterable[str]] = None,
    is_refeed: bool = False,
) -> Dict[str, Any]:
    if calorie_target <= 0:
        raise ValueError("Calorie target must be greater than zero.")
    if not foods:
        raise ValueError("Food database is empty.")

    meals: List[Dict[str, Any]] = []

    total_protein = float(macro_targets["protein_g"])
    total_carbs = float(macro_targets["carbs_g"])
    total_fat = float(macro_targets["fat_g"])

    for meal_name, split in MEAL_DISTRIBUTION.items():
        protein_food = _pick_food(foods, "protein", dietary_restrictions)
        carb_food = _pick_food(foods, "carb", dietary_restrictions)
        fat_food = _pick_food(foods, "fat", dietary_restrictions)

        # Veggies are optional for macro matching, but they make the meal output realistic.
        try:
            veggie_food = _pick_food(foods, "veggie", dietary_restrictions)
        except ValueError:
            veggie_food = None

        protein_target = total_protein * split["protein"]
        carbs_target = total_carbs * split["carbs"]
        fat_target = total_fat * split["fat"]

        items = [
            _build_item(protein_food, _grams_for_macro_target(protein_food, "protein", protein_target)),
            _build_item(carb_food, _grams_for_macro_target(carb_food, "carbs", carbs_target)),
            _build_item(fat_food, _grams_for_macro_target(fat_food, "fat", fat_target)),
        ]

        if veggie_food:
            items.append(_build_item(veggie_food, float(veggie_food.get("common_serving_g", 100))))

        meal_totals = {
            "calories": round(sum(item["calories"] for item in items), 2),
            "protein": round(sum(item["protein"] for item in items), 2),
            "carbs": round(sum(item["carbs"] for item in items), 2),
            "fat": round(sum(item["fat"] for item in items), 2),
        }

        meals.append({"name": meal_name, "items": items, "totals": meal_totals})

    overall_totals = {
        "calories": round(sum(meal["totals"]["calories"] for meal in meals), 2),
        "protein": round(sum(meal["totals"]["protein"] for meal in meals), 2),
        "carbs": round(sum(meal["totals"]["carbs"] for meal in meals), 2),
        "fat": round(sum(meal["totals"]["fat"] for meal in meals), 2),
    }

    return {
        "is_refeed": is_refeed,
        "target_calories": round(calorie_target, 2),
        "meals": meals,
        "totals": overall_totals,
    }


def swap_food(
    current_food_id: str,
    foods: List[Dict[str, Any]],
    target_macro: str = "protein",
    target_macro_value: Optional[float] = None,
    dietary_restrictions: Optional[Iterable[str]] = None,
) -> Dict[str, Any]:
    current_food = _find_food_by_id(current_food_id, foods)
    category = current_food["category"]

    candidates = [
        food
        for food in foods
        if food["id"] != current_food_id
        and food["category"] == category
        and _is_food_allowed(food, dietary_restrictions)
    ]

    if not candidates:
        raise ValueError(f"No swap candidates found for food '{current_food_id}'.")

    replacement = candidates[0]

    if target_macro_value is None:
        default_grams = float(current_food.get("common_serving_g", 100))
        current_macro_per_100g = float(current_food["per_100g"].get(target_macro, 0))
        target_macro_value = (current_macro_per_100g * default_grams) / 100

    grams = _grams_for_macro_target(replacement, target_macro, float(target_macro_value))
    result = _build_item(replacement, grams)
    result["target_macro"] = target_macro
    result["target_macro_value"] = round(float(target_macro_value), 2)

    return result
