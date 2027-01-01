import { useEffect, useRef, useState } from 'react';
import { useData, saveDay } from '../lib/store.jsx';
import { analyze, weekWorkout } from '../lib/goals.js';
import { MAX_PRIORITIES, entryForDate, prioritiesIn, prioritiesWithTasks, removeTask, syncPriority, toEntry, uniqueEntries } from '../lib/priorities.js';
import { missedInRow, withOldDays } from '../lib/routines.js';
import { dayWin } from '../lib/wins.js';
import { todayKey, addDays, dayShort, fmtDays, fmtLong, fmtShort, fmtTime, dayOfWeek } from '../lib/dates.js';
import { ACCOUNTS } from '../lib/constants.js';
import { plural, tr } from '../lib/i18n.js';
import { AccountMarker, Check, Chip, Empty, Field, FieldGroup, Figure, Modal, Progress, Section, Segmented, toast, fmtMin } from '../components/ui.jsx';
import { IconCalendar, IconClose, IconToday } from '../components/icons.jsx';
import { PostModal } from '../components/ContentForms.jsx';
import CalendarModal from '../components/CalendarModal.jsx';
import Tally from '../components/Tally.jsx';

export default function Today() {
  const today = todayKey();
  return (
    <div className="page">
      <DayHead today={today} />
      <div className="columns today">
        <Priorities today={today} />
        <Quota today={today} />
        <Tasks today={today} />
        <Routines today={today} />
        <WorkoutMini today={today} />
      </div>
    </div>
  );
}

function DayHead({ today }) {
  const { days, tasks, contents } = useData();
  const { total, priorities, routines, left, needRoutine, win } = dayWin(days, tasks, today);
  const posted = contents.filter((c) => c.status === 'posted' && c.postedDate === today).length;
  const date = useRef(null);
  const wasWin = useRef(win);
  const [marked, setMarked] = useState(win);

  useEffect(() => {
    const isNew = win && !wasWin.current;
    wasWin.current = win;
    if (!win) return setMarked(false);
    if (isNew) toast(tr('Hari ini menang. Tanggalnya sudah distabilo.', 'You won today. The date is highlighted.'), 'win');
    // Centang terakhir sering ada jauh di bawah, jadi sapuannya menunggu sampai tanggalnya terlihat
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setMarked(true); io.disconnect(); } }, { threshold: 1 });
    io.observe(date.current);
    return () => io.disconnect();
  }, [win]);

  let note = '';
  if (win) {
    const done = [
      tr(`${priorities} prioritas`, plural(priorities, 'priority', 'priorities')),
      posted && tr(`${posted} konten`, plural(posted, 'post')),
      routines && tr(`${routines} rutinitas`, plural(routines, 'routine')),
    ].filter(Boolean).join(', ');
    note = `${tr('Hari ini menang', 'You won today')}: ${done}.`;
  } else if (left) {
    note = tr(
      `${left} prioritas lagi${needRoutine ? ' dan 1 rutinitas' : ''} untuk menang hari ini.`,
      `${plural(left, 'more priority', 'more priorities')}${needRoutine ? ' and 1 routine' : ''} to win today.`,
    );
  } else if (total) note = tr('Tinggal 1 rutinitas untuk menang hari ini. Versi 2 menit juga dihitung.', 'Just 1 routine left to win today. The 2-minute version counts too.');

  const [hari, tanggal] = fmtLong(today).split(', ');
  return (
    <div className="page-head">
      <div>
        <h1><span ref={date} className={marked ? 'sweep on' : 'sweep'}>{hari}, <span className="muted-part">{tanggal}</span></span></h1>
        {note && <p>{note}</p>}
      </div>
    </div>
  );
}

// ---------------- 3 Prioritas ----------------
const emptySlots = () => Array.from({ length: MAX_PRIORITIES }, () => ({ text: '' }));

