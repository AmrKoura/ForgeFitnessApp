from __future__ import annotations

from typing import Any, Dict, List, Optional

TARGET_EXERCISES_PER_DAY = 6

SPLIT_LIBRARY = {
    3: [
        {"label": "Push", "focus": ["chest", "shoulders", "triceps"], "category": "push"},
        {"label": "Pull", "focus": ["back", "biceps"], "category": "pull"},
        {"label": "Legs", "focus": ["quads", "hamstrings", "glutes", "calves"], "category": "legs"},
    ],
    4: [
        {
            "label": "Upper A",
            "focus": ["chest", "back", "shoulders", "biceps", "triceps"],
            "category": "upper",
        },
        {"label": "Lower A", "focus": ["quads", "hamstrings", "glutes", "calves"], "category": "lower"},
        {
            "label": "Upper B",
            "focus": ["chest", "back", "shoulders", "biceps", "triceps"],
            "category": "upper",
        },
        {"label": "Lower B", "focus": ["quads", "hamstrings", "glutes", "calves"], "category": "lower"},
    ],
    5: [
        {"label": "Chest", "focus": ["chest", "triceps"], "category": "push"},
        {"label": "Back", "focus": ["back", "biceps"], "category": "pull"},
        {"label": "Shoulders", "focus": ["shoulders", "triceps"], "category": "push"},
        {"label": "Legs", "focus": ["quads", "hamstrings", "glutes", "calves"], "category": "legs"},
        {"label": "Arms", "focus": ["biceps", "triceps"], "category": "upper"},
    ],
    6: [
        {"label": "Push A", "focus": ["chest", "shoulders", "triceps"], "category": "push"},
        {"label": "Pull A", "focus": ["back", "biceps"], "category": "pull"},
        {"label": "Legs A", "focus": ["quads", "hamstrings", "glutes", "calves"], "category": "legs"},
        {"label": "Push B", "focus": ["chest", "shoulders", "triceps"], "category": "push"},
        {"label": "Pull B", "focus": ["back", "biceps"], "category": "pull"},
        {"label": "Legs B", "focus": ["quads", "hamstrings", "glutes", "calves"], "category": "legs"},
    ],
}


def _find_exercise_by_id(exercise_id: str, exercises: List[Dict[str, Any]]) -> Dict[str, Any]:
    for exercise in exercises:
        if exercise["id"] == exercise_id:
            return exercise
    raise ValueError(f"Exercise '{exercise_id}' was not found.")


def _matches_equipment(exercise: Dict[str, Any], preferred_equipment: Optional[str]) -> bool:
    if not preferred_equipment:
        return True
    return exercise.get("equipment", "").strip().lower() == preferred_equipment.strip().lower()


def _exercise_prescription(exercise: Dict[str, Any]) -> Dict[str, Any]:
    movement_type = exercise.get("movement_type", "isolation").strip().lower()

    if movement_type == "compound":
        return {"sets": 4, "reps": "6-10"}
    if movement_type == "bodyweight":
        return {"sets": 3, "reps": "12-20"}
    return {"sets": 3, "reps": "10-15"}


def _select_day_exercises(
    exercises: List[Dict[str, Any]],
    focus_muscles: List[str],
    category: str,
    preferred_equipment: Optional[str],
) -> List[Dict[str, Any]]:
    primary_candidates = [
        exercise
        for exercise in exercises
        if (exercise.get("primary_muscle") in focus_muscles or exercise.get("category") == category)
    ]

    if preferred_equipment:
        equipped = [exercise for exercise in primary_candidates if _matches_equipment(exercise, preferred_equipment)]
        if equipped:
            primary_candidates = equipped

    selected = primary_candidates[:TARGET_EXERCISES_PER_DAY]

    if len(selected) < TARGET_EXERCISES_PER_DAY:
        for exercise in exercises:
            if exercise in selected:
                continue
            selected.append(exercise)
            if len(selected) == TARGET_EXERCISES_PER_DAY:
                break

    return selected


def generate_workout_plan(
    days_per_week: int,
    exercises: List[Dict[str, Any]],
    preferred_equipment: Optional[str] = None,
) -> Dict[str, Any]:
    if days_per_week not in SPLIT_LIBRARY:
        raise ValueError("Workout days per week must be one of: 3, 4, 5, 6.")
    if not exercises:
        raise ValueError("Exercise database is empty.")

    day_templates = SPLIT_LIBRARY[days_per_week]
    plan_days: List[Dict[str, Any]] = []

    for day_index, template in enumerate(day_templates, start=1):
        chosen_exercises = _select_day_exercises(
            exercises=exercises,
            focus_muscles=template["focus"],
            category=template["category"],
            preferred_equipment=preferred_equipment,
        )

        entries = []
        for exercise in chosen_exercises:
            prescription = _exercise_prescription(exercise)
            entries.append(
                {
                    "id": exercise["id"],
                    "name": exercise["name"],
                    "primary_muscle": exercise["primary_muscle"],
                    "equipment": exercise["equipment"],
                    "movement_type": exercise["movement_type"],
                    "sets": prescription["sets"],
                    "reps": prescription["reps"],
                }
            )

        plan_days.append(
            {
                "day": day_index,
                "label": template["label"],
                "focus_muscles": template["focus"],
                "exercises": entries,
            }
        )

    return {"days_per_week": days_per_week, "days": plan_days}


def swap_exercise(
    current_exercise_id: str,
    exercises: List[Dict[str, Any]],
    preferred_equipment: Optional[str] = None,
    sets: Optional[int] = None,
    reps: Optional[str] = None,
) -> Dict[str, Any]:
    current = _find_exercise_by_id(current_exercise_id, exercises)

    candidates = [
        exercise
        for exercise in exercises
        if exercise["id"] != current_exercise_id and exercise.get("primary_muscle") == current.get("primary_muscle")
    ]

    if preferred_equipment:
        filtered = [exercise for exercise in candidates if _matches_equipment(exercise, preferred_equipment)]
        if filtered:
            candidates = filtered

    if not candidates:
        candidates = [
            exercise
            for exercise in exercises
            if exercise["id"] != current_exercise_id and exercise.get("category") == current.get("category")
        ]

    if not candidates:
        raise ValueError(f"No swap candidates found for exercise '{current_exercise_id}'.")

    replacement = candidates[0]
    prescription = _exercise_prescription(replacement)

    return {
        "id": replacement["id"],
        "name": replacement["name"],
        "primary_muscle": replacement["primary_muscle"],
        "equipment": replacement["equipment"],
        "movement_type": replacement["movement_type"],
        "sets": sets if sets is not None else prescription["sets"],
        "reps": reps if reps is not None else prescription["reps"],
    }
