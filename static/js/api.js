async function postJSON(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request to ${path} failed (${res.status})`);
  }
  return data;
}

async function getJSON(path) {
  const res = await fetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request to ${path} failed (${res.status})`);
  }
  return data;
}

export const Api = {
  calculate: (payload) => postJSON('/calculate', payload),
  generatePlan: (payload) => postJSON('/generate-plan', payload),
  swapFood: (payload) => postJSON('/swap-food', payload),
  swapExercise: (payload) => postJSON('/swap-exercise', payload),
  swapOptions: (payload) => postJSON('/swap-options', payload),
  libraryFoods: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return getJSON('/library/foods' + (q ? `?${q}` : ''));
  },
  libraryExercises: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return getJSON('/library/exercises' + (q ? `?${q}` : ''));
  },
  catalog: (name) => getJSON(`/catalog/${name}`),
};