function Priorities({ today }) {
  const { days, tasks, api } = useData();
  const pr = prioritiesWithTasks(days[today], tasks);
  const [form, setForm] = useState(null);
  const [editing, setEditing] = useState(null);
  const [calFor, setCalFor] = useState(null);

  const startEdit = () => setForm({
    slots: emptySlots().map((s, i) => (pr[i] ? { text: pr[i].text, done: pr[i].done, taskId: pr[i].task?.id, filled: true } : s)),
    before: pr.map((p) => p.text),
  });
  const toggle = (i) => {
    const p = pr[i];
    const done = !p.done;
    if (p.task) {
      api.update('tasks', p.task.id, { done, doneDate: done ? today : null });
      syncPriority(api, days, today, { ...p.task, done }, true);
    } else {
      saveDay(api, days, today, { priorities: prioritiesIn(days[today]).map((x, j) => (j === i ? { ...x, done } : x)) });
    }
    if (done && pr.every((x, j) => j === i || x.done) && dayWin(days, tasks, today).needRoutine) {
      toast(tr('Semua prioritas selesai. Tinggal 1 rutinitas untuk menang hari ini.', 'All priorities done. Just 1 routine left to win today.'), 'success');
    }
  };
  // Prioritas dari versi lama belum punya tugas, jadi dibuatkan saat pertama kali dibuka.
  const open = (i) => {
    const p = pr[i];
    if (p.task) return setEditing(p.task);
    const entry = entryForDate(api, tasks, p, today);
    saveDay(api, days, today, { priorities: prioritiesIn(days[today]).map((x, j) => (j === i ? entry : x)) });
    setEditing(tasks.find((t) => t.id === entry.taskId)
      || { id: entry.taskId, title: entry.text, type: 'once', dueDate: today, time: null, done: entry.done });
  };

  if (form || pr.length === 0) {
    return <PriorityForm today={today} pr={pr} form={form || { slots: emptySlots(), before: [] }} setForm={setForm} />;
  }
  const next = pr.findIndex((p) => !p.done);
  return (
    <Section title={tr('3 prioritas hari ini', '3 priorities for today')} className="s-prio"
      action={<button type="button" className="link-btn" onClick={startEdit}>{tr('Ubah', 'Edit')}</button>}>
      <ol className="prio">
        {pr.map((p, i) => (
          <li key={p.task?.id || p.text}>
            <Check large checked={p.done} onChange={() => toggle(i)} label={p.text} />
            <div className="row-body">
              <button type="button" className={p.done ? 'prio-text done' : 'prio-text'} onClick={() => open(i)}>
                {i === next ? <span className="mark">{p.text}</span> : p.text}
              </button>
              {p.task?.dueDate > today && !p.done && <p className="prio-time">{tr('Dipindah ke', 'Moved to')} {fmtShort(p.task.dueDate)}</p>}
              {p.task?.time
                ? <p className="prio-time"><span className="row-time">{fmtTime(p.task.time)}</span>{!p.done && <ReminderInfo t={p.task} />}</p>
                : !p.done && <button type="button" className="link-btn prio-remind" aria-label={`${tr('Pasang pengingat untuk', 'Set a reminder for')} ${p.text}`} onClick={() => open(i)}>{tr('Pasang pengingat', 'Set a reminder')}</button>}
            </div>
            {p.task && !p.done && <CalendarButton t={p.task} onCal={() => setCalFor(p.task)} />}
          </li>
        ))}
      </ol>
      {editing && <TaskModal today={today} task={editing} onClose={() => setEditing(null)} onCreated={(t) => t.time && setCalFor(t)} />}
      {calFor && <CalendarModal task={calFor} today={today} onClose={() => setCalFor(null)} />}
    </Section>
  );
}

