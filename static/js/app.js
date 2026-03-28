const form = document.getElementById("userProfileForm");
const statusBox = document.getElementById("statusBox");
const metricsPanel = document.getElementById("metricsPanel");
const mealPlanPanel = document.getElementById("mealPlanPanel");
const workoutPlanPanel = document.getElementById("workoutPlanPanel");

const stepPanels = Array.from(document.querySelectorAll(".step-panel"));
const stepLabel = document.getElementById("stepLabel");
const prevStepBtn = document.getElementById("prevStepBtn");
const nextStepBtn = document.getElementById("nextStepBtn");
const generateBtn = document.getElementById("generateBtn");

let currentStep = 0;

function updateStepView() {
  stepPanels.forEach((panel, index) => {
    panel.classList.toggle("hidden", index !== currentStep);
  });

  stepLabel.textContent = `Step ${currentStep + 1} of ${stepPanels.length}`;
  prevStepBtn.classList.toggle("hidden", currentStep === 0);
  nextStepBtn.classList.toggle("hidden", currentStep === stepPanels.length - 1);
  generateBtn.classList.toggle("hidden", currentStep !== stepPanels.length - 1);
}

function showStatus(message, type = "success") {
  statusBox.classList.remove("hidden", "error", "success");
  statusBox.classList.add(type);
  statusBox.textContent = message;
}

function toNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const numericValue = Number(value);
  return Number.isNaN(numericValue) ? null : numericValue;
}

function getPayload() {
  const formData = new FormData(form);

  return {
    weight_kg: toNumber(formData.get("weight_kg")),
    body_fat_percent: toNumber(formData.get("body_fat_percent")),
    skeletal_muscle_mass_kg: toNumber(formData.get("skeletal_muscle_mass_kg")),
    height_cm: toNumber(formData.get("height_cm")),
    age: toNumber(formData.get("age")),
    gender: String(formData.get("gender") || "male"),
    goal: String(formData.get("goal") || "maintain"),
    activity_level: String(formData.get("activity_level") || "moderately active"),
    workout_days_per_week: toNumber(formData.get("workout_days_per_week")) || 4,
    dietary_restrictions: String(formData.get("dietary_restrictions") || ""),
    preferred_equipment: String(formData.get("preferred_equipment") || ""),
    is_refeed: Boolean(formData.get("is_refeed")),
  };
}

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || `Request to ${url} failed`);
  }

  return body;
}

function renderMetrics(metrics) {
  metricsPanel.innerHTML = "";
  const entries = [
    ["BMI", metrics.bmi],
    ["BMR", metrics.bmr],
    ["TDEE", metrics.tdee],
    ["Target Calories", metrics.target_calories],
    ["Protein (g)", metrics.macros.protein_g],
    ["Carbs (g)", metrics.macros.carbs_g],
    ["Fat (g)", metrics.macros.fat_g],
  ];

  entries.forEach(([label, value]) => {
    const row = document.createElement("p");
    row.innerHTML = `<span class="text-slate-400">${label}:</span> <strong>${value}</strong>`;
    metricsPanel.appendChild(row);
  });
}

function renderMealItem(item) {
  return `
    <article class="mini-card meal-item" data-food-id="${item.id}">
      <div>
        <p class="font-semibold text-sm">${item.name}</p>
        <p class="text-xs text-slate-400">${item.grams} g</p>
      </div>
      <div class="flex items-center gap-2">
        <span class="macro-pill">P ${item.protein}</span>
        <span class="macro-pill">C ${item.carbs}</span>
        <span class="macro-pill">F ${item.fat}</span>
        <button type="button" class="swap-food-btn btn-inline" data-food-id="${item.id}" data-target-macro="protein" data-target-macro-value="${item.protein}">
          Swap
        </button>
      </div>
    </article>
  `;
}

