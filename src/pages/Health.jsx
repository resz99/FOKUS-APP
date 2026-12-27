import { useRef, useState } from 'react';
import { useData } from '../lib/store.jsx';
import { analyze, weekWorkout, latestWeight } from '../lib/goals.js';
import { todayKey, weekStart, addDays, fmtShort, fmtTime } from '../lib/dates.js';
import { WORKOUT_TYPES } from '../lib/constants.js';
import { fmtKm, fmtPaceOrSpeed } from '../lib/workout.js';
import { stravaConfigured, stravaAuthorizeUrl } from '../lib/strava.js';
import { Chip, Empty, Field, FieldGroup, Figure, Modal, Progress, Section, toast, fmtMin, num } from '../components/ui.jsx';
import { BarChart, LineChart } from '../components/Charts.jsx';
import Tally from '../components/Tally.jsx';
import WorkoutDetail, { PhotoPicker, savePhoto } from '../components/WorkoutDetail.jsx';
import { compressImage } from '../lib/image.js';

const sortW = (a, b) => b.date.localeCompare(a.date) || (b.startTime || '').localeCompare(a.startTime || '');
const fmtHours = (v) => (v >= 60 ? `${num(v / 60)}j` : `${v}m`);
const fmtKg = (v, short) => (short ? num(v) : `${num(v)} kg`);

