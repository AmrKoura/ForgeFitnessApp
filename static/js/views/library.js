import { Api } from '../api.js';
import { toast } from '../toast.js';

let activeKind = 'foods';
let searchQuery = '';
let currentFilter = '';

const FOOD_CATEGORIES = ['protein', 'carb', 'fat', 'veggie'];
const MUSCLES = [
  'chest', 'back', 'shoulders', 'rear_delts', 'triceps', 'biceps',
  'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'obliques', 'traps', 'forearms',
];

function foodCard(food) {
  const p = food.per_100g;
  return `
    <div class="library-card">
      <div class="name">${food.name}</div>
      <div class="meta">
        <span class="tag">${food.category}</span>
        ${(food.tags || []).slice(0, 4).map((t) => `<span class="tag">${t}</span>`).join('')}
      </div>
      <div style="display: flex; gap: 0.3rem; flex-wrap: wrap;">
        <span class="macro-pill calories">${p.calories} kcal</span>
        <span class="macro-pill protein">P ${p.protein}g</span>
        <span class="macro-pill carbs">C ${p.carbs}g</span>
        <span class="macro-pill fat">F ${p.fat}g</span>
      </div>
      <span class="muted" style="font-size: 0.78rem;">per 100g · serving ${food.common_serving_g}g</span>
    </div>
  `;
}

function exerciseCard(ex) {
  return `
    <div class="library-card">
      <div class="name">${ex.name}</div>
      <div class="meta">
        <span class="tag">${ex.primary_muscle}</span>
        <span class="tag">${ex.equipment}</span>
        <span class="tag">${ex.movement_type}</span>
        <span class="tag">${ex.difficulty}</span>
      </div>
      ${ex.secondary_muscles?.length ? `<span class="muted" style="font-size: 0.78rem;">Also: ${ex.secondary_muscles.join(', ')}</span>` : ''}
    </div>
  `;
}

function renderFilters() {
  const wrap = document.getElementById('libraryFilters');
  if (!wrap) return;

  if (activeKind === 'foods') {
    wrap.innerHTML = `
      <input class="field-input" type="search" id="libSearch" placeholder="Search foods…" value="${searchQuery}" style="max-width: 260px;" />
      <select class="field-select" id="libFilter" style="max-width: 180px;">
        <option value="">All categories</option>
        ${FOOD_CATEGORIES.map((c) => `<option value="${c}" ${currentFilter === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
    `;
  } else {
    wrap.innerHTML = `
      <input class="field-input" type="search" id="libSearch" placeholder="Search exercises…" value="${searchQuery}" style="max-width: 260px;" />
      <select class="field-select" id="libFilter" style="max-width: 180px;">
        <option value="">All muscles</option>
        ${MUSCLES.map((m) => `<option value="${m}" ${currentFilter === m ? 'selected' : ''}>${m}</option>`).join('')}
      </select>
    `;
  }

  document.getElementById('libSearch')?.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    fetchAndRender();
  });
  document.getElementById('libFilter')?.addEventListener('change', (e) => {
    currentFilter = e.target.value;
    fetchAndRender();
  });
}

async function fetchAndRender() {
  const grid = document.getElementById('libraryGrid');
  if (!grid) return;
  grid.innerHTML = `<div class="empty-state"><div class="empty-icon">…</div><p>Loading</p></div>`;
  try {
    if (activeKind === 'foods') {
      const params = {};
      if (searchQuery) params.q = searchQuery;
      if (currentFilter) params.category = currentFilter;
      const data = await Api.libraryFoods(params);
      const items = data.foods || [];
      grid.innerHTML = items.length
        ? items.map(foodCard).join('')
        : `<div class="empty-state"><h4>No foods match</h4></div>`;
    } else {
      const params = {};
      if (searchQuery) params.q = searchQuery;
      if (currentFilter) params.muscle = currentFilter;
      const data = await Api.libraryExercises(params);
      const items = data.exercises || [];
      grid.innerHTML = items.length
        ? items.map(exerciseCard).join('')
        : `<div class="empty-state"><h4>No exercises match</h4></div>`;
    }
  } catch (err) {
    grid.innerHTML = `<div class="status-box error">${err.message}</div>`;
    toast(err.message, 'error');
  }
}

function bindKindTabs() {
  const wrap = document.querySelector('[data-panel="library"] .day-tabs');
  if (!wrap || wrap.dataset.bound) return;
  wrap.dataset.bound = 'true';

  wrap.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-library-tab]');
    if (!btn) return;
    activeKind = btn.dataset.libraryTab;
    searchQuery = '';
    currentFilter = '';
    wrap.querySelectorAll('[data-library-tab]').forEach((b) => {
      b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
    });
    renderFilters();
    fetchAndRender();
  });
}

export function initLibrary() {
  bindKindTabs();
  renderFilters();
  fetchAndRender();
}
