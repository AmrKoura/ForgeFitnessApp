const PREFIX = 'forge.';
const SCHEMA_VERSION = 1;

function key(name) {
  return PREFIX + name;
}

function read(name, fallback = null) {
  try {
    const raw = localStorage.getItem(key(name));
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(name, value) {
  localStorage.setItem(key(name), JSON.stringify(value));
}

function remove(name) {
  localStorage.removeItem(key(name));
}

export const Store = {
  // schema
  ensureVersion() {
    const v = read('version');
    if (v !== SCHEMA_VERSION) write('version', SCHEMA_VERSION);
  },

  // profile + plan
  getProfile() { return read('profile'); },
  setProfile(p) { write('profile', p); },

  getMetrics() { return read('metrics'); },
  setMetrics(m) { write('metrics', m); },

  getPlan() { return read('plan'); },
  setPlan(p) { write('plan', p); },

  // weigh-in history
  getWeighIns() { return read('weighIns', []); },
  addWeighIn(entry) {
    const list = read('weighIns', []);
    list.push(entry);
    list.sort((a, b) => a.date.localeCompare(b.date));
    write('weighIns', list);
    return list;
  },

  // logs
  getMealLog() { return read('mealLog', {}); },
  toggleMealItem(date, mealName, itemId) {
    const log = read('mealLog', {});
    if (!log[date]) log[date] = {};
    const k = `${mealName}::${itemId}`;
    log[date][k] = !log[date][k];
    write('mealLog', log);
    return log[date][k];
  },
  isMealItemDone(date, mealName, itemId) {
    const log = read('mealLog', {});
    return Boolean(log[date]?.[`${mealName}::${itemId}`]);
  },

  getWorkoutLog() { return read('workoutLog', {}); },
  toggleWorkoutItem(date, dayLabel, exerciseId) {
    const log = read('workoutLog', {});
    if (!log[date]) log[date] = {};
    const k = `${dayLabel}::${exerciseId}`;
    log[date][k] = !log[date][k];
    write('workoutLog', log);
    return log[date][k];
  },
  isWorkoutItemDone(date, dayLabel, exerciseId) {
    const log = read('workoutLog', {});
    return Boolean(log[date]?.[`${dayLabel}::${exerciseId}`]);
  },

  // utilities
  clear() {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  },
  hasProfile() {
    return Boolean(read('profile'));
  },
};

Store.ensureVersion();

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
