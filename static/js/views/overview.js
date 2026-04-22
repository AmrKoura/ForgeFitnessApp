import { Store, todayISO, formatDate } from '../store.js';
import { toast } from '../toast.js';

let trendChart = null;
let macroChart = null;

function themeColors() {
  const root = getComputedStyle(document.documentElement);
  return {
    accent: root.getPropertyValue('--accent').trim() || '#10b981',
    danger: root.getPropertyValue('--danger').trim() || '#ef4444',
    info: root.getPropertyValue('--info').trim() || '#3b82f6',
    text: root.getPropertyValue('--text-main').trim() || '#e2e8f0',
    muted: root.getPropertyValue('--text-muted').trim() || '#94a3b8',
    grid: root.getPropertyValue('--surface-border').trim() || 'rgba(148,163,184,0.18)',
  };
}

function deltaSpan(curr, prev, suffix = '') {
  if (prev === undefined || prev === null) return `<span class="kpi-delta flat">First entry${suffix ? ' · ' + suffix : ''}</span>`;
  const diff = (curr - prev);
  if (Math.abs(diff) < 0.05) return `<span class="kpi-delta flat">No change${suffix ? ' · ' + suffix : ''}</span>`;
  const cls = diff > 0 ? 'up' : 'down';
  const arrow = diff > 0 ? '▲' : '▼';
  return `<span class="kpi-delta ${cls}">${arrow} ${Math.abs(diff).toFixed(1)}${suffix}</span>`;
}

function renderKPIs() {
  const metrics = Store.getMetrics() || {};
  const weighIns = Store.getWeighIns();
  const latest = weighIns[weighIns.length - 1];
  const prior = weighIns[weighIns.length - 2];

  const targetCal = Math.round(metrics.target_calories || 0);
  const macros = metrics.macros || {};

  const weight = latest?.weight ?? metrics.weight_kg;
  const bf = latest?.body_fat ?? metrics.body_fat_percent;
  const muscle = latest?.skeletal_muscle ?? metrics.skeletal_muscle_mass_kg;

  const cards = [
    {
      label: 'Calories / day',
      value: targetCal ? `${targetCal} kcal` : '—',
      delta: `<span class="kpi-delta flat">${(metrics.goal || '').toUpperCase()}</span>`,
    },
    {
      label: 'Weight',
      value: weight ? `${Number(weight).toFixed(1)} kg` : '—',
      delta: deltaSpan(weight, prior?.weight, ' kg'),
    },
    {
      label: 'Body fat %',
      value: bf ? `${Number(bf).toFixed(1)}%` : '—',
      delta: deltaSpan(bf, prior?.body_fat, '%'),
    },
    {
      label: 'Skeletal muscle',
      value: muscle ? `${Number(muscle).toFixed(1)} kg` : '—',
      delta: deltaSpan(muscle, prior?.skeletal_muscle, ' kg'),
    },
  ];

  const row = document.getElementById('kpiRow');
  if (!row) return;
  row.style.gridTemplateColumns = 'repeat(auto-fit, minmax(180px, 1fr))';
  row.innerHTML = cards.map((c) => `
    <div class="kpi-card">
      <div class="kpi-label">${c.label}</div>
      <div class="kpi-value">${c.value}</div>
      ${c.delta}
    </div>
  `).join('');
}

function renderBodyTrend() {
  const canvas = document.getElementById('bodyTrendChart');
  const empty = document.getElementById('bodyTrendEmpty');
  if (!canvas) return;

  const weighIns = Store.getWeighIns();
  if (trendChart) { trendChart.destroy(); trendChart = null; }

  if (weighIns.length === 0) {
    canvas.style.display = 'none';
    if (empty) empty.style.display = 'block';
    return;
  }
  canvas.style.display = 'block';
  if (empty) empty.style.display = 'none';

  const colors = themeColors();
  const labels = weighIns.map((w) => formatDate(w.date));
  trendChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'Weight (kg)', data: weighIns.map((w) => w.weight ?? null), borderColor: colors.accent, backgroundColor: colors.accent + '33', tension: 0.3, yAxisID: 'y' },
        { label: 'Body fat %', data: weighIns.map((w) => w.body_fat ?? null), borderColor: colors.danger, backgroundColor: colors.danger + '33', tension: 0.3, yAxisID: 'y1' },
        { label: 'Muscle (kg)', data: weighIns.map((w) => w.skeletal_muscle ?? null), borderColor: colors.info, backgroundColor: colors.info + '33', tension: 0.3, yAxisID: 'y' },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { intersect: false, mode: 'index' },
      plugins: {
        legend: { labels: { color: colors.text, boxWidth: 12 } },
        tooltip: { backgroundColor: 'rgba(15,23,42,0.95)', titleColor: '#fff', bodyColor: '#fff' },
      },
      scales: {
        x: { ticks: { color: colors.muted }, grid: { color: colors.grid } },
        y: { position: 'left', ticks: { color: colors.muted }, grid: { color: colors.grid }, title: { display: true, text: 'kg', color: colors.muted } },
        y1: { position: 'right', ticks: { color: colors.muted }, grid: { display: false }, title: { display: true, text: '%', color: colors.muted } },
      },
    },
  });
}

