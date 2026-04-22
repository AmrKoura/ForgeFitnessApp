from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List

from flask import Flask, jsonify, render_template, request

from calculator import calculate_profile
from meal_planner import (
    generate_meal_plan,
    get_swap_food_options,
    swap_food,
)
from workout_planner import (
    generate_workout_plan,
    get_swap_exercise_options,
    swap_exercise,
)

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"


@lru_cache(maxsize=None)
def _load_json_list(file_name: str) -> tuple:
    path = DATA_DIR / file_name
    with path.open("r", encoding="utf-8") as file:
        data = json.load(file)

    if not isinstance(data, list):
        raise ValueError(f"Expected a JSON list in {file_name}.")

    return tuple(data)


def _load(file_name: str) -> List[Dict[str, Any]]:
    return list(_load_json_list(file_name))


def _request_payload() -> Dict[str, Any]:
    payload = request.get_json(silent=True)
    return payload if isinstance(payload, dict) else {}


def _parse_restrictions(value: Any) -> List[str]:
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    if isinstance(value, str):
        return [part.strip() for part in value.split(",") if part.strip()]
    return []


def _filter_by_query(items: List[Dict[str, Any]], filters: Dict[str, str]) -> List[Dict[str, Any]]:
    out = items
    for field, value in filters.items():
        if not value:
            continue
        needle = value.strip().lower()
        if not needle:
            continue
        out = [
            item
            for item in out
            if needle in str(item.get(field, "")).lower()
            or needle in [str(t).lower() for t in item.get("tags", [])]
            or needle in [str(t).lower() for t in item.get("secondary_muscles", [])]
        ]
    return out


def create_app() -> Flask:
    app = Flask(__name__)
    app.config["JSON_SORT_KEYS"] = False

    @app.get("/")
    def index() -> str:
        return render_template("index.html")

    @app.get("/app")
    def dashboard_app() -> str:
        return render_template("dashboard.html")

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
            foods = _load("foods.json")
            exercises = _load("exercises.json")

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
            replacement_id = payload.get("replacement_id")

            if target_macro_value is not None:
                target_macro_value = float(target_macro_value)

            restrictions = _parse_restrictions(payload.get("dietary_restrictions", []))
            foods = _load("foods.json")

            replacement = swap_food(
                current_food_id=food_id,
                foods=foods,
                target_macro=target_macro,
                target_macro_value=target_macro_value,
                dietary_restrictions=restrictions,
                replacement_id=str(replacement_id) if replacement_id else None,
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
            replacement_id = payload.get("replacement_id")
            exclude_ids = payload.get("exclude_ids") or []
            sets = int(payload["sets"]) if "sets" in payload and payload["sets"] is not None else None
            reps = str(payload["reps"]) if "reps" in payload and payload["reps"] else None

            exercises = _load("exercises.json")
            replacement = swap_exercise(
                current_exercise_id=exercise_id,
                exercises=exercises,
                preferred_equipment=str(preferred_equipment) if preferred_equipment else None,
                sets=sets,
                reps=reps,
                replacement_id=str(replacement_id) if replacement_id else None,
                exclude_ids=[str(x) for x in exclude_ids] if isinstance(exclude_ids, list) else None,
            )
        except KeyError as error:
            return jsonify({"error": f"Missing required field: {error.args[0]}"}), 400
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

        return jsonify({"replacement": replacement})

    @app.post("/swap-options")
    def swap_options_route() -> tuple[Any, int] | Any:
        payload = _request_payload()

        try:
            kind = str(payload.get("kind", "")).strip().lower()
            limit = int(payload.get("limit", 8))

            if kind == "food":
                food_id = str(payload["food_id"])
                restrictions = _parse_restrictions(payload.get("dietary_restrictions", []))
                foods = _load("foods.json")
                options = get_swap_food_options(
                    current_food_id=food_id,
                    foods=foods,
                    dietary_restrictions=restrictions,
                    limit=limit,
                )
            elif kind == "exercise":
                exercise_id = str(payload["exercise_id"])
                preferred_equipment = payload.get("preferred_equipment")
                exclude_ids = payload.get("exclude_ids") or []
                exercises = _load("exercises.json")
                options = get_swap_exercise_options(
                    current_exercise_id=exercise_id,
                    exercises=exercises,
                    preferred_equipment=str(preferred_equipment) if preferred_equipment else None,
                    exclude_ids=[str(x) for x in exclude_ids] if isinstance(exclude_ids, list) else None,
                    limit=limit,
                )
            else:
                return jsonify({"error": "kind must be 'food' or 'exercise'"}), 400
        except KeyError as error:
            return jsonify({"error": f"Missing required field: {error.args[0]}"}), 400
        except (TypeError, ValueError) as error:
            return jsonify({"error": str(error)}), 400

        return jsonify({"options": options})

    @app.get("/library/foods")
    def library_foods() -> Any:
        foods = _load("foods.json")
        filtered = _filter_by_query(
            foods,
            {
                "category": request.args.get("category", ""),
                "name": request.args.get("q", ""),
            },
        )
        tag = request.args.get("tag", "").strip().lower()
        if tag:
            filtered = [f for f in filtered if tag in [str(t).lower() for t in f.get("tags", [])]]
        return jsonify({"foods": filtered})

    @app.get("/library/exercises")
    def library_exercises() -> Any:
        exercises = _load("exercises.json")
        filtered = _filter_by_query(
            exercises,
            {
                "primary_muscle": request.args.get("muscle", ""),
                "equipment": request.args.get("equipment", ""),
                "movement_type": request.args.get("movement", ""),
                "difficulty": request.args.get("difficulty", ""),
                "name": request.args.get("q", ""),
            },
        )
        return jsonify({"exercises": filtered})

    @app.get("/catalog/<name>")
    def catalog(name: str) -> tuple[Any, int] | Any:
        allowed = {"mobility", "cardio", "supplements"}
        if name not in allowed:
            return jsonify({"error": "unknown catalog"}), 404
        try:
            items = _load(f"{name}.json")
        except FileNotFoundError:
            return jsonify({"error": f"catalog '{name}' not found"}), 404
        return jsonify({name: items})

    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=True)