export default function Health() {
  const data = useData();
  const { workouts, weights, goals } = data;
  const today = todayKey();
  const [addW, setAddW] = useState(false);
  const [addKg, setAddKg] = useState(false);
  const [detail, setDetail] = useState(null);
  const weekly = goals.find((g) => g.kind === 'weekly');
  const a = weekly ? analyze(weekly, data, today) : null;
  const wk = weekWorkout(workouts, today);
  const weekKm = wk.list.reduce((s, w) => s + (w.distanceM || 0), 0);
  const weekKcal = wk.list.reduce((s, w) => s + (w.calories || 0), 0);
  const weekSteps = wk.list.reduce((s, w) => s + (w.steps || 0), 0);
  const weightGoals = goals.filter((g) => g.kind === 'weight').map((g) => ({ g, r: analyze(g, data, today) }));
  const lw = latestWeight(weights, today);
  const weighedThisWeek = weights.some((w) => w.date >= weekStart(today));
  const recent = workouts.filter((w) => w.date < weekStart(today)).sort(sortW).slice(0, 15);
  const current = detail && workouts.find((w) => w.id === detail);
  const finalKg = weightGoals.at(-1)?.g.targetValue;

  const weeksHist = Array.from({ length: 8 }, (_, i) => {
    const s = addDays(weekStart(today), -7 * (7 - i));
    return { label: fmtShort(s), value: weekWorkout(workouts, s).minutes, highlight: i === 7 };
  });
  const recentWeights = weights.slice(-12).map((w) => ({ label: fmtShort(w.date), value: Number(w.kg) }));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Sehat</h1>
          <p>{finalKg ? `Olahraga rutin dan berat badan menuju ${num(finalKg)} kg.` : 'Olahraga rutin dan berat badan.'}</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn" onClick={() => setAddKg(true)}>Catat berat</button>
          <button type="button" className="btn btn-primary" onClick={() => setAddW(true)}>Catat olahraga</button>
        </div>
      </div>
      <div className="columns health">
        {a && (
          <Section title="Olahraga minggu ini" className="s-week">
            <Figure value={fmtMin(wk.minutes)} of={`dari ${fmtMin(a.targetMin)}`} />
            <Progress value={a.pct} label="Menit olahraga minggu ini" />
            <p className="note">
              {a.status === 'done' ? 'Target minggu ini tercapai.'
                : `Kurang ${[a.remainingMin > 0 && fmtMin(a.remainingMin), a.remainingStr > 0 && `${a.remainingStr} sesi latihan otot`].filter(Boolean).join(' dan ')} dalam ${a.daysLeft} hari.`}
            </p>
            <dl className="facts">
              <div>
                <dt>Latihan otot</dt>
                <dd>{a.targetStr > 0 ? <Tally done={wk.strength} total={a.targetStr} label={`${wk.strength} dari ${a.targetStr} sesi`} /> : `${wk.strength} sesi`}</dd>
              </div>
              <div><dt>Tercapai beruntun</dt><dd>{a.streak} minggu</dd></div>
              {weekKm > 0 && <div><dt>Jarak</dt><dd>{fmtKm(weekKm)}</dd></div>}
              {weekKcal > 0 && <div><dt>Kalori aktif</dt><dd>{num(weekKcal)} kkal</dd></div>}
              {weekSteps > 0 && <div><dt>Langkah olahraga</dt><dd>{num(weekSteps)}</dd></div>}
            </dl>
            {!wk.list.length ? <Empty>Belum ada olahraga yang dicatat minggu ini.</Empty> : (
              <ul className="rows">{[...wk.list].sort(sortW).map((w) => <ActivityRow key={w.id} w={w} onOpen={() => setDetail(w.id)} />)}</ul>
            )}
          </Section>
        )}

        <StravaSection />

        <Section title="Berat badan" className="s-weight" action={weights.length > 0 && !weighedThisWeek && <span className="goal-status">Belum timbang minggu ini</span>}>
          {lw && <Figure value={num(lw.kg)} of={`kg, ditimbang ${fmtShort(lw.date)}`} />}
          {recentWeights.length > 0 ? (
            <LineChart points={recentWeights} format={fmtKg} targets={weightGoals.map(({ g }) => Number(g.targetValue))}
              label={`Grafik berat badan, terakhir ${fmtKg(recentWeights.at(-1).value)}`} />
          ) : <Empty>Belum ada data. Timbang seminggu sekali, paling baik pagi hari setelah bangun.</Empty>}
          {weightGoals.length > 0 && (
            <dl className="facts">
              {weightGoals.map(({ g, r }) => (
                <div key={g.id}><dt>Target {fmtKg(g.targetValue)}, {fmtShort(g.deadline)}</dt><dd>{r.status === 'done' ? 'Tercapai' : `Kurang ${fmtKg(r.need)}`}</dd></div>
              ))}
            </dl>
          )}
          {weightGoals.filter(({ r }) => r.status === 'ontrack' || r.status === 'behind').map(({ g, r }) => (
            <p key={g.id} className={r.status === 'behind' ? 'small danger-text' : 'note'}>
              Menuju {fmtKg(g.targetValue)} perlu sekitar {fmtKg(r.perWeek)} per minggu.{r.status === 'behind' && ` Menurut jadwal, sekarang seharusnya ${fmtKg(r.expected)}.`}
            </p>
          ))}
        </Section>

        <Section title="Olahraga 8 minggu terakhir" className="s-history">
          {weeksHist.some((x) => x.value > 0) ? (
            <>
              <BarChart data={weeksHist} goal={a?.targetMin} format={fmtHours} label="Menit olahraga per minggu, 8 minggu terakhir" />
              {a?.targetMin > 0 && <p className="note">Garis putus-putus adalah target {fmtMin(a.targetMin)} per minggu.</p>}
            </>
          ) : <Empty>Belum ada olahraga tercatat dalam 8 minggu ini.</Empty>}
        </Section>

        {recent.length > 0 && (
          <Section title="Aktivitas sebelumnya" className="s-recent">
            <ul className="rows">{recent.map((w) => <ActivityRow key={w.id} w={w} onOpen={() => setDetail(w.id)} />)}</ul>
          </Section>
        )}

        <Section title="Panduan WHO" className="s-guide">
          <ul className="bullets small">
            <li><b>150–300 menit per minggu</b> aktivitas sedang seperti jalan cepat atau renang, atau 75–150 menit aktivitas berat seperti lari dan sepak bola.</li>
            <li><b>Latihan otot minimal 2x per minggu</b>, misalnya push-up, squat, atau beban.</li>
            <li>Untuk turun berat badan, arahkan ke 4–5 jam per minggu. Hasil terbesar tetap dari <b>pola makan dan tidur cukup</b>.</li>
            <li>Penurunan yang aman <b>0,5–1 kg per minggu</b>.</li>
          </ul>
        </Section>
      </div>
      {addW && <WorkoutModal today={today} onClose={() => setAddW(false)} />}
      {addKg && <WeightModal today={today} last={lw} onClose={() => setAddKg(false)} />}
      {current && <WorkoutDetail workout={current} onClose={() => setDetail(null)} />}
    </div>
  );
}

