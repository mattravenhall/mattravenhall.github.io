import { dateKey } from './schedule.js';
import { read, write } from './state.js';

export const BADGES = Object.freeze([
  { id: 'first-solve', label: 'First solve', description: 'Solve the Daily Word.' },
  { id: 'streak-3', label: '3-day streak', description: 'Reach a 3-day Daily Word streak.' },
  { id: 'streak-7', label: '7-day streak', description: 'Reach a 7-day Daily Word streak.' },
  { id: 'streak-14', label: '14-day streak', description: 'Reach a 14-day Daily Word streak.' },
  { id: 'quick-solve', label: 'Quick solve', description: 'Solve the Daily Word in two seconds or less.' },
  { id: 'band-clear', label: 'Band clear', description: 'Clear a Training band.' },
  { id: 'band-master', label: 'Band master', description: 'Clear every Training band.' },
  { id: 'learn-25', label: '25 mastered', description: 'Master 25 Training words.' },
  { id: 'combo-5', label: 'Combo x5', description: 'Answer five Endless words in a row.' },
  { id: 'combo-10', label: 'Combo x10', description: 'Answer ten Endless words in a row.' },
  { id: 'combo-20', label: 'Combo x20', description: 'Answer twenty Endless words in a row.' },
  { id: 'daily-run', label: 'Daily runner', description: 'Finish a Daily Run.' },
  { id: 'daily-run-500', label: 'Daily run 500', description: 'Score 500 points in a Daily Run.' },
  { id: 'endless-500', label: 'Endless 500', description: 'Score 500 points in Endless.' },
  { id: 'endless-1000', label: 'Endless 1000', description: 'Score 1000 points in Endless.' },
  { id: 'drill-50', label: '50 drills', description: 'Answer 50 Drills tiles.' },
  { id: 'drill-streak-10', label: 'Drill streak x10', description: 'Answer ten Drills tiles in a row.' },
  { id: 'drill-accuracy-90', label: '90% accurate', description: 'Reach 90% Drills accuracy after 20 answers.' },
]);

const LABELS = new Map(BADGES.map((badge) => [badge.id, badge.label]));
const DESCRIPTIONS = new Map(BADGES.map((badge) => [badge.id, badge.description]));

function achievementDates() {
  const stored = read('achievementDates', {});
  return stored && typeof stored === 'object' ? stored : {};
}

export function badgeLabel(id) {
  return LABELS.get(id) ?? null;
}

export function badgeDescription(id) {
  return DESCRIPTIONS.get(id) ?? null;
}

export function achievementDate(id) {
  return achievementDates()[id] ?? null;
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
  write('achievementDates', { ...achievementDates(), [id]: dateKey(new Date()) });
  return true;
}
