import { dateKey, shiftDayKey } from './schedule.js';

export function streakForDay(record, key) {
  let cursor = key;
  let count = 0;
  while (record?.days?.[cursor]?.solved === true) {
    count += 1;
    cursor = shiftDayKey(cursor, -1);
  }
  return count;
}

export function streakCalendar(record, todayKey = dateKey(new Date()), length = 30) {
  const days = [];
  for (let offset = length - 1; offset >= 0; offset -= 1) {
    const key = shiftDayKey(todayKey, -offset);
    const entry = record?.days?.[key];
    const status = entry?.solved === true ? 'solved' : entry?.solved === false ? 'missed' : 'pending';
    days.push({
      key,
      day: Number(key.slice(-2)),
      weekday: new Date(`${key}T12:00:00`).getDay(),
      status,
      streak: status === 'solved' ? streakForDay(record, key) : 0,
      today: key === todayKey,
    });
  }
  const leading = days[0]?.weekday ?? 0;
  return [...Array.from({ length: leading }, () => null), ...days];
}
