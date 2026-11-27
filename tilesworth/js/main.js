import { LETTER_VALUES, chooseEndlessWord } from './words.js';
import { modifierAmount, modifierLabel } from './scoring.js';
import * as audio from './audio.js';
import {
  defaultDailyRecord,
  defaultDailyRunRecord,
  defaultDrillsRecord,
  defaultLearningProgress,
  read,
  readPrefs,
  setWriteErrorHandler,
  write,
} from './state.js';
import { dateKey, shiftDayKey } from './schedule.js';
import { createDailyMode } from './daily.js';
import { createDailyRunMode } from './dailyRun.js';
import { createLearningMode } from './learning.js';
import { createEndlessMode } from './endless.js';
import { createDrillsMode } from './drills.js';
import { availableThemeIds, defaultThemeId, resolveTheme, themeLabel } from './themes.js';
import { BADGES, achievementDate, badgeDescription, badgeLabel, readAchievements, unlockAchievement } from './achievements.js';

const byId = (id) => document.getElementById(id);

function vibrate(pattern) {
  if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
}

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.position = 'fixed';
  helper.style.opacity = '0';
  document.body.append(helper);
  helper.select();
  const copied = document.execCommand?.('copy') ?? false;
  helper.remove();
  if (!copied) throw new Error('Copy failed');
}

const refs = {
  themeSwitcher: byId('theme-switcher'),
  themeToggle: byId('theme-toggle'),
  themeMenu: byId('theme-menu'),
  themeOptions: [...document.querySelectorAll('[data-theme-option]')],
  weather: byId('weather'),
  brandTickle: byId('brand-tickle'),
  soundToggle: byId('sound-toggle'),
  infoToggle: byId('info-toggle'),
  changelogToggle: byId('changelog-toggle'),
  progressToggle: byId('progress-toggle'),
  modeButtons: [...document.querySelectorAll('[data-mode]')],
  levelSelect: byId('level-select'),
  tileValuesToggle: byId('tile-values-toggle'),
  playArea: byId('play-area'),
  primaryLabel: byId('hud-primary-label'),
  primary: byId('hud-primary'),
  secondaryLabel: byId('hud-secondary-label'),
  secondary: byId('hud-secondary'),
  progress: byId('progress'),
  timer: byId('timer'),
  rackArea: byId('rack-area'),
  rack: byId('rack'),
  goButton: byId('go-button'),
  modifierBanner: byId('modifier-banner'),
  form: byId('answer-form'),
  answer: byId('answer'),
  submit: document.querySelector('#answer-form button'),
  feedback: byId('feedback'),
  guessHistory: byId('guess-history'),
  progressLabel: byId('progress-label'),
  progressFill: byId('progress-fill'),
  celebration: byId('celebration'),
  toast: byId('toast'),
  dailyRunBest: byId('daily-run-best'),
  dailyRunOverall: byId('daily-run-overall'),
  learningMastered: byId('learning-mastered'),
  resetProgress: byId('reset-progress'),
  shareCode: byId('share-code'),
  copyCode: byId('copy-code'),
  importRow: byId('import-row'),
  importToggle: byId('toggle-import'),
  importCode: byId('import-code'),
  endlessBest: byId('endless-best'),
  endlessDifficultyButtons: [...document.querySelectorAll('[data-endless-difficulty]')],
  drillSetup: byId('drill-setup'),
  drillStart: byId('drill-start'),
  drillStop: byId('drill-stop'),
  drillTimeButtons: [...document.querySelectorAll('[data-drill-time]')],
  drillTime: byId('drill-time'),
  drillAttempts: byId('drill-attempts'),
  drillAverage: byId('drill-average'),
  drillBest: byId('drill-best'),
  overlay: byId('overlay'),
  overlayTitle: byId('overlay-title'),
  overlayBody: byId('overlay-body'),
  overlayProgress: byId('overlay-progress'),
  overlayAction: byId('overlay-action'),
  devPanel: byId('dev-panel'),
  devStatus: byId('dev-status'),
  devThemeButtons: [...document.querySelectorAll('[data-dev-theme]')],
  devDummy: byId('dev-dummy'),
  devResetProgress: byId('dev-reset-progress'),
  devResetAll: byId('dev-reset-all'),
};

const extras = {
  'daily-run': byId('extras-daily-run'),
  learn: byId('extras-learning'),
  endless: byId('extras-endless'),
  drills: byId('extras-drills'),
};

