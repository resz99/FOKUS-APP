// Riwayat rutinitas. Dipakai oleh aplikasi dan skrip pengingat.
// Isi days[tanggal].routineDone[id]: true = penuh, 'mini' = versi 2 menit.
import { addDays, dayOfWeek, toKey, weekStart } from './dates.js';

export const HISTORY_WEEKS = 4;
const LOOKBACK = 60;

// daysLog menyimpan jadwal lama: [{ until: tanggal diganti, days }], urut dari yang paling lama.
// Di tanggal penggantian, hari hanya dihitung kalau ada di jadwal lama dan baru.
function wasPlanned(task, key) {
  const log = task.daysLog || [];
  const i = log.findIndex((e) => key <= e.until);
  const day = dayOfWeek(key);
  const current = (log[i + 1]?.days || task.days || []).includes(day);
  if (i < 0) return (task.days || []).includes(day);
  const before = log[i].days.includes(day);
  return key === log[i].until ? before && current : before;
}

// Hari saat rutinitas dibuat belum wajib dikerjakan.
export function isExpected(task, key) {
  return !!task.createdAt && key > toKey(new Date(task.createdAt)) && wasPlanned(task, key);
}

export function withOldDays(task, today) {
  const log = task.daysLog || [];
  return log.at(-1)?.until === today ? log : [...log, { until: today, days: task.days || [] }];
}

// 'full' | 'mini' | 'missed' | 'pending' (hari ini, belum dicentang) | null (tidak dijadwalkan)
export function routineStatus(task, days, key, today) {
  const done = days[key]?.routineDone?.[task.id];
  if (done) return done === 'mini' ? 'mini' : 'full';
  if (key > today) return null;
  if (key === today) return (task.days || []).includes(dayOfWeek(key)) ? 'pending' : null;
  return isExpected(task, key) ? 'missed' : null;
}

// Berapa kali terlewat berturut-turut sebelum hari ini.
export function missedInRow(task, days, today) {
  let n = 0;
  for (let i = 1; i <= LOOKBACK; i++) {
    const s = routineStatus(task, days, addDays(today, -i), today);
    if (s === 'missed') n++;
    else if (s) break;
  }
  return n;
}

// Rutinitas hari ini yang terakhir kali terlewat dan belum dicentang.
export function atRisk(tasks, days, today) {
  return tasks.filter((t) => t.type === 'routine' && t.active !== false
    && routineStatus(t, days, today, today) === 'pending' && missedInRow(t, days, today) > 0);
}

export function routineHistory(task, days, today) {
  const first = addDays(weekStart(today), -7 * (HISTORY_WEEKS - 1));
  const weeks = Array.from({ length: HISTORY_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => routineStatus(task, days, addDays(first, w * 7 + d), today)).filter(Boolean));
  const all = weeks.flat();
  const count = (s) => all.filter((x) => x === s).length;
  const mini = count('mini');
  const done = count('full') + mini;
  return { weeks, done, mini, total: done + count('missed') };
}
