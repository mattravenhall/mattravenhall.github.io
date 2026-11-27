import { chooseEndlessWord } from './words.js';
import { dateKey, hashString } from './schedule.js';
import { readDailyRunRecord, write } from './state.js';
import { createEndlessMode } from './endless.js';

function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = value;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededRandom(key) {
  return mulberry32(hashString(`daily-run:${key}`));
}

export function createDailyRunMode(h) {
  let key = dateKey(new Date());
  let record = readDailyRunRecord();
  let random = seededRandom(key);

  const pickWord = (runIndex) => chooseEndlessWord(runIndex, random);

  function finish(game) {
    const dayBest = Math.max(record.days[key]?.best ?? 0, game.score);
    record.days[key] = { best: dayBest, score: game.score };
    write('dailyRun', record);
    h.refs.dailyRunBest.textContent = String(dayBest);
    h.unlock('daily-run');
    if (game.score >= 500) h.unlock('daily-run-500');
  }

  function prepare() {
    key = dateKey(new Date());
    record = readDailyRunRecord();
    random = seededRandom(key);
    h.refs.dailyRunBest.textContent = String(record.days[key]?.best ?? 0);
  }

  return createEndlessMode(h, {
    pickWord,
    bestKey: 'dailyRunBest',
    bestElement: h.refs.dailyRunOverall,
    onStart: prepare,
    onFinish: finish,
    random: () => random(),
  });
}
