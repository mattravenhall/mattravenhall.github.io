export function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function hashString(value) {
  let hash = 2166136261;
  for (const character of String(value)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function dailyIndex(key, poolLength) {
  if (poolLength <= 0) return -1;
  return hashString(key) % poolLength;
}

export function dailyWord(key, pool) {
  return pool[dailyIndex(key, pool.length)] ?? null;
}

export function shiftDayKey(key, days) {
  const date = new Date(`${key}T12:00:00`);
  if (Number.isNaN(date.getTime())) return key;
  date.setDate(date.getDate() + days);
  return dateKey(date);
}
