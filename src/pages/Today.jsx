import { useState } from 'react';
import { useData, saveDay } from '../lib/store.jsx';
import { analyze, weekWorkout } from '../lib/goals.js';
import { todayKey, addDays, fmtDays, fmtLong, fmtShort, fmtTime, dayOfWeek, HARI_PENDEK } from '../lib/dates.js';
import { ACCOUNTS } from '../lib/constants.js';
import { AccountMarker, Check, Chip, Empty, Field, FieldGroup, Figure, Modal, Progress, Section, Segmented, toast, fmtMin } from '../components/ui.jsx';
import { IconCalendar, IconClose, IconToday } from '../components/icons.jsx';
import { PostModal } from '../components/ContentForms.jsx';
import CalendarModal from '../components/CalendarModal.jsx';
import Tally from '../components/Tally.jsx';

export default function Today() {
  const today = todayKey();
  const [hari, tanggal] = fmtLong(today).split(', ');
  return (
    <div className="page">
      <div className="page-head">
        <h1>{hari}, <span className="muted-part">{tanggal}</span></h1>
      </div>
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

// ---------------- 3 Prioritas ----------------
function Priorities({ today }) {
  const { days, api } = useData();
  const day = days[today] || {};
  const pr = (day.priorities || []).filter((p) => p.text);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(['', '', '']);

  const startEdit = () => {
    setDraft([0, 1, 2].map((i) => pr[i]?.text || ''));
    setEditing(true);
  };
  const save = () => {
    const list = draft.map((t) => t.trim()).filter(Boolean).slice(0, 3)
      .map((text) => ({ text, done: pr.find((p) => p.text === text)?.done || false }));
    saveDay(api, days, today, { priorities: list });
    setEditing(false);
  };
  const toggle = (i) => {
    const list = pr.map((p, j) => (j === i ? { ...p, done: !p.done } : p));
    saveDay(api, days, today, { priorities: list });
    if (!pr[i].done && list.every((p) => p.done)) toast('Semua prioritas hari ini selesai', 'success');
  };

  if (editing || pr.length === 0) {
    return (
      <Section title="3 prioritas hari ini" className="s-prio">
        <div className="prio-form">
          <p className="note">Pilih maksimal 3 hal terpenting. Sisanya boleh menunggu.</p>
          {draft.map((t, i) => (
            <div key={i} className="numbered-input">
              <span aria-hidden="true">{i + 1}</span>
              <input value={t} aria-label={`Prioritas ${i + 1}`}
                onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? e.target.value : x)))}
                onKeyDown={(e) => e.key === 'Enter' && save()} />
            </div>
          ))}
          <div className="actions">
            {editing && <button type="button" className="btn btn-plain" onClick={() => setEditing(false)}>Batal</button>}
            <button type="button" className="btn btn-primary" onClick={save} disabled={!draft.some((t) => t.trim())}>Simpan prioritas</button>
          </div>
        </div>
      </Section>
    );
  }
  const next = pr.findIndex((p) => !p.done);
  return (
    <Section title="3 prioritas hari ini" className="s-prio"
      action={<button type="button" className="link-btn" onClick={startEdit}>Ubah</button>}>
      <ol className="prio">
        {pr.map((p, i) => (
          <li key={i}>
            <Check large checked={p.done} onChange={() => toggle(i)} label={p.text} />
            <p className={p.done ? 'prio-text done' : 'prio-text'}>{i === next ? <span className="mark">{p.text}</span> : p.text}</p>
          </li>
        ))}
      </ol>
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

function Tasks({ today }) {
  const { tasks, api } = useData();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [calFor, setCalFor] = useState(null);
  const [stuck, setStuck] = useState(null);
  const [showUpcoming, setShowUpcoming] = useState(false);
  const once = tasks.filter((t) => t.type === 'once');
  const active = once.filter((t) => !t.done && t.dueDate <= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || byTime(a, b));
  const upcoming = once.filter((t) => !t.done && t.dueDate > today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || byTime(a, b));
  const doneToday = once.filter((t) => t.done && t.doneDate === today);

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
      {!active.length && !doneToday.length && <Empty>Tidak ada tugas untuk hari ini.</Empty>}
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
                  {t.time && <span>{t.inCalendar ? 'Diingatkan Kalender iPhone' : 'Diingatkan notifikasi Fokus'}</span>}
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
                  <button type="button" className="icon-btn" aria-label={`Hapus ${t.title}`} onClick={() => api.remove('tasks', t.id)}><IconClose /></button>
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
  const { api } = useData();
  const [type, setType] = useState(task?.type || defaultType);
  const [title, setTitle] = useState(task?.title || '');
  const [due, setDue] = useState(task?.dueDate || today);
  const [time, setTime] = useState(task?.time || '');
  const [daysSel, setDaysSel] = useState(task?.days || [1, 2, 3, 4, 5]);
  const save = () => {
    if (!title.trim()) return toast('Isi nama tugas dulu', 'error');
    if (type === 'routine' && !daysSel.length) return toast('Pilih minimal 1 hari', 'error');
    const data = type === 'once'
      ? { title: title.trim(), type, dueDate: due, time: time || null }
      : { title: title.trim(), type, days: [...daysSel].sort(), time: time || null, active: true };
    if (task) {
      const scheduleChanged = task.time !== data.time || (type === 'once' ? task.dueDate !== due : String(task.days) !== String(data.days));
      if (scheduleChanged && task.inCalendar) {
        data.inCalendar = false;
        toast('Jadwal berubah. Hapus acara lama di Kalender iPhone, lalu tambahkan lagi.', 'warn');
      }
      if (scheduleChanged) data.remindedOn = null;
      api.update('tasks', task.id, data);
      onClose();
      if (scheduleChanged && data.time && onCreated) onCreated({ ...task, ...data });
      return;
    }
    const extra = type === 'once' ? { done: false, postponeCount: 0 } : {};
    const p = api.add('tasks', { ...data, ...extra, inCalendar: false });
    onClose();
    if (data.time && onCreated && p?.id) onCreated({ id: p.id, ...data, ...extra, inCalendar: false });
  };
  const remove = () => {
    if (!confirm('Hapus tugas ini?')) return;
    api.remove('tasks', task.id);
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
          <TimeField value={time} onChange={setTime} />
        </>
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
  const toggle = (t) => saveDay(api, days, today, { routineDone: { ...doneMap, [t.id]: !doneMap[t.id] } });
  return (
    <Section title="Rutinitas" className="s-routine" action={
      <div className="section-actions">
        {routines.length > 0 && <button type="button" className="btn btn-plain" onClick={() => setManage(true)}>Kelola</button>}
        <button type="button" className="btn" onClick={() => setAdding(true)}>Tambah rutinitas</button>
      </div>}>
      {!todays.length ? <Empty>{routines.length ? 'Tidak ada rutinitas untuk hari ini.' : 'Belum ada rutinitas. Contohnya “Olahraga 30 menit” atau “Cek kalender konten”.'}</Empty> : (
        <ul className="rows">
          {todays.map((t) => (
            <li key={t.id}>
              <Check checked={!!doneMap[t.id]} onChange={() => toggle(t)} label={t.title} />
              <button type="button" className={doneMap[t.id] ? 'row-main done' : 'row-main'} onClick={() => setEditing(t)}><TaskTitle t={t} /></button>
              <CalendarButton t={t} onCal={() => setCalFor(t)} />
            </li>
          ))}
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
