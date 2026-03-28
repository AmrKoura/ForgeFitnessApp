from __future__ import annotations

from typing import Any, Dict

ACTIVITY_MULTIPLIERS = {
    "sedentary": 1.2,
    "lightly active": 1.375,
    "moderately active": 1.55,
    "very active": 1.725,
    "athlete": 1.9,
}

MACRO_SPLITS = {
    "cut": {"protein": 0.40, "carbs": 0.30, "fat": 0.30},
    "maintain": {"protein": 0.30, "carbs": 0.40, "fat": 0.30},
    "bulk": {"protein": 0.25, "carbs": 0.50, "fat": 0.25},
}

REFEED_MACRO_SPLIT = {"protein": 0.25, "carbs": 0.55, "fat": 0.20}


def normalize_goal(goal: str) -> str:
    normalized = goal.strip().lower()
    if normalized in {"cut", "fat loss", "lose", "loss"}:
        return "cut"
    if normalized in {"maintain", "maintenance"}:
        return "maintain"
    if normalized in {"bulk", "gain", "muscle gain"}:
        return "bulk"
    raise ValueError(f"Unsupported goal: {goal}")


def calculate_bmi(weight_kg: float, height_cm: float) -> float:
    if weight_kg <= 0:
        raise ValueError("Weight must be greater than zero.")
    if height_cm <= 0:
        raise ValueError("Height must be greater than zero.")

    height_m = height_cm / 100
    return weight_kg / (height_m**2)


def calculate_bmr(weight_kg: float, height_cm: float, age: int, gender: str) -> float:
    if weight_kg <= 0:
        raise ValueError("Weight must be greater than zero.")
    if height_cm <= 0:
        raise ValueError("Height must be greater than zero.")
    if age <= 0:
        raise ValueError("Age must be greater than zero.")

    gender_key = gender.strip().lower()
    base = 10 * weight_kg + 6.25 * height_cm - 5 * age

    if gender_key in {"male", "m"}:
        return base + 5
    if gender_key in {"female", "f"}:
        return base - 161

    raise ValueError("Gender must be either 'male' or 'female'.")


def calculate_tdee(bmr: float, activity_level: str) -> float:
    activity_key = activity_level.strip().lower()
    if activity_key not in ACTIVITY_MULTIPLIERS:
        supported = ", ".join(ACTIVITY_MULTIPLIERS.keys())
        raise ValueError(f"Unsupported activity level '{activity_level}'. Use one of: {supported}")

    return bmr * ACTIVITY_MULTIPLIERS[activity_key]


def calculate_target_calories(goal: str, tdee: float) -> float:
    normalized_goal = normalize_goal(goal)

    if normalized_goal == "cut":
        # Keep a practical floor so starter outputs stay realistic.
        return max(tdee - 500, 1200)
    if normalized_goal == "bulk":
        return tdee + 350
    return tdee


def calculate_macros(target_calories: float, goal: str, is_refeed: bool = False) -> Dict[str, Any]:
    if target_calories <= 0:
        raise ValueError("Target calories must be greater than zero.")

    normalized_goal = normalize_goal(goal)
    split = REFEED_MACRO_SPLIT if is_refeed and normalized_goal == "cut" else MACRO_SPLITS[normalized_goal]

    protein_g = (target_calories * split["protein"]) / 4
    carbs_g = (target_calories * split["carbs"]) / 4
    fat_g = (target_calories * split["fat"]) / 9

    return {
        "calories": round(target_calories, 2),
        "protein_g": round(protein_g, 2),
        "carbs_g": round(carbs_g, 2),
        "fat_g": round(fat_g, 2),
        "split": {
            "protein": int(split["protein"] * 100),
            "carbs": int(split["carbs"] * 100),
            "fat": int(split["fat"] * 100),
        },
    }


def calculate_profile(payload: Dict[str, Any]) -> Dict[str, Any]:
    weight_kg = float(payload["weight_kg"])
    body_fat_percent = float(payload.get("body_fat_percent", 0))
    skeletal_muscle_mass_kg = float(payload.get("skeletal_muscle_mass_kg", 0))
    height_cm = float(payload["height_cm"])
    age = int(payload["age"])
    gender = str(payload["gender"])
    goal = str(payload["goal"])
    activity_level = str(payload["activity_level"])
    is_refeed = bool(payload.get("is_refeed", False))

    bmi = calculate_bmi(weight_kg, height_cm)
    bmr = calculate_bmr(weight_kg, height_cm, age, gender)
    tdee = calculate_tdee(bmr, activity_level)

    target_calories = tdee if is_refeed and normalize_goal(goal) == "cut" else calculate_target_calories(goal, tdee)
    macros = calculate_macros(target_calories, goal, is_refeed=is_refeed)

    return {
        "weight_kg": weight_kg,
        "body_fat_percent": body_fat_percent,
        "skeletal_muscle_mass_kg": skeletal_muscle_mass_kg,
        "height_cm": height_cm,
        "age": age,
        "gender": gender,
        "goal": normalize_goal(goal),
        "activity_level": activity_level.strip().lower(),
        "is_refeed": is_refeed,
        "bmi": round(bmi, 2),
        "bmr": round(bmr, 2),
        "tdee": round(tdee, 2),
        "target_calories": round(target_calories, 2),
        "macros": macros,
    }
