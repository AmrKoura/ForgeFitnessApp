import json
import unittest
from pathlib import Path

from meal_planner import generate_meal_plan, get_food_candidates, get_swap_food_options
from workout_planner import (
    generate_workout_plan,
    get_exercise_candidates,
    get_swap_exercise_options,
    swap_exercise,
)


DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def load_json(name: str):
    with (DATA_DIR / name).open("r", encoding="utf-8") as f:
        return json.load(f)


class FoodCandidateTests(unittest.TestCase):
    def setUp(self) -> None:
        self.foods = load_json("foods.json")

    def test_returns_only_matching_category(self) -> None:
        proteins = get_food_candidates(self.foods, "protein")
        self.assertTrue(len(proteins) > 5)
        for f in proteins:
            self.assertEqual(f["category"], "protein")

    def test_excludes_given_ids(self) -> None:
        proteins = get_food_candidates(self.foods, "protein", exclude_ids=["chicken_breast"])
        ids = {f["id"] for f in proteins}
        self.assertNotIn("chicken_breast", ids)

    def test_filters_by_dietary_restriction_vegetarian(self) -> None:
        results = get_food_candidates(self.foods, "protein", dietary_restrictions=["vegetarian"])
        for f in results:
            self.assertIn("vegetarian", [t.lower() for t in f.get("tags", [])])

    def test_swap_options_excludes_current(self) -> None:
        opts = get_swap_food_options("chicken_breast", self.foods, limit=8)
        self.assertTrue(len(opts) > 0)
        self.assertNotIn("chicken_breast", {o["id"] for o in opts})


class MealPlanVarietyTests(unittest.TestCase):
    def test_meals_have_variety(self) -> None:
        foods = load_json("foods.json")
        macros = {"calories": 2400, "protein_g": 180, "carbs_g": 240, "fat_g": 80}
        plan = generate_meal_plan(2400, macros, foods)

        protein_ids = [m["items"][0]["id"] for m in plan["meals"]]
        self.assertGreater(len(set(protein_ids)), 1, "Meals should not all use the same protein")


class ExerciseCandidateTests(unittest.TestCase):
    def setUp(self) -> None:
        self.exercises = load_json("exercises.json")

    def test_returns_for_primary_muscle(self) -> None:
        results = get_exercise_candidates(self.exercises, primary_muscle="chest")
        self.assertTrue(any(e["primary_muscle"] == "chest" for e in results))

    def test_excludes_given_ids(self) -> None:
        results = get_exercise_candidates(
            self.exercises,
            primary_muscle="chest",
            exclude_ids=["barbell_bench_press"],
        )
        self.assertNotIn("barbell_bench_press", {e["id"] for e in results})

    def test_preferred_equipment_filter(self) -> None:
        results = get_exercise_candidates(
            self.exercises,
            primary_muscle="chest",
            preferred_equipment="dumbbell",
        )
        if results:
            self.assertTrue(any(e["equipment"] == "dumbbell" for e in results))


class WorkoutDedupTests(unittest.TestCase):
    def setUp(self) -> None:
        self.exercises = load_json("exercises.json")

    def test_no_duplicate_exercises_in_4_day_split(self) -> None:
        plan = generate_workout_plan(4, self.exercises)
        all_ids = [ex["id"] for day in plan["days"] for ex in day["exercises"]]
        self.assertEqual(len(all_ids), len(set(all_ids)), "4-day split should not repeat exercises")

    def test_no_duplicate_exercises_in_5_day_split(self) -> None:
        plan = generate_workout_plan(5, self.exercises)
        all_ids = [ex["id"] for day in plan["days"] for ex in day["exercises"]]
        self.assertEqual(len(all_ids), len(set(all_ids)), "5-day split should not repeat exercises")

    def test_swap_excludes_other_exercises_in_plan(self) -> None:
        plan = generate_workout_plan(4, self.exercises)
        all_ids = [ex["id"] for day in plan["days"] for ex in day["exercises"]]
        target = plan["days"][0]["exercises"][0]
        others = [i for i in all_ids if i != target["id"]]

        result = swap_exercise(
            target["id"],
            self.exercises,
            exclude_ids=others,
        )
        self.assertNotIn(result["id"], others)
        self.assertNotEqual(result["id"], target["id"])


class SwapOptionsTests(unittest.TestCase):
    def test_get_swap_exercise_options_returns_list(self) -> None:
        exercises = load_json("exercises.json")
        opts = get_swap_exercise_options("barbell_bench_press", exercises, limit=8)
        self.assertGreater(len(opts), 0)
        self.assertNotIn("barbell_bench_press", {o["id"] for o in opts})


if __name__ == "__main__":
    unittest.main()
