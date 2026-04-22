import unittest

from app import create_app


class RouteTests(unittest.TestCase):
    def setUp(self) -> None:
        app = create_app()
        app.config["TESTING"] = True
        self.client = app.test_client()
        self.payload = {
            "weight_kg": 82,
            "body_fat_percent": 19,
            "skeletal_muscle_mass_kg": 35,
            "height_cm": 179,
            "age": 29,
            "gender": "male",
            "goal": "maintain",
            "activity_level": "moderately active",
            "workout_days_per_week": 4,
            "dietary_restrictions": "",
            "preferred_equipment": "",
            "is_refeed": False,
        }

    def test_index_route(self) -> None:
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"FitForge", response.data)

    def test_dashboard_route(self) -> None:
        response = self.client.get("/app")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Overview", response.data)

    def test_calculate_route(self) -> None:
        response = self.client.post("/calculate", json=self.payload)
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn("metrics", data)
        self.assertIn("bmi", data["metrics"])

    def test_generate_plan_route(self) -> None:
        response = self.client.post("/generate-plan", json=self.payload)
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn("metrics", data)
        self.assertIn("meal_plan", data)
        self.assertIn("workout_plan", data)
        self.assertTrue(len(data["meal_plan"]["meals"]) > 0)
        self.assertTrue(len(data["workout_plan"]["days"]) > 0)

    def test_swap_food_route(self) -> None:
        response = self.client.post(
            "/swap-food",
            json={
                "food_id": "chicken_breast",
                "target_macro": "protein",
                "target_macro_value": 30,
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn("replacement", data)
        self.assertNotEqual(data["replacement"]["id"], "chicken_breast")

    def test_swap_food_with_explicit_replacement(self) -> None:
        response = self.client.post(
            "/swap-food",
            json={
                "food_id": "chicken_breast",
                "replacement_id": "salmon_atlantic",
                "target_macro": "protein",
                "target_macro_value": 30,
            },
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["replacement"]["id"], "salmon_atlantic")

    def test_swap_exercise_route(self) -> None:
        response = self.client.post(
            "/swap-exercise",
            json={
                "exercise_id": "barbell_bench_press",
                "sets": 4,
                "reps": "6-8",
            },
        )
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn("replacement", data)
        self.assertNotEqual(data["replacement"]["id"], "barbell_bench_press")

    def test_swap_options_food(self) -> None:
        response = self.client.post(
            "/swap-options",
            json={"kind": "food", "food_id": "chicken_breast", "limit": 5},
        )
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn("options", data)
        self.assertGreater(len(data["options"]), 0)
        self.assertLessEqual(len(data["options"]), 5)

    def test_swap_options_exercise(self) -> None:
        response = self.client.post(
            "/swap-options",
            json={"kind": "exercise", "exercise_id": "barbell_bench_press", "limit": 5},
        )
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn("options", data)
        self.assertGreater(len(data["options"]), 0)

    def test_library_foods(self) -> None:
        response = self.client.get("/library/foods?category=protein")
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn("foods", data)
        for f in data["foods"]:
            self.assertEqual(f["category"], "protein")

    def test_library_exercises_filter_by_muscle(self) -> None:
        response = self.client.get("/library/exercises?muscle=chest")
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn("exercises", data)
        self.assertTrue(any(e["primary_muscle"] == "chest" for e in data["exercises"]))

    def test_catalog_mobility(self) -> None:
        response = self.client.get("/catalog/mobility")
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertIn("mobility", data)
        self.assertGreater(len(data["mobility"]), 0)

    def test_catalog_cardio(self) -> None:
        response = self.client.get("/catalog/cardio")
        self.assertEqual(response.status_code, 200)
        self.assertIn("cardio", response.get_json())

    def test_catalog_supplements(self) -> None:
        response = self.client.get("/catalog/supplements")
        self.assertEqual(response.status_code, 200)
        self.assertIn("supplements", response.get_json())

    def test_catalog_unknown_404(self) -> None:
        response = self.client.get("/catalog/notreal")
        self.assertEqual(response.status_code, 404)


if __name__ == "__main__":
    unittest.main()
