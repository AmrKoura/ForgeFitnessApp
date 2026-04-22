import { Store, todayISO } from '../store.js';
import { Api } from '../api.js';
import { toast } from '../toast.js';
import { openSwapModal } from '../swap_modal.js';

let activeDay = 1;

function exerciseCard(ex, dayLabel) {
  const done = Store.isWorkoutItemDone(todayISO(), dayLabel, ex.id);
  return `
    <div class="mini-card" data-exercise-id="${ex.id}" style="flex-wrap: wrap;">
      <label style="display: flex; align-items: center; gap: 0.7rem; flex: 1; min-width: 0; cursor: pointer;">
        <input type="checkbox" class="ex-check" data-day-label="${dayLabel}" data-exercise-id="${ex.id}" ${done ? 'checked' : ''} style="accent-color: var(--accent); width: 18px; height: 18px;" />
        <span style="display: flex; flex-direction: column; gap: 0.25rem; min-width: 0;">
          <strong style="font-size: 0.95rem; ${done ? 'text-decoration: line-through; color: var(--text-muted);' : ''}">${ex.name}</strong>
          <span style="display: flex; flex-wrap: wrap; gap: 0.3rem;">
            <span class="tag">${ex.primary_muscle}</span>
            <span class="tag">${ex.equipment}</span>
            <span class="macro-pill">${ex.sets} × ${ex.reps}</span>
          </span>
        </span>
      </label>
      <button class="btn-inline ex-swap" data-exercise-id="${ex.id}">Swap</button>
    </div>
  `;
}

function renderDay(dayIdx) {
  const plan = Store.getPlan()?.workout_plan;
  if (!plan) return;
  const day = plan.days[dayIdx - 1];
  if (!day) return;
  activeDay = dayIdx;

  document.querySelectorAll('#workoutDayTabs .day-tab').forEach((btn) => {
    const matches = parseInt(btn.dataset.day, 10) === dayIdx;
    btn.setAttribute('aria-selected', matches ? 'true' : 'false');
  });

  const wrap = document.getElementById('workoutDayContent');
  if (!wrap) return;

  wrap.innerHTML = `
    <div class="card-shell" style="padding: 1.25rem;">
      <div class="section-title">
        <h2 style="font-size: 1.1rem;">Day ${day.day} — ${day.label}</h2>
        <span class="muted" style="font-size: 0.8rem;">Focus: ${day.focus_muscles.join(', ')}</span>
      </div>
      <div style="display: flex; flex-direction: column; gap: 0.6rem;">
        ${day.exercises.map((ex) => exerciseCard(ex, day.label)).join('')}
      </div>
    </div>
  `;
}

function renderDayTabs() {
  const plan = Store.getPlan()?.workout_plan;
  const tabs = document.getElementById('workoutDayTabs');
  if (!plan || !tabs) return;

  tabs.innerHTML = plan.days.map((d, i) => `
    <button class="day-tab" role="tab" aria-selected="${i === 0 ? 'true' : 'false'}" data-day="${d.day}">
      Day ${d.day} · ${d.label}
    </button>
  `).join('');

  const meta = document.getElementById('workoutMeta');
  if (meta) meta.textContent = `${plan.days_per_week} days / week — keyboard ◀ ▶ to switch days`;
}

function bindEvents() {
  const tabs = document.getElementById('workoutDayTabs');
  tabs?.addEventListener('click', (e) => {
    const btn = e.target.closest('.day-tab');
    if (!btn) return;
    renderDay(parseInt(btn.dataset.day, 10));
  });

  const content = document.getElementById('workoutDayContent');
  content?.addEventListener('change', (e) => {
    const cb = e.target.closest('.ex-check');
    if (!cb) return;
    Store.toggleWorkoutItem(todayISO(), cb.dataset.dayLabel, cb.dataset.exerciseId);
    renderDay(activeDay);
  });

  content?.addEventListener('click', async (e) => {
    const btn = e.target.closest('.ex-swap');
    if (!btn) return;
    const plan = Store.getPlan().workout_plan;
    const day = plan.days[activeDay - 1];
    const exercise = day.exercises.find((x) => x.id === btn.dataset.exerciseId);
    if (!exercise) return;

    const profile = Store.getProfile() || {};
    const allOtherIds = plan.days.flatMap((d) => d.exercises.map((x) => x.id))
      .filter((id) => id !== exercise.id);

    await openSwapModal({
      kind: 'exercise',
      currentId: exercise.id,
      currentItem: exercise,
      preferredEquipment: profile.preferred_equipment,
      excludeIds: allOtherIds,
      onPick: async (replacementId) => {
        const res = await Api.swapExercise({
          exercise_id: exercise.id,
          replacement_id: replacementId,
          preferred_equipment: profile.preferred_equipment,
          sets: exercise.sets,
          reps: exercise.reps,
        });
        const ex = res.replacement;
        const idx = day.exercises.findIndex((x) => x.id === exercise.id);
        day.exercises[idx] = ex;
        Store.setPlan({
          meal_plan: Store.getPlan().meal_plan,
          workout_plan: plan,
        });
        toast(`Swapped to ${ex.name}`, 'success');
        renderDay(activeDay);
      },
    });
  });

  // arrow key day navigation
  if (!window.__workoutKeyBound) {
    window.__workoutKeyBound = true;
    window.addEventListener('keydown', (e) => {
      if (e.target.matches('input, select, textarea')) return;
      const panel = document.querySelector('.tab-panel[data-panel="workout"]');
      if (!panel || panel.dataset.active !== 'true') return;
      const plan = Store.getPlan()?.workout_plan;
      if (!plan) return;
      if (e.key === 'ArrowRight') renderDay(Math.min(plan.days.length, activeDay + 1));
      if (e.key === 'ArrowLeft') renderDay(Math.max(1, activeDay - 1));
    });
  }
}

export function initWorkout() {
  renderDayTabs();
  renderDay(1);
  bindEvents();
}
