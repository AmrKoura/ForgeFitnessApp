# FitForge — Personal Fitness App Project Plan

---

## 1. Project Overview

A personal fitness web app where you input your InBody scan data, set goals, and receive a tailored **meal plan** and **workout plan** — both with a **smart toggle/swap feature** that lets you substitute foods or exercises on the fly while keeping macros and muscle targeting consistent.

---

## 2. Core Features

### 2.1 InBody Data Input
- Weight (kg)
- Body fat percentage (%)
- Skeletal muscle mass (kg)
- Height (cm)
- Age
- Gender

### 2.2 Goal & Preference Settings
- **Goal**: Cut (fat loss) / Maintain / Bulk (muscle gain)
- **Activity level**: Sedentary / Lightly active / Moderately active / Very active / Athlete
- **Workout days per week**: 3 / 4 / 5 / 6
- **Dietary restrictions** (optional): Vegetarian, No dairy, No pork, etc.

### 2.3 Calculated Outputs
- **BMI** = weight (kg) / height (m)²
- **BMR** (Mifflin-St Jeor):
  - Male: `10 × weight(kg) + 6.25 × height(cm) − 5 × age + 5`
  - Female: `10 × weight(kg) + 6.25 × height(cm) − 5 × age − 161`
- **TDEE** = BMR × Activity Multiplier
  - Sedentary: ×1.2 | Lightly active: ×1.375 | Moderate: ×1.55 | Very active: ×1.725 | Athlete: ×1.9
- **Target calories**:
  - Cut: TDEE − 500
  - Maintain: TDEE
  - Bulk: TDEE + 300–500
- **Macro split** (adjustable defaults — rationale below):

  | Goal     | Protein | Carbs | Fat  | Why                                                                 |
  |----------|---------|-------|------|---------------------------------------------------------------------|
  | **Cut**  | 40%     | 30%   | 30%  | High protein preserves muscle in a deficit; carbs are lowered first |
  | **Maintain** | 30% | 40%   | 30%  | Balanced — enough protein for recovery, carbs for energy            |
  | **Bulk** | 25%     | 50%   | 25%  | Carb-dominant fuels intense training + glycogen; protein still adequate at surplus calories |

  > **Note**: At a bulk of 3000 cal, 25% protein = 187g — still plenty. The extra carbs drive performance and insulin-mediated muscle growth. During a cut at 2000 cal, 40% protein = 200g — high enough to be muscle-sparing even in a deficit.

### 2.4 Refeed Day Protocol (Cut Phase Only)
- **When**: Every 14 days during a cut (auto-scheduled by the app)
- **What changes on a refeed day**:
  - Calories go up to **maintenance (TDEE)** — effectively removing the 500 cal deficit for one day
  - The extra calories come **almost entirely from carbs** (not fat or protein)
  - Refeed macro split: 25% protein / 55% carbs / 20% fat
- **Why**: Resets leptin (hunger hormone), replenishes glycogen, prevents metabolic adaptation, and gives you a mental break
- **In the UI**:
  - Dashboard shows a banner/badge on refeed days: "🔄 Refeed Day — Eat at maintenance"
  - Meal plan auto-adjusts to the higher calorie target with extra carb portions
  - The app tracks which week you're in and counts down to the next refeed
- **Implementation**: The `meal_planner.py` accepts a `is_refeed=True` flag that overrides the calorie target to TDEE and swaps to the refeed macro split

### 2.5 Meal Plan Generator
- Generates daily meals (breakfast, lunch, dinner, 1-2 snacks) that hit the macro targets
- Each food item shows: name, grams, calories, protein, carbs, fat
- On refeed days, automatically generates a higher-calorie carb-heavy plan

### 2.5 Workout Plan Generator
- Generates a weekly split based on chosen days:
  - **3 days**: Push / Pull / Legs
  - **4 days**: Upper / Lower / Upper / Lower
  - **5 days**: Chest / Back / Shoulders / Legs / Arms
  - **6 days**: Push / Pull / Legs / Push / Pull / Legs
- Each day lists 5-7 exercises with sets × reps

### 2.6 Smart Toggle (Swap Feature) ⭐
This is the killer feature. Two types:

#### Food Toggle
- Every food item has a swap button (🔄)
- Pressing it **replaces that food with another from the same macro category**
- Categories: `protein` | `carb` | `fat` | `veggie`
- The replacement is auto-adjusted in grams to match the original item's macro contribution
- Example: 300g chicken breast (93g protein) → swaps to ~380g tilapia (93g protein)

#### Exercise Toggle
- Every exercise has a swap button (🔄)
- Pressing it **replaces that exercise with another targeting the same primary muscle group**
- Tags used for matching: `primary_muscle`, `equipment`, `movement_type`
- Example: Barbell bench press → swaps to dumbbell chest press (same chest/push)