function PriorityForm({ today, pr, form, setForm }) {
  const { days, tasks, api } = useData();
  const { slots, before } = form;
  const setSlot = (i, slot) => setForm({ before, slots: slots.map((s, j) => (j === i ? slot : s)) });
  const free = slots.findIndex((s) => !s.text.trim());
  const choices = free < 0 ? [] : tasks
    .filter((t) => t.type === 'once' && !t.done && t.dueDate <= today && !slots.some((s) => s.taskId === t.id))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || byTime(a, b));

  const save = () => {
    // Prioritas yang ditambahkan dari "Tambah tugas" selagi formulir ini terbuka tetap dipertahankan
    const added = pr.filter((p) => !before.includes(p.text)).map((p) => ({ ...p, taskId: p.task?.id }));
    const list = uniqueEntries([...slots, ...added]).map((s) => {
      const kept = pr.find((p) => p.task && p.task.id === s.taskId);
      return kept ? toEntry(kept.task) : entryForDate(api, tasks, s, today);
    });
    saveDay(api, days, today, { priorities: list });
    setForm(null);
  };

  return (
    <Section title={tr('3 prioritas hari ini', '3 priorities for today')} className="s-prio">
      <div className="prio-form">
        <p className="note">{pr.length
          ? tr('Prioritas yang dikeluarkan tetap tersimpan di daftar Tugas.', 'Priorities you remove stay in the Tasks list.')
          : tr('Pilih maksimal 3 hal terpenting. Pengingatnya bisa dipasang setelah disimpan.', 'Pick up to 3 things that matter most. You can set reminders after saving.')}</p>
        {slots.map((s, i) => (
          <div key={i} className="numbered-input">
            <span aria-hidden="true">{i + 1}</span>
            {s.filled ? (
              <>
                <p className="slot-text">{s.text}</p>
                <button type="button" className="icon-btn" aria-label={tr(`Keluarkan ${s.text} dari prioritas`, `Remove ${s.text} from priorities`)} onClick={() => setSlot(i, { text: '', focus: true })}><IconClose /></button>
              </>
            ) : (
              <input value={s.text} aria-label={`${tr('Prioritas', 'Priority')} ${i + 1}`} autoFocus={s.focus}
                onChange={(e) => setSlot(i, { text: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && slots.some((x) => x.text.trim()) && save()} />
            )}
          </div>
        ))}
        {choices.length > 0 && (
          <FieldGroup label={tr('Ambil dari tugas yang sudah ada', 'Pick from your existing tasks')}>
            <div className="chips">
              {choices.map((t) => (
                <button key={t.id} type="button" className="chip" onClick={() => setSlot(free, { text: t.title, taskId: t.id, filled: true })}>{t.title}</button>
              ))}
            </div>
          </FieldGroup>
        )}
        <div className="actions">
          {pr.length > 0 && <button type="button" className="btn btn-plain" onClick={() => setForm(null)}>{tr('Batal', 'Cancel')}</button>}
          <button type="button" className="btn btn-primary" onClick={save} disabled={!pr.length && !slots.some((s) => s.text.trim())}>{tr('Simpan prioritas', 'Save priorities')}</button>
        </div>
      </div>
    </Section>
  );
}

// ---------------- Kuota konten otomatis ----------------
function Quota({ today }) {
  const data = useData();
  const [postFor, setPostFor] = useState(null);
  const rows = data.goals
    .filter((g) => g.kind === 'count' && g.source === 'content')
    .map((g) => ({ g, a: analyze(g, data, today) }))
    .filter(({ a }) => a.status !== 'notstarted');
  if (!rows.length) return null;
  return (
    <Section title={tr('Kuota konten hari ini', 'Today’s content quota')} className="s-quota">
      <ul className="quota-list">
        {rows.map(({ g, a }) => {
          const need = a.neededToday + a.doneToday;
          const name = ACCOUNTS[g.account]?.label;
          const open = a.status !== 'done' && a.status !== 'ended';
          return (
            <li key={g.id} className="quota">
              <div className="quota-name"><AccountMarker account={g.account} /> {name}</div>
              <div className="quota-count">
                {open && <Tally done={a.doneToday} total={need} label={`${name}: ${tr(`${a.doneToday} dari ${need} konten hari ini`, `${a.doneToday} of ${plural(need, 'post')} today`)}`} />}
                <span className="small">
                  {a.status === 'done' ? tr('Target tercapai', 'Goal reached') : a.status === 'ended' ? tr('Tenggat sudah lewat', 'Deadline has passed')
                    : a.neededToday === 0 ? tr('Kuota hari ini selesai', 'Today’s quota is done') : `${a.doneToday} ${tr('dari', 'of')} ${need}`}
                </span>
              </div>
              <p className="small muted">{tr(
                `Total ${a.current} dari ${a.target}, sisa ${a.daysLeft} hari`,
                `${a.current} of ${a.target} in total, ${plural(a.daysLeft, 'day')} left`,
              )}</p>
              {a.status !== 'done' && (
                <button type="button" className="btn" onClick={() => setPostFor(g.account)} aria-label={`${tr('Catat posting', 'Log a post')} ${name}`}>{tr('Catat posting', 'Log a post')}</button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="note">{tr('Kuota dihitung dari sisa target dibagi sisa hari. Kalau kemarin kurang, hari ini ikut naik.', 'The quota is what is left of the goal divided by the days left. If yesterday fell short, today goes up.')}</p>
      {postFor && <PostModal account={postFor} onClose={() => setPostFor(null)} />}
    </Section>
  );
}

// ---------------- Tugas sekali jadi ----------------
const byTime = (a, b) => (a.time || '99:99').localeCompare(b.time || '99:99');

function CalendarButton({ t, onCal }) {
  if (!t.time) return null;
  const label = t.inCalendar
    ? `${t.title}: ${tr('sudah di Kalender', 'already in Calendar')}`
    : tr(`Tambah ${t.title} ke Kalender`, `Add ${t.title} to Calendar`);
  return (
    <button type="button" className="icon-btn" onClick={onCal} aria-label={label}
      title={t.inCalendar ? tr('Sudah di Kalender', 'Already in Calendar') : tr('Tambah ke Kalender', 'Add to Calendar')}>
      {t.inCalendar ? <IconToday /> : <IconCalendar />}
    </button>
  );
}

function TaskTitle({ t }) {
  return <span className="row-title">{t.time && <span className="row-time">{fmtTime(t.time)}</span>}{t.title}</span>;
}

function ReminderInfo({ t }) {
  return <span>{t.inCalendar ? tr('Diingatkan Kalender iPhone', 'Reminder from iPhone Calendar') : tr('Diingatkan notifikasi Fokus', 'Reminder from Fokus')}</span>;
}

function Tasks({ today }) {
  const { tasks, days, api } = useData();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [calFor, setCalFor] = useState(null);
  const [stuck, setStuck] = useState(null);
  const [showUpcoming, setShowUpcoming] = useState(false);
  // Prioritas hari ini sudah tampil di bagian atas halaman
  const priorityIds = prioritiesIn(days[today]).map((p) => p.taskId);
  const once = tasks.filter((t) => t.type === 'once');
  const others = once.filter((t) => !priorityIds.includes(t.id));
  const active = others.filter((t) => !t.done && t.dueDate <= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || byTime(a, b));
  const upcoming = once.filter((t) => !t.done && t.dueDate > today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || byTime(a, b));
  const doneToday = others.filter((t) => t.done && t.doneDate === today);

  const complete = (t) => api.update('tasks', t.id, { done: true, doneDate: today });
  const undo = (t) => api.update('tasks', t.id, { done: false, doneDate: null });
  const postpone = (t) => {
    const n = (t.postponeCount || 0) + 1;
    api.update('tasks', t.id, { dueDate: addDays(today, 1), postponeCount: n, inCalendar: false });
    if (n >= 3) toast(tr(`Tugas ini sudah ditunda ${n}x. Coba pecah jadi langkah kecil.`, `This task has been put off ${n} times. Try splitting it into a small step.`), 'warn');
    else if (t.inCalendar) toast(tr('Ditunda ke besok. Jangan lupa ubah acaranya di Kalender iPhone.', 'Moved to tomorrow. Remember to change the event in iPhone Calendar.'), 'info');
  };

  return (
    <Section title={tr('Tugas', 'Tasks')} className="s-tasks" action={<button type="button" className="btn" onClick={() => setAdding(true)}>{tr('Tambah tugas', 'Add task')}</button>}>
      {!active.length && !doneToday.length && <Empty>{priorityIds.length ? tr('Tidak ada tugas lain untuk hari ini.', 'No other tasks for today.') : tr('Tidak ada tugas untuk hari ini.', 'No tasks for today.')}</Empty>}
      <ul className="rows">
        {active.map((t) => (
          <li key={t.id}>
            <Check checked={false} onChange={() => complete(t)} label={t.title} />
            <div className="row-body">
              <button type="button" className="row-main" onClick={() => setEditing(t)}>
                <TaskTitle t={t} />
                <span className="meta">
                  {t.dueDate < today && <span className="danger-text">{tr('Terlambat sejak', 'Overdue since')} {fmtShort(t.dueDate)}</span>}
                  {t.postponeCount > 0 && <span>{tr('Ditunda', 'Put off')} {t.postponeCount}x</span>}
                  {t.time && <ReminderInfo t={t} />}
                </span>
              </button>
              {t.postponeCount >= 3 && (
                <button type="button" className="link-btn" onClick={() => setStuck(t)}>{tr('Atasi tugas yang tertunda ini', 'Get this task unstuck')}</button>
              )}
            </div>
            <CalendarButton t={t} onCal={() => setCalFor(t)} />
            <button type="button" className="btn btn-plain" onClick={() => postpone(t)} aria-label={tr(`Tunda ${t.title} ke besok`, `Move ${t.title} to tomorrow`)}>{tr('Besok', 'Tomorrow')}</button>
          </li>
        ))}
        {doneToday.map((t) => (
          <li key={t.id}>
            <Check checked onChange={() => undo(t)} label={t.title} />
            <div className="row-main done"><TaskTitle t={t} /></div>
          </li>
        ))}
      </ul>
      {upcoming.length > 0 && (
        <div>
          <button type="button" className="link-btn" aria-expanded={showUpcoming} onClick={() => setShowUpcoming((s) => !s)}>
            {showUpcoming ? tr('Sembunyikan', 'Hide') : tr('Lihat', 'Show')} {tr(`${upcoming.length} tugas mendatang`, plural(upcoming.length, 'upcoming task'))}
          </button>
          {showUpcoming && (
            <ul className="rows">
              {upcoming.map((t) => (
                <li key={t.id}>
                  <span className="row-date">{fmtShort(t.dueDate)}</span>
                  <button type="button" className="row-main" onClick={() => setEditing(t)}><TaskTitle t={t} /></button>
                  <CalendarButton t={t} onCal={() => setCalFor(t)} />
                  <button type="button" className="icon-btn" aria-label={`${tr('Hapus', 'Delete')} ${t.title}`} onClick={() => removeTask(api, days, today, t)}><IconClose /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {adding && <TaskModal today={today} onClose={() => setAdding(false)} onCreated={(t) => t.time && setCalFor(t)} />}
      {editing && <TaskModal today={today} task={editing} onClose={() => setEditing(null)} onCreated={(t) => t.time && setCalFor(t)} />}
      {calFor && <CalendarModal task={calFor} today={today} onClose={() => setCalFor(null)} />}
      {stuck && <StuckModal task={stuck} today={today} onClose={() => setStuck(null)} />}
    </Section>
  );
}

function StuckModal({ task, today, onClose }) {
  const { api } = useData();
  const [step, setStep] = useState('');
  const [date, setDate] = useState(addDays(today, 1));
  const split = () => {
    if (!step.trim()) return toast(tr('Tulis langkah kecil pertamanya', 'Write the first small step'), 'error');
    api.add('tasks', { title: `${step.trim()} (${tr('langkah', 'step')} 1: ${task.title})`, type: 'once', dueDate: today, done: false, postponeCount: 0 });
    api.update('tasks', task.id, { postponeCount: 0, dueDate: addDays(today, 1) });
    toast(tr('Langkah kecil ditambahkan untuk hari ini', 'Small step added for today'), 'success');
    onClose();
  };
  return (
    <Modal title={tr('Tugas ini terus tertunda', 'This task keeps slipping')} onClose={onClose}>
      <p>{tr(
        `“${task.title}” sudah ditunda ${task.postponeCount}x. Biasanya tugasnya terlalu besar, belum jelas, atau memang tidak penting. Pilih salah satu:`,
        `“${task.title}” has been put off ${task.postponeCount} times. Usually that means it is too big, unclear, or not important. Choose one:`,
      )}</p>
      <div className="option">
        <h3>{tr('Pecah jadi langkah kecil', 'Split off a small step')}</h3>
        <Field label={tr('Langkah pertama, 5 sampai 15 menit', 'First step, 5 to 15 minutes')}>
          <input value={step} onChange={(e) => setStep(e.target.value)} placeholder={tr('mis. Buka file dan tulis 3 poin', 'e.g. Open the file and write 3 points')} />
        </Field>
        <button type="button" className="btn btn-primary" onClick={split}>{tr('Kerjakan langkah ini hari ini', 'Do this step today')}</button>
      </div>
      <div className="option">
        <h3>{tr('Pilih tanggal baru', 'Pick a new date')}</h3>
        <div className="inline-form">
          <input type="date" value={date} aria-label={tr('Tanggal baru', 'New date')} onChange={(e) => setDate(e.target.value)} />
          <button type="button" className="btn" onClick={() => { api.update('tasks', task.id, { dueDate: date, postponeCount: 0 }); onClose(); }}>{tr('Jadwalkan', 'Schedule')}</button>
        </div>
      </div>
      <div className="option">
        <h3>{tr('Hapus karena tidak penting', 'Delete it because it is not important')}</h3>
        <button type="button" className="btn btn-danger" onClick={() => { api.remove('tasks', task.id); onClose(); }}>{tr('Hapus tugas', 'Delete task')}</button>
      </div>
    </Modal>
  );
}

export function TaskModal({ today, onClose, defaultType = 'once', task, onCreated }) {
  const { api, days } = useData();
  const [type, setType] = useState(task?.type || defaultType);
  const [title, setTitle] = useState(task?.title || '');
  const [due, setDue] = useState(task?.dueDate || today);
  const [time, setTime] = useState(task?.time || '');
  const [daysSel, setDaysSel] = useState(task?.days || [1, 2, 3, 4, 5]);
  const [cue, setCue] = useState(task?.cue || '');
  const [mini, setMini] = useState(task?.mini || '');
  const [prioChoice, setPrioChoice] = useState(null);
  const todays = prioritiesIn(days[today]);
  const wasPriority = !!task && todays.some((p) => p.taskId === task.id);
  const isPriority = prioChoice ?? wasPriority;
  const full = !wasPriority && todays.length >= MAX_PRIORITIES;
  const save = () => {
    if (!title.trim()) return toast(tr('Isi nama tugas dulu', 'Enter a name first'), 'error');
    if (type === 'routine' && !daysSel.length) return toast(tr('Pilih minimal 1 hari', 'Pick at least 1 day'), 'error');
    const data = type === 'once'
      ? { title: title.trim(), type, dueDate: due, time: time || null }
      : {
        title: title.trim(), type, days: [...daysSel].sort(), time: time || null, active: true,
        cue: cue.trim().replace(/^(setelah|sesudah|after)\s+/i, ''), mini: mini.trim(),
      };
    const dueToday = type === 'once' && due <= today;
    const onToday = dueToday ? isPriority && !full : wasPriority && task.dueDate === due;
    if (onToday && !wasPriority) data.dueDate = today;
    if (task) {
      const scheduleChanged = (task.time || null) !== data.time || (type === 'once' ? task.dueDate !== data.dueDate : String(task.days) !== String(data.days));
      if (scheduleChanged && task.inCalendar) {
        data.inCalendar = false;
        toast(tr('Jadwal berubah. Hapus acara lama di Kalender iPhone, lalu tambahkan lagi.', 'The schedule changed. Delete the old event in iPhone Calendar, then add it again.'), 'warn');
      }
      if (scheduleChanged) data.remindedOn = null;
      if (type === 'routine' && String(task.days) !== String(data.days)) data.daysLog = withOldDays(task, today);
      api.update('tasks', task.id, data);
      if (type === 'once') syncPriority(api, days, today, { ...task, ...data }, onToday);
      onClose();
      if (scheduleChanged && data.time && onCreated) onCreated({ ...task, ...data });
      return;
    }
    const extra = type === 'once' ? { done: false, postponeCount: 0 } : {};
    const p = api.add('tasks', { ...data, ...extra, inCalendar: false });
    if (onToday) syncPriority(api, days, today, { id: p.id, ...data, ...extra }, true);
    onClose();
    if (data.time && onCreated && p?.id) onCreated({ id: p.id, ...data, ...extra, inCalendar: false });
  };
  const remove = () => {
    if (!confirm(tr('Hapus tugas ini?', 'Delete this task?'))) return;
    removeTask(api, days, today, task);
    if (task.inCalendar) toast(tr('Tugas dihapus. Hapus juga acaranya di Kalender iPhone.', 'Task deleted. Delete its event in iPhone Calendar too.'), 'info');
    onClose();
  };
  const what = type === 'routine' ? tr('rutinitas', 'routine') : tr('tugas', 'task');
  return (
    <Modal title={`${task ? tr('Ubah', 'Edit') : tr('Tambah', 'Add')} ${what}`} onClose={onClose}
      footer={<>
        {task && <div className="push"><button type="button" className="btn btn-danger" onClick={remove}>{tr('Hapus', 'Delete')}</button></div>}
        <button type="button" className="btn btn-plain" onClick={onClose}>{tr('Batal', 'Cancel')}</button>
        <button type="button" className="btn btn-primary" onClick={save}>{tr('Simpan', 'Save')}</button>
      </>}>
      {!task && (
        <Segmented label={tr('Jenis tugas', 'Task type')} value={type} onChange={setType}
          options={[{ value: 'once', label: tr('Sekali jadi', 'One-time') }, { value: 'routine', label: tr('Rutinitas', 'Routine') }]} />
      )}
      <Field label={type === 'routine' ? tr('Nama rutinitas', 'Routine name') : tr('Nama tugas', 'Task name')}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!task}
          placeholder={type === 'once' ? tr('mis. Meeting progres proyek', 'e.g. Project progress meeting') : tr('mis. Olahraga pagi', 'e.g. Morning workout')} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </Field>
      {type === 'once' ? (
        <div className="row2">
          <Field label={tr('Tanggal', 'Date')}><input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
          <TimeField value={time} onChange={setTime} />
        </div>
      ) : (
        <>
          <FieldGroup label={tr('Ulangi setiap', 'Repeat every')}>
            <div className="chips-even">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <Chip key={d} active={daysSel.includes(d)}
                  onClick={() => setDaysSel((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]))}>{dayShort(d)}</Chip>
              ))}
            </div>
          </FieldGroup>
          <Field label={tr('Dikerjakan setelah (opsional)', 'Do it after (optional)')} hint={tr('Tempelkan ke hal yang sudah pasti kamu lakukan hari itu.', 'Attach it to something you already do that day.')}>
            <input value={cue} onChange={(e) => setCue(e.target.value)} placeholder={tr('mis. kopi pagi', 'e.g. morning coffee')} />
          </Field>
          <Field label={tr('Versi 2 menit (opsional)', '2-minute version (optional)')} hint={tr('Untuk hari yang berat. Tetap dihitung di riwayat.', 'For hard days. It still counts in your history.')}>
            <input value={mini} onChange={(e) => setMini(e.target.value)} placeholder={tr('mis. Pakai sepatu, jalan ke depan rumah', 'e.g. Put on shoes, step outside')} />
          </Field>
          <TimeField value={time} onChange={setTime} />
        </>
      )}
      {type === 'once' && due <= today && (
        <div>
          <label className="checkbox">
            <input type="checkbox" checked={isPriority && !full} disabled={full} onChange={(e) => setPrioChoice(e.target.checked)} />
            {tr('Masukkan ke 3 prioritas hari ini', 'Make it one of today’s 3 priorities')}
          </label>
          {full && <p className="note">{tr('Sudah ada 3 prioritas. Keluarkan satu dulu lewat tombol Ubah di bagian prioritas.', 'You already have 3 priorities. Remove one first with the Edit button in the priorities section.')}</p>}
        </div>
      )}
      <p className="note">{time
        ? tr('Setelah disimpan, tugas ini bisa ditambahkan ke Kalender iPhone supaya pengingatnya berbunyi tepat waktu.', 'Once saved, you can add it to iPhone Calendar so the reminder sounds right on time.')
        : tr('Isi jam kalau tugas ini perlu pengingat.', 'Set a time if you want a reminder.')}</p>
    </Modal>
  );
}

function TimeField({ value, onChange }) {
  return (
    <FieldGroup label={tr('Jam (opsional)', 'Time (optional)')}>
      <div className="time-input">
        <input type="time" value={value} aria-label={tr('Jam', 'Time')} onChange={(e) => onChange(e.target.value)} />
        {value && <button type="button" className="icon-btn" aria-label={tr('Hapus jam', 'Clear time')}onClick={() => onChange('')}><IconClose /></button>}
      </div>
    </FieldGroup>
  );
}

// ---------------- Rutinitas ----------------
function Routines({ today }) {
  const { tasks, days, api } = useData();
  const [adding, setAdding] = useState(false);
  const [manage, setManage] = useState(false);
  const [editing, setEditing] = useState(null);
  const [calFor, setCalFor] = useState(null);
  const dow = dayOfWeek(today);
  const routines = tasks.filter((t) => t.type === 'routine' && t.active !== false);
  const todays = routines.filter((t) => (t.days || []).includes(dow)).sort(byTime);
  const doneMap = days[today]?.routineDone || {};
  const mark = (t, value) => saveDay(api, days, today, { routineDone: { ...doneMap, [t.id]: value } });
  return (
    <Section title={tr('Rutinitas', 'Routines')} className="s-routine" action={
      <div className="section-actions">
        {routines.length > 0 && <button type="button" className="btn btn-plain" onClick={() => setManage(true)}>{tr('Kelola', 'Manage')}</button>}
        <button type="button" className="btn" onClick={() => setAdding(true)}>{tr('Tambah rutinitas', 'Add routine')}</button>
      </div>}>
      {!todays.length ? <Empty>{routines.length
        ? tr('Tidak ada rutinitas untuk hari ini.', 'No routines for today.')
        : tr('Belum ada rutinitas. Contohnya “Olahraga 30 menit” atau “Cek kalender konten”.', 'No routines yet. For example, “Exercise 30 minutes” or “Check the content calendar”.')}</Empty> : (
        <ul className="rows">
          {todays.map((t) => {
            const done = doneMap[t.id];
            const missed = done ? 0 : missedInRow(t, days, today);
            return (
              <li key={t.id}>
                <Check checked={!!done} onChange={() => mark(t, !done)} label={t.title} />
                <div className="row-body">
                  <button type="button" className={done ? 'row-main done' : 'row-main'} onClick={() => setEditing(t)}>
                    <TaskTitle t={t} />
                    <span className="meta">
                      {t.cue && !done && <span>{tr('Setelah', 'After')} {t.cue}</span>}
                      {done === 'mini' && <span>{tr('Versi 2 menit selesai', '2-minute version done')}</span>}
                      {missed === 1 && <span className="danger-text">{tr('Terakhir terlewat, jangan sampai dua kali', 'Missed last time, try not to miss twice')}</span>}
                      {missed > 1 && <span className="danger-text">{tr(`Terlewat ${missed} kali berturut-turut, mulai lagi hari ini`, `Missed ${missed} times in a row, start again today`)}</span>}
                    </span>
                  </button>
                  {t.mini && !done && (
                    <button type="button" className="link-btn routine-mini" onClick={() => mark(t, 'mini')} aria-label={`${tr('Selesai dengan versi 2 menit', 'Done with the 2-minute version')}: ${t.mini}`}>{tr('Cukup 2 menit', 'Just 2 minutes')}: {t.mini}</button>
                  )}
                  {done === 'mini' && (
                    <button type="button" className="link-btn routine-mini" onClick={() => mark(t, true)} aria-label={`${tr('Ternyata selesai penuh', 'I did the full version')}: ${t.title}`}>{tr('Ternyata selesai penuh', 'I did the full version')}</button>
                  )}
                </div>
                <CalendarButton t={t} onCal={() => setCalFor(t)} />
              </li>
            );
          })}
        </ul>
      )}
      {adding && <TaskModal today={today} defaultType="routine" onClose={() => setAdding(false)} onCreated={(t) => t.time && setCalFor(t)} />}
      {editing && <TaskModal today={today} task={editing} onClose={() => setEditing(null)} onCreated={(t) => t.time && setCalFor(t)} />}
      {calFor && <CalendarModal task={calFor} today={today} onClose={() => setCalFor(null)} />}
      {manage && (
        <Modal title={tr('Kelola rutinitas', 'Manage routines')}onClose={() => setManage(false)}>
          <ul className="rows">
            {routines.map((t) => (
              <li key={t.id}>
                <button type="button" className="row-main" onClick={() => { setManage(false); setEditing(t); }}>
                  <span className="row-title">{t.title}</span>
                  <span className="meta">
                    <span>{fmtDays(t.days)}</span>
                    {t.time && <span>{fmtTime(t.time)}</span>}
                    {t.inCalendar && <span>{tr('Di Kalender iPhone', 'In iPhone Calendar')}</span>}
                  </span>
                </button>
                <button type="button" className="btn btn-danger" onClick={() => api.remove('tasks', t.id)} aria-label={`${tr('Hapus', 'Delete')} ${t.title}`}>{tr('Hapus', 'Delete')}</button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </Section>
  );
}

// ---------------- Ringkas olahraga minggu ini ----------------
function WorkoutMini({ today }) {
  const data = useData();
  const g = data.goals.find((x) => x.kind === 'weekly');
  if (!g) return null;
  const a = analyze(g, data, today);
  const wk = weekWorkout(data.workouts, today);
  const strength = tr(`Latihan otot ${wk.strength} dari ${a.targetStr} sesi`, `Strength training: ${wk.strength} of ${plural(a.targetStr, 'session')}`);
  return (
    <Section title={tr('Olahraga minggu ini', 'Exercise this week')} className="s-workout" action={<a className="link-btn" href="#/sehat">{tr('Catat olahraga', 'Log a workout')}</a>}>
      <Figure value={fmtMin(wk.minutes)} of={`${tr('dari', 'of')} ${fmtMin(a.targetMin)}`} />
      <Progress value={a.pct} label={tr('Menit olahraga minggu ini', 'Exercise minutes this week')} />
      {a.targetStr > 0 && (
        <div className="quota-count">
          <Tally done={wk.strength} total={a.targetStr} label={strength} />
          <span className="small">{strength}</span>
        </div>
      )}
      {a.status !== 'done' && a.remainingMin > 0 && (
        <p className="note">{tr(
          `Kurang ${fmtMin(a.remainingMin)} dalam ${a.daysLeft} hari, sekitar ${fmtMin(a.perDay)} per hari.`,
          `${fmtMin(a.remainingMin)} to go in ${plural(a.daysLeft, 'day')}, about ${fmtMin(a.perDay)} a day.`,
        )}</p>
      )}
      {a.status === 'done' && <p className="note">{tr('Target minggu ini tercapai.', 'This week’s goal is reached.')}</p>}
    </Section>
  );
}
