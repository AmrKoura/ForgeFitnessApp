# FitForge Starter Scaffold

FitForge is a Flask-based personal fitness app starter that accepts InBody-style profile inputs, calculates core metrics, generates starter meal/workout plans, and supports food/exercise swap endpoints.

## Included Starter Scope

- Flask app shell with routes:
  - `GET /`
  - `GET /dashboard`
  - `POST /calculate`
  - `POST /generate-plan`
  - `POST /swap-food`
  - `POST /swap-exercise`
- Core calculation helpers (BMI, BMR, TDEE, calories, macros)
- Starter meal/workout generation placeholders
- Local JSON data stores for foods and exercises
- Mobile-first templates with a multi-step form and live API output panel
- Swap button wiring in frontend JavaScript
- Unit and route smoke tests

## Project Structure

```text
ForgeFitnessApp/
├── app.py
├── calculator.py
├── meal_planner.py
├── workout_planner.py
├── requirements.txt
├── README.md
├── data/
│   ├── foods.json
│   └── exercises.json
├── static/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── app.js
│   └── images/
├── templates/
│   ├── index.html
│   ├── dashboard.html
│   └── components/
│       ├── meal_card.html
│       └── exercise_card.html
└── tests/
    ├── test_calculator.py
    └── test_routes.py
```

## Quick Start (Windows PowerShell)

```powershell
# from the project root
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5000` in your browser.

## Run Tests

```powershell
python -m unittest discover -s tests -v
```

## One-Click Start (No venv)

Double-click `run_fitforge.bat` in the project root.

It will:

- install/update required packages using your normal Python install
- start the app at `http://127.0.0.1:5000`

You can stop the server with `Ctrl + C` in the terminal window.

## Notes

- Current data files are placeholder seeds so the app is testable now.
- Generation and swap logic are intentionally simple starter implementations and are ready for iterative refinement.
