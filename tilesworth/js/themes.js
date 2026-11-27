export const THEMES = Object.freeze([
  { id: 'classic', label: 'Classic' },
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'xmas', label: 'Xmas', month: 11 },
  { id: 'halloween', label: 'Halloween', month: 9 },
]);

export function availableThemeIds(date = new Date()) {
  const month = date.getMonth();
  return THEMES.filter((theme) => theme.month === undefined || theme.month === month)
    .map((theme) => theme.id);
}

export function defaultThemeId(date = new Date()) {
  return THEMES.find((theme) => theme.month === date.getMonth())?.id ?? 'classic';
}

export function resolveTheme(stored, date = new Date(), { allowAll = false } = {}) {
  const allowed = allowAll ? THEMES.map((theme) => theme.id) : availableThemeIds(date);
  return allowed.includes(stored) ? stored : defaultThemeId(date);
}

export function themeLabel(id) {
  return THEMES.find((theme) => theme.id === id)?.label ?? 'Classic';
}
