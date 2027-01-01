import { useState } from 'react';
import { useData } from '../lib/store.jsx';
import { enablePush, pushStatus } from '../lib/push.js';
import { doLogout } from '../App.jsx';
import { Field, FieldGroup, Section, Segmented, toast } from '../components/ui.jsx';
import { IconCheck } from '../components/icons.jsx';
import { COLLECTIONS } from '../lib/backend.js';
import { fmtTime, todayKey } from '../lib/dates.js';
import { LANGS, applyLang, getLang, tr } from '../lib/i18n.js';
import { applyTheme, savedTheme } from '../lib/theme.js';

export default function Settings({ user }) {
  const data = useData();
  const [status, setStatus] = useState(pushStatus());
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState(savedTheme);

  const turnOn = async () => {
    setBusy(true);
    try {
      await enablePush(user.uid);
      setStatus('granted');
      toast(tr('Notifikasi aktif di perangkat ini', 'Notifications are on for this device'), 'success');
    } catch (e) {
      toast(e.message, 'error');
      setStatus(pushStatus());
    } finally { setBusy(false); }
  };
  const saveSetting = (key, value) => {
    const { id, ...cur } = data.settings;
    data.api.put('meta', 'settings', { ...cur, [key]: value });
  };
  const changeTime = (key, value) => {
    saveSetting(key, value);
    toast(`${tr('Jam notifikasi diubah ke', 'Notification time changed to')} ${fmtTime(value)}`, 'success');
  };
  // Disimpan juga di akun supaya perangkat lain dan notifikasi memakai bahasa yang sama
  const changeLang = (lang) => {
    applyLang(lang);
    saveSetting('language', lang);
  };
  const changeTheme = (t) => {
    setTheme(t);
    applyTheme(t, true);
  };
  const exportData = () => {
    const out = {};
    COLLECTIONS.forEach((c) => {
      if (c === 'meta') return;
      out[c] = c === 'days' ? Object.values(data.days) : c === 'goals' ? [...data.goals, ...data.archivedGoals] : data[c];
    });
    out.settings = data.settings;
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fokus-backup-${todayKey()}.json`;
    a.click();
  };

  return (
    <div className="page">
      <div className="page-head"><h1>{tr('Pengaturan', 'Settings')}</h1></div>
      <div className="columns settings">
        <Section title={tr('Akun', 'Account')}>
          <div className="stack">
            {user.demo ? (
              <p>{tr(
                <>Kamu sedang di <b>mode demo</b>. Data hanya tersimpan di browser ini, tanpa sinkron dan notifikasi. Untuk mengaktifkan mode cloud, isi <code>src/firebase-config.js</code> sesuai PANDUAN-SETUP.md.</>,
                <>You are in <b>demo mode</b>. Data is only saved in this browser, with no sync or notifications. To turn on cloud mode, fill in <code>src/firebase-config.js</code> as described in PANDUAN-SETUP.md.</>,
              )}</p>
            ) : (
              <>
                <p>{tr(
                  <>Masuk sebagai <b>{user.email}</b>. Data tersinkron otomatis di semua perangkat.</>,
                  <>Signed in as <b>{user.email}</b>. Your data syncs automatically across devices.</>,
                )}</p>
                <button type="button" className="btn" onClick={doLogout}>{tr('Keluar', 'Sign out')}</button>
              </>
            )}
          </div>
        </Section>

        <Section title={tr('Notifikasi', 'Notifications')}>
          <div className="stack">
            <div className="row2">
              <Field label={tr('Prioritas dan kuota', 'Priorities and quota')}>
                <TimeSelect value={data.settings.morningTime} onChange={(v) => changeTime('morningTime', v)} />
              </Field>
              <Field label={tr('Evaluasi harian', 'Daily review')}>
                <TimeSelect value={data.settings.eveningTime} onChange={(v) => changeTime('eveningTime', v)} />
              </Field>
            </div>
            <ul className="bullets small">
              <li>{tr(
                <><b>Ringkasan mingguan</b> dan pengingat timbang dikirim Minggu pukul 20.00.</>,
                <>The <b>weekly summary</b> and weigh-in reminder arrive on Sunday at 20:00.</>,
              )}</li>
              <li>{tr(
                <><b>Tugas berjam</b> diingatkan di jamnya, kecuali yang sudah masuk Kalender iPhone.</>,
                <><b>Tasks with a time</b> are reminded at that time, unless they are already in iPhone Calendar.</>,
              )}</li>
              <li>{tr('Pengingat evaluasi tidak dikirim kalau sudah diisi.', 'The review reminder is skipped once you have filled it in.')}</li>
              <li>{tr('Notifikasi bisa terlambat 5 sampai 20 menit.', 'Notifications can arrive 5 to 20 minutes late.')}</li>
            </ul>
            {status === 'granted' && <p className="with-icon"><IconCheck />{tr('Notifikasi aktif di perangkat ini.', 'Notifications are on for this device.')}</p>}
            {status === 'denied' && <p className="small danger-text">{tr('Izin notifikasi diblokir. Izinkan Notifikasi di pengaturan situs pada browser, lalu tekan tombol di bawah.', 'Notifications are blocked. Allow them in your browser’s site settings, then press the button below.')}</p>}
            {status === 'unsupported' && <p className="small danger-text">{tr('Browser ini tidak mendukung notifikasi. Di iPhone, buka Fokus lewat Safari, pilih Bagikan, lalu “Tambah ke Layar Utama”. Setelah itu buka dari ikonnya.', 'This browser does not support notifications. On iPhone, open Fokus in Safari, choose Share, then “Add to Home Screen”. After that, open it from its icon.')}</p>}
            {status === 'demo' && <p className="note">{tr('Notifikasi butuh mode cloud (Firebase).', 'Notifications need cloud mode (Firebase).')}</p>}
            {status !== 'demo' && (
              <button type="button" className={status === 'granted' ? 'btn' : 'btn btn-primary'} onClick={turnOn} disabled={busy}>
                {busy ? tr('Mengaktifkan', 'Turning on') : status === 'granted' ? tr('Daftarkan ulang perangkat ini', 'Register this device again') : tr('Aktifkan di perangkat ini', 'Turn on for this device')}
              </button>
            )}
            <p className="note">{tr('Aktifkan di setiap HP dan laptop yang ingin menerima pengingat.', 'Turn this on for every phone and laptop that should get reminders.')}</p>
          </div>
        </Section>

        <Section title={tr('Tampilan', 'Appearance')}>
          <div className="stack">
            <FieldGroup label={tr('Bahasa', 'Language')} hint={tr('Berlaku juga untuk notifikasi dan perangkatmu yang lain. Teks yang kamu tulis sendiri tidak diterjemahkan.', 'Also used for notifications and on your other devices. Text you wrote yourself is not translated.')}>
              <Segmented label={tr('Bahasa', 'Language')} value={getLang()} onChange={changeLang} options={LANGS} />
            </FieldGroup>
            <FieldGroup label={tr('Tema', 'Theme')}>
              <Segmented label={tr('Tema', 'Theme')} value={theme} onChange={changeTheme}
                options={[{ value: 'dark', label: tr('Gelap', 'Dark') }, { value: 'light', label: tr('Terang', 'Light') }]} />
            </FieldGroup>
          </div>
        </Section>

        <Section title="Data">
          <div className="stack">
            <p>{tr('Unduh cadangan semua datamu dalam satu file JSON.', 'Download a backup of all your data as one JSON file.')}</p>
            <button type="button" className="btn" onClick={exportData}>{tr('Unduh cadangan', 'Download backup')}</button>
          </div>
        </Section>
      </div>
    </div>
  );
}

const TIMES = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);
function TimeSelect({ value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {TIMES.map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}
    </select>
  );
}
