import { Store, todayISO } from '../store.js';
import { Api } from '../api.js';
import { toast } from '../toast.js';
import { openSwapModal } from '../swap_modal.js';

function itemRow(item, mealName) {
  const done = Store.isMealItemDone(todayISO(), mealName, item.id);
  return `
    <div class="mini-card" data-meal="${mealName}" data-item-id="${item.id}" style="flex-wrap: wrap;">
      <label style="display: flex; align-items: center; gap: 0.7rem; flex: 1; min-width: 0; cursor: pointer;">
        <input type="checkbox" class="meal-check" data-meal="${mealName}" data-item-id="${item.id}" ${done ? 'checked' : ''} style="accent-color: var(--accent); width: 18px; height: 18px;" />
        <span style="display: flex; flex-direction: column; gap: 0.25rem; min-width: 0;">
          <strong style="font-size: 0.95rem; ${done ? 'text-decoration: line-through; color: var(--text-muted);' : ''}">${item.name}</strong>
          <span style="display: flex; flex-wrap: wrap; gap: 0.3rem;">
            <span class="tag">${item.grams} g</span>
            <span class="macro-pill calories">${Math.round(item.calories)} kcal</span>
            <span class="macro-pill protein">P ${Math.round(item.protein)}g</span>
            <span class="macro-pill carbs">C ${Math.round(item.carbs)}g</span>
            <span class="macro-pill fat">F ${Math.round(item.fat)}g</span>
          </span>
        </span>
      </label>
      <button class="btn-inline meal-swap" data-meal="${mealName}" data-item-id="${item.id}">Swap</button>
    </div>
  `;
}

function mealCard(meal) {
  return `
    <div class="card-shell" style="padding: 1.1rem 1.2rem;">
      <div class="section-title">
        <h2 style="font-size: 1rem;">${meal.name}</h2>
        <span class="muted" style="font-size: 0.8rem;">
          ${Math.round(meal.totals.calories)} kcal ·
          P ${Math.round(meal.totals.protein)} ·
          C ${Math.round(meal.totals.carbs)} ·
          F ${Math.round(meal.totals.fat)}
        </span>
      </div>
      <div style="display: flex; flex-direction: column; gap: 0.55rem;">
        ${meal.items.map((item) => itemRow(item, meal.name)).join('')}
      </div>
    </div>
  `;
}

function render() {
  const plan = Store.getPlan()?.meal_plan;
  const wrap = document.getElementById('foodPlanContent');
  const meta = document.getElementById('foodPlanMeta');
  if (!wrap || !plan) return;

  if (meta) {
    meta.innerHTML = `
      <span class="macro-pill calories">${Math.round(plan.totals.calories)} kcal</span>
      <span class="macro-pill protein">P ${Math.round(plan.totals.protein)}g</span>
      <span class="macro-pill carbs">C ${Math.round(plan.totals.carbs)}g</span>
      <span class="macro-pill fat">F ${Math.round(plan.totals.fat)}g</span>
      ${plan.is_refeed ? '<span class="streak-badge">Refeed</span>' : ''}
    `;
  }

  wrap.innerHTML = `
    <div style="display: grid; gap: 1rem; grid-template-columns: 1fr;">
      ${plan.meals.map(mealCard).join('')}
    </div>
  `;
}

function bindEvents() {
  const wrap = document.getElementById('foodPlanContent');
  if (!wrap || wrap.dataset.bound) return;
  wrap.dataset.bound = 'true';

  wrap.addEventListener('change', (e) => {
    const cb = e.target.closest('.meal-check');
    if (!cb) return;
    Store.toggleMealItem(todayISO(), cb.dataset.meal, cb.dataset.itemId);
    render();
  });

  wrap.addEventListener('click', async (e) => {
    const btn = e.target.closest('.meal-swap');
    if (!btn) return;
    const plan = Store.getPlan().meal_plan;
    const meal = plan.meals.find((m) => m.name === btn.dataset.meal);
    const item = meal.items.find((i) => i.id === btn.dataset.itemId);
    if (!item) return;

    const profile = Store.getProfile() || {};
    const restrictions = (profile.dietary_restrictions || '').split(',').map((s) => s.trim()).filter(Boolean);

    let targetMacro = 'protein';
    if (item.category === 'carb') targetMacro = 'carbs';
    else if (item.category === 'fat') targetMacro = 'fat';

    await openSwapModal({
      kind: 'food',
      currentId: item.id,
      currentItem: item,
      dietaryRestrictions: restrictions,
      onPick: async (replacementId) => {
        const macroValue = item[targetMacro];
        const res = await Api.swapFood({
          food_id: item.id,
          replacement_id: replacementId,
          target_macro: targetMacro,
          target_macro_value: macroValue,
          dietary_restrictions: restrictions,
        });
        const replacement = res.replacement;
        const idx = meal.items.findIndex((i) => i.id === item.id);
        meal.items[idx] = {
          id: replacement.id,
          name: replacement.name,
          category: replacement.category,
          grams: replacement.grams,
          calories: replacement.calories,
          protein: replacement.protein,
          carbs: replacement.carbs,
          fat: replacement.fat,
        };
        meal.totals = {
          calories: meal.items.reduce((s, x) => s + x.calories, 0),
          protein: meal.items.reduce((s, x) => s + x.protein, 0),
          carbs: meal.items.reduce((s, x) => s + x.carbs, 0),
          fat: meal.items.reduce((s, x) => s + x.fat, 0),
        };
        plan.totals = {
          calories: plan.meals.reduce((s, m) => s + m.totals.calories, 0),
          protein: plan.meals.reduce((s, m) => s + m.totals.protein, 0),
          carbs: plan.meals.reduce((s, m) => s + m.totals.carbs, 0),
          fat: plan.meals.reduce((s, m) => s + m.totals.fat, 0),
        };
        Store.setPlan({
          meal_plan: plan,
          workout_plan: Store.getPlan().workout_plan,
        });
        toast(`Swapped to ${replacement.name}`, 'success');
        render();
      },
    });
  });
}

export function initFoodPlan() {
  render();
  bindEvents();
}
