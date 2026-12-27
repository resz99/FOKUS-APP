import { useState } from 'react';
import { useData } from '../lib/store.jsx';
import { enablePush, pushStatus } from '../lib/push.js';
import { doLogout } from '../App.jsx';
import { Field, Section, Segmented, toast } from '../components/ui.jsx';
import { IconCheck } from '../components/icons.jsx';
import { COLLECTIONS } from '../lib/backend.js';
import { todayKey } from '../lib/dates.js';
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
      toast('Notifikasi aktif di perangkat ini', 'success');
    } catch (e) {
      toast(e.message, 'error');
      setStatus(pushStatus());
    } finally { setBusy(false); }
  };
  const saveSetting = (key, value) => {
    const { id, ...cur } = data.settings;
    data.api.put('meta', 'settings', { ...cur, [key]: value });
    toast(`Jam notifikasi diubah ke ${value.replace(':', '.')}`, 'success');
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
      <div className="page-head"><h1>Pengaturan</h1></div>
      <div className="columns settings">
        <Section title="Akun">
          <div className="stack">
            {user.demo ? (
              <p>Kamu sedang di <b>mode demo</b>. Data hanya tersimpan di browser ini, tanpa sinkron dan notifikasi. Untuk mengaktifkan mode cloud, isi <code>src/firebase-config.js</code> sesuai PANDUAN-SETUP.md.</p>
            ) : (
              <>
                <p>Masuk sebagai <b>{user.email}</b>. Data tersinkron otomatis di semua perangkat.</p>
                <button type="button" className="btn" onClick={doLogout}>Keluar</button>
              </>
            )}
          </div>
        </Section>

        <Section title="Notifikasi">
          <div className="stack">
            <div className="row2">
              <Field label="Prioritas dan kuota">
                <TimeSelect value={data.settings.morningTime} onChange={(v) => saveSetting('morningTime', v)} />
              </Field>
              <Field label="Evaluasi harian">
                <TimeSelect value={data.settings.eveningTime} onChange={(v) => saveSetting('eveningTime', v)} />
              </Field>
            </div>
            <ul className="bullets small">
              <li><b>Ringkasan mingguan</b> dan pengingat timbang dikirim Minggu pukul 20.00.</li>
              <li><b>Tugas berjam</b> diingatkan di jamnya, kecuali yang sudah masuk Kalender iPhone.</li>
              <li>Pengingat evaluasi tidak dikirim kalau sudah diisi.</li>
              <li>Notifikasi bisa terlambat 5 sampai 20 menit.</li>
            </ul>
            {status === 'granted' && <p className="with-icon"><IconCheck />Notifikasi aktif di perangkat ini.</p>}
            {status === 'denied' && <p className="small danger-text">Izin notifikasi diblokir. Izinkan Notifikasi di pengaturan situs pada browser, lalu tekan tombol di bawah.</p>}
            {status === 'unsupported' && <p className="small danger-text">Browser ini tidak mendukung notifikasi. Di iPhone, buka Fokus lewat Safari, pilih Bagikan, lalu “Tambah ke Layar Utama”. Setelah itu buka dari ikonnya.</p>}
            {status === 'demo' && <p className="note">Notifikasi butuh mode cloud (Firebase).</p>}
            {status !== 'demo' && (
              <button type="button" className={status === 'granted' ? 'btn' : 'btn btn-primary'} onClick={turnOn} disabled={busy}>
                {busy ? 'Mengaktifkan' : status === 'granted' ? 'Daftarkan ulang perangkat ini' : 'Aktifkan di perangkat ini'}
              </button>
            )}
            <p className="note">Aktifkan di setiap HP dan laptop yang ingin menerima pengingat.</p>
          </div>
        </Section>

        <Section title="Tampilan">
          <Segmented label="Tema" value={theme} onChange={changeTheme}
            options={[{ value: 'dark', label: 'Gelap' }, { value: 'light', label: 'Terang' }]} />
        </Section>

        <Section title="Data">
          <div className="stack">
            <p>Unduh cadangan semua datamu dalam satu file JSON.</p>
            <button type="button" className="btn" onClick={exportData}>Unduh cadangan</button>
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
      {TIMES.map((t) => <option key={t} value={t}>{t.replace(':', '.')}</option>)}
    </select>
  );
}
