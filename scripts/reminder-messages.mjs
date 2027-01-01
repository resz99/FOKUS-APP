// Isi pesan pengingat (dipisah agar mudah dites).
import { weekDays } from '../src/lib/dates.js';
import { analyze, weekWorkout } from '../src/lib/goals.js';
import { ACCOUNTS } from '../src/lib/constants.js';
import { atRisk } from '../src/lib/routines.js';
import { plural, tr } from '../src/lib/i18n.js';

function quotaText(data, today) {
  return data.goals
    .filter((g) => g.kind === 'count' && g.source === 'content')
    .map((g) => ({ g, a: analyze(g, data, today) }))
    .filter(({ a }) => a.neededToday > 0)
    .map(({ g, a }) => `${ACCOUNTS[g.account]?.label || g.name} ${a.neededToday}`)
    .join(' · ');
}

export function buildMessage(type, data, today) {
  if (type === 'pagi') {
    const pr = (data.day.priorities || []).filter((p) => p.text);
    const q = quotaText(data, today);
    const risk = atRisk(data.tasks || [], data.days || {}, today).map((t) => t.title);
    const title = pr.length
      ? tr('☀️ Prioritasmu sudah siap', '☀️ Your priorities are ready')
      : tr('☀️ Tentukan 3 prioritas hari ini', '☀️ Choose today’s 3 priorities');
    const body = [
      pr.length ? `${tr('Mulai dari', 'Start with')}: ${pr[0].text}` : tr('Pilih maksimal 3 hal terpenting hari ini.', 'Pick up to 3 things that matter most today.'),
      q ? `${tr('Kuota konten', 'Content quota')}: ${q}` : null,
      risk.length ? `${tr('Terakhir terlewat, jangan sampai dua kali', 'Missed last time, try not to miss twice')}: ${risk.join(', ')}` : null,
    ].filter(Boolean).join('\n');
    return { title, body };
  }
  if (type === 'malam') {
    if (data.day.evaluation) return null; // sudah evaluasi → tidak perlu diingatkan
    const pr = (data.day.priorities || []).filter((p) => p.text);
    const posted = data.contents.filter((c) => c.status === 'posted' && c.postedDate === today).length;
    const prDone = pr.length ? ` · ${tr('prioritas', 'priorities')} ${pr.filter((p) => p.done).length}/${pr.length}` : '';
    return {
      title: tr('🌙 Waktunya evaluasi (1 menit)', '🌙 Time for your review (1 minute)'),
      body: tr(
        `Hari ini: ${posted} konten${prDone}. Tulis rencana besok, lalu istirahat.`,
        `Today: ${plural(posted, 'post')}${prDone}. Write tomorrow’s plan, then rest.`,
      ),
    };
  }
  // mingguan
  const days = weekDays(today);
  const posted = data.contents.filter((c) => c.status === 'posted' && c.postedDate >= days[0] && c.postedDate <= days[6]);
  const wk = weekWorkout(data.workouts, today);
  const weekly = data.goals.find((g) => g.kind === 'weekly');
  const behind = data.goals
    .map((g) => ({ g, a: analyze(g, data, today) }))
    .filter(({ a }) => a.status === 'behind')
    .map(({ g }) => g.name);
  const minutes = `${Math.round(wk.minutes)}${weekly ? `/${weekly.weeklyMinutes}` : ''}`;
  return {
    title: tr('📊 Ringkasan minggu ini', '📊 This week’s summary'),
    body: [
      tr(`Konten: ${posted.length} · Olahraga: ${minutes} menit`, `Posts: ${posted.length} · Exercise: ${minutes} minutes`),
      behind.length ? `${tr('Perlu dikejar', 'Needs catching up')}: ${behind.join(', ')}` : tr('Semua target on-track 👏', 'All goals on track 👏'),
      tr('Besok pagi jangan lupa timbang berat badan.', 'Remember to weigh yourself tomorrow morning.'),
    ].join('\n'),
  };
}


function routineBody(task, missed) {
  return [
    missed
      ? tr('Terakhir kali terlewat, jangan sampai dua kali.', 'You missed it last time, try not to miss twice.')
      : tr('Waktunya rutinitas ini. Centang di Fokus kalau sudah selesai.', 'Time for this routine. Tick it in Fokus when you are done.'),
    task.mini ? `${tr('Kalau hari ini berat, cukup 2 menit', 'If today is hard, 2 minutes is enough')}: ${task.mini}` : null,
  ].filter(Boolean).join('\n');
}

export function taskMessage(task, missed = false) {
  return {
    title: `⏰ ${task.time} · ${task.title}`,
    body: task.type === 'routine'
      ? routineBody(task, missed)
      : tr('Waktunya mengerjakan tugas ini. Centang di Fokus kalau sudah selesai.', 'Time for this task. Tick it in Fokus when you are done.'),
  };
}
