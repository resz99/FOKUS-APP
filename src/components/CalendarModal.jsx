import { Modal } from './ui.jsx';
import { useData } from '../lib/store.jsx';
import { openIcs, googleCalendarUrl, taskEventDate, EVENT_MINUTES } from '../lib/ics.js';
import { fmtDays, fmtShort, fmtTime } from '../lib/dates.js';
import { tr } from '../lib/i18n.js';

export default function CalendarModal({ task, today, onClose }) {
  const { api } = useData();
  const when = `${task.type === 'routine' ? fmtDays(task.days) : fmtShort(taskEventDate(task, today))} ${tr('pukul', 'at')} ${fmtTime(task.time)}`;
  const mark = (v) => { api.update('tasks', task.id, { inCalendar: v }); onClose(); };
  return (
    <Modal title={tr('Tambah ke Kalender', 'Add to Calendar')} onClose={onClose}
      footer={<>
        {task.inCalendar
          ? <button type="button" className="btn btn-plain" onClick={() => mark(false)}>{tr('Belum di kalender', 'Not in calendar')}</button>
          : <button type="button" className="btn btn-plain" onClick={onClose}>{tr('Nanti saja', 'Later')}</button>}
        <button type="button" className="btn" onClick={() => mark(true)}>{tr('Sudah masuk kalender', 'Added to calendar')}</button>
      </>}>
      <div>
        <h3>{task.title}</h3>
        <p className="small muted">{when}, {EVENT_MINUTES} {tr('menit. Pengingat berbunyi tepat di jamnya.', 'minutes. The reminder sounds right on time.')}</p>
      </div>
      <ol className="steps">
        <li>{tr(<>Ketuk <b>Buka di Kalender</b>.</>, <>Tap <b>Open in Calendar</b>.</>)}</li>
        <li>{tr(
          <>Di detail acara yang muncul, ketuk <b>Tambahkan</b> (Add to Calendar), lalu <b>Selesai</b>.</>,
          <>In the event details that open, tap <b>Add to Calendar</b>, then <b>Done</b>.</>,
        )}</li>
        <li>{tr(
          <>Kembali ke sini dan ketuk <b>Sudah masuk kalender</b> supaya Fokus tidak mengirim notifikasi ganda.</>,
          <>Come back here and tap <b>Added to calendar</b> so Fokus does not notify you twice.</>,
        )}</li>
      </ol>
      <div className="stack">
        <button type="button" className="btn btn-primary" onClick={() => openIcs(task, today)}>{tr('Buka di Kalender', 'Open in Calendar')}</button>
        <a className="link-btn" href={googleCalendarUrl(task, today)} target="_blank" rel="noreferrer">{tr('Tidak muncul? Pakai Google Calendar', 'Nothing opened? Use Google Calendar')}</a>
      </div>
      <div className="option">
        <h3>{tr('Supaya bunyinya terdengar', 'Make sure you hear it')}</h3>
        <p className="small">{tr(
          <>Di Pengaturan iPhone, buka <b>Notifikasi</b> lalu <b>Kalender</b>. Aktifkan <b>Suara</b> dan pilih gaya peringatan <b>Persisten</b>. Pastikan mode senyap iPhone tidak aktif.</>,
          <>In iPhone Settings, open <b>Notifications</b>, then <b>Calendar</b>. Turn on <b>Sounds</b> and choose the <b>Persistent</b> banner style. Check that silent mode is off.</>,
        )}</p>
      </div>
    </Modal>
  );
}