let shownAt = null;
let timerActive = false;
let pendingWord = '';
let currentTiles = [];
let activeMode = null;
let activeId = null;
let toastTimer = null;
let celebrationTimer = null;
let overlayDismiss = null;
let timerInterval = null;
let drillLimitMs = 60000;
const devParam = new URLSearchParams(window.location.search ?? '').get('dev');
let devMode = devParam === '1';

function updateTimer() {
  if (!timerActive || shownAt === null) return;
  refs.timer.textContent = `${((performance.now() - shownAt) / 1000).toFixed(1)}s`;
}

function startTimerClock() {
  if (timerInterval !== null) return;
  timerInterval = setInterval(updateTimer, 100);
}

function stopTimerClock() {
  if (timerInterval === null) return;
  clearInterval(timerInterval);
  timerInterval = null;
}

const h = {
  refs,

  showWord(word, options = {}) {
    pendingWord = word;
    this.setGuesses([]);
    const modifier = options.modifier ?? null;
    const multipliers = options.multipliers ?? null;
    refs.modifierBanner.replaceChildren();
    refs.modifierBanner.hidden = !modifier;
    if (modifier) {
      const chip = document.createElement('span');
      chip.className = `modifier-chip modifier-chip--${String(modifier).split('-')[0]} modifier-chip--drop`;
      chip.textContent = modifierLabel(modifier);
      refs.modifierBanner.append(chip);
    }
    refs.rack.replaceChildren();
    currentTiles = [...word].map((letter, index) => {
      const tile = document.createElement('span');
      tile.className = options.hidden ? 'tile tile--hidden tile--waiting' : 'tile';
      tile.style.animationDelay = `${index * 35}ms`;
      if (!options.hidden) {
        const letterNode = document.createElement('span');
        letterNode.className = 'letter';
        letterNode.dataset.role = 'letter';
        letterNode.textContent = letter;
        tile.append(letterNode);
      }
      const multiplier = multipliers?.[index] ?? 1;
      if (multiplier !== 1) {
        const badge = document.createElement('span');
        badge.className = 'tile-modifier';
        badge.dataset.role = 'modifier';
        badge.textContent = `×${multiplier}`;
        tile.append(badge);
      }
      refs.rack.append(tile);
      return tile;
    });
    if (!options.hidden) audio.playClack(word.length);

    shownAt = null;
    timerActive = false;
    stopTimerClock();
    refs.timer.hidden = true;
    refs.timer.textContent = '0.0s';

    if (options.hidden) {
      this.setGoVisible(true);
      this.setInputEnabled(false);
    } else {
      this.setGoVisible(false);
      this.revealWord({ showTimer: options.showTimer !== false });
    }
  },

  revealWord({ showTimer = true } = {}) {
    if (!pendingWord) return;
    let revealed = false;
    currentTiles.forEach((tile, index) => {
      if (![...tile.children].some((child) => child.dataset.role === 'letter')) {
        const letterNode = document.createElement('span');
        letterNode.className = 'letter';
        letterNode.dataset.role = 'letter';
        letterNode.textContent = pendingWord[index];
        tile.prepend(letterNode);
        revealed = true;
      }
      tile.className = 'tile';
    });
    if (revealed) audio.playClack(pendingWord.length);
    this.setGoVisible(false);
    shownAt = performance.now();
    timerActive = showTimer;
    if (showTimer) startTimerClock();
    else stopTimerClock();
    refs.timer.hidden = !showTimer;
    refs.timer.textContent = '0.0s';
    this.setInputEnabled(true);
  },

  setGoVisible(visible) {
    refs.goButton.hidden = !visible;
    refs.rackArea.classList.toggle('is-waiting', visible);
  },

  showTileValues(word, kind, multipliers = null, modifier = null) {
    this.clearTileValues();
    const wordMultiplier = String(modifier ?? '').startsWith('word-') ? modifierAmount(modifier) : 1;
    [...word].forEach((letter, index) => {
      const tile = currentTiles[index];
      if (!tile) return;
      tile.className = `tile tile--${kind}`;
      const badge = document.createElement('span');
      badge.className = 'tile-value-badge';
      badge.dataset.role = 'value';
      badge.textContent = String((LETTER_VALUES[letter] ?? 0) * (multipliers?.[index] ?? wordMultiplier));
      tile.append(badge);
    });
  },

  clearTileValues() {
    for (const tile of currentTiles) {
      const keep = [...tile.children].filter((child) => ['letter', 'modifier'].includes(child.dataset.role));
      tile.replaceChildren(...keep);
      tile.className = 'tile';
    }
  },

  setHud({ label, primary, secondaryLabel, secondary }) {
    refs.primaryLabel.textContent = label;
    refs.primary.textContent = primary;
    refs.secondaryLabel.textContent = secondaryLabel;
    refs.secondary.textContent = secondary;
    refs.secondary.parentElement?.setAttribute(
      'data-kind',
      secondaryLabel === 'Hearts' ? 'hearts' : 'score',
    );
  },

  setFeedback(message, kind = '') {
    refs.feedback.textContent = message;
    refs.feedback.className = kind ? `feedback feedback--${kind}` : 'feedback';
  },

  setGuesses(values, correct = null) {
    refs.guessHistory.replaceChildren();
    refs.guessHistory.hidden = values.length === 0;
    if (!values.length) return;
    const label = document.createElement('span');
    label.className = 'guess-history__label';
    label.textContent = 'Guesses';
    const chips = document.createElement('span');
    chips.className = 'guess-history__chips';
    for (const value of values) {
      const right = value === correct;
      const chip = document.createElement('span');
      chip.className = `guess-chip guess-chip--${right ? 'good' : 'bad'}`;
      chip.textContent = String(value);
      chip.setAttribute('aria-label', `${value}, ${right ? 'correct' : 'wrong'}`);
      chips.append(chip);
    }
    refs.guessHistory.append(label, chips);
  },

  markRepeatGuess(value) {
    const chips = refs.guessHistory.children[1]?.children ?? [];
    const chip = chips.find((node) => node.textContent === String(value));
    if (!chip) return;
    chip.classList.remove('guess-chip--repeat');
    void chip.offsetWidth;
    chip.classList.add('guess-chip--repeat');
  },

  setProgress({ value, max, label }) {
    const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
    refs.progressFill.style.width = `${ratio * 100}%`;
    refs.progressFill.dataset.level = ratio > 0.66 ? 'high' : ratio > 0.33 ? 'mid' : 'low';
    refs.progressLabel.textContent = label;
    refs.progress.hidden = !label;
  },

  toast(message) {
    refs.toast.textContent = message;
    refs.toast.classList.add('is-visible');
    if (toastTimer !== null) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      refs.toast.classList.remove('is-visible');
      toastTimer = null;
    }, 2200);
  },

  celebrate() {
    refs.celebration.replaceChildren();
    for (let index = 0; index < 12; index += 1) {
      const spark = document.createElement('span');
      spark.className = 'spark';
      spark.style.setProperty?.('--i', String(index));
      spark.style.left = `${10 + Math.random() * 80}%`;
      spark.style.top = `${35 + Math.random() * 45}%`;
      refs.celebration.append(spark);
    }
    if (celebrationTimer !== null) clearTimeout(celebrationTimer);
    celebrationTimer = setTimeout(() => {
      refs.celebration.replaceChildren();
      celebrationTimer = null;
    }, 900);
  },

  unlock(id) {
    if (!unlockAchievement(id)) return;
    this.toast(`Badge unlocked: ${badgeLabel(id)}`);
  },

  showUnlock(message) {
    const banner = document.createElement('div');
    banner.className = 'unlock-burst';
    banner.textContent = message;
    refs.celebration.append(banner);
    setTimeout(() => banner.remove(), 1000);
  },

  setInputEnabled(enabled) {
    refs.answer.disabled = !enabled;
    refs.submit.disabled = !enabled;
    if (enabled) refs.answer.focus();
  },

  showOverlay({ title, body, panel, actionLabel = 'Continue', onAction, onDismiss, preserveGo = false }) {
    if (!preserveGo) this.setGoVisible(false);
    refs.overlayTitle.textContent = title;
    refs.overlayBody.textContent = body;
    refs.overlayProgress.replaceChildren();
    refs.overlayProgress.hidden = !panel;
    if (panel) refs.overlayProgress.append(panel);
    overlayDismiss = onDismiss ?? null;
    refs.overlayAction.textContent = actionLabel;
    refs.overlayAction.onclick = () => {
      this.hideOverlay();
      if (onAction) onAction();
    };
    refs.overlay.hidden = false;
    refs.overlayAction.focus();
  },

  hideOverlay() {
    refs.overlay.hidden = true;
    refs.overlayAction.onclick = null;
    const dismiss = overlayDismiss;
    overlayDismiss = null;
    if (dismiss) dismiss();
  },

  showProgress(startView = 'progress') {
    showProgress(startView);
  },

  playSuccess() {
    audio.playSuccess();
    vibrate(18);
  },
  playError() {
    audio.playError();
    vibrate([25, 40, 25]);
  },
  elapsedMs: () => (shownAt === null ? 0 : performance.now() - shownAt),
};

