import { Api } from '../api.js';
import { Store } from '../store.js';
import { toast } from '../toast.js';

const EVIDENCE_COLOR = {
  strong: 'calories',
  moderate: 'carbs',
  emerging: 'fat',
};

function card(item) {
  const evidenceClass = EVIDENCE_COLOR[item.evidence_level] || '';
  return `
    <div class="library-card">
      <div class="name">${item.name}</div>
      <div class="meta">
        <span class="macro-pill ${evidenceClass}">${item.evidence_level} evidence</span>
        ${item.recommended_for.map((g) => `<span class="tag">${g}</span>`).join('')}
      </div>
      <p style="font-size: 0.9rem; margin: 0.25rem 0;">${item.purpose}</p>
      <div style="display: grid; grid-template-columns: auto 1fr; gap: 0.4rem 0.75rem; font-size: 0.82rem;">
        <strong class="muted">Dose</strong><span>${item.dose}</span>
        <strong class="muted">Timing</strong><span>${item.timing}</span>
      </div>
      <p class="muted" style="font-size: 0.78rem; margin: 0.5rem 0 0; font-style: italic;">${item.notes}</p>
    </div>
  `;
}

export async function initSupplements() {
  const grid = document.getElementById('supplementsGrid');
  const label = document.getElementById('supplementsGoalLabel');
  if (!grid) return;

  const goal = (Store.getProfile()?.goal || 'maintain').toLowerCase();
  if (label) label.textContent = `Showing items recommended for: ${goal}`;

  grid.innerHTML = `<div class="empty-state"><div class="empty-icon">…</div><p>Loading supplements</p></div>`;
  try {
    const data = await Api.catalog('supplements');
    const items = (data.supplements || [])
      .filter((s) => Array.isArray(s.recommended_for) && s.recommended_for.includes(goal))
      .sort((a, b) => {
        const order = { strong: 0, moderate: 1, emerging: 2 };
        return (order[a.evidence_level] ?? 9) - (order[b.evidence_level] ?? 9);
      });

    if (items.length === 0) {
      grid.innerHTML = `<div class="empty-state"><h4>No supplements match your goal</h4></div>`;
      return;
    }
    grid.innerHTML = items.map(card).join('');
  } catch (err) {
    grid.innerHTML = `<div class="status-box error">${err.message}</div>`;
    toast(err.message, 'error');
  }
}
