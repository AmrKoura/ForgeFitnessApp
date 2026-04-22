import { Api } from '../api.js';
import { toast } from '../toast.js';

const TYPE_LABELS = { static: 'Static stretch', dynamic: 'Dynamic', foam_roll: 'Foam roll' };

function card(item) {
  return `
    <div class="library-card">
      <div class="name">${item.name}</div>
      <div class="meta">
        <span class="tag">${TYPE_LABELS[item.type] || item.type}</span>
        <span class="tag">${item.target_area}</span>
        <span class="macro-pill">${Math.round(item.duration_seconds / 60 * 10) / 10} min</span>
      </div>
      <p class="muted" style="font-size: 0.85rem; margin: 0.25rem 0 0;">${item.description}</p>
    </div>
  `;
}

export async function initMobility() {
  const grid = document.getElementById('mobilityGrid');
  if (!grid) return;
  grid.innerHTML = `<div class="empty-state"><div class="empty-icon">…</div><p>Loading mobility routines</p></div>`;

  try {
    const data = await Api.catalog('mobility');
    const items = data.mobility || [];
    if (items.length === 0) {
      grid.innerHTML = `<div class="empty-state"><h4>No mobility entries</h4></div>`;
      return;
    }
    grid.innerHTML = items.map(card).join('');
  } catch (err) {
    grid.innerHTML = `<div class="status-box error">${err.message}</div>`;
    toast(err.message, 'error');
  }
}
