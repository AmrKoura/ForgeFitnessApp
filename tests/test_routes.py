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


if __name__ == "__main__":
    unittest.main()
