import { Api } from './api.js';

let activeModal = null;

function close() {
  if (!activeModal) return;
  activeModal.remove();
  activeModal = null;
  document.removeEventListener('keydown', onKey);
}

function onKey(e) {
  if (e.key === 'Escape') close();
}

function macroPills(food) {
  const p = food.per_100g || {};
  return `
    <span class="macro-pill protein" title="Protein per 100g">P ${p.protein}g</span>
    <span class="macro-pill carbs" title="Carbs per 100g">C ${p.carbs}g</span>
    <span class="macro-pill fat" title="Fat per 100g">F ${p.fat}g</span>
    <span class="macro-pill calories" title="Calories per 100g">${p.calories} kcal</span>
  `;
}

function exerciseMeta(ex) {
  return `
    <span class="tag">${ex.primary_muscle}</span>
    <span class="tag">${ex.equipment}</span>
    <span class="tag">${ex.movement_type}</span>
    <span class="tag">${ex.difficulty}</span>
  `;
}

function renderOption(item, kind, currentId) {
  const selected = item.id === currentId ? ' selected' : '';
  const meta = kind === 'food' ? macroPills(item) : exerciseMeta(item);
  return `
    <div class="swap-option${selected}" data-replacement-id="${item.id}">
      <div style="display: flex; flex-direction: column; gap: 0.4rem; min-width: 0; flex: 1;">
        <div style="font-weight: 700; font-size: 0.95rem;">${item.name}</div>
        <div style="display: flex; flex-wrap: wrap; gap: 0.3rem;">${meta}</div>
      </div>
      <button class="btn-inline" data-pick="${item.id}">Use this</button>
    </div>
  `;
}

export async function openSwapModal({ kind, currentId, currentItem, dietaryRestrictions, preferredEquipment, excludeIds, onPick }) {
  close();

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true">
      <div class="modal-header">
        <h3>${kind === 'food' ? 'Swap food' : 'Swap exercise'}</h3>
        <button class="icon-btn" data-close aria-label="Close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="modal-body">
        <p class="muted" style="font-size: 0.85rem; margin: 0 0 0.75rem;">
          Replacing <strong style="color: var(--text-main);">${currentItem?.name || ''}</strong>. Pick a substitute below.
        </p>
        <div id="swapOptionsList">
          <div class="empty-state"><div class="empty-icon">…</div><p>Loading options</p></div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-secondary" data-close>Cancel</button>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  activeModal = backdrop;

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-close]')) close();
  });
  document.addEventListener('keydown', onKey);

  try {
    const reqBody = { kind, limit: 8 };
    if (kind === 'food') {
      reqBody.food_id = currentId;
      reqBody.dietary_restrictions = dietaryRestrictions || [];
    } else {
      reqBody.exercise_id = currentId;
      reqBody.preferred_equipment = preferredEquipment || null;
      reqBody.exclude_ids = excludeIds || [];
    }

    const data = await Api.swapOptions(reqBody);
    const list = document.getElementById('swapOptionsList');
    if (!data.options || data.options.length === 0) {
      list.innerHTML = `<div class="empty-state"><div class="empty-icon">🤷</div><h4>No alternatives found</h4><p>Loosen your filters and try again.</p></div>`;
      return;
    }
    list.innerHTML = data.options.map((item) => renderOption(item, kind, currentId)).join('');

    list.addEventListener('click', async (e) => {
      const target = e.target.closest('[data-pick]');
      if (!target) return;
      const replacementId = target.getAttribute('data-pick');
      try {
        await onPick(replacementId);
        close();
      } catch (err) {
        list.insertAdjacentHTML('beforebegin', `<div class="status-box error" style="margin-bottom: 0.75rem;">${err.message}</div>`);
      }
    });
  } catch (err) {
    const list = document.getElementById('swapOptionsList');
    if (list) list.innerHTML = `<div class="status-box error">${err.message}</div>`;
  }
}
