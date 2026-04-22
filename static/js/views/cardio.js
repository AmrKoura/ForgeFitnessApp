import { Api } from '../api.js';
import { toast } from '../toast.js';

let allCardio = [];
let currentFilter = 'all';

function card(item) {
  const totalCal = Math.round(item.calorie_burn_per_min * item.duration_minutes);
  return `
    <div class="library-card">
      <div class="name">${item.name}</div>
      <div class="meta">
        <span class="tag">${item.type}</span>
        <span class="tag">${item.intensity}</span>
        <span class="tag">${item.equipment}</span>
        <span class="macro-pill">${item.duration_minutes} min</span>
        <span class="macro-pill calories">~${totalCal} kcal</span>
      </div>
      <p class="muted" style="font-size: 0.85rem; margin: 0.25rem 0 0;">${item.description}</p>
    </div>
  `;
}

function render() {
  const grid = document.getElementById('cardioGrid');
  if (!grid) return;
  const filtered = currentFilter === 'all' ? allCardio : allCardio.filter((c) => c.type === currentFilter);
  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state"><h4>No cardio in this category</h4></div>`;
    return;
  }
  grid.innerHTML = filtered.map(card).join('');
}

function bindFilters() {
  const wrap = document.getElementById('cardioFilters');
  if (!wrap || wrap.dataset.bound) return;
  wrap.dataset.bound = 'true';

  wrap.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cardio-filter]');
    if (!btn) return;
    currentFilter = btn.dataset.cardioFilter;
    wrap.querySelectorAll('[data-cardio-filter]').forEach((b) => {
      b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
    });
    render();
  });
}

export async function initCardio() {
  const grid = document.getElementById('cardioGrid');
  if (!grid) return;
  grid.innerHTML = `<div class="empty-state"><div class="empty-icon">…</div><p>Loading cardio options</p></div>`;
  try {
    const data = await Api.catalog('cardio');
    allCardio = data.cardio || [];
    bindFilters();
    render();
  } catch (err) {
    grid.innerHTML = `<div class="status-box error">${err.message}</div>`;
    toast(err.message, 'error');
  }
}
