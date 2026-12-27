const KEY = 'fokus-theme';
const BAR = { dark: '#141415', light: '#fafafa' };

export function savedTheme() {
  try { return localStorage.getItem(KEY) || 'dark'; } catch { return 'dark'; }
}

export function applyTheme(theme, save = false) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[theme] || BAR.dark);
  if (save) { try { localStorage.setItem(KEY, theme); } catch { /* penyimpanan diblokir */ } }
}
