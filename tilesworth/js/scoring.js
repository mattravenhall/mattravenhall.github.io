import { LETTER_VALUES } from './words.js';

export const MAX_HEARTS = 3;

export function tileValue(word) {
  let total = 0;
  for (const letter of String(word).toUpperCase()) {
    total += LETTER_VALUES[letter] ?? 0;
  }
  return total;
}

export function speedBonus(elapsedMs) {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return 0;
  if (elapsedMs <= 3000) return 10;
  if (elapsedMs <= 6000) return 5;
  return 0;
}

export function comboBonus(combo) {
  if (!Number.isInteger(combo) || combo < 1) return 0;
  return Math.min((combo - 1) * 5, 25);
}

export function roundScore({ word, elapsedMs, combo }) {
  return String(word).length * 10 + speedBonus(elapsedMs) + comboBonus(combo);
}
