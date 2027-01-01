// Hari menang: semua prioritas selesai dan minimal satu rutinitas dikerjakan (versi 2 menit dihitung).
// Kalau tidak ada rutinitas yang dijadwalkan hari itu, cukup prioritasnya.
import { weekDays } from './dates.js';
import { isExpected } from './routines.js';

const textIn = (day) => (day?.priorities || []).filter((p) => p.text);

export function dayWin(days, tasks, key) {
  const pr = textIn(days[key]);
  const priorities = pr.filter((p) => p.done).length;
  const routines = Object.values(days[key]?.routineDone || {}).filter(Boolean).length;
  const needRoutine = !routines && tasks.some((t) => t.type === 'routine' && t.active !== false && isExpected(t, key));
  const left = pr.length - priorities;
  return { total: pr.length, priorities, routines, left, needRoutine, win: pr.length > 0 && left === 0 && !needRoutine };
}

// Hal yang benar-benar selesai di minggu itu, untuk dipilih sebagai kemenangan yang diingat.
export function winCandidates(days, tasks, contents, key) {
  const week = weekDays(key);
  const routines = week.flatMap((k) => Object.entries(days[k]?.routineDone || {}).filter(([, v]) => v).map(([id]) => id));
  return [...new Set([
    ...week.flatMap((k) => textIn(days[k]).filter((p) => p.done).map((p) => p.text)),
    ...contents.filter((c) => c.status === 'posted' && week.includes(c.postedDate)).map((c) => c.title),
    ...tasks.filter((t) => routines.includes(t.id)).map((t) => t.title),
  ].filter(Boolean))];
}
