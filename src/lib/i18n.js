// Dua bahasa, ditulis berdampingan di tempat teksnya dipakai: tr('Simpan', 'Save').
// Dipakai juga oleh skrip pengingat, jadi jangan memakai React atau browser saat diimpor.
const KEY = 'fokus-lang';
export const LANGS = [{ value: 'id', label: 'Indonesia' }, { value: 'en', label: 'English' }];

let lang = 'id';
const listeners = new Set();

export const getLang = () => lang;
export const onLangChange = (cb) => { listeners.add(cb); return () => listeners.delete(cb); };
export function setLang(next) {
  lang = next === 'en' ? 'en' : 'id';
  listeners.forEach((cb) => cb());
}

export const tr = (id, en) => (lang === 'en' ? en : id);
export const locale = () => tr('id-ID', 'en-GB');
// Bentuk jamak bahasa Inggris: plural(2, 'day') = "2 days"
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function savedLang() {
  try { return localStorage.getItem(KEY) || 'id'; } catch { return 'id'; }
}

export function applyLang(next) {
  setLang(next);
  document.documentElement.lang = lang;
  try { localStorage.setItem(KEY, lang); } catch { /* penyimpanan diblokir */ }
}