setWriteErrorHandler(() => h.toast('Progress could not be saved.'));

function endlessDifficulty() {
  const value = readPrefs().endlessDifficulty;
  return value === 'easy' || value === 'medium' || value === 'high' ? value : 'medium';
}

const modes = {
  daily: createDailyMode(h),
  'daily-run': createDailyRunMode(h),
  learn: createLearningMode(h),
  endless: createEndlessMode(h, {
    pickWord: (runIndex, random = Math.random) => chooseEndlessWord(runIndex, random, endlessDifficulty()),
  }),
  drills: createDrillsMode(h, { onFinish: showDrillStats }),
};

function setWeather(theme) {
  refs.weather.replaceChildren();
  if (theme !== 'xmas' && theme !== 'halloween') return;
  for (let index = 0; index < 18; index += 1) {
    const piece = document.createElement('span');
    piece.className = theme === 'xmas' ? 'snowflake' : 'leaf';
    piece.style.setProperty?.('--i', String(index));
    piece.style.left = `${(index * 37) % 100}%`;
    piece.style.animationDelay = `${(index * 0.37) % 4}s`;
    piece.style.animationDuration = `${4 + (index % 5) * 0.6}s`;
    refs.weather.append(piece);
  }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  setWeather(theme);
  const label = themeLabel(theme);
  refs.themeToggle.setAttribute('aria-label', `Theme: ${label}. Change theme`);
  refs.themeMenu.setAttribute('aria-label', `Theme: ${label}`);
  for (const option of refs.themeOptions) {
    option.setAttribute('aria-checked', String(option.dataset.themeOption === theme));
  }
  updateDevStatus();
}