function ActivityRow({ w, onOpen }) {
  const bits = [
    fmtTime(w.startTime), fmtMin(w.minutes), fmtKm(w.distanceM), fmtPaceOrSpeed(w),
    w.avgHr && `${w.avgHr} bpm`, w.calories && `${num(w.calories)} kkal`, w.steps && `${num(w.steps)} langkah`,
    w.strength && !w.type.startsWith('Latihan otot') && 'Latihan otot',
    w.photoId && 'Ada foto', w.polyline && 'Ada rute',
    w.source === 'strava' && 'Strava', w.source === 'screenshot' && 'Dari screenshot',
  ].filter(Boolean);
  return (
    <li>
      <span className="row-date">{fmtShort(w.date)}</span>
      <button type="button" className="row-main" onClick={onOpen}>
        <span className="row-title">{w.name || w.type}</span>
        <span className="meta">{bits.map((b) => <span key={b}>{b}</span>)}</span>
      </button>
    </li>
  );
}

function StravaSection() {
  const { strava, api } = useData();
  if (!stravaConfigured) return null; // Strava API butuh langganan; bagian ini disembunyikan
  const status = strava?.status || 'none';
  const connect = () => {
    if (api.mode === 'demo') return toast('Strava hanya bisa disambungkan di mode cloud.', 'error');
    window.location.href = stravaAuthorizeUrl();
  };
  const last = strava?.lastSyncAt ? new Date(strava.lastSyncAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <Section title="Strava" action={status === 'connected' && <span className="goal-status">Tersambung</span>}>
      <div className="stack">
        {status === 'none' && (
          <>
            <p className="small">Aktivitas dari Strava, termasuk yang dikirim Huawei Health, masuk otomatis ke sini: durasi, jarak, pace, detak jantung, kalori, dan peta rute.</p>
            <button type="button" className="btn btn-primary" onClick={connect}>Sambungkan Strava</button>
          </>
        )}
        {status === 'pending' && <p className="small">Menghubungkan ke Strava. Biasanya selesai dalam 5 sampai 15 menit, dan halaman ini berubah sendiri.</p>}
        {status === 'disconnecting' && <p className="small">Memutuskan sambungan.</p>}
        {status === 'error' && (
          <>
            <p className="small danger-text">Sambungan gagal: {strava.error || 'penyebabnya tidak diketahui'}</p>
            <button type="button" className="btn btn-primary" onClick={connect}>Sambungkan ulang</button>
          </>
        )}
        {status === 'connected' && (
          <>
            <p className="small">Akun <b>{strava.athleteName || 'Strava'}</b>.{last && ` Sinkron terakhir ${last}.`}{strava.requestSync ? ' Menunggu sinkron berikutnya.' : ''}</p>
            <p className="note">Main bola tidak muncul di Strava? Catat lewat “Catat olahraga” dengan screenshot Huawei Health.</p>
            <div className="page-actions">
              <button type="button" className="btn" onClick={() => { api.update('meta', 'strava', { requestSync: Date.now() }); toast('Sinkron diminta. Data masuk dalam sekitar 5 menit.', 'info'); }}>Sinkron sekarang</button>
              <button type="button" className="btn btn-plain" onClick={() => confirm('Putuskan sambungan Strava? Aktivitas yang sudah masuk tetap tersimpan.') && api.update('meta', 'strava', { status: 'disconnecting' })}>Putuskan</button>
            </div>
          </>
        )}
      </div>
    </Section>
  );
}

