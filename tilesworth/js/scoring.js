import { LETTER_VALUES } from './words.js';

export const MAX_HEARTS = 3;

export function tileValue(word) {
  let total = 0;
  for (const letter of String(word).toUpperCase()) {
    total += LETTER_VALUES[letter] ?? 0;
  }
  return total;
}

export const CURVE_MODIFIERS = Object.freeze(['letters-2', 'word-2', 'letters-3', 'word-3']);

export function curveModifier(wordNumber, every = 4) {
  if (!Number.isInteger(wordNumber) || wordNumber < every || wordNumber % every !== 0) return null;
  return CURVE_MODIFIERS[Math.floor(wordNumber / every - 1) % CURVE_MODIFIERS.length];
}

export function modifierAmount(modifier) {
  return modifier ? Number(String(modifier).split('-')[1]) : 1;
}

export function modifierLabel(modifier) {
  if (!modifier) return '';
  const [kind, amount] = String(modifier).split('-');
  return `×${amount} ${kind}`;
}

export function letterBoosts(word, modifier, random = Math.random) {
  if (!String(modifier ?? '').startsWith('letters-')) return null;
  const amount = modifierAmount(modifier);
  const positions = Array.from(String(word), (_, index) => index);
  for (let index = positions.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [positions[index], positions[swap]] = [positions[swap], positions[index]];
  }
  const count = Math.floor(random() * (Math.min(4, positions.length) + 1));
  const boosts = Array(positions.length).fill(1);
  positions.slice(0, count).forEach((index) => { boosts[index] = amount; });
  return boosts;
}

export function expectedAnswer(word, boosts = null, modifier = null) {
  if (Array.isArray(boosts) && boosts.some((value) => value !== 1)) {
    return [...String(word)].reduce(
      (sum, letter, index) => sum + (LETTER_VALUES[letter] ?? 0) * (boosts[index] ?? 1),
      0,
    );
  }
  return tileValue(word) * modifierAmount(modifier);
}

export function modifierBonus(modifier = null) {
  return modifier ? modifierAmount(modifier) * 10 : 0;
}

export function errorFeedback(difference) {
  const distance = Math.abs(difference);
  if (distance === 1) return 'Almost!';
  if (distance === 2) return 'Close!';
  if (distance === 3) return 'Not far!';
  if (distance === 4) return 'Wide of the mark!';
  return 'Nowhere near!';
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