function setThemeMenuOpen(open) {
  refs.themeMenu.classList.toggle('is-open', open);
  refs.themeToggle.setAttribute('aria-expanded', String(open));
}

function initTheme() {
  const now = new Date();
  const available = availableThemeIds(now);
  for (const option of refs.themeOptions) {
    option.hidden = !devMode && !available.includes(option.dataset.themeOption);
  }
  const theme = resolveTheme(read('prefs', null)?.theme, now, { allowAll: devMode });
  applyTheme(theme);
  savePrefs({ theme });
}

function applySound(enabled) {
  audio.setEnabled(enabled);
  refs.soundToggle.classList.toggle('is-muted', !enabled);
  refs.soundToggle.setAttribute('aria-label', enabled ? 'Mute sound' : 'Unmute sound');
  refs.soundToggle.setAttribute('aria-pressed', String(enabled));
}

function applyEndlessDifficulty(difficulty) {
  for (const button of refs.endlessDifficultyButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.endlessDifficulty === difficulty));
  }
}

function savePrefs(updates) {
  write('prefs', { ...readPrefs(), ...updates });
}

function updateDevStatus() {
  const theme = document.documentElement.dataset.theme ?? 'classic';
  refs.devStatus.textContent = `${theme}${activeId ? ` · ${activeId}` : ''}`;
  for (const button of refs.devThemeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.devTheme === theme));
  }
}

const BADGE_ICONS = {
  'first-solve': '<path d="m5 12 4 4L19 6"/>',
  'streak-3': '<path d="m12 3 2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5L12 3Z"/>',
  'streak-7': '<path d="M5 7h14l-7 12M5 7l3-4M19 7l-3-4"/>',
  'streak-14': '<path d="M12 3l2 5 5-2-2 5 5 2-5 3-1 6-4-4-4 4-1-6-5-3 5-2-2-5 5 2 2-5Z"/>',
  'quick-solve': '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  'band-clear': '<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2V5Z"/><path d="M8 7h6"/>',
  'band-master': '<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2V5Z"/><path d="m9 12 2 2 4-4"/>',
  'learn-25': '<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2V5Z"/><path d="M8 8h8M8 12h5"/>',
  'combo-5': '<path d="M13 2 5 13h6l-1 9 9-12h-6l1-8Z"/>',
  'combo-10': '<path d="M13 2 5 13h6l-1 9 9-12h-6l1-8ZM4 4h3"/>',
  'combo-20': '<path d="M13 2 5 13h6l-1 9 9-12h-6l1-8ZM3 3l3 3M18 3l3 3"/>',
  'daily-run': '<path d="M4 7h16M8 3v4M16 3v4M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z"/><path d="m9 14 2 2 4-4"/>',
  'daily-run-500': '<path d="M5 21V4M5 5h12l-3 4 3 4H5"/>',
  'endless-500': '<path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M9 21h6"/>',
  'endless-1000': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>',
  'drill-50': '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h4"/>',
  'drill-streak-10': '<path d="M13 2 5 13h6l-1 9 9-12h-6l1-8ZM4 4h3M17 4h3"/>',
  'drill-accuracy-90': '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  locked: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
};

