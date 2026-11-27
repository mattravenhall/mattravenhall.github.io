import { hashString } from './schedule.js';
import { WORDS } from './words.js';
import { THEMES } from './themes.js';

const PREFIX = 'tilesworth:v2:';
const KNOWN_WORDS = new Set(WORDS.map((entry) => entry.word));
const KNOWN_THEMES = new Set(THEMES.map((theme) => theme.id));
const KNOWN_ENDLESS_DIFFICULTIES = new Set(['easy', 'medium', 'high']);

let onWriteError = null;

export function setWriteErrorHandler(handler) {
  onWriteError = handler;
}

export function read(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    onWriteError?.();
    return false;
  }
}

export function defaultPrefs() {
  return { theme: 'classic', sound: true, endlessDifficulty: 'medium' };
}

export function defaultDailyRecord() {
  return { currentStreak: 0, bestStreak: 0, lastCompletedDate: null, days: {} };
}

export function defaultLearningProgress() {
  return { band: 1, bandCorrect: 0, completedBands: [], mastered: {} };
}

export function defaultDailyRunRecord() {
  return { days: {} };
}

export function defaultDrillsRecord() {
  return { attempts: 0, correct: 0, bestStreak: 0 };
}

export function readPrefs() {
  const prefs = read('prefs', defaultPrefs());
  const theme = KNOWN_THEMES.has(prefs?.theme) ? prefs.theme : 'classic';
  const endlessDifficulty = KNOWN_ENDLESS_DIFFICULTIES.has(prefs?.endlessDifficulty)
    ? prefs.endlessDifficulty
    : 'medium';
  return { theme, sound: prefs?.sound !== false, endlessDifficulty };
}

function nonNegativeInt(value) {
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

export function readDailyRecord() {
  const record = read('daily', defaultDailyRecord());
  return {
    currentStreak: nonNegativeInt(record?.currentStreak),
    bestStreak: nonNegativeInt(record?.bestStreak),
    lastCompletedDate: typeof record?.lastCompletedDate === 'string' ? record.lastCompletedDate : null,
    days: record?.days && typeof record.days === 'object' ? { ...record.days } : {},
  };
}

export function readDailyRunRecord() {
  const record = read('dailyRun', defaultDailyRunRecord());
  return {
    days: record?.days && typeof record.days === 'object' ? { ...record.days } : {},
  };
}

export function readDrillsRecord() {
  const record = read('drills', defaultDrillsRecord());
  return {
    attempts: nonNegativeInt(record?.attempts),
    correct: nonNegativeInt(record?.correct),
    bestStreak: nonNegativeInt(record?.bestStreak),
  };
}

export function readLearningProgress() {
  const progress = read('learning', defaultLearningProgress());
  const mastered = {};
  if (progress?.mastered && typeof progress.mastered === 'object') {
    for (const [word, count] of Object.entries(progress.mastered)) {
      if (KNOWN_WORDS.has(word) && Number.isInteger(count) && count > 0) {
        mastered[word] = count;
      }
    }
  }
  const completedBands = Array.isArray(progress?.completedBands)
    ? [...new Set(progress.completedBands.filter((bandNumber) => (
      Number.isInteger(bandNumber) && bandNumber >= 1 && bandNumber <= 5
    )))]
    : [];
  const unlockedBand = Math.min(5, completedBands.length ? Math.max(...completedBands) + 1 : 1);
  const requestedBand = Number.isInteger(progress?.band) && progress.band >= 1 && progress.band <= 5
    ? progress.band
    : 1;
  const band = Math.min(requestedBand, unlockedBand);

  return {
    band,
    bandCorrect: Number.isInteger(progress?.bandCorrect) && progress.bandCorrect >= 0
      ? Math.min(progress.bandCorrect, 10)
      : 0,
    completedBands,
    mastered,
  };
}

function base64UrlEncode(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(payload) {
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) throw new Error('Invalid payload');
  const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function checksum(payload) {
  return hashString(payload).toString(36).padStart(7, '0');
}

export function encodeProgress(progress) {
  const compact = {
    v: 1,
    b: progress.band,
    c: progress.bandCorrect,
    d: progress.completedBands,
    m: Object.entries(progress.mastered).map(([word, count]) => [word, count]),
  };
  const payload = base64UrlEncode(JSON.stringify(compact));
  return `tw1.${payload}.${checksum(payload)}`;
}

export function decodeProgress(code) {
  if (typeof code !== 'string') return null;
  const parts = code.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'tw1' || !parts[1] || !parts[2]) return null;
  if (checksum(parts[1]) !== parts[2]) return null;

  try {
    const data = JSON.parse(base64UrlDecode(parts[1]));
    if (
      data?.v !== 1
      || !Number.isInteger(data.b) || data.b < 1 || data.b > 5
      || !Number.isInteger(data.c) || data.c < 0
      || !Array.isArray(data.m)
    ) return null;

    const mastered = {};
    for (const entry of data.m) {
      if (!Array.isArray(entry) || entry.length !== 2) return null;
      const [word, count] = entry;
      if (!KNOWN_WORDS.has(word) || !Number.isInteger(count) || count < 1) return null;
      mastered[word] = count;
    }

    const completedBands = Array.isArray(data.d)
      ? [...new Set(data.d.filter((bandNumber) => (
        Number.isInteger(bandNumber) && bandNumber >= 1 && bandNumber <= 5
      )))]
      : [];

    return {
      band: data.b,
      bandCorrect: Math.min(data.c, 10),
      completedBands,
      mastered,
    };
  } catch {
    return null;
  }
}
