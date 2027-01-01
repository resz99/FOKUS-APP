import { useEffect, useRef, useState } from 'react';
import { useData, saveDay } from '../lib/store.jsx';
import { analyze, weekWorkout } from '../lib/goals.js';
import { MAX_PRIORITIES, entryForDate, prioritiesIn, prioritiesWithTasks, removeTask, syncPriority, toEntry, uniqueEntries } from '../lib/priorities.js';
import { missedInRow, withOldDays } from '../lib/routines.js';
import { dayWin } from '../lib/wins.js';
import { todayKey, addDays, fmtDays, fmtLong, fmtShort, fmtTime, dayOfWeek, HARI_PENDEK } from '../lib/dates.js';
import { ACCOUNTS } from '../lib/constants.js';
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
    if (isNew) toast('Hari ini menang. Tanggalnya sudah distabilo.', 'win');
    // Centang terakhir sering ada jauh di bawah, jadi sapuannya menunggu sampai tanggalnya terlihat
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setMarked(true); io.disconnect(); } }, { threshold: 1 });
    io.observe(date.current);
    return () => io.disconnect();
  }, [win]);

  let note = '';
  if (win) {
    note = `Hari ini menang: ${[`${priorities} prioritas`, posted && `${posted} konten`, routines && `${routines} rutinitas`].filter(Boolean).join(', ')}.`;
  } else if (left) note = `${left} prioritas lagi${needRoutine ? ' dan 1 rutinitas' : ''} untuk menang hari ini.`;
  else if (total) note = 'Tinggal 1 rutinitas untuk menang hari ini. Versi 2 menit juga dihitung.';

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
      toast('Semua prioritas selesai. Tinggal 1 rutinitas untuk menang hari ini.', 'success');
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
    <Section title="3 prioritas hari ini" className="s-prio"
      action={<button type="button" className="link-btn" onClick={startEdit}>Ubah</button>}>
      <ol className="prio">
        {pr.map((p, i) => (
          <li key={p.task?.id || p.text}>
            <Check large checked={p.done} onChange={() => toggle(i)} label={p.text} />
            <div className="row-body">
              <button type="button" className={p.done ? 'prio-text done' : 'prio-text'} onClick={() => open(i)}>
                {i === next ? <span className="mark">{p.text}</span> : p.text}
              </button>
              {p.task?.dueDate > today && !p.done && <p className="prio-time">Dipindah ke {fmtShort(p.task.dueDate)}</p>}
              {p.task?.time
                ? <p className="prio-time"><span className="row-time">{fmtTime(p.task.time)}</span>{!p.done && <ReminderInfo t={p.task} />}</p>
                : !p.done && <button type="button" className="link-btn prio-remind" aria-label={`Pasang pengingat untuk ${p.text}`} onClick={() => open(i)}>Pasang pengingat</button>}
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
    <Section title="3 prioritas hari ini" className="s-prio">
      <div className="prio-form">
        <p className="note">{pr.length
          ? 'Prioritas yang dikeluarkan tetap tersimpan di daftar Tugas.'
          : 'Pilih maksimal 3 hal terpenting. Pengingatnya bisa dipasang setelah disimpan.'}</p>
        {slots.map((s, i) => (
          <div key={i} className="numbered-input">
            <span aria-hidden="true">{i + 1}</span>
            {s.filled ? (
              <>
                <p className="slot-text">{s.text}</p>
                <button type="button" className="icon-btn" aria-label={`Keluarkan ${s.text} dari prioritas`} onClick={() => setSlot(i, { text: '', focus: true })}><IconClose /></button>
              </>
            ) : (
              <input value={s.text} aria-label={`Prioritas ${i + 1}`} autoFocus={s.focus}
                onChange={(e) => setSlot(i, { text: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && slots.some((x) => x.text.trim()) && save()} />
            )}
          </div>
        ))}
        {choices.length > 0 && (
          <FieldGroup label="Ambil dari tugas yang sudah ada">
            <div className="chips">
              {choices.map((t) => (
                <button key={t.id} type="button" className="chip" onClick={() => setSlot(free, { text: t.title, taskId: t.id, filled: true })}>{t.title}</button>
              ))}
            </div>
          </FieldGroup>
        )}
        <div className="actions">
          {pr.length > 0 && <button type="button" className="btn btn-plain" onClick={() => setForm(null)}>Batal</button>}
          <button type="button" className="btn btn-primary" onClick={save} disabled={!pr.length && !slots.some((s) => s.text.trim())}>Simpan prioritas</button>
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
    <Section title="Kuota konten hari ini" className="s-quota">
      <ul className="quota-list">
        {rows.map(({ g, a }) => {
          const need = a.neededToday + a.doneToday;
          const name = ACCOUNTS[g.account]?.label;
          const open = a.status !== 'done' && a.status !== 'ended';
          return (
            <li key={g.id} className="quota">
              <div className="quota-name"><AccountMarker account={g.account} /> {name}</div>
              <div className="quota-count">
                {open && <Tally done={a.doneToday} total={need} label={`${name}: ${a.doneToday} dari ${need} konten hari ini`} />}
                <span className="small">
                  {a.status === 'done' ? 'Target tercapai' : a.status === 'ended' ? 'Tenggat sudah lewat'
                    : a.neededToday === 0 ? 'Kuota hari ini selesai' : `${a.doneToday} dari ${need}`}
                </span>
              </div>
              <p className="small muted">Total {a.current} dari {a.target}, sisa {a.daysLeft} hari</p>
              {a.status !== 'done' && (
                <button type="button" className="btn" onClick={() => setPostFor(g.account)} aria-label={`Catat posting ${name}`}>Catat posting</button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="note">Kuota dihitung dari sisa target dibagi sisa hari. Kalau kemarin kurang, hari ini ikut naik.</p>
      {postFor && <PostModal account={postFor} onClose={() => setPostFor(null)} />}
    </Section>
  );
}

// ---------------- Tugas sekali jadi ----------------
const byTime = (a, b) => (a.time || '99:99').localeCompare(b.time || '99:99');

function CalendarButton({ t, onCal }) {
  if (!t.time) return null;
  const label = t.inCalendar ? `${t.title}: sudah di Kalender` : `Tambah ${t.title} ke Kalender`;
  return (
    <button type="button" className="icon-btn" onClick={onCal} aria-label={label} title={t.inCalendar ? 'Sudah di Kalender' : 'Tambah ke Kalender'}>
      {t.inCalendar ? <IconToday /> : <IconCalendar />}
    </button>
  );
}

function TaskTitle({ t }) {
  return <span className="row-title">{t.time && <span className="row-time">{fmtTime(t.time)}</span>}{t.title}</span>;
}

function ReminderInfo({ t }) {
  return <span>{t.inCalendar ? 'Diingatkan Kalender iPhone' : 'Diingatkan notifikasi Fokus'}</span>;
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
    if (n >= 3) toast('Tugas ini sudah ditunda 3x. Coba pecah jadi langkah kecil.', 'warn');
    else if (t.inCalendar) toast('Ditunda ke besok. Jangan lupa ubah acaranya di Kalender iPhone.', 'info');
  };

  return (
    <Section title="Tugas" className="s-tasks" action={<button type="button" className="btn" onClick={() => setAdding(true)}>Tambah tugas</button>}>
      {!active.length && !doneToday.length && <Empty>{priorityIds.length ? 'Tidak ada tugas lain untuk hari ini.' : 'Tidak ada tugas untuk hari ini.'}</Empty>}
      <ul className="rows">
        {active.map((t) => (
          <li key={t.id}>
            <Check checked={false} onChange={() => complete(t)} label={t.title} />
            <div className="row-body">
              <button type="button" className="row-main" onClick={() => setEditing(t)}>
                <TaskTitle t={t} />
                <span className="meta">
                  {t.dueDate < today && <span className="danger-text">Terlambat sejak {fmtShort(t.dueDate)}</span>}
                  {t.postponeCount > 0 && <span>Ditunda {t.postponeCount}x</span>}
                  {t.time && <ReminderInfo t={t} />}
                </span>
              </button>
              {t.postponeCount >= 3 && (
                <button type="button" className="link-btn" onClick={() => setStuck(t)}>Atasi tugas yang tertunda ini</button>
              )}
            </div>
            <CalendarButton t={t} onCal={() => setCalFor(t)} />
            <button type="button" className="btn btn-plain" onClick={() => postpone(t)} aria-label={`Tunda ${t.title} ke besok`}>Besok</button>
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
            {showUpcoming ? 'Sembunyikan' : 'Lihat'} {upcoming.length} tugas mendatang
          </button>
          {showUpcoming && (
            <ul className="rows">
              {upcoming.map((t) => (
                <li key={t.id}>
                  <span className="row-date">{fmtShort(t.dueDate)}</span>
                  <button type="button" className="row-main" onClick={() => setEditing(t)}><TaskTitle t={t} /></button>
                  <CalendarButton t={t} onCal={() => setCalFor(t)} />
                  <button type="button" className="icon-btn" aria-label={`Hapus ${t.title}`} onClick={() => removeTask(api, days, today, t)}><IconClose /></button>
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
    if (!step.trim()) return toast('Tulis langkah kecil pertamanya', 'error');
    api.add('tasks', { title: `${step.trim()} (langkah 1: ${task.title})`, type: 'once', dueDate: today, done: false, postponeCount: 0 });
    api.update('tasks', task.id, { postponeCount: 0, dueDate: addDays(today, 1) });
    toast('Langkah kecil ditambahkan untuk hari ini', 'success');
    onClose();
  };
  return (
    <Modal title="Tugas ini terus tertunda" onClose={onClose}>
      <p>“{task.title}” sudah ditunda {task.postponeCount}x. Biasanya tugasnya terlalu besar, belum jelas, atau memang tidak penting. Pilih salah satu:</p>
      <div className="option">
        <h3>Pecah jadi langkah kecil</h3>
        <Field label="Langkah pertama, 5 sampai 15 menit">
          <input value={step} onChange={(e) => setStep(e.target.value)} placeholder="mis. Buka file dan tulis 3 poin" />
        </Field>
        <button type="button" className="btn btn-primary" onClick={split}>Kerjakan langkah ini hari ini</button>
      </div>
      <div className="option">
        <h3>Pilih tanggal baru</h3>
        <div className="inline-form">
          <input type="date" value={date} aria-label="Tanggal baru" onChange={(e) => setDate(e.target.value)} />
          <button type="button" className="btn" onClick={() => { api.update('tasks', task.id, { dueDate: date, postponeCount: 0 }); onClose(); }}>Jadwalkan</button>
        </div>
      </div>
      <div className="option">
        <h3>Hapus karena tidak penting</h3>
        <button type="button" className="btn btn-danger" onClick={() => { api.remove('tasks', task.id); onClose(); }}>Hapus tugas</button>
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
    if (!title.trim()) return toast('Isi nama tugas dulu', 'error');
    if (type === 'routine' && !daysSel.length) return toast('Pilih minimal 1 hari', 'error');
    const data = type === 'once'
      ? { title: title.trim(), type, dueDate: due, time: time || null }
      : {
        title: title.trim(), type, days: [...daysSel].sort(), time: time || null, active: true,
        cue: cue.trim().replace(/^(setelah|sesudah)\s+/i, ''), mini: mini.trim(),
      };
    const dueToday = type === 'once' && due <= today;
    const onToday = dueToday ? isPriority && !full : wasPriority && task.dueDate === due;
    if (onToday && !wasPriority) data.dueDate = today;
    if (task) {
      const scheduleChanged = (task.time || null) !== data.time || (type === 'once' ? task.dueDate !== data.dueDate : String(task.days) !== String(data.days));
      if (scheduleChanged && task.inCalendar) {
        data.inCalendar = false;
        toast('Jadwal berubah. Hapus acara lama di Kalender iPhone, lalu tambahkan lagi.', 'warn');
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
    if (!confirm('Hapus tugas ini?')) return;
    removeTask(api, days, today, task);
    if (task.inCalendar) toast('Tugas dihapus. Hapus juga acaranya di Kalender iPhone.', 'info');
    onClose();
  };
  const what = type === 'routine' ? 'rutinitas' : 'tugas';
  return (
    <Modal title={task ? `Ubah ${what}` : `Tambah ${what}`} onClose={onClose}
      footer={<>
        {task && <div className="push"><button type="button" className="btn btn-danger" onClick={remove}>Hapus</button></div>}
        <button type="button" className="btn btn-plain" onClick={onClose}>Batal</button>
        <button type="button" className="btn btn-primary" onClick={save}>Simpan</button>
      </>}>
      {!task && (
        <Segmented label="Jenis tugas" value={type} onChange={setType}
          options={[{ value: 'once', label: 'Sekali jadi' }, { value: 'routine', label: 'Rutinitas' }]} />
      )}
      <Field label={type === 'routine' ? 'Nama rutinitas' : 'Nama tugas'}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!task}
          placeholder={type === 'once' ? 'mis. Meeting progres proyek' : 'mis. Olahraga pagi'} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </Field>
      {type === 'once' ? (
        <div className="row2">
          <Field label="Tanggal"><input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
          <TimeField value={time} onChange={setTime} />
        </div>
      ) : (
        <>
          <FieldGroup label="Ulangi setiap">
            <div className="chips-even">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <Chip key={d} active={daysSel.includes(d)}
                  onClick={() => setDaysSel((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]))}>{HARI_PENDEK[d]}</Chip>
              ))}
            </div>
          </FieldGroup>
          <Field label="Dikerjakan setelah (opsional)" hint="Tempelkan ke hal yang sudah pasti kamu lakukan hari itu.">
            <input value={cue} onChange={(e) => setCue(e.target.value)} placeholder="mis. kopi pagi" />
          </Field>
          <Field label="Versi 2 menit (opsional)" hint="Untuk hari yang berat. Tetap dihitung di riwayat.">
            <input value={mini} onChange={(e) => setMini(e.target.value)} placeholder="mis. Pakai sepatu, jalan ke depan rumah" />
          </Field>
          <TimeField value={time} onChange={setTime} />
        </>
      )}
      {type === 'once' && due <= today && (
        <div>
          <label className="checkbox">
            <input type="checkbox" checked={isPriority && !full} disabled={full} onChange={(e) => setPrioChoice(e.target.checked)} />
            Masukkan ke 3 prioritas hari ini
          </label>
          {full && <p className="note">Sudah ada 3 prioritas. Keluarkan satu dulu lewat tombol Ubah di bagian prioritas.</p>}
        </div>
      )}
      <p className="note">{time
        ? 'Setelah disimpan, tugas ini bisa ditambahkan ke Kalender iPhone supaya pengingatnya berbunyi tepat waktu.'
        : 'Isi jam kalau tugas ini perlu pengingat.'}</p>
    </Modal>
  );
}

function TimeField({ value, onChange }) {
  return (
    <FieldGroup label="Jam (opsional)">
      <div className="time-input">
        <input type="time" value={value} aria-label="Jam" onChange={(e) => onChange(e.target.value)} />
        {value && <button type="button" className="icon-btn" aria-label="Hapus jam" onClick={() => onChange('')}><IconClose /></button>}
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
    <Section title="Rutinitas" className="s-routine" action={
      <div className="section-actions">
        {routines.length > 0 && <button type="button" className="btn btn-plain" onClick={() => setManage(true)}>Kelola</button>}
        <button type="button" className="btn" onClick={() => setAdding(true)}>Tambah rutinitas</button>
      </div>}>
      {!todays.length ? <Empty>{routines.length ? 'Tidak ada rutinitas untuk hari ini.' : 'Belum ada rutinitas. Contohnya “Olahraga 30 menit” atau “Cek kalender konten”.'}</Empty> : (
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
                      {t.cue && !done && <span>Setelah {t.cue}</span>}
                      {done === 'mini' && <span>Versi 2 menit selesai</span>}
                      {missed === 1 && <span className="danger-text">Terakhir terlewat, jangan sampai dua kali</span>}
                      {missed > 1 && <span className="danger-text">Terlewat {missed} kali berturut-turut, mulai lagi hari ini</span>}
                    </span>
                  </button>
                  {t.mini && !done && (
                    <button type="button" className="link-btn routine-mini" onClick={() => mark(t, 'mini')} aria-label={`Selesai dengan versi 2 menit: ${t.mini}`}>Cukup 2 menit: {t.mini}</button>
                  )}
                  {done === 'mini' && (
                    <button type="button" className="link-btn routine-mini" onClick={() => mark(t, true)} aria-label={`Ternyata selesai penuh: ${t.title}`}>Ternyata selesai penuh</button>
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
        <Modal title="Kelola rutinitas" onClose={() => setManage(false)}>
          <ul className="rows">
            {routines.map((t) => (
              <li key={t.id}>
                <button type="button" className="row-main" onClick={() => { setManage(false); setEditing(t); }}>
                  <span className="row-title">{t.title}</span>
                  <span className="meta">
                    <span>{fmtDays(t.days)}</span>
                    {t.time && <span>{fmtTime(t.time)}</span>}
                    {t.inCalendar && <span>Di Kalender iPhone</span>}
                  </span>
                </button>
                <button type="button" className="btn btn-danger" onClick={() => api.remove('tasks', t.id)} aria-label={`Hapus ${t.title}`}>Hapus</button>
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
  return (
    <Section title="Olahraga minggu ini" className="s-workout" action={<a className="link-btn" href="#/sehat">Catat olahraga</a>}>
      <Figure value={fmtMin(wk.minutes)} of={`dari ${fmtMin(a.targetMin)}`} />
      <Progress value={a.pct} label="Menit olahraga minggu ini" />
      {a.targetStr > 0 && (
        <div className="quota-count">
          <Tally done={wk.strength} total={a.targetStr} label={`Latihan otot: ${wk.strength} dari ${a.targetStr} sesi`} />
          <span className="small">Latihan otot {wk.strength} dari {a.targetStr} sesi</span>
        </div>
      )}
      {a.status !== 'done' && a.remainingMin > 0 && (
        <p className="note">Kurang {fmtMin(a.remainingMin)} dalam {a.daysLeft} hari, sekitar {fmtMin(a.perDay)} per hari.</p>
      )}
      {a.status === 'done' && <p className="note">Target minggu ini tercapai.</p>}
    </Section>
  );
}
