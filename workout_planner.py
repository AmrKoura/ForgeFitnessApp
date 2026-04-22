from __future__ import annotations

from typing import Any, Dict, Iterable, List, Optional

TARGET_EXERCISES_PER_DAY = 6

SPLIT_LIBRARY = {
    3: [
        {"label": "Push", "focus": ["chest", "shoulders", "triceps"], "category": "push"},
        {"label": "Pull", "focus": ["back", "biceps", "rear_delts", "traps"], "category": "pull"},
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
            "focus": ["chest", "back", "shoulders", "biceps", "triceps", "rear_delts", "traps"],
            "category": "upper",
        },
        {"label": "Lower B", "focus": ["quads", "hamstrings", "glutes", "calves"], "category": "lower"},
    ],
    5: [
        {"label": "Chest", "focus": ["chest", "triceps"], "category": "push"},
        {"label": "Back", "focus": ["back", "biceps", "rear_delts", "traps"], "category": "pull"},
        {"label": "Shoulders", "focus": ["shoulders", "rear_delts", "traps"], "category": "push"},
        {"label": "Legs", "focus": ["quads", "hamstrings", "glutes", "calves"], "category": "legs"},
        {"label": "Arms", "focus": ["biceps", "triceps", "forearms"], "category": "upper"},
    ],
    6: [
        {"label": "Push A", "focus": ["chest", "shoulders", "triceps"], "category": "push"},
        {"label": "Pull A", "focus": ["back", "biceps", "rear_delts"], "category": "pull"},
        {"label": "Legs A", "focus": ["quads", "hamstrings", "glutes", "calves"], "category": "legs"},
        {"label": "Push B", "focus": ["chest", "shoulders", "triceps"], "category": "push"},
        {"label": "Pull B", "focus": ["back", "biceps", "traps", "forearms"], "category": "pull"},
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


def get_exercise_candidates(
    exercises: List[Dict[str, Any]],
    primary_muscle: Optional[str] = None,
    category: Optional[str] = None,
    focus_muscles: Optional[Iterable[str]] = None,
    preferred_equipment: Optional[str] = None,
    exclude_ids: Optional[Iterable[str]] = None,
    difficulty: Optional[str] = None,
) -> List[Dict[str, Any]]:
    excluded = set(exclude_ids or [])
    focus_set = {m.strip().lower() for m in focus_muscles} if focus_muscles else None

    primary_pool: List[Dict[str, Any]] = []
    secondary_pool: List[Dict[str, Any]] = []

    for exercise in exercises:
        if exercise["id"] in excluded:
            continue
        if difficulty and exercise.get("difficulty", "").lower() != difficulty.lower():
            continue

        ex_muscle = (exercise.get("primary_muscle") or "").lower()
        ex_category = (exercise.get("category") or "").lower()

        muscle_match = primary_muscle and ex_muscle == primary_muscle.lower()
        focus_match = focus_set and ex_muscle in focus_set
        category_match = category and ex_category == category.lower()

        if muscle_match or focus_match:
            primary_pool.append(exercise)
        elif category_match:
            secondary_pool.append(exercise)

    candidates = primary_pool + secondary_pool

    if preferred_equipment:
        equipped = [e for e in candidates if _matches_equipment(e, preferred_equipment)]
        if equipped:
            candidates = equipped

    return candidates


def _select_day_exercises(
    exercises: List[Dict[str, Any]],
    focus_muscles: List[str],
    category: str,
    preferred_equipment: Optional[str],
    used_ids: set[str],
) -> List[Dict[str, Any]]:
    candidates = get_exercise_candidates(
        exercises,
        category=category,
        focus_muscles=focus_muscles,
        preferred_equipment=preferred_equipment,
        exclude_ids=used_ids,
    )

    selected: List[Dict[str, Any]] = []
    seen_muscles: Dict[str, int] = {}

    for exercise in candidates:
        muscle = exercise.get("primary_muscle", "")
        if seen_muscles.get(muscle, 0) >= 2:
            continue
        selected.append(exercise)
        seen_muscles[muscle] = seen_muscles.get(muscle, 0) + 1
        if len(selected) == TARGET_EXERCISES_PER_DAY:
            break

    if len(selected) < TARGET_EXERCISES_PER_DAY:
        for exercise in candidates:
            if exercise in selected:
                continue
            selected.append(exercise)
            if len(selected) == TARGET_EXERCISES_PER_DAY:
                break

    if len(selected) < TARGET_EXERCISES_PER_DAY:
        for exercise in exercises:
            if exercise in selected or exercise["id"] in used_ids:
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
    used_across_plan: set[str] = set()

    for day_index, template in enumerate(day_templates, start=1):
        chosen_exercises = _select_day_exercises(
            exercises=exercises,
            focus_muscles=template["focus"],
            category=template["category"],
            preferred_equipment=preferred_equipment,
            used_ids=used_across_plan,
        )

        entries = []
        for exercise in chosen_exercises:
            used_across_plan.add(exercise["id"])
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


def get_swap_exercise_options(
    current_exercise_id: str,
    exercises: List[Dict[str, Any]],
    preferred_equipment: Optional[str] = None,
    exclude_ids: Optional[Iterable[str]] = None,
    limit: int = 8,
) -> List[Dict[str, Any]]:
    current = _find_exercise_by_id(current_exercise_id, exercises)
    excluded = set(exclude_ids or [])
    excluded.add(current_exercise_id)

    candidates = get_exercise_candidates(
        exercises,
        primary_muscle=current.get("primary_muscle"),
        category=current.get("category"),
        preferred_equipment=preferred_equipment,
        exclude_ids=excluded,
    )

    return candidates[:limit]


def swap_exercise(
    current_exercise_id: str,
    exercises: List[Dict[str, Any]],
    preferred_equipment: Optional[str] = None,
    sets: Optional[int] = None,
    reps: Optional[str] = None,
    replacement_id: Optional[str] = None,
    exclude_ids: Optional[Iterable[str]] = None,
) -> Dict[str, Any]:
    current = _find_exercise_by_id(current_exercise_id, exercises)

    if replacement_id:
        replacement = _find_exercise_by_id(replacement_id, exercises)
    else:
        excluded = set(exclude_ids or [])
        excluded.add(current_exercise_id)
        candidates = get_exercise_candidates(
            exercises,
            primary_muscle=current.get("primary_muscle"),
            category=current.get("category"),
            preferred_equipment=preferred_equipment,
            exclude_ids=excluded,
        )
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
