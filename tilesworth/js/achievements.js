import { read, write } from './state.js';

export const BADGES = Object.freeze([
  { id: 'first-solve', label: 'First solve' },
  { id: 'streak-3', label: '3-day streak' },
  { id: 'streak-7', label: '7-day streak' },
  { id: 'streak-14', label: '14-day streak' },
  { id: 'quick-solve', label: 'Quick solve' },
  { id: 'band-clear', label: 'Band clear' },
  { id: 'band-master', label: 'Band master' },
  { id: 'learn-25', label: '25 mastered' },
  { id: 'combo-5', label: 'Combo x5' },
  { id: 'combo-10', label: 'Combo x10' },
  { id: 'combo-20', label: 'Combo x20' },
  { id: 'daily-run', label: 'Daily runner' },
  { id: 'daily-run-500', label: 'Daily run 500' },
  { id: 'endless-500', label: 'Endless 500' },
  { id: 'endless-1000', label: 'Endless 1000' },
]);

const LABELS = new Map(BADGES.map((badge) => [badge.id, badge.label]));

export function badgeLabel(id) {
  return LABELS.get(id) ?? null;
}

export function readAchievements() {
  const stored = read('achievements', []);
  if (!Array.isArray(stored)) return [];
  return [...new Set(stored.filter((id) => LABELS.has(id)))];
}

export function unlockAchievement(id) {
  if (!LABELS.has(id)) return false;
  const unlocked = readAchievements();
  if (unlocked.includes(id)) return false;
  write('achievements', [...unlocked, id]);
  return true;
}