function WorkoutModal({ today, onClose }) {
  const { api, workouts } = useData();
  const [f, setF] = useState({ date: today, startTime: '', type: WORKOUT_TYPES[0], minutes: 30, strength: false, km: '', avgHr: '', calories: '', steps: '' });
  const [extra, setExtra] = useState({}); // data tambahan dari screenshot: sec, elevationM, caloriesTotal, maxHr
  const [img, setImg] = useState(null);
  const [auto, setAuto] = useState(() => new Set());
  const [showMore, setShowMore] = useState(false);
  const [ocr, setOcr] = useState(null); // { busy, msg, found, warn }
  const unflag = (k) => setAuto((a) => { const n = new Set(a); n.delete(k); return n; });
  const set = (k) => (e) => {
    setF((x) => ({ ...x, [k]: e.target.value }));
    unflag(k);
  };

  const fromScreenshot = async (file) => {
    setOcr({ busy: true, msg: 'Menyiapkan pembaca' });
    compressImage(file).then(setImg).catch(() => {});
    try {
      const { readWorkoutScreenshot } = await import('../lib/ocr.js');
      const { fields: r } = await readWorkoutScreenshot(file, (m) => {
        const pct = m.progress ? ` ${Math.round(m.progress * 100)}%` : '';
        const msg = m.status === 'recognizing text' ? `Membaca angka${pct}` : 'Menyiapkan pembaca, pertama kali agak lama';
        setOcr((o) => (o && o.busy ? { ...o, msg } : o));
      });
      const patch = {};
      if (r.type) { patch.type = r.type; if (r.type.startsWith('Latihan otot')) patch.strength = true; }
      if (r.date) patch.date = r.date;
      if (r.startTime) patch.startTime = r.startTime;
      if (r.sec) patch.minutes = Math.max(1, Math.round(r.sec / 60));
      if (r.distanceM) patch.km = String(Math.round(r.distanceM) / 1000).replace('.', ',');
      if (r.avgHr) patch.avgHr = r.avgHr;
      if (r.calories) patch.calories = r.calories;
      if (r.steps) patch.steps = r.steps;
      const keys = Object.keys(patch).filter((k) => k !== 'strength');
      setF((x) => ({ ...x, ...patch }));
      setExtra({ sec: r.sec || null, elevationM: r.elevationM || null, caloriesTotal: r.caloriesTotal || null, maxHr: r.maxHr || null });
      setAuto(new Set(keys));
      if (keys.some((k) => ['km', 'avgHr', 'calories', 'steps', 'startTime'].includes(k))) setShowMore(true);
      const dup = r.date && workouts.find((w) => w.date === r.date && (!r.startTime || !w.startTime || w.startTime === r.startTime) && w.type === (r.type || w.type));
      setOcr({
        busy: false,
        found: keys.length,
        noType: !r.type,
        warn: dup ? `Sepertinya aktivitas ini sudah pernah dicatat (${fmtShort(dup.date)}${dup.startTime ? ` pukul ${fmtTime(dup.startTime)}` : ''}).` : null,
      });
    } catch (e) {
      console.warn('OCR gagal', e);
      setOcr({ busy: false, found: 0, error: 'Screenshot gagal dibaca. Coba lagi, atau isi manual di bawah.' });
    }
  };

  const save = () => {
    if (!(Number(f.minutes) > 0)) return toast('Isi durasi', 'error');
    const km = Number(String(f.km).replace(',', '.'));
    const sec = extra.sec && Math.round(extra.sec / 60) === Number(f.minutes) ? extra.sec : null;
    const data = {
      source: auto.size ? 'screenshot' : 'manual', date: f.date, startTime: f.startTime || null, type: f.type, minutes: Number(f.minutes), strength: f.strength,
      movingSec: sec,
      distanceM: km > 0 ? Math.round(km * 1000) : null,
      avgHr: Number(f.avgHr) > 0 ? Number(f.avgHr) : null,
      maxHr: extra.maxHr || null,
      calories: Number(f.calories) > 0 ? Number(f.calories) : null,
      caloriesTotal: extra.caloriesTotal || null,
      steps: Number(f.steps) > 0 ? Number(f.steps) : null,
      elevationM: extra.elevationM || null,
    };
    const p = api.add('workouts', data);
    if (img) savePhoto(api, p.id, img);
    toast('Olahraga tercatat', 'success');
    onClose();
  };
  return (
    <Modal title="Catat olahraga" onClose={onClose}
      footer={<><button type="button" className="btn btn-plain" onClick={onClose}>Batal</button><button type="button" className="btn btn-primary" onClick={save}>Simpan</button></>}>
      <div className="scan">
        <ScreenshotPicker onPicked={fromScreenshot} busy={ocr?.busy} />
        <div className="small" role="status">
          {ocr?.busy && <p>{ocr.msg}</p>}
          {ocr && !ocr.busy && !ocr.error && (ocr.found
            ? <p>{ocr.found} data terbaca. Cek kolom berlabel kuning sebelum menyimpan.</p>
            : <p className="danger-text">Tidak ada angka yang terbaca. Isi manual, screenshot tetap dilampirkan.</p>)}
          {ocr && !ocr.busy && ocr.found > 0 && ocr.noType && <p>Jenis olahraga tidak tertulis di screenshot. Pilih di bawah.</p>}
          {ocr?.warn && <p className="danger-text">{ocr.warn}</p>}
          {ocr?.error && <p className="danger-text">{ocr.error}</p>}
          {!ocr && <p className="muted">Pakai ringkasan dari Huawei Health atau Strava. Gambarnya dibaca langsung di HP-mu.</p>}
        </div>
      </div>
      <FieldGroup label="Jenis" flagged={auto.has('type')}>
        <div className="chips">
          {WORKOUT_TYPES.map((t) => (
            <Chip key={t} active={f.type === t}
              onClick={() => { unflag('type'); setF((x) => ({ ...x, type: t, strength: t.startsWith('Latihan otot') ? true : x.strength })); }}>{t}</Chip>
          ))}
        </div>
      </FieldGroup>
      <div className="row2">
        <Field label="Durasi (menit)" flagged={auto.has('minutes')}><input type="number" min="1" inputMode="numeric" value={f.minutes} onChange={set('minutes')} /></Field>
        <Field label="Tanggal" flagged={auto.has('date')}><input type="date" value={f.date} onChange={set('date')} /></Field>
      </div>
      {!auto.has('minutes') && (
        <div className="chips-even" role="group" aria-label="Pilihan durasi">
          {[30, 45, 60, 90].map((m) => <Chip key={m} active={Number(f.minutes) === m} onClick={() => setF((x) => ({ ...x, minutes: m }))}>{m} menit</Chip>)}
        </div>
      )}
      <details className="more-fields" open={showMore || f.type === 'Sepak bola'} onToggle={(e) => setShowMore(e.currentTarget.open)}>
        <summary>Detail dari jam (opsional)</summary>
        <div>
          <div className="row2">
            <Field label="Jarak (km)" flagged={auto.has('km')}><input inputMode="decimal" value={f.km} onChange={set('km')} placeholder="mis. 5,2" /></Field>
            <Field label="Jam mulai" flagged={auto.has('startTime')}><input type="time" value={f.startTime} onChange={set('startTime')} /></Field>
          </div>
          <div className="row2">
            <Field label="Detak rata-rata (bpm)" flagged={auto.has('avgHr')}><input type="number" inputMode="numeric" value={f.avgHr} onChange={set('avgHr')} /></Field>
            <Field label="Kalori aktif (kkal)" flagged={auto.has('calories')}><input type="number" inputMode="numeric" value={f.calories} onChange={set('calories')} /></Field>
          </div>
          <div className="row2">
            <Field label="Langkah" flagged={auto.has('steps')}><input type="number" inputMode="numeric" value={f.steps} onChange={set('steps')} /></Field>
          </div>
        </div>
      </details>
      <label className="checkbox"><input type="checkbox" checked={f.strength} onChange={(e) => setF((x) => ({ ...x, strength: e.target.checked }))} /> Termasuk latihan otot</label>
      <div className="stack">
        {img && <img className="workout-photo" src={img.data} alt="Pratinjau foto olahraga" />}
        <PhotoPicker onPicked={setImg} label={img ? 'Ganti foto' : 'Lampirkan foto'} />
      </div>
    </Modal>
  );
}

