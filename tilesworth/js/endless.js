import { chooseEndlessWord } from './words.js';
import { MAX_HEARTS, tileValue, roundScore } from './scoring.js';
import { read, write } from './state.js';

export function createEndlessMode(h, options = {}) {
  const {
    pickWord = chooseEndlessWord,
    bestKey = 'endlessBest',
    bestElement = h.refs.endlessBest,
    onStart = null,
    onFinish = null,
  } = options;

  let game = null;
  let advanceTimer = null;

  function bestScore() {
    const stored = read(bestKey, 0);
    return Number.isFinite(stored) && stored >= 0 ? stored : 0;
  }

  function updateHud() {
    const hearts = game?.hearts ?? MAX_HEARTS;
    h.setHud({
      label: 'Score',
      primary: String(game?.score ?? 0),
      secondaryLabel: 'Hearts',
      secondary: '♥'.repeat(hearts) + '♡'.repeat(MAX_HEARTS - hearts),
    });
    if (bestElement) bestElement.textContent = String(bestScore());
    const combo = game?.combo ?? 0;
    h.setProgress({
      value: Math.min(combo, 5),
      max: 5,
      label: combo > 0 ? `Combo x${combo}` : '',
    });
  }

  function nextWord() {
    game.word = pickWord(game.runIndex);
    game.runIndex += 1;
    game.hidden = !game.started;
    h.showWord(game.word.word, { hidden: game.hidden });
    updateHud();
  }

  function start() {
    if (onStart) onStart();
    game = {
      hearts: MAX_HEARTS,
      score: 0,
      combo: 0,
      runIndex: 0,
      word: null,
      hidden: true,
      started: false,
      status: 'playing',
    };
    h.setFeedback('');
    nextWord();
  }

  function reveal() {
    if (!game || game.status !== 'playing' || !game.hidden) return;
    game.started = true;
    game.hidden = false;
    h.revealWord();
  }

  function scheduleNext(delay) {
    advanceTimer = setTimeout(() => {
      advanceTimer = null;
      if (game?.status !== 'playing') return;
      nextWord();
      h.setFeedback('');
    }, delay);
  }

  function answer(value) {
    if (!game || game.status !== 'playing' || game.hidden) return;
    const word = game.word.word;
    const expected = tileValue(word);
    h.setGoVisible(false);
    h.setInputEnabled(false);

    if (value === expected) {
      game.combo += 1;
      const points = roundScore({ word, elapsedMs: h.elapsedMs(), combo: game.combo });
      game.score += points;
      h.playSuccess();
      h.celebrate();
      if (game.combo >= 5) h.unlock('combo-5');
      if (game.combo >= 10) h.unlock('combo-10');
      if (game.combo >= 20) h.unlock('combo-20');
      if (game.score >= 500) h.unlock('endless-500');
      if (game.score >= 1000) h.unlock('endless-1000');
      const comboText = game.combo > 1 ? ` · ${game.combo} in a row` : '';
      h.setFeedback(`+${points} — ${word} = ${expected}${comboText}`, 'good');
      updateHud();
      scheduleNext(900);
      return;
    }

    game.hearts -= 1;
    game.combo = 0;
    h.playError();
    h.setFeedback('Wrong — lose a heart.', 'bad');
    updateHud();

    if (game.hearts === 0) {
      game.status = 'over';
      const previousBest = bestScore();
      const best = Math.max(previousBest, game.score);
      if (game.score > previousBest) write(bestKey, game.score);
      if (bestElement) bestElement.textContent = String(best);
      if (onFinish) onFinish(game, best);
      h.showOverlay({
        title: 'Run over',
        body: `Final score: ${game.score}. Best score: ${best}.`,
        actionLabel: 'Play again',
        onAction: () => start(),
      });
      return;
    }

    scheduleNext(1300);
  }

  function stop() {
    if (advanceTimer !== null) clearTimeout(advanceTimer);
    advanceTimer = null;
  }

  return { start, answer, reveal, stop };
}