function badgeSvg(id) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BADGE_ICONS[id] ?? BADGE_ICONS.locked}</svg>`;
}

const MODE_INTROS = {
  daily: {
    title: 'Daily Word',
    lines: [
      'One word each day. Type its tile-value total before you run out of hearts.',
      'Your streak and today’s result stay in this browser.',
    ],
    example: 'CAT',
  },
  'daily-run': {
    title: 'Daily Run',
    lines: [
      'A fresh seeded run each day. Answer quickly for speed bonuses and build combos.',
      'You get three hearts. Press Go to reveal each word and start the timer.',
    ],
    example: 'QUIZ',
  },
  learn: {
    title: 'Training',
    lines: [
      'Five bands move from single tiles to longer words.',
      'No timer, hearts or score. Wrong answers show the tile values so you can retry.',
    ],
    example: 'A',
  },
  endless: {
    title: 'Endless',
    lines: [
      'Random words keep coming until you lose all three hearts.',
      'Press Go to reveal each word, then score quickly to grow your combo.',
    ],
    example: 'QUIZ',
  },
  drills: {
    title: 'Drills',
    lines: [
      'Choose a 30s, 1m, 5m or endless run, then Stop to see your stats.',
      'Single tiles keep coming with a ×2 or ×3 modifier every third tile.',
    ],
    example: 'A',
  },
};

const CHANGELOG = Object.freeze([
  {
    id: '2026-11-27-drills',
    date: '2026-11-27',
    title: 'Drills and badges',
    items: [
      'Drills: 30s, 1m, 5m or endless single-tile runs with letter modifiers.',
      'Stop button and timed summary with accuracy, average speed and best streak.',
      'Badges now cover every mode, including Drills.',
      'Top-right What’s new button shows changes since your last visit.',
    ],
  },
  {
    id: '2026-11-27-polish',
    date: '2026-11-27',
    title: 'Progress and feedback',
    items: [
      'Tile modifiers in Endless and Training, with bonus points for boosted answers.',
      'Wrong guesses show their tile values and a graded hint.',
      'Daily Word guess history blocks repeat guesses.',
      'Badge popups show descriptions and unlock dates.',
    ],
  },
]);

function exampleImage(word) {
  const total = [...word].reduce((sum, letter) => sum + LETTER_VALUES[letter], 0);
  const tiles = [...word].map((letter, index) => `
    <g transform="translate(${8 + index * 64} 8)">
      <rect width="52" height="52" rx="7" fill="var(--tile)" stroke="var(--tile-edge)" stroke-width="2"/>
      <text x="26" y="34" text-anchor="middle" fill="var(--tile-ink)" font-family="Georgia, serif" font-size="28" font-weight="700">${letter}</text>
      <rect x="31" y="34" width="18" height="16" rx="4" fill="var(--primary)"/>
      <text x="40" y="46" text-anchor="middle" fill="var(--primary-ink)" font-size="11" font-weight="700">${LETTER_VALUES[letter]}</text>
    </g>`).join('');
  return `<svg class="mode-example" viewBox="0 0 260 76" role="img" aria-label="Example: ${word} scores ${total}">${tiles}<text x="130" y="71" text-anchor="middle" fill="var(--muted)" font-size="12">${word} = ${total}</text></svg>`;
}

function showModeIntro(id = activeId, force = false) {
  const modeId = id ?? 'daily';
  if (!force && read(`modeIntro:${modeId}`, false)) return;
  write(`modeIntro:${modeId}`, true);
  const intro = MODE_INTROS[modeId] ?? MODE_INTROS.daily;
  const panel = document.createElement('div');
  panel.className = 'overlay-progress__panel';
  for (const line of intro.lines) {
    const row = document.createElement('p');
    row.className = 'info-line';
    row.textContent = line;
    panel.append(row);
  }
  const image = document.createElement('div');
  image.className = 'mode-example-wrap';
  image.innerHTML = exampleImage(intro.example);
  panel.append(image);
  h.showOverlay({
    title: intro.title,
    body: '',
    panel,
    actionLabel: 'Got it',
    preserveGo: true,
  });
}

function showTileValuesPanel() {
  const panel = document.createElement('div');
  panel.className = 'tile-values-grid';
  for (const [letter, value] of Object.entries(LETTER_VALUES)) {
    const tile = document.createElement('span');
    tile.className = 'tile tile--reference';
    tile.setAttribute('aria-label', `${letter}, ${value} ${value === 1 ? 'point' : 'points'}`);
    const label = document.createElement('span');
    label.className = 'letter';
    label.textContent = letter;
    const badge = document.createElement('span');
    badge.className = 'tile-value-badge';
    badge.textContent = String(value);
    tile.append(label, badge);
    panel.append(tile);
  }
  h.showOverlay({
    title: 'Tile values',
    body: 'Every letter tile and its point value.',
    panel,
    actionLabel: 'Close',
  });
}

function createBadgesPanel() {
  const unlocked = readAchievements();
  const panel = document.createElement('div');
  panel.className = 'badge-grid';
  for (const badge of BADGES) {
    const owned = unlocked.includes(badge.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `badge-card${owned ? '' : ' badge-card--locked'}`;
    if (!owned) {
      card.disabled = true;
      card.setAttribute('aria-label', 'Locked badge');
    } else {
      const achieved = achievementDate(badge.id);
      card.setAttribute(
        'aria-label',
        achieved ? `${badge.label}, achieved ${achieved}` : `${badge.label}, achievement date unavailable`,
      );
      card.addEventListener('click', () => h.showOverlay({
        title: badge.label,
        body: `${badgeDescription(badge.id)}${achieved ? ` Achieved ${achieved}.` : ' Achieved before badge dates were recorded.'}`,
        actionLabel: 'Close',
        onAction: () => showProgress('badges'),
      }));
    }
    const icon = document.createElement('span');
    icon.className = 'badge-card__icon';
    icon.innerHTML = badgeSvg(owned ? badge.id : 'locked');
    const label = document.createElement('span');
    label.className = 'badge-card__label';
    label.textContent = owned ? badge.label : '???';
    card.append(icon, label);
    panel.append(card);
  }
  return panel;
}

function showProgress(startView = 'progress') {
  let view = startView;
  const panel = document.createElement('div');
  panel.className = 'progress-panel';

  const tabs = document.createElement('div');
  tabs.className = 'overlay-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Progress views');

  const content = document.createElement('div');
  content.className = 'progress-panel__view';
  content.setAttribute('role', 'tabpanel');

  function select(next) {
    view = next;
    for (const tab of tabs.children) {
      tab.setAttribute('aria-selected', String(tab.dataset.view === view));
    }
    refs.overlayBody.textContent = view === 'badges'
      ? `${readAchievements().length} of ${BADGES.length} unlocked.`
      : 'Your daily word streak at a glance.';
    content.replaceChildren(view === 'badges' ? createBadgesPanel() : modes.daily.progressPanel());
  }

  for (const [id, label] of [['progress', 'Progress'], ['badges', 'Badges']]) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'overlay-tab';
    tab.dataset.view = id;
    tab.textContent = label;
    tab.setAttribute('role', 'tab');
    tab.addEventListener('click', () => select(id));
    tabs.append(tab);
  }

  panel.append(tabs, content);
  h.showOverlay({ title: 'Progress', body: '', panel, actionLabel: 'Close' });
  select(view);
}

function tickleBrand() {
  refs.brandTickle.classList.remove('is-tickled');
  void refs.brandTickle.offsetWidth;
  refs.brandTickle.classList.add('is-tickled');
  setTimeout(() => refs.brandTickle.classList.remove('is-tickled'), 600);
  audio.playTickle();
  vibrate([12, 20, 12]);
}

function drillLimitLabel(limitMs) {
  if (!limitMs) return 'Endless';
  return limitMs >= 60000 ? `${limitMs / 60000}m` : `${limitMs / 1000}s`;
}

function showDrillSetup() {
  modes.drills.stop();
  h.showWord('');
  h.setGoVisible(false);
  h.setInputEnabled(false);
  h.setFeedback('');
  refs.drillSetup.hidden = false;
  refs.drillStart.hidden = false;
  refs.drillStop.hidden = true;
  refs.drillTime.textContent = drillLimitLabel(drillLimitMs);
  for (const button of refs.drillTimeButtons) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.drillTime) === drillLimitMs));
  }
}

function startDrills() {
  refs.drillSetup.hidden = true;
  refs.drillStart.hidden = true;
  refs.drillStop.hidden = false;
  modes.drills.start(drillLimitMs);
}

function showDrillStats(stats) {
  refs.drillSetup.hidden = false;
  refs.drillStart.hidden = false;
  refs.drillStop.hidden = true;
  h.showOverlay({
    title: 'Drills complete',
    body: `${stats.limitLabel}: ${stats.correct}/${stats.attempts} correct (${stats.accuracy}% accuracy). Average ${(stats.averageMs / 1000).toFixed(2)}s per tile. Best streak ${stats.bestStreak}.`,
    actionLabel: 'Done',
  });
}

function showChangelog() {
  const seen = read('changelogSeen', '');
  const seenIndex = CHANGELOG.findIndex((entry) => entry.id === seen);
  const newCount = seenIndex < 0 ? CHANGELOG.length : seenIndex;
  const panel = document.createElement('div');
  panel.className = 'changelog';

  CHANGELOG.forEach((entry, index) => {
    const section = document.createElement('section');
    section.className = 'changelog-entry';
    const head = document.createElement('div');
    head.className = 'changelog-entry__head';
    const title = document.createElement('span');
    title.className = 'changelog-entry__title';
    title.textContent = entry.title;
    const meta = document.createElement('span');
    const date = document.createElement('span');
    date.className = 'changelog-entry__date';
    date.textContent = entry.date;
    meta.append(date);
    if (index < newCount) {
      const pill = document.createElement('span');
      pill.className = 'changelog-entry__new';
      pill.textContent = 'New';
      meta.append(' ', pill);
    }
    head.append(title, meta);

    const list = document.createElement('ul');
    for (const item of entry.items) {
      const li = document.createElement('li');
      li.textContent = item;
      list.append(li);
    }
    section.append(head, list);
    panel.append(section);
  });

  h.showOverlay({
    title: "What's new",
    body: newCount ? `${newCount} update${newCount === 1 ? '' : 's'} since your last visit.` : "You're up to date.",
    panel,
    actionLabel: 'Close',
  });
  write('changelogSeen', CHANGELOG[0].id);
}

function refreshActiveMode() {
  if (activeId) switchMode(activeId);
}

function resetAllProgress() {
  h.hideOverlay();
  write('daily', defaultDailyRecord());
  write('dailyProgressHidden', null);
  write('dailyRun', defaultDailyRunRecord());
  write('dailyRunBest', 0);
  write('drills', defaultDrillsRecord());
  write('learning', defaultLearningProgress());
  write('endlessBest', 0);
  write('achievements', []);
  write('achievementDates', {});
  refreshActiveMode();
  updateDevStatus();
}

function setDummyProgress() {
  const today = dateKey(new Date());
  const days = {};
  for (let offset = 1; offset <= 6; offset += 1) {
    days[shiftDayKey(today, -offset)] = { solved: true, word: 'QUIZ', guesses: 1 };
  }
  write('daily', {
    currentStreak: 6,
    bestStreak: 11,
    lastCompletedDate: shiftDayKey(today, -1),
    days,
  });
  write('dailyRun', { days: { [today]: { best: 240, score: 180 } } });
  write('dailyRunBest', 320);
  write('drills', { attempts: 60, correct: 55, bestStreak: 12 });
  write('learning', {
    band: 3,
    bandCorrect: 4,
    completedBands: [1, 2],
    mastered: { A: 2, AT: 3, THE: 1, QUIZ: 2 },
  });
  write('endlessBest', 275);
  write('achievements', ['first-solve', 'streak-3', 'band-clear', 'drill-accuracy-90']);
  write('achievementDates', {
    'first-solve': today,
    'streak-3': shiftDayKey(today, -1),
    'band-clear': shiftDayKey(today, -2),
    'drill-accuracy-90': shiftDayKey(today, -3),
  });
  refreshActiveMode();
  updateDevStatus();
}

function setDevMode(enabled) {
  refs.devPanel.hidden = !enabled;
  if (enabled) {
    for (const option of refs.themeOptions) option.hidden = false;
  } else {
    initTheme();
  }
  updateDevStatus();
}

function switchMode(id) {
  stopTimerClock();
  if (activeMode) activeMode.stop();
  h.hideOverlay();
  h.clearTileValues();
  activeMode = modes[id];
  activeId = id;
  for (const button of refs.modeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === id));
  }
  for (const [modeId, section] of Object.entries(extras)) {
    section.hidden = modeId !== id;
  }
  refs.playArea.hidden = false;
  refs.answer.value = '';
  h.setFeedback('');
  if (id === 'drills') {
    showDrillSetup();
  } else {
    activeMode.start();
    showModeIntro(id);
  }
  updateDevStatus();
}

refs.modeButtons.forEach((button) => {
  button.addEventListener('click', () => switchMode(button.dataset.mode));
});

refs.goButton.addEventListener('click', () => {
  if (activeMode?.reveal) activeMode.reveal();
});

refs.form.addEventListener('submit', (event) => {
  event.preventDefault();
  const raw = refs.answer.value.trim();
  if (!/^\d+$/.test(raw)) {
    h.setFeedback('Enter a whole number.', 'bad');
    return;
  }
  refs.answer.value = '';
  if (activeMode) activeMode.answer(Number(raw));
});

refs.themeToggle.addEventListener('click', () => {
  setThemeMenuOpen(!refs.themeMenu.classList.contains('is-open'));
});

refs.themeOptions.forEach((option) => {
  option.addEventListener('click', () => {
    const theme = option.dataset.themeOption;
    applyTheme(theme);
    savePrefs({ theme });
    setThemeMenuOpen(false);
  });
});

refs.levelSelect.addEventListener('click', () => {
  if (activeMode === modes.learn) modes.learn.openBands();
});

refs.tileValuesToggle.addEventListener('click', showTileValuesPanel);

refs.devThemeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const theme = button.dataset.devTheme;
    applyTheme(theme);
    savePrefs({ theme });
  });
});

refs.devDummy.addEventListener('click', setDummyProgress);
refs.devResetProgress.addEventListener('click', resetAllProgress);
refs.devResetAll.addEventListener('click', () => {
  write('prefs', { theme: defaultThemeId(), sound: true, endlessDifficulty: 'medium' });
  resetAllProgress();
  initTheme();
  applySound(readPrefs().sound);
  applyEndlessDifficulty(endlessDifficulty());
});

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey && event.shiftKey && event.key?.toLowerCase() === 'd') {
    devMode = !devMode;
    setDevMode(devMode);
  }
});

refs.soundToggle.addEventListener('click', () => {
  const enabled = !audio.isEnabled();
  applySound(enabled);
  savePrefs({ sound: enabled });
});

refs.brandTickle.addEventListener('click', tickleBrand);
refs.infoToggle.addEventListener('click', () => showModeIntro(activeId, true));
refs.changelogToggle.addEventListener('click', showChangelog);
refs.progressToggle.addEventListener('click', () => showProgress());

refs.drillTimeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    drillLimitMs = Number(button.dataset.drillTime);
    for (const option of refs.drillTimeButtons) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    refs.drillTime.textContent = drillLimitLabel(drillLimitMs);
  });
});
refs.drillStart.addEventListener('click', startDrills);
refs.drillStop.addEventListener('click', () => modes.drills.finish());

refs.endlessDifficultyButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const difficulty = button.dataset.endlessDifficulty;
    savePrefs({ endlessDifficulty: difficulty });
    applyEndlessDifficulty(difficulty);
    if (activeId === 'endless') switchMode('endless');
  });
});

refs.copyCode.addEventListener('click', async () => {
  try {
    await copyToClipboard(modes.learn.exportCode());
    h.setFeedback('Progress code copied.', 'good');
  } catch {
    h.setFeedback('Copy failed. Try again in a secure browser.', 'bad');
  }
});

refs.importToggle.addEventListener('click', () => {
  refs.importRow.hidden = !refs.importRow.hidden;
  if (!refs.importRow.hidden) refs.shareCode.focus();
});

refs.importCode.addEventListener('click', () => {
  modes.learn.importCode(refs.shareCode.value);
  refs.importRow.hidden = true;
});

refs.resetProgress.addEventListener('click', () => {
  if (window.confirm && !window.confirm('Reset all training progress?')) return;
  modes.learn.resetProgress();
});

initTheme();
applySound(readPrefs().sound);
applyEndlessDifficulty(endlessDifficulty());
switchMode('daily');
if (devMode) setDevMode(true);
