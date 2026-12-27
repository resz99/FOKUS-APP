import { Modal } from './ui.jsx';
import { useData } from '../lib/store.jsx';
import { openIcs, googleCalendarUrl, taskEventDate, EVENT_MINUTES } from '../lib/ics.js';
import { fmtDays, fmtShort, fmtTime } from '../lib/dates.js';

export default function CalendarModal({ task, today, onClose }) {
  const { api } = useData();
  const when = `${task.type === 'routine' ? fmtDays(task.days) : fmtShort(taskEventDate(task, today))} pukul ${fmtTime(task.time)}`;
  const mark = (v) => { api.update('tasks', task.id, { inCalendar: v }); onClose(); };
  return (
    <Modal title="Tambah ke Kalender" onClose={onClose}
      footer={<>
        {task.inCalendar
          ? <button type="button" className="btn btn-plain" onClick={() => mark(false)}>Belum di kalender</button>
          : <button type="button" className="btn btn-plain" onClick={onClose}>Nanti saja</button>}
        <button type="button" className="btn" onClick={() => mark(true)}>Sudah masuk kalender</button>
      </>}>
      <div>
        <h3>{task.title}</h3>
        <p className="small muted">{when}, {EVENT_MINUTES} menit. Pengingat berbunyi tepat di jamnya.</p>
      </div>
      <ol className="steps">
        <li>Ketuk <b>Buka di Kalender</b>.</li>
        <li>Di detail acara yang muncul, ketuk <b>Tambahkan</b> (Add to Calendar), lalu <b>Selesai</b>.</li>
        <li>Kembali ke sini dan ketuk <b>Sudah masuk kalender</b> supaya Fokus tidak mengirim notifikasi ganda.</li>
      </ol>
      <div className="stack">
        <button type="button" className="btn btn-primary" onClick={() => openIcs(task, today)}>Buka di Kalender</button>
        <a className="link-btn" href={googleCalendarUrl(task, today)} target="_blank" rel="noreferrer">Tidak muncul? Pakai Google Calendar</a>
      </div>
      <div className="option">
        <h3>Supaya bunyinya terdengar</h3>
        <p className="small">Di Pengaturan iPhone, buka <b>Notifikasi</b> lalu <b>Kalender</b>. Aktifkan <b>Suara</b> dan pilih gaya peringatan <b>Persisten</b>. Pastikan mode senyap iPhone tidak aktif.</p>
      </div>
    </Modal>
  );
}
