import { saveDay } from './store.jsx';
import { toast } from '../components/ui.jsx';
import { tr } from './i18n.js';

export const MAX_PRIORITIES = 3;
const sameText = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const prioritiesIn = (day) => (day?.priorities || []).filter((p) => p.text);

// Tugas adalah sumber utamanya. text dan done di dokumen harian hanya salinan untuk notifikasi dan evaluasi.
export function prioritiesWithTasks(day, tasks) {
  return prioritiesIn(day).map((p) => {
    const task = p.taskId && tasks.find((t) => t.id === p.taskId);
    return task ? { ...p, text: task.title, done: !!task.done, task } : { text: p.text, done: !!p.done };
  });
}

export const toEntry = (task) => ({ text: task.title, done: !!task.done, taskId: task.id });

function moveTask(api, task, date) {
  if (task.dueDate === date) return;
  const patch = { dueDate: date, inCalendar: false, remindedOn: null };
  if (date > task.dueDate) patch.postponeCount = (task.postponeCount || 0) + 1;
  api.update('tasks', task.id, patch);
  if (task.inCalendar) toast(tr(`Tanggal “${task.title}” berubah. Ubah juga acaranya di Kalender iPhone.`, `The date of “${task.title}” changed. Update the event in iPhone Calendar too.`), 'info');
}

// Memakai tugas yang sudah ada (dari id atau nama yang sama) supaya tidak tercatat dua kali.
export function entryForDate(api, tasks, { text, taskId, done }, date) {
  const title = text.trim();
  const existing = taskId
    ? tasks.find((t) => t.id === taskId)
    : !done && tasks.find((t) => t.type === 'once' && !t.done && sameText(t.title, title));
  if (existing) {
    if (!existing.done) moveTask(api, existing, date);
    return toEntry(existing);
  }
  const data = {
    title, type: 'once', dueDate: date, time: null, done: !!done, doneDate: done ? date : null, postponeCount: 0, inCalendar: false,
  };
  return toEntry({ ...data, id: api.add('tasks', data).id });
}

export function uniqueEntries(list) {
  return list.filter((p, i) => p.text.trim() && list.findIndex((q) => sameText(q.text, p.text)) === i).slice(0, MAX_PRIORITIES);
}

// Menyamakan salinan di hari ini dan hari berikutnya. Hari yang sudah lewat tidak diubah supaya riwayatnya tetap.
export function syncPriority(api, days, today, task, onToday) {
  const keys = new Set([today, ...Object.keys(days).filter((k) => k > today)]);
  for (const key of keys) {
    const list = prioritiesIn(days[key]);
    const linked = list.some((p) => p.taskId === task.id);
    const wanted = key === today ? onToday : linked && task.dueDate === key;
    if (!linked && !wanted) continue;
    const priorities = !wanted ? list.filter((p) => p.taskId !== task.id)
      : linked ? list.map((p) => (p.taskId === task.id ? toEntry(task) : p))
        : [...list, toEntry(task)];
    saveDay(api, days, key, { priorities });
  }
}

export function removeTask(api, days, today, task) {
  api.remove('tasks', task.id);
  syncPriority(api, days, today, { ...task, dueDate: null }, false);
}
