import { BANDS, pickLearningWord } from './words.js';
import { curveModifier, errorFeedback, expectedAnswer, letterBoosts, modifierLabel } from './scoring.js';
import {
  decodeProgress,
  defaultLearningProgress,
  encodeProgress,
  readLearningProgress,
  write,
} from './state.js';

const BAND_SIZE = 10;
const WRONG_DELAY_MS = 1200;
const CORRECT_DELAY_MS = 950;
const LOCK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';

export function createLearningMode(h) {
  const overview = document.createElement('div');
  overview.className = 'band-overview';
  overview.setAttribute('aria-label', 'Bands');

  let progress = defaultLearningProgress();
  let word = null;
  let guesses = [];
  let currentModifier = null;
  let currentMultipliers = null;
  let sessionKey = null;
  let valueTimer = null;

  function clearValueTimer() {
    if (valueTimer !== null) clearTimeout(valueTimer);
    valueTimer = null;
  }

  function updateHud() {
    h.setHud({
      label: 'Band',
      primary: `${progress.band} / 5`,
      secondaryLabel: 'This band',
      secondary: `${Math.min(progress.bandCorrect, BAND_SIZE)} / ${BAND_SIZE}`,
    });
    const correct = Math.min(progress.bandCorrect, BAND_SIZE);
    h.setProgress({
      value: correct,
      max: BAND_SIZE,
      label: `Band ${progress.band}: ${correct} / ${BAND_SIZE} mastered`,
    });
  }

  function updateExtras() {
    h.refs.learningMastered.textContent = String(Object.keys(progress.mastered).length);
    h.refs.shareCode.value = encodeProgress(progress);
  }

  function renderOverview() {
    overview.replaceChildren();
    for (const band of BANDS) {
      const done = progress.completedBands.includes(band);
      const locked = band > progress.band;
      const count = band === progress.band ? progress.bandCorrect : 0;
      const button = document.createElement('button');
      button.type = 'button';
      button.disabled = locked;
      button.className = `band-tile${done ? ' band-tile--done' : ''}${band === progress.band ? ' band-tile--current' : ''}${locked ? ' band-tile--locked' : ''}`;
      button.setAttribute(
        'aria-label',
        locked
          ? `Band ${band}, locked. Complete the current band to unlock it.`
          : `Band ${band}, ${done ? 'completed' : `${count} of ${BAND_SIZE}`}. Jump to band.`,
      );
      if (!locked) {
        button.addEventListener('click', () => {
          h.hideOverlay();
          jumpToBand(band);
        });
      }
      const number = document.createElement('span');
      if (locked) {
        number.className = 'band-tile__icon';
        number.innerHTML = LOCK_ICON;
      } else {
        number.textContent = String(band);
      }
      const caption = document.createElement('small');
      caption.textContent = locked ? 'locked' : done ? 'done' : `${Math.min(count, BAND_SIZE)}/${BAND_SIZE}`;
      button.append(number, caption);
      overview.append(button);
    }
  }

  function openBands() {
    renderOverview();
    const panel = document.createElement('div');
    panel.className = 'overlay-progress__panel';
    const meta = document.createElement('div');
    meta.className = 'overlay-progress__meta';
    const current = document.createElement('span');
    current.textContent = `Band ${progress.band} / ${BANDS.length}`;
    const mastered = document.createElement('span');
    mastered.textContent = `Mastered ${Object.keys(progress.mastered).length}`;
    meta.append(current, mastered);
    panel.append(meta, overview);
    h.showOverlay({
      title: 'Bands',
      body: 'Tap a current or completed band to play it.',
      panel,
      actionLabel: 'Close',
    });
  }

  function progressKey(currentProgress) {
    return `${currentProgress.band}:${currentProgress.bandCorrect}`;
  }

  function renderCurrentWord() {
    h.showWord(word.word, {
      showTimer: false,
      modifier: currentModifier,
      multipliers: currentMultipliers,
    });
    h.setGuesses(guesses, expectedAnswer(word.word, currentMultipliers, currentModifier));
  }

  function nextWord() {
    word = pickLearningWord(progress.band, word?.word);
    guesses = [];
    currentModifier = progress.band >= 3 ? curveModifier(progress.bandCorrect + 1, 3) : null;
    currentMultipliers = letterBoosts(word.word, currentModifier);
    if (currentMultipliers?.every((value) => value === 1)) currentModifier = null;
    sessionKey = progressKey(progress);
    renderCurrentWord();
    updateHud();
  }

  function start() {
    clearValueTimer();
    progress = readLearningProgress();
    h.setFeedback('');
    updateExtras();
    renderOverview();
    if (word && sessionKey === progressKey(progress)) {
      renderCurrentWord();
      updateHud();
    } else {
      nextWord();
    }
  }

  function jumpToBand(band) {
    if (!BANDS.includes(band) || band > progress.band) {
      h.setFeedback(`Band ${band} is locked.`, 'bad');
      return false;
    }
    clearValueTimer();
    progress.band = band;
    progress.bandCorrect = 0;
    write('learning', progress);
    updateHud();
    updateExtras();
    renderOverview();
    h.setFeedback(`Band ${band} selected.`, 'good');
    nextWord();
    return true;
  }

  function resetProgress() {
    clearValueTimer();
    progress = defaultLearningProgress();
    write('learning', progress);
    updateHud();
    updateExtras();
    renderOverview();
    h.setFeedback('Training progress reset.', 'good');
    nextWord();
  }

  function answer(value) {
    if (!word || valueTimer !== null) return;
    const expected = expectedAnswer(word.word, currentMultipliers, currentModifier);
    const modifierSuffix = modifierLabel(currentModifier) ? ` (${modifierLabel(currentModifier)})` : '';
    if (guesses.includes(value)) {
      h.markRepeatGuess(value);
      h.setFeedback(`${value} already guessed — try another number.`, 'bad');
      return;
    }
    guesses.push(value);
    h.setGuesses(guesses, expected);
    clearValueTimer();
    h.setInputEnabled(false);

    if (value !== expected) {
      h.playError();
      h.showTileValues(word.word, 'bad', currentMultipliers, currentModifier);
      h.setFeedback(`${errorFeedback(value - expected)} — ${word.word} = ${expected}${modifierSuffix}. Try again.`, 'bad');
      valueTimer = setTimeout(() => {
        valueTimer = null;
        h.clearTileValues();
        h.setInputEnabled(true);
      }, WRONG_DELAY_MS);
      return;
    }

    const completedBand = progress.band;
    progress.mastered[word.word] = (progress.mastered[word.word] ?? 0) + 1;
    progress.bandCorrect += 1;
    let completed = false;
    let advanced = false;
    if (progress.bandCorrect >= BAND_SIZE) {
      completed = true;
      progress.completedBands = [...new Set([...progress.completedBands, completedBand])];
      if (progress.band < 5) {
        progress.band += 1;
        progress.bandCorrect = 0;
        advanced = true;
      }
    }
    write('learning', progress);
    h.playSuccess();
    h.celebrate();
    if (completed) {
      h.unlock('band-clear');
      h.showUnlock(advanced ? `Band ${progress.band} unlocked!` : 'All bands complete!');
    }
    if (progress.completedBands.length === BANDS.length) h.unlock('band-master');
    if (Object.keys(progress.mastered).length >= 25) h.unlock('learn-25');
    h.showTileValues(word.word, 'good', currentMultipliers, currentModifier);
    h.setFeedback(
      !completed
        ? `Correct — ${word.word} = ${expected}${modifierSuffix}.`
        : advanced
          ? `Band ${completedBand} complete — band ${progress.band} unlocked! ${word.word} = ${expected}${modifierSuffix}.`
          : `Band ${completedBand} complete! ${word.word} = ${expected}${modifierSuffix}.`,
      'good',
    );
    updateExtras();
    renderOverview();
    valueTimer = setTimeout(() => {
      valueTimer = null;
      h.clearTileValues();
      h.setFeedback('');
      nextWord();
    }, CORRECT_DELAY_MS);
  }

  function exportCode() {
    return encodeProgress(progress);
  }

  function importCode(code) {
    const imported = decodeProgress(code);
    if (!imported) {
      h.setFeedback('That progress code is not valid.', 'bad');
      return false;
    }
    clearValueTimer();
    word = null;
    write('learning', imported);
    progress = readLearningProgress();
    updateExtras();
    h.setFeedback(`Progress restored — band ${progress.band}.`, 'good');
    renderOverview();
    nextWord();
    return true;
  }

  function stop() {
    clearValueTimer();
    h.clearTileValues();
  }

  return { start, answer, stop, exportCode, importCode, jumpToBand, resetProgress, openBands };
}
