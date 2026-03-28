import unittest

from calculator import (
    calculate_bmi,
    calculate_bmr,
    calculate_macros,
    calculate_target_calories,
    calculate_tdee,
    normalize_goal,
)


class CalculatorTests(unittest.TestCase):
    def test_normalize_goal(self) -> None:
        self.assertEqual(normalize_goal("cut"), "cut")
        self.assertEqual(normalize_goal("maintenance"), "maintain")
        self.assertEqual(normalize_goal("muscle gain"), "bulk")

    def test_calculate_bmi(self) -> None:
        bmi = calculate_bmi(weight_kg=80, height_cm=180)
        self.assertAlmostEqual(bmi, 24.69, places=2)

    def test_calculate_bmr_male(self) -> None:
        bmr = calculate_bmr(weight_kg=80, height_cm=180, age=30, gender="male")
        self.assertAlmostEqual(bmr, 1780, places=2)

    def test_calculate_bmr_female(self) -> None:
        bmr = calculate_bmr(weight_kg=80, height_cm=180, age=30, gender="female")
        self.assertAlmostEqual(bmr, 1614, places=2)

    def test_calculate_tdee(self) -> None:
        tdee = calculate_tdee(bmr=1780, activity_level="moderately active")
        self.assertAlmostEqual(tdee, 2759, places=2)

    def test_target_calories_by_goal(self) -> None:
        self.assertAlmostEqual(calculate_target_calories("cut", 2759), 2259, places=2)
        self.assertAlmostEqual(calculate_target_calories("maintain", 2759), 2759, places=2)
        self.assertAlmostEqual(calculate_target_calories("bulk", 2759), 3109, places=2)

    def test_macro_split_cut(self) -> None:
        macros = calculate_macros(target_calories=2259, goal="cut")
        self.assertEqual(macros["split"]["protein"], 40)
        self.assertEqual(macros["split"]["carbs"], 30)
        self.assertEqual(macros["split"]["fat"], 30)
        self.assertAlmostEqual(macros["protein_g"], 225.9, places=2)

    def test_macro_split_refeed_for_cut(self) -> None:
        macros = calculate_macros(target_calories=2759, goal="cut", is_refeed=True)
        self.assertEqual(macros["split"]["protein"], 25)
        self.assertEqual(macros["split"]["carbs"], 55)
        self.assertEqual(macros["split"]["fat"], 20)


if __name__ == "__main__":
    unittest.main()
