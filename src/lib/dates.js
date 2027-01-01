// Semua tanggal disimpan sebagai string "YYYY-MM-DD" (waktu lokal perangkat).
import { getLang, locale, tr } from './i18n.js';

const pad = (n) => String(n).padStart(2, '0');

export function toKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function todayKey(d = new Date()) {
  return toKey(d);
}
export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}
export function diffDays(a, b) {
  // b - a dalam hari
  return Math.round((fromKey(b) - fromKey(a)) / 86400000);
}
// Minggu dimulai Senin
export function weekStart(key = todayKey()) {
  const d = fromKey(key);
  const day = (d.getDay() + 6) % 7; // Senin=0
  d.setDate(d.getDate() - day);
  return toKey(d);
}
export function weekDays(key = todayKey()) {
  const s = weekStart(key);
  return Array.from({ length: 7 }, (_, i) => addDays(s, i));
}
// Tanggal dalam satu bulan untuk kalender Senin sampai Minggu; null mengisi kotak sebelum tanggal 1.
export function monthCells(year, month) {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => toKey(new Date(year, month, i + 1)))];
}
const BULAN = {
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const HARI = {
  id: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};
// Nama hari tiga huruf, 0 = Minggu
export const dayShort = (d) => HARI[getLang()][d].slice(0, 3);
export const monthLong = (d) => d.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
export function fmtShort(key) {
  const d = fromKey(key);
  return `${d.getDate()} ${BULAN[getLang()][d.getMonth()]}`;
}
export function fmtLong(key) {
  return `${HARI[getLang()][dayOfWeek(key)]}, ${fmtDate(key)}`;
}
export const fmtTime = (hm) => (hm ? tr(hm.replace(':', '.'), hm) : '');
export function fmtDays(days = []) {
  if (days.length === 7) return tr('Setiap hari', 'Every day');
  const seninDulu = [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  return `${tr('Setiap', 'Every')} ${seninDulu.map(dayShort).join(', ')}`;
}
export function dayOfWeek(key) {
  return fromKey(key).getDay();
}
export function fmtDate(key) {
  return `${fmtShort(key)} ${fromKey(key).getFullYear()}`;
}