function renderMacroDonut() {
  const canvas = document.getElementById('macroDonutChart');
  if (!canvas) return;
  if (macroChart) { macroChart.destroy(); macroChart = null; }

  const m = Store.getMetrics()?.macros || {};
  const colors = themeColors();
  macroChart = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: ['Protein', 'Carbs', 'Fat'],
      datasets: [{
        data: [m.protein_g || 0, m.carbs_g || 0, m.fat_g || 0],
        backgroundColor: ['#f87171', '#fbbf24', '#60a5fa'],
        borderColor: 'transparent',
        borderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { color: colors.text, boxWidth: 10 } },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.label}: ${ctx.parsed.toFixed(1)} g`,
          },
        },
      },
    },
  });

  const pills = document.getElementById('macroTodayPills');
  if (pills) {
    pills.innerHTML = `
      <span class="macro-pill protein">P ${Math.round(m.protein_g || 0)}g</span>
      <span class="macro-pill carbs">C ${Math.round(m.carbs_g || 0)}g</span>
      <span class="macro-pill fat">F ${Math.round(m.fat_g || 0)}g</span>
    `;
  }
}

function renderCalories() {
  const target = Store.getMetrics()?.target_calories || 0;
  const log = Store.getMealLog()[todayISO()] || {};
  const plan = Store.getPlan()?.meal_plan;

  let logged = 0;
  if (plan && plan.meals) {
    plan.meals.forEach((meal) => {
      meal.items.forEach((item) => {
        const k = `${meal.name}::${item.id}`;
        if (log[k]) logged += item.calories || 0;
      });
    });
  }

  const targetEl = document.getElementById('caloriesTarget');
  const loggedEl = document.getElementById('caloriesLogged');
  const fillEl = document.getElementById('caloriesProgress');
  if (targetEl) targetEl.textContent = Math.round(target) + ' kcal';
  if (loggedEl) loggedEl.textContent = Math.round(logged) + ' kcal';
  if (fillEl) {
    const pct = target > 0 ? Math.min(100, (logged / target) * 100) : 0;
    fillEl.style.width = pct.toFixed(1) + '%';
  }
}

function renderStreaks() {
  const today = new Date();
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 6);

  const profile = Store.getProfile() || {};
  const targetWorkouts = profile.workout_days_per_week || 4;

  const workoutLog = Store.getWorkoutLog();
  const workoutDays = Object.keys(workoutLog).filter((date) => {
    const d = new Date(date);
    if (d < sevenDaysAgo) return false;
    return Object.values(workoutLog[date]).some(Boolean);
  }).length;

  const mealLog = Store.getMealLog();
  const plan = Store.getPlan()?.meal_plan;
  let totalSlots = 0;
  let doneSlots = 0;
  if (plan?.meals) {
    const itemsPerDay = plan.meals.reduce((sum, m) => sum + m.items.length, 0);
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const day = mealLog[iso] || {};
      totalSlots += itemsPerDay;
      doneSlots += Object.values(day).filter(Boolean).length;
    }
  }
  const pct = totalSlots > 0 ? Math.round((doneSlots / totalSlots) * 100) : 0;

  const wsEl = document.getElementById('workoutStreak');
  const adEl = document.getElementById('mealAdherence');
  const wcEl = document.getElementById('weighInCount');
  if (wsEl) wsEl.textContent = `${workoutDays} / ${targetWorkouts}`;
  if (adEl) adEl.textContent = `${pct}%`;
  if (wcEl) wcEl.textContent = String(Store.getWeighIns().length);
}

function renderRecentWeighIns() {
  const wrap = document.getElementById('recentWeighIns');
  if (!wrap) return;
  const list = Store.getWeighIns().slice(-5).reverse();
  if (list.length === 0) {
    wrap.innerHTML = `<div class="empty-state"><div class="empty-icon">📊</div><h4>No weigh-ins yet</h4><p>Log your first one above to see your trend.</p></div>`;
    return;
  }
  wrap.innerHTML = list.map((w) => `
    <div class="mini-card">
      <div style="display: flex; flex-direction: column; gap: 0.15rem;">
        <strong style="font-size: 0.95rem;">${formatDate(w.date)}</strong>
        <span class="muted" style="font-size: 0.78rem;">Weigh-in</span>
      </div>
      <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
        ${w.weight ? `<span class="macro-pill">⚖️ ${Number(w.weight).toFixed(1)} kg</span>` : ''}
        ${w.body_fat ? `<span class="macro-pill">📉 ${Number(w.body_fat).toFixed(1)}%</span>` : ''}
        ${w.skeletal_muscle ? `<span class="macro-pill">💪 ${Number(w.skeletal_muscle).toFixed(1)} kg</span>` : ''}
      </div>
    </div>
  `).join('');
}

function bindWeighInForm() {
  const form = document.getElementById('weighInForm');
  if (!form || form.dataset.bound) return;
  form.dataset.bound = 'true';

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const entry = {
      date: todayISO(),
      weight: data.get('weight') ? parseFloat(data.get('weight')) : null,
      body_fat: data.get('body_fat') ? parseFloat(data.get('body_fat')) : null,
      skeletal_muscle: data.get('skeletal_muscle') ? parseFloat(data.get('skeletal_muscle')) : null,
    };

    if (!entry.weight && !entry.body_fat && !entry.skeletal_muscle) {
      toast('Enter at least one value', 'error');
      return;
    }

    Store.addWeighIn(entry);
    form.reset();
    toast('Weigh-in saved', 'success');
    renderAll();
  });
}

function renderAll() {
  renderKPIs();
  renderBodyTrend();
  renderMacroDonut();
  renderCalories();
  renderStreaks();
  renderRecentWeighIns();
}

export function initOverview() {
  const today = new Date();
  const label = document.getElementById('todayLabel');
  if (label) label.textContent = today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  bindWeighInForm();
  renderAll();
}
