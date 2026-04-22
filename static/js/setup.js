import { Api } from './api.js';
import { Store } from './store.js';
import { toast } from './toast.js';

const form = document.getElementById('setupForm');
const submitBtn = document.getElementById('submitBtn');
const statusBox = document.getElementById('statusBox');
const goAppLink = document.getElementById('goAppLink');

if (Store.hasProfile() && goAppLink) {
  goAppLink.style.display = '';
  prefillFromProfile();
}

function prefillFromProfile() {
  const p = Store.getProfile();
  if (!p || !form) return;
  for (const [k, v] of Object.entries(p)) {
    const el = form.querySelector(`[name="${k}"]`);
    if (!el) continue;
    if (el.type === 'checkbox') el.checked = Boolean(v);
    else if (Array.isArray(v)) el.value = v.join(', ');
    else el.value = v;
  }
}

function setStatus(msg, type) {
  if (!statusBox) return;
  if (!msg) {
    statusBox.classList.add('hidden');
    statusBox.textContent = '';
    return;
  }
  statusBox.classList.remove('hidden');
  statusBox.classList.remove('success', 'error');
  statusBox.classList.add(type);
  statusBox.textContent = msg;
}

function buildPayload() {
  const data = new FormData(form);
  const payload = {};
  for (const [k, v] of data.entries()) {
    payload[k] = v;
  }
  payload.is_refeed = form.querySelector('[name="is_refeed"]').checked;
  payload.weight_kg = parseFloat(payload.weight_kg);
  payload.height_cm = parseFloat(payload.height_cm);
  payload.age = parseInt(payload.age, 10);
  payload.body_fat_percent = parseFloat(payload.body_fat_percent || '0');
  payload.skeletal_muscle_mass_kg = parseFloat(payload.skeletal_muscle_mass_kg || '0');
  payload.workout_days_per_week = parseInt(payload.workout_days_per_week, 10);
  return payload;
}

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setStatus('', null);
    submitBtn.disabled = true;
    submitBtn.textContent = 'Building your plan…';

    try {
      const payload = buildPayload();
      const planResponse = await Api.generatePlan(payload);

      Store.setProfile(payload);
      Store.setMetrics(planResponse.metrics);
      Store.setPlan({
        meal_plan: planResponse.meal_plan,
        workout_plan: planResponse.workout_plan,
      });

      toast('Plan generated. Redirecting…', 'success');
      setTimeout(() => { window.location.href = '/app'; }, 600);
    } catch (err) {
      setStatus(err.message || 'Something went wrong. Check the inputs and try again.', 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg> Calculate &amp; Build My Plan`;
    }
  });
}
