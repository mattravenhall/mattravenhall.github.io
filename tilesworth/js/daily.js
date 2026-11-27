import { WORDS } from './words.js';
import { MAX_HEARTS, errorFeedback, tileValue } from './scoring.js';
import { dateKey, dailyWord, shiftDayKey } from './schedule.js';
import { defaultDailyRecord, read, readDailyRecord, write } from './state.js';
import { streakCalendar } from './streak.js';

const DAILY_POOL = WORDS.filter((entry) => entry.band >= 4);
const PROGRESS_HIDDEN_KEY = 'dailyProgressHidden';

export function createDailyMode(h) {
  let record = defaultDailyRecord();
  let game = null;
  let progressHiddenDate = null;

  function dayDetails(cell) {
    const saved = record.days[cell.key];
    if (!saved) return '';
    const result = saved.solved ? 'Solved' : 'Missed';
    const guesses = `${saved.guesses ?? 0} ${saved.guesses === 1 ? 'guess' : 'guesses'}`;
    const elapsed = Number.isFinite(saved.elapsedMs) ? ` in ${(saved.elapsedMs / 1000).toFixed(1)}s` : '';
    return `${result} ${saved.word} with ${guesses}${elapsed}.`;
  }

  function showDayDetails(cell) {
    h.showOverlay({
      title: cell.key,
      body: dayDetails(cell),
      actionLabel: 'Close',
      onAction: () => h.showProgress('progress'),
    });
  }

  function appendCalendarCells(target) {
    for (const cell of streakCalendar(record, dateKey(new Date()))) {
      const node = document.createElement(cell ? 'button' : 'span');
      if (!cell) {
        node.className = 'streak-day streak-day--blank';
      } else {
        const details = dayDetails(cell);
        node.type = 'button';
        node.disabled = !details;
        if (details) node.addEventListener('click', () => showDayDetails(cell));
        node.className = `streak-day streak-day--${cell.status}${cell.today ? ' streak-day--today' : ''}`;
        if (details) node.title = details;
        node.setAttribute(
          'aria-label',
          `${cell.key}: ${cell.status}${details ? `, ${details}` : ''}${cell.streak ? `, ${cell.streak} in a row` : ''}`,
        );
        const number = document.createElement('span');
        number.textContent = String(cell.day);
        node.append(number);
        if (cell.streak > 0) {
          const streak = document.createElement('span');
          streak.className = 'streak-day__streak';
          streak.textContent = String(cell.streak);
          node.append(streak);
        }
      }
      target.append(node);
    }
  }

  function createProgressPanel(previousStreak = null) {
    const panel = document.createElement('div');
    panel.className = 'overlay-progress__panel';

    const meta = document.createElement('div');
    meta.className = 'overlay-progress__meta';
    const current = document.createElement('span');
    current.textContent = previousStreak === null
      ? `Current ${record.currentStreak}`
      : `Streak ${previousStreak} → ${record.currentStreak}`;
    const best = document.createElement('span');
    best.textContent = `Best ${record.bestStreak}`;
    meta.append(current, best);

    const grid = document.createElement('div');
    grid.className = 'streak-calendar';
    grid.setAttribute('aria-label', 'Last 30 days');
    appendCalendarCells(grid);

    panel.append(meta, grid);
    return panel;
  }

  function updateHud() {
    const hearts = game?.hearts ?? MAX_HEARTS;
    h.setHud({
      label: 'Day streak',
      primary: String(record.currentStreak),
      secondaryLabel: 'Hearts',
      secondary: '♥'.repeat(hearts) + '♡'.repeat(MAX_HEARTS - hearts),
    });
    h.setProgress({ value: 0, max: 1, label: '' });
  }

  function currentKey() {
    return game?.key ?? dateKey(new Date());
  }

  function hideProgressForToday() {
    progressHiddenDate = currentKey();
    write(PROGRESS_HIDDEN_KEY, progressHiddenDate);
  }

  function showResult(title, body, previousStreak = null, auto = true) {
    if (auto && progressHiddenDate === currentKey()) return;
    h.setInputEnabled(false);
    h.showOverlay({
      title,
      body,
      panel: createProgressPanel(previousStreak),
      actionLabel: 'Close',
      onAction: null,
      onDismiss: hideProgressForToday,
    });
  }

  function start() {
    record = readDailyRecord();
    progressHiddenDate = read(PROGRESS_HIDDEN_KEY, null);
    const key = dateKey(new Date());
    const entry = dailyWord(key, DAILY_POOL);
    game = { key, entry, hearts: MAX_HEARTS, guesses: 0, guessed: [], finished: false };

    h.showWord(entry.word, { showTimer: false });
    updateHud();

    const saved = record.days[key];
    if (saved) {
      game.finished = true;
      h.setInputEnabled(false);
      const body = saved.solved
        ? `You solved ${entry.word} in ${saved.guesses} ${saved.guesses === 1 ? 'try' : 'tries'}. Come back tomorrow for a new word.`
        : 'You ran out of hearts. Come back tomorrow for a new word.';
      if (progressHiddenDate === key) {
        h.setFeedback(
          saved.solved ? `Already solved — ${entry.word} = ${tileValue(entry.word)}.` : `Today is over — ${entry.word} = ${tileValue(entry.word)}.`,
          saved.solved ? 'good' : 'bad',
        );
      } else {
        showResult(saved.solved ? 'Already solved' : 'Today is over', body);
      }
    }
  }

  function answer(value) {
    if (!game || game.finished) return;
    const expected = tileValue(game.entry.word);
    if (game.guessed.includes(value)) {
      h.markRepeatGuess(value);
      h.setFeedback(`${value} already guessed — try another number.`, 'bad');
      return;
    }
    game.guessed.push(value);
    game.guesses += 1;
    h.setGuesses(game.guessed, expected);

    if (value === expected) {
      h.playSuccess();
      h.showTileValues(game.entry.word, 'good');
      const previousStreak = record.currentStreak;
      if (record.lastCompletedDate !== game.key) {
        const continued = record.lastCompletedDate === null
          || record.lastCompletedDate === shiftDayKey(game.key, -1);
        record.currentStreak = continued ? record.currentStreak + 1 : 1;
        record.lastCompletedDate = game.key;
        record.bestStreak = Math.max(record.bestStreak, record.currentStreak);
      }
      record.days[game.key] = {
        solved: true,
        word: game.entry.word,
        guesses: game.guesses,
        elapsedMs: Math.round(h.elapsedMs()),
      };
      write('daily', record);
      game.finished = true;
      updateHud();
      h.celebrate();
      h.unlock('first-solve');
      if (record.currentStreak >= 3) h.unlock('streak-3');
      if (record.currentStreak >= 7) h.unlock('streak-7');
      if (record.currentStreak >= 14) h.unlock('streak-14');
      if (h.elapsedMs() <= 2000) h.unlock('quick-solve');
      h.setFeedback(`Correct — ${game.entry.word} = ${expected}.`, 'good');
      showResult(
        'Solved!',
        `${game.entry.word} is worth ${expected}. Your day streak is now ${record.currentStreak}.`,
        previousStreak,
      );
      return;
    }

    game.hearts -= 1;
    h.playError();

    if (game.hearts === 0) {
      game.finished = true;
      h.showTileValues(game.entry.word, 'bad');
      const previousStreak = record.currentStreak;
      record.days[game.key] = {
        solved: false,
        word: game.entry.word,
        guesses: game.guesses,
        elapsedMs: Math.round(h.elapsedMs()),
      };
      record.currentStreak = 0;
      write('daily', record);
      updateHud();
      h.setFeedback(`${errorFeedback(value - expected)} Out of hearts — try again tomorrow.`, 'bad');
      showResult(
        'Out of hearts',
        'Your streak has been reset. Try again tomorrow.',
        previousStreak,
      );
      return;
    }

    updateHud();
    const remaining = `${game.hearts} ${game.hearts === 1 ? 'heart' : 'hearts'} left.`;
    h.setFeedback(`${errorFeedback(value - expected)} ${remaining}`, 'bad');
  }

  function stop() {}

  return { start, answer, stop, progressPanel: createProgressPanel };
}