function renderExerciseItem(exercise) {
  return `
    <article class="mini-card exercise-item" data-exercise-id="${exercise.id}">
      <div>
        <p class="font-semibold text-sm">${exercise.name}</p>
        <p class="text-xs text-slate-400">${exercise.primary_muscle} | ${exercise.equipment}</p>
      </div>
      <div class="flex items-center gap-2">
        <span class="macro-pill">${exercise.sets} x ${exercise.reps}</span>
        <button type="button" class="swap-exercise-btn btn-inline" data-exercise-id="${exercise.id}" data-sets="${exercise.sets}" data-reps="${exercise.reps}">
          Swap
        </button>
      </div>
    </article>
  `;
}

function renderMealPlan(mealPlan) {
  mealPlanPanel.innerHTML = "";

  mealPlan.meals.forEach((meal) => {
    const wrapper = document.createElement("section");
    wrapper.className = "space-y-2";
    wrapper.innerHTML = `
      <h4 class="font-semibold">${meal.name}</h4>
      <div class="space-y-2">${meal.items.map((item) => renderMealItem(item)).join("")}</div>
    `;
    mealPlanPanel.appendChild(wrapper);
  });
}

function renderWorkoutPlan(workoutPlan) {
  workoutPlanPanel.innerHTML = "";

  workoutPlan.days.forEach((day) => {
    const wrapper = document.createElement("section");
    wrapper.className = "space-y-2";
    wrapper.innerHTML = `
      <h4 class="font-semibold">Day ${day.day}: ${day.label}</h4>
      <div class="space-y-2">${day.exercises.map((exercise) => renderExerciseItem(exercise)).join("")}</div>
    `;
    workoutPlanPanel.appendChild(wrapper);
  });
}

async function onSubmit(event) {
  event.preventDefault();

  const payload = getPayload();
  showStatus("Generating your starter plan...", "success");

  try {
    const [calculateData, planData] = await Promise.all([
      postJson("/calculate", payload),
      postJson("/generate-plan", payload),
    ]);

    renderMetrics(calculateData.metrics);
    renderMealPlan(planData.meal_plan);
    renderWorkoutPlan(planData.workout_plan);
    showStatus("Starter plan generated. Use Swap to test replacement endpoints.", "success");
  } catch (error) {
    showStatus(error.message || "Something went wrong while generating the plan.", "error");
  }
}

async function swapFood(button) {
  const restrictions = String(new FormData(form).get("dietary_restrictions") || "");
  const payload = {
    food_id: button.dataset.foodId,
    target_macro: button.dataset.targetMacro || "protein",
    target_macro_value: toNumber(button.dataset.targetMacroValue),
    dietary_restrictions: restrictions,
  };

  const data = await postJson("/swap-food", payload);
  const card = button.closest(".meal-item");
  if (!card) {
    return;
  }

  card.outerHTML = renderMealItem(data.replacement);
}

async function swapExercise(button) {
  const preferredEquipment = String(new FormData(form).get("preferred_equipment") || "");
  const payload = {
    exercise_id: button.dataset.exerciseId,
    preferred_equipment: preferredEquipment,
    sets: toNumber(button.dataset.sets),
    reps: button.dataset.reps || undefined,
  };

  const data = await postJson("/swap-exercise", payload);
  const card = button.closest(".exercise-item");
  if (!card) {
    return;
  }

  card.outerHTML = renderExerciseItem(data.replacement);
}

mealPlanPanel.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLButtonElement) || !target.classList.contains("swap-food-btn")) {
    return;
  }

  try {
    await swapFood(target);
    showStatus("Food swapped successfully.", "success");
  } catch (error) {
    showStatus(error.message || "Food swap failed.", "error");
  }
});

workoutPlanPanel.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLButtonElement) || !target.classList.contains("swap-exercise-btn")) {
    return;
  }

  try {
    await swapExercise(target);
    showStatus("Exercise swapped successfully.", "success");
  } catch (error) {
    showStatus(error.message || "Exercise swap failed.", "error");
  }
});

prevStepBtn.addEventListener("click", () => {
  currentStep = Math.max(0, currentStep - 1);
  updateStepView();
});

nextStepBtn.addEventListener("click", () => {
  currentStep = Math.min(stepPanels.length - 1, currentStep + 1);
  updateStepView();
});

form.addEventListener("submit", onSubmit);
updateStepView();
