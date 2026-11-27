export const LETTER_VALUES = Object.freeze({
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1,
  J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1,
  S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
});

const BAND_WORDS = {
  1: Object.keys(LETTER_VALUES),
  2: [
    'AT', 'IN', 'ON', 'IT', 'IS', 'AS', 'AN', 'AM', 'BE', 'BY', 'DO', 'GO',
    'HE', 'IF', 'ME', 'MY', 'NO', 'OF', 'OR', 'SO', 'TO', 'UP', 'US', 'WE',
    'OX', 'AX', 'EX', 'HI', 'LO', 'LA', 'PI',
  ],
  3: [
    'THE', 'AND', 'FOR', 'ARE', 'BUT', 'NOT', 'YOU', 'ALL', 'CAN', 'HAD',
    'HER', 'WAS', 'ONE', 'OUR', 'OUT', 'DAY', 'GET', 'HAS', 'HIM', 'HIS',
    'HOW', 'MAN', 'NEW', 'NOW', 'OLD', 'SEE', 'TWO', 'WAY', 'WHO', 'BOY',
    'DID', 'ITS', 'LET', 'PUT', 'SAY', 'SHE', 'TOO', 'USE', 'DAD', 'MOM',
    'CAT', 'DOG', 'SUN', 'RUN', 'FUN', 'TOP', 'PEN', 'MAP', 'CUP', 'BOX',
    'JET', 'JIG', 'JAM', 'ZAP', 'ZEN', 'GYM', 'ICE', 'AGE', 'EAT', 'TEA',
    'SEA', 'SKY', 'ART', 'ARM', 'EGG', 'FAN', 'WAR', 'RAW', 'LAW', 'PAY',
    'RED', 'BED', 'BAG', 'TAG', 'WIG', 'SAD', 'MAD', 'BAD', 'HAT', 'BAT',
    'RAT', 'MAT', 'PAT', 'SAT', 'FIT', 'BIT', 'HIT', 'SIT', 'LOT', 'HOT',
    'POT', 'DOT', 'CUT', 'HUT', 'NUT', 'RUT', 'YES', 'YET', 'WEB', 'WET',
    'WIN', 'WON', 'BIN', 'PIN', 'TIN', 'DEN', 'TEN', 'HEN', 'MEN',
  ],
  4: [
    'MORE', 'MOST', 'MAKE', 'LIKE', 'TIME', 'YEAR', 'GOOD', 'WORD', 'WORK',
    'LIFE', 'FORM', 'WITH', 'THIS', 'THAT', 'HIGH', 'OVER', 'PLAY', 'SAME',
    'KNOW', 'TAKE', 'QUIZ', 'JAZZ', 'JUMP', 'GOLF', 'BOOK', 'TREE', 'FISH',
    'BIRD', 'BLUE', 'GOLD', 'FIRE', 'SAND', 'MOON', 'STAR', 'RAIN', 'SNOW',
    'SHIP', 'ROCK', 'TILE', 'GAME', 'CARD', 'DOOR', 'WALL', 'ROOF', 'ROOM',
    'DESK', 'FOUR', 'FIVE', 'NINE', 'EASY', 'HARD', 'FAST', 'SLOW', 'WARM',
    'COOL', 'COLD', 'BOLD', 'LUCK', 'REST', 'WALK', 'TALK', 'READ', 'HELP',
    'OPEN', 'IDEA', 'NOTE', 'PAGE', 'LINE', 'ROAD', 'HILL', 'FARM', 'SEED',
    'WAVE', 'TIDE', 'LAKE', 'WILD', 'FREE', 'KIND', 'MIND', 'SOUL', 'LOVE',
    'HOME', 'TOWN', 'CITY', 'FACE', 'HAND', 'HEAD', 'FEET', 'EYES', 'NECK',
    'BONE', 'SKIN', 'GRAY', 'DARK', 'JACK', 'KING',
  ],
  5: [
    'HOUSE', 'CHAIR', 'TABLE', 'PLANT', 'HEART', 'WORLD', 'MUSIC', 'NIGHT',
    'LIGHT', 'WATER', 'PAPER', 'STORY', 'PLACE', 'POINT', 'SOUND', 'VALUE',
    'SCORE', 'WORDS', 'GAMES', 'TILES', 'QUILT', 'JUICE', 'PUZZLE', 'ZEBRA',
    'JAZZY', 'EXTRA', 'DREAM', 'SMILE', 'LAUGH', 'CROWN', 'BRAVE', 'QUEEN',
    'KNIGHT', 'WHITE', 'BLACK', 'GREEN', 'BROWN', 'METAL', 'STONE', 'RIVER',
    'FIELD', 'GRASS', 'FLOWER', 'CLOUD', 'STORM', 'BRUSH', 'PAINT', 'PENCIL',
    'PHONE', 'RADIO', 'CAMERA', 'TRAIN', 'PLANE', 'TRUCK', 'DRIVE', 'PARTY',
    'PEOPLE', 'CHILD', 'ADULT', 'FRIEND', 'MOTHER', 'FATHER', 'SISTER',
    'BROTHER', 'SCHOOL', 'TEACH', 'LEARN', 'STUDY', 'SQUARE', 'CIRCLE',
    'LITTLE', 'SIMPLE', 'QUIET', 'IGLOO', 'BANJO', 'WALTZ', 'BLAZE', 'GUESS',
    'QUICK', 'SEVEN', 'EIGHT', 'HUNDRED',
  ],
};

export const BANDS = Object.freeze([1, 2, 3, 4, 5]);

export const WORDS = Object.freeze(
  BANDS.flatMap((band) => BAND_WORDS[band].map((word) => ({ word, band }))),
);

export function wordsForBand(band) {
  return WORDS.filter((entry) => entry.band === band);
}

export function pickDifferent(pool, previousWord, random = Math.random) {
  const candidates = pool.filter((entry) => entry.word !== previousWord);
  const list = candidates.length > 0 ? candidates : pool;
  return list[Math.floor(random() * list.length)];
}

export function pickLearningWord(band, previousWord, random = Math.random) {
  const pool = band > 1 && random() < 0.25 ? wordsForBand(1) : wordsForBand(band);
  return pickDifferent(pool, previousWord, random);
}

const ENDLESS_LENGTHS = Object.freeze({
  easy: [4],
  medium: [5],
  high: [6, 7],
});

export function chooseEndlessWord(runIndex, random = Math.random, difficulty = 'medium') {
  const lengths = ENDLESS_LENGTHS[difficulty] ?? ENDLESS_LENGTHS.medium;
  const pool = WORDS.filter((entry) => lengths.includes(entry.word.length));
  return pool[Math.floor(random() * pool.length)];
}
