import { Store } from './store.js';
import { initOverview } from './views/overview.js';
import { initWorkout } from './views/workout.js';
import { initFoodPlan } from './views/foodplan.js';
import { initMobility } from './views/mobility.js';
import { initCardio } from './views/cardio.js';
import { initSupplements } from './views/supplements.js';
import { initLibrary } from './views/library.js';

if (!Store.hasProfile()) {
  window.location.href = '/';
}

const VALID_TABS = ['overview', 'workout', 'foodplan', 'mobility', 'cardio', 'supplements', 'library'];
const initialized = new Set();

const initFns = {
  overview: initOverview,
  workout: initWorkout,
  foodplan: initFoodPlan,
  mobility: initMobility,
  cardio: initCardio,
  supplements: initSupplements,
  library: initLibrary,
};

function showTab(name) {
  if (!VALID_TABS.includes(name)) name = 'overview';

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.dataset.tab === name;
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.dataset.active = panel.dataset.panel === name ? 'true' : 'false';
  });

  if (!initialized.has(name)) {
    try {
      initFns[name]?.();
      initialized.add(name);
    } catch (err) {
      console.error(`Failed to init ${name}:`, err);
    }
  }

  if (window.location.hash !== `#${name}`) {
    history.replaceState(null, '', `#${name}`);
  }
}

document.getElementById('tabNav')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn');
  if (!btn) return;
  showTab(btn.dataset.tab);
});

window.addEventListener('hashchange', () => {
  const name = window.location.hash.replace('#', '');
  showTab(name || 'overview');
});

// keyboard shortcuts: 1-7 jumps tabs
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea')) return;
  const idx = parseInt(e.key, 10);
  if (idx >= 1 && idx <= VALID_TABS.length) {
    showTab(VALID_TABS[idx - 1]);
  }
});

// react to theme changes — re-init charts so they pick up new colors
document.addEventListener('themechange', () => {
  initialized.delete('overview');
  if (document.querySelector('.tab-panel[data-panel="overview"][data-active="true"]')) {
    initFns.overview();
    initialized.add('overview');
  }
});

const initialTab = (window.location.hash.replace('#', '') || 'overview');
showTab(initialTab);