---

## 3. Data Sources & Structure

### 3.1 Food Database

**Source**: Build a curated local JSON file. Seed it with data from:
- **USDA FoodData Central** (free API: https://fdc.nal.usda.gov/api-guide.html) — use for accurate per-100g macro data
- You only need ~80-120 common foods to start. Expand later.

**Structure** — each food entry:
```json
{
  "id": "chicken_breast",
  "name": "Chicken Breast (cooked)",
  "category": "protein",
  "per_100g": {
    "calories": 165,
    "protein": 31,
    "carbs": 0,
    "fat": 3.6
  },
  "tags": ["poultry", "lean", "halal-friendly"],
  "common_serving_g": 150
}
```

**Categories** (this is what makes the toggle work):

| Category   | Examples                                            |
|------------|-----------------------------------------------------|
| `protein`  | Chicken, beef, fish, eggs, tofu, lentils, whey      |
| `carb`     | Rice, oats, potato, bread, pasta, sweet potato       |
| `fat`      | Avocado, nuts, olive oil, peanut butter, cheese      |
| `veggie`   | Broccoli, spinach, peppers, tomato, cucumber         |

### 3.2 Exercise Database

**Source**: Build a curated local JSON file. Reference:
- **wger API** (free: https://wger.de/en/software/api) for exercise names and muscles
- **ExerciseDB API** (via RapidAPI) for images/GIFs if desired
- Or just curate 100-150 exercises manually — you know your gym

**Structure** — each exercise entry:
```json
{
  "id": "barbell_bench_press",
  "name": "Barbell Bench Press",
  "primary_muscle": "chest",
  "secondary_muscles": ["triceps", "front_delts"],
  "equipment": "barbell",
  "movement_type": "compound",
  "category": "push",
  "difficulty": "intermediate"
}
```

**Muscle groups for toggle matching**:
`chest` | `back` | `shoulders` | `biceps` | `triceps` | `quads` | `hamstrings` | `glutes` | `calves` | `abs`

**Toggle logic**: When swapping, match on `primary_muscle` first. Optionally filter by `equipment` if the user wants (e.g., "no barbell" mode).

---

## 4. Tech Stack

### Recommended: Python + Web Frontend

| Layer        | Technology                  | Why                                                      |
|--------------|-----------------------------|----------------------------------------------------------|
| **Backend**  | Python + Flask              | Simple, fast to build, great for calculations            |
| **Frontend** | HTML + CSS + JavaScript     | Full control, mobile-responsive, interactive             |
| **Styling**  | Tailwind CSS (via CDN)      | Clean, mobile-first, utility classes = fast styling      |
| **Data**     | JSON files (local)          | No database needed for personal use; easy to edit        |
| **IDE**      | VS Code                     | Your choice — works perfectly for this stack             |

### Why NOT a native app?
- Native (Java/Kotlin for Android, Swift for iOS) is overkill for a personal tool
- A Flask web app runs on your phone's browser and looks just as good
- You can later make it a **PWA** (Progressive Web App) to add it to your home screen like a real app
- 10× faster to develop and iterate

### Can Python do a cool frontend?
**Yes.** Python handles the backend logic (calculations, plan generation, toggle logic). Your frontend is pure HTML/CSS/JS served by Flask. The JS sends requests to Python endpoints. You get full creative control over the UI.

---

## 5. Project Structure

```
fitforge/
├── app.py                     # Flask app — routes and API endpoints
├── calculator.py              # BMR, TDEE, macro calculations
├── meal_planner.py            # Meal plan generation + swap logic
├── workout_planner.py         # Workout plan generation + swap logic
├── data/
│   ├── foods.json             # Curated food database
│   └── exercises.json         # Curated exercise database
├── static/
│   ├── css/
│   │   └── style.css          # Custom styles (on top of Tailwind)
│   ├── js/
│   │   └── app.js             # Frontend interactivity (toggle, forms)
│   └── images/                # Icons, logos, etc.
├── templates/
│   ├── index.html             # Landing / input form page
│   ├── dashboard.html         # Results: meal plan + workout plan
│   └── components/
│       ├── meal_card.html     # Reusable meal item with toggle button
│       └── exercise_card.html # Reusable exercise item with toggle button
├── requirements.txt           # Flask, etc.
└── README.md                  # This document
```

---

## 6. API Endpoints (Flask Routes)

| Method | Route                  | Purpose                                           |
|--------|------------------------|---------------------------------------------------|
| GET    | `/`                    | Serve input form                                  |
| POST   | `/calculate`           | Receive InBody data → return BMI, TDEE, macros    |
| POST   | `/generate-plan`       | Generate full meal + workout plan                 |
| POST   | `/swap-food`           | Swap a food item (send food_id + category → get replacement) |
| POST   | `/swap-exercise`       | Swap an exercise (send exercise_id + muscle → get replacement) |

---

## 7. Toggle/Swap Logic (Detailed)

### Food Swap Algorithm
```
Input: current_food_id, target_macro_value (e.g., 93g protein)
1. Look up current food's category (e.g., "protein")
2. Filter all foods in the same category, excluding the current one
3. Pick one randomly (or rotate through options)
4. Calculate grams needed:
   new_grams = (target_macro_value / new_food.per_100g[macro]) × 100
5. Return new food with adjusted grams + full macro breakdown
```

### Exercise Swap Algorithm
```
Input: current_exercise_id
1. Look up current exercise's primary_muscle (e.g., "chest")
2. Filter all exercises with the same primary_muscle, excluding current
3. (Optional) Filter by available equipment
4. Pick one randomly or rotate
5. Return new exercise with same sets × reps
```

---

## 8. UI/UX Design Notes

### Mobile-First
- Design for 375px width first, then scale up
- Large tap targets for toggle buttons (min 44×44px)
- Swipe-friendly card layouts
- Sticky navigation at bottom (like a native app)

### Color Palette Suggestion
- Dark background (#0f0f0f) with vibrant accent (electric green #00ff87 or orange #ff6b35)
- High contrast for readability during workouts
- Alternatively: clean white with bold typography

### Key UI Components
- **Input Form**: Clean multi-step form (step 1: body data, step 2: goals, step 3: preferences)
- **Dashboard**: Two tabs — "Meals" and "Workouts"
- **Meal Card**: Food name, grams, macro pills (P/C/F), swap button
- **Exercise Card**: Exercise name, sets×reps, muscle tag, swap button
- **Swap Animation**: Smooth card flip or slide when toggling

---

## 9. Development Phases

### Phase 1 — Foundation (Days 1-3)
- [ ] Set up project structure in VS Code
- [ ] Build `foods.json` with 30-40 common foods across all categories
- [ ] Build `exercises.json` with 80-100 exercises across all muscle groups
- [ ] Implement `calculator.py` (BMR, TDEE, macros)
- [ ] Write unit tests for calculations

### Phase 2 — Plan Generation (Days 4-6)
- [ ] Implement `meal_planner.py` — distribute macros across meals
- [ ] Implement `workout_planner.py` — generate splits for 3/4/5/6 days
- [ ] Implement swap logic for both meals and exercises
- [ ] Set up Flask app with all API routes

### Phase 3 — Frontend (Days 7-10)
- [ ] Build input form (multi-step, mobile responsive)
- [ ] Build dashboard with meal plan and workout plan views
- [ ] Implement toggle buttons with JS fetch calls to swap endpoints
- [ ] Add swap animations
- [ ] Style everything with Tailwind + custom CSS

### Phase 4 — Polish (Days 11-14)
- [ ] Add loading states and error handling
- [ ] Add "regenerate entire plan" button
- [ ] Add ability to save/export plan as PDF (optional)
- [ ] Test on phone browser extensively
- [ ] Optional: convert to PWA (add manifest.json + service worker)

---

## 10. Formulas Quick Reference

```
BMI = weight(kg) / height(m)²

BMR (Male)   = 10 × weight + 6.25 × height − 5 × age + 5
BMR (Female) = 10 × weight + 6.25 × height − 5 × age − 161

TDEE = BMR × Activity Multiplier

Target Calories:
  Cut      = TDEE − 500
  Maintain = TDEE
  Bulk     = TDEE + 350

Refeed Day (Cut only, every 14 days):
  Calories = TDEE (maintenance)
  Macro split = 25P / 55C / 20F

Macro splits by goal:
  Cut:      40P / 30C / 30F
  Maintain: 30P / 40C / 30F
  Bulk:     25P / 50C / 25F

Macro grams:
  Protein (g) = (target_cal × protein%) / 4
  Carbs (g)   = (target_cal × carb%) / 4
  Fat (g)     = (target_cal × fat%) / 9
```

---

## 11. Future Enhancements (After V1)
- Progress tracking (log weight/body fat over time with charts)
- Workout timer / rest timer
- Grocery list generator from meal plan
- Recipe suggestions for each meal
- Dark mode / light mode toggle
- Sync with fitness trackers or Apple Health
- Add a "favorites" system so swaps prioritize foods/exercises you like

---

## 12. Getting Started — Quick Commands

```bash
# Create project
mkdir fitforge && cd fitforge

# Set up virtual environment
python -m venv venv
source venv/bin/activate        # Mac/Linux
# venv\Scripts\activate         # Windows

# Install dependencies
pip install flask

# Run the app
python app.py
# → Open http://localhost:5000 on your phone (same WiFi network)
```

---

**Built for one user. Built to work. Let's go.** 💪