function ScreenshotPicker({ onPicked, busy }) {
  const ref = useRef(null);
  return (
    <>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onPicked(file); }} />
      <button type="button" className="btn" onClick={() => ref.current.click()} disabled={busy}>Isi otomatis dari screenshot</button>
    </>
  );
}

function WeightModal({ today, last, onClose }) {
  const { api } = useData();
  const [kg, setKg] = useState(last ? last.kg : '');
  const [date, setDate] = useState(today);
  const save = () => {
    const v = Number(String(kg).replace(',', '.'));
    if (!(v > 20 && v < 300)) return toast('Isi berat antara 20 dan 300 kg', 'error');
    api.put('weights', date, { date, kg: v });
    if (last) {
      const d = Math.round((v - last.kg) * 10) / 10;
      toast(d < 0 ? `Turun ${fmtKg(-d)} sejak ${fmtShort(last.date)}` : d > 0 ? `Naik ${fmtKg(d)} sejak ${fmtShort(last.date)}` : 'Berat tetap', d <= 0 ? 'success' : 'info');
    }
    onClose();
  };
  return (
    <Modal title="Catat berat badan" onClose={onClose}
      footer={<><button type="button" className="btn btn-plain" onClick={onClose}>Batal</button><button type="button" className="btn btn-primary" onClick={save}>Simpan</button></>}>
      <div className="row2">
        <Field label="Berat (kg)"><input type="number" step="0.1" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} autoFocus /></Field>
        <Field label="Tanggal"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      <p className="note">Timbang di jam yang sama supaya angkanya bisa dibandingkan, misalnya pagi sebelum makan.</p>
    </Modal>
  );
}
