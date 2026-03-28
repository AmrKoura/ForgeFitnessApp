from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

from flask import Flask, jsonify, render_template, request

from calculator import calculate_profile
from meal_planner import generate_meal_plan, swap_food
from workout_planner import generate_workout_plan, swap_exercise

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"


def _load_json_list(file_name: str) -> List[Dict[str, Any]]:
    path = DATA_DIR / file_name
    with path.open("r", encoding="utf-8") as file:
        data = json.load(file)

    if not isinstance(data, list):
        raise ValueError(f"Expected a JSON list in {file_name}.")

    return data


def _request_payload() -> Dict[str, Any]:
    payload = request.get_json(silent=True)
    return payload if isinstance(payload, dict) else {}


def _parse_restrictions(value: Any) -> List[str]:
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    if isinstance(value, str):
        return [part.strip() for part in value.split(",") if part.strip()]
    return []


def create_app() -> Flask:
    app = Flask(__name__)
    app.config["JSON_SORT_KEYS"] = False

    @app.get("/")
    def index() -> str:
        return render_template("index.html")

    @app.get("/dashboard")
    def dashboard() -> str:
        return render_template("dashboard.html", metrics=None, meal_plan=None, workout_plan=None)

    @app.post("/calculate")
    def calculate() -> tuple[Any, int] | Any:
        payload = _request_payload()

        try:
            metrics = calculate_profile(payload)
        except KeyError as error:
            return jsonify({"error": f"Missing required field: {error.args[0]}"}), 400
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

        return jsonify({"metrics": metrics})

    @app.post("/generate-plan")
    def generate_plan() -> tuple[Any, int] | Any:
        payload = _request_payload()

        try:
            metrics = calculate_profile(payload)
            foods = _load_json_list("foods.json")
            exercises = _load_json_list("exercises.json")

            restrictions = _parse_restrictions(payload.get("dietary_restrictions", []))
            workout_days = int(payload.get("workout_days_per_week", 4))
            preferred_equipment = payload.get("preferred_equipment")

            meal_plan = generate_meal_plan(
                calorie_target=float(metrics["target_calories"]),
                macro_targets=metrics["macros"],
                foods=foods,
                dietary_restrictions=restrictions,
                is_refeed=bool(metrics["is_refeed"]),
            )

            workout_plan = generate_workout_plan(
                days_per_week=workout_days,
                exercises=exercises,
                preferred_equipment=str(preferred_equipment) if preferred_equipment else None,
            )
        except KeyError as error:
            return jsonify({"error": f"Missing required field: {error.args[0]}"}), 400
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

        return jsonify(
            {
                "metrics": metrics,
                "meal_plan": meal_plan,
                "workout_plan": workout_plan,
            }
        )

    @app.post("/swap-food")
    def swap_food_route() -> tuple[Any, int] | Any:
        payload = _request_payload()

        try:
            food_id = str(payload["food_id"])
            target_macro = str(payload.get("target_macro", "protein")).strip().lower()
            target_macro_value = payload.get("target_macro_value")

            if target_macro_value is not None:
                target_macro_value = float(target_macro_value)

            restrictions = _parse_restrictions(payload.get("dietary_restrictions", []))
            foods = _load_json_list("foods.json")

            replacement = swap_food(
                current_food_id=food_id,
                foods=foods,
                target_macro=target_macro,
                target_macro_value=target_macro_value,
                dietary_restrictions=restrictions,
            )
        except KeyError as error:
            return jsonify({"error": f"Missing required field: {error.args[0]}"}), 400
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

        return jsonify({"replacement": replacement})

    @app.post("/swap-exercise")
    def swap_exercise_route() -> tuple[Any, int] | Any:
        payload = _request_payload()

        try:
            exercise_id = str(payload["exercise_id"])
            preferred_equipment = payload.get("preferred_equipment")
            sets = int(payload["sets"]) if "sets" in payload and payload["sets"] is not None else None
            reps = str(payload["reps"]) if "reps" in payload and payload["reps"] else None

            exercises = _load_json_list("exercises.json")
            replacement = swap_exercise(
                current_exercise_id=exercise_id,
                exercises=exercises,
                preferred_equipment=str(preferred_equipment) if preferred_equipment else None,
                sets=sets,
                reps=reps,
            )
        except KeyError as error:
            return jsonify({"error": f"Missing required field: {error.args[0]}"}), 400
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

        return jsonify({"replacement": replacement})

    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=True)
