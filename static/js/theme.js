const STORAGE_KEY = 'forge.theme';

export function getTheme() {
  return document.documentElement.getAttribute('data-theme') || 'dark';
}

export function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(STORAGE_KEY, theme);
  syncIcons(theme);
  document.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
}

export function toggleTheme() {
  setTheme(getTheme() === 'dark' ? 'light' : 'dark');
}

function syncIcons(theme) {
  const dark = document.getElementById('themeIconDark');
  const light = document.getElementById('themeIconLight');
  if (!dark || !light) return;
  if (theme === 'dark') {
    dark.style.display = '';
    light.style.display = 'none';
  } else {
    dark.style.display = 'none';
    light.style.display = '';
  }
}

const btn = document.getElementById('themeToggle');
if (btn) {
  btn.addEventListener('click', toggleTheme);
}
syncIcons(getTheme());
