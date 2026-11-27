import { pickDifferent, wordsForBand } from './words.js';
import { errorFeedback, expectedAnswer, modifierAmount, modifierLabel } from './scoring.js';
import { readDrillsRecord, write } from './state.js';

const MODIFIERS = Object.freeze(['letters-2', 'letters-3']);
const NEXT_DELAY_MS = 700;
const TICK_MS = 100;

export function createDrillsMode(h, options = {}) {
  const { random = Math.random, onFinish = null } = options;
  let game = null;
  let advanceTimer = null;
  let clockTimer = null;

  function clearTimers() {
    if (advanceTimer !== null) clearTimeout(advanceTimer);
    if (clockTimer !== null) clearInterval(clockTimer);
    advanceTimer = null;
    clockTimer = null;
  }

  function limitLabelFor(limitMs) {
    return limitMs ? `${limitMs / 1000}s` : 'Endless';
  }

  function remainingMs() {
    if (!game?.limitMs) return Infinity;
    return Math.max(0, game.limitMs - (performance.now() - game.startedAt));
  }

  function modifierFor(index) {
    if (index % 3 !== 0) return null;
    return MODIFIERS[Math.floor(index / 3 - 1) % MODIFIERS.length];
  }

  function accuracy() {
    if (!game?.attempts) return 0;
    return Math.round((game.correct / game.attempts) * 100);
  }

  function updateProgress(correct) {
    const record = readDrillsRecord();
    record.attempts += 1;
    if (correct) record.correct += 1;
    record.bestStreak = Math.max(record.bestStreak, game.bestStreak);
    write('drills', record);
    if (record.attempts >= 50) h.unlock('drill-50');
    if (record.bestStreak >= 10) h.unlock('drill-streak-10');
    if (record.attempts >= 20 && record.correct / record.attempts >= 0.9) h.unlock('drill-accuracy-90');
  }

  function updateHud() {
    const average = game?.attempts ? game.totalMs / game.attempts : 0;
    h.setHud({
      label: 'Streak',
      primary: String(game?.streak ?? 0),
      secondaryLabel: 'Accuracy',
      secondary: `${accuracy()}%`,
    });
    h.setProgress({ value: 0, max: 1, label: '' });
    h.refs.drillTime.textContent = game?.limitMs
      ? `${Math.ceil(remainingMs() / 1000)}s`
      : limitLabelFor(game?.limitMs ?? 0);
    h.refs.drillAttempts.textContent = String(game?.attempts ?? 0);
    h.refs.drillAverage.textContent = `${(average / 1000).toFixed(2)}s`;
    h.refs.drillBest.textContent = String(game?.bestStreak ?? 0);
  }

  function tick() {
    if (!game) return;
    if (remainingMs() === 0) {
      finish();
      return;
    }
    updateHud();
  }

  function nextWord() {
    game.index += 1;
    game.word = pickDifferent(wordsForBand(1), game.word?.word, random);
    game.modifier = modifierFor(game.index);
    game.multipliers = game.modifier ? [modifierAmount(game.modifier)] : null;
    h.showWord(game.word.word, {
      showTimer: true,
      modifier: game.modifier,
      multipliers: game.multipliers,
    });
    updateHud();
  }

  function scheduleNext() {
    if (advanceTimer !== null) clearTimeout(advanceTimer);
    advanceTimer = setTimeout(() => {
      advanceTimer = null;
      if (!game || remainingMs() === 0) return;
      h.setFeedback('');
      nextWord();
    }, NEXT_DELAY_MS);
  }

  function stats() {
    const averageMs = game?.attempts ? game.totalMs / game.attempts : 0;
    return {
      attempts: game?.attempts ?? 0,
      correct: game?.correct ?? 0,
      accuracy: accuracy(),
      averageMs,
      bestStreak: game?.bestStreak ?? 0,
      limitLabel: limitLabelFor(game?.limitMs ?? 0),
    };
  }

  function start(limitMs = 0) {
    clearTimers();
    const duration = Number(limitMs) > 0 ? Number(limitMs) : 0;
    game = {
      word: null,
      modifier: null,
      multipliers: null,
      index: 0,
      attempts: 0,
      correct: 0,
      totalMs: 0,
      streak: 0,
      bestStreak: 0,
      limitMs: duration,
      startedAt: performance.now(),
    };
    h.setFeedback('');
    clockTimer = setInterval(tick, TICK_MS);
    nextWord();
  }

  function answer(value) {
    if (!game || remainingMs() === 0) return;
    const word = game.word.word;
    const expected = expectedAnswer(word, game.multipliers, game.modifier);
    const elapsed = h.elapsedMs();
    game.totalMs += elapsed;
    game.attempts += 1;
    h.setInputEnabled(false);
    h.setGuesses([value], expected);

    if (value === expected) {
      game.correct += 1;
      game.streak += 1;
      game.bestStreak = Math.max(game.bestStreak, game.streak);
      h.playSuccess();
      h.showTileValues(word, 'good', game.multipliers, game.modifier);
      h.celebrate();
      h.setFeedback(`+${expected} in ${(elapsed / 1000).toFixed(1)}s · ${accuracy()}% accurate`);
    } else {
      game.streak = 0;
      h.playError();
      h.showTileValues(word, 'bad', game.multipliers, game.modifier);
      h.setFeedback(`${errorFeedback(value - expected)} — ${word} = ${expected}. ${accuracy()}% accurate`);
    }
    updateProgress(value === expected);
    updateHud();
    scheduleNext();
  }

  function stop() {
    clearTimers();
    game = null;
    updateHud();
  }

  function finish() {
    if (!game) return;
    const summary = stats();
    stop();
    if (onFinish) onFinish(summary);
  }

  return { start, answer, stop, finish };
}
