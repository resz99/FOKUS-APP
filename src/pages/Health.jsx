import { useRef, useState } from 'react';
import { useData } from '../lib/store.jsx';
import { analyze, weekWorkout, latestWeight } from '../lib/goals.js';
import { todayKey, weekStart, addDays, fmtShort, fmtTime } from '../lib/dates.js';
import { WORKOUT_TYPES, labelOf } from '../lib/constants.js';
import { locale, plural, tr } from '../lib/i18n.js';
import { fmtKm, fmtPaceOrSpeed } from '../lib/workout.js';
import { stravaConfigured, stravaAuthorizeUrl } from '../lib/strava.js';
import { Chip, Empty, Field, FieldGroup, Figure, Modal, Progress, Section, toast, fmtMin, num } from '../components/ui.jsx';
import { BarChart, LineChart } from '../components/Charts.jsx';
import Tally from '../components/Tally.jsx';
import WorkoutDetail, { PhotoPicker, savePhoto } from '../components/WorkoutDetail.jsx';
import { compressImage } from '../lib/image.js';

const sortW = (a, b) => b.date.localeCompare(a.date) || (b.startTime || '').localeCompare(a.startTime || '');
const fmtHours = (v) => (v >= 60 ? `${num(v / 60)}${tr('j', 'h')}` : `${v}m`);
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
  const remaining = a && [
    a.remainingMin > 0 && fmtMin(a.remainingMin),
    a.remainingStr > 0 && tr(`${a.remainingStr} sesi latihan otot`, plural(a.remainingStr, 'strength session')),
  ].filter(Boolean).join(tr(' dan ', ' and '));

  const weeksHist = Array.from({ length: 8 }, (_, i) => {
    const s = addDays(weekStart(today), -7 * (7 - i));
    return { label: fmtShort(s), value: weekWorkout(workouts, s).minutes, highlight: i === 7 };
  });
  const recentWeights = weights.slice(-12).map((w) => ({ label: fmtShort(w.date), value: Number(w.kg) }));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{tr('Sehat', 'Health')}</h1>
          <p>{finalKg
            ? tr(`Olahraga rutin dan berat badan menuju ${num(finalKg)} kg.`, `Regular exercise and a weight goal of ${num(finalKg)} kg.`)
            : tr('Olahraga rutin dan berat badan.', 'Regular exercise and body weight.')}</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn" onClick={() => setAddKg(true)}>{tr('Catat berat', 'Log weight')}</button>
          <button type="button" className="btn btn-primary" onClick={() => setAddW(true)}>{tr('Catat olahraga', 'Log a workout')}</button>
        </div>
      </div>
      <div className="columns health">
        {a && (
          <Section title={tr('Olahraga minggu ini', 'Exercise this week')} className="s-week">
            <Figure value={fmtMin(wk.minutes)} of={`${tr('dari', 'of')} ${fmtMin(a.targetMin)}`} />
            <Progress value={a.pct} label={tr('Menit olahraga minggu ini', 'Exercise minutes this week')} />
            <p className="note">
              {a.status === 'done' ? tr('Target minggu ini tercapai.', 'This week’s goal is reached.')
                : tr(`Kurang ${remaining} dalam ${a.daysLeft} hari.`, `${remaining} to go in ${plural(a.daysLeft, 'day')}.`)}
            </p>
            <dl className="facts">
              <div>
                <dt>{tr('Latihan otot', 'Strength training')}</dt>
                <dd>{a.targetStr > 0
                  ? <Tally done={wk.strength} total={a.targetStr} label={tr(`${wk.strength} dari ${a.targetStr} sesi`, `${wk.strength} of ${plural(a.targetStr, 'session')}`)} />
                  : tr(`${wk.strength} sesi`, plural(wk.strength, 'session'))}</dd>
              </div>
              <div><dt>{tr('Tercapai beruntun', 'Reached in a row')}</dt><dd>{tr(`${a.streak} minggu`, plural(a.streak, 'week'))}</dd></div>
              {weekKm > 0 && <div><dt>{tr('Jarak', 'Distance')}</dt><dd>{fmtKm(weekKm)}</dd></div>}
              {weekKcal > 0 && <div><dt>{tr('Kalori aktif', 'Active calories')}</dt><dd>{num(weekKcal)} {tr('kkal', 'kcal')}</dd></div>}
              {weekSteps > 0 && <div><dt>{tr('Langkah olahraga', 'Workout steps')}</dt><dd>{num(weekSteps)}</dd></div>}
            </dl>
            {!wk.list.length ? <Empty>{tr('Belum ada olahraga yang dicatat minggu ini.', 'No workouts logged this week yet.')}</Empty> : (
              <ul className="rows">{[...wk.list].sort(sortW).map((w) => <ActivityRow key={w.id} w={w} onOpen={() => setDetail(w.id)} />)}</ul>
            )}
          </Section>
        )}

        <StravaSection />

        <Section title={tr('Berat badan', 'Body weight')} className="s-weight" action={weights.length > 0 && !weighedThisWeek && <span className="goal-status">{tr('Belum timbang minggu ini', 'Not weighed this week')}</span>}>
          {lw && <Figure value={num(lw.kg)} of={`kg, ${tr('ditimbang', 'weighed')} ${fmtShort(lw.date)}`} />}
          {recentWeights.length > 0 ? (
            <LineChart points={recentWeights} format={fmtKg} targets={weightGoals.map(({ g }) => Number(g.targetValue))}
              label={`${tr('Grafik berat badan, terakhir', 'Body weight chart, latest')} ${fmtKg(recentWeights.at(-1).value)}`} />
          ) : <Empty>{tr('Belum ada data. Timbang seminggu sekali, paling baik pagi hari setelah bangun.', 'No data yet. Weigh yourself once a week, ideally in the morning after waking up.')}</Empty>}
          {weightGoals.length > 0 && (
            <dl className="facts">
              {weightGoals.map(({ g, r }) => (
                <div key={g.id}><dt>{tr('Target', 'Goal')} {fmtKg(g.targetValue)}, {fmtShort(g.deadline)}</dt><dd>{r.status === 'done' ? tr('Tercapai', 'Reached') : tr(`Kurang ${fmtKg(r.need)}`, `${fmtKg(r.need)} to go`)}</dd></div>
              ))}
            </dl>
          )}
          {weightGoals.filter(({ r }) => r.status === 'ontrack' || r.status === 'behind').map(({ g, r }) => (
            <p key={g.id} className={r.status === 'behind' ? 'small danger-text' : 'note'}>
              {tr(`Menuju ${fmtKg(g.targetValue)} perlu sekitar ${fmtKg(r.perWeek)} per minggu.`, `Reaching ${fmtKg(g.targetValue)} takes about ${fmtKg(r.perWeek)} a week.`)}
              {r.status === 'behind' && tr(` Menurut jadwal, sekarang seharusnya ${fmtKg(r.expected)}.`, ` By schedule, you should be at ${fmtKg(r.expected)} now.`)}
            </p>
          ))}
        </Section>

        <Section title={tr('Olahraga 8 minggu terakhir', 'Exercise, last 8 weeks')} className="s-history">
          {weeksHist.some((x) => x.value > 0) ? (
            <>
              <BarChart data={weeksHist} goal={a?.targetMin} format={fmtHours} label={tr('Menit olahraga per minggu, 8 minggu terakhir', 'Exercise minutes per week, last 8 weeks')} />
              {a?.targetMin > 0 && <p className="note">{tr(`Garis putus-putus adalah target ${fmtMin(a.targetMin)} per minggu.`, `The dashed line is your goal of ${fmtMin(a.targetMin)} a week.`)}</p>}
            </>
          ) : <Empty>{tr('Belum ada olahraga tercatat dalam 8 minggu ini.', 'No workouts logged in the last 8 weeks.')}</Empty>}
        </Section>

        {recent.length > 0 && (
          <Section title={tr('Aktivitas sebelumnya', 'Past activities')} className="s-recent">
            <ul className="rows">{recent.map((w) => <ActivityRow key={w.id} w={w} onOpen={() => setDetail(w.id)} />)}</ul>
          </Section>
        )}

        <Section title={tr('Panduan WHO', 'WHO guidelines')} className="s-guide">
          <ul className="bullets small">
            <li>{tr(
              <><b>150–300 menit per minggu</b> aktivitas sedang seperti jalan cepat atau renang, atau 75–150 menit aktivitas berat seperti lari dan sepak bola.</>,
              <><b>150–300 minutes a week</b> of moderate activity such as brisk walking or swimming, or 75–150 minutes of vigorous activity such as running and football.</>,
            )}</li>
            <li>{tr(
              <><b>Latihan otot minimal 2x per minggu</b>, misalnya push-up, squat, atau beban.</>,
              <><b>Strength training at least twice a week</b>, such as push-ups, squats, or weights.</>,
            )}</li>
            <li>{tr(
              <>Untuk turun berat badan, arahkan ke 4–5 jam per minggu. Hasil terbesar tetap dari <b>pola makan dan tidur cukup</b>.</>,
              <>To lose weight, aim for 4–5 hours a week. The biggest results still come from <b>your diet and enough sleep</b>.</>,
            )}</li>
            <li>{tr(
              <>Penurunan yang aman <b>0,5–1 kg per minggu</b>.</>,
              <>A safe rate of loss is <b>0.5–1 kg a week</b>.</>,
            )}</li>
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
    w.avgHr && `${w.avgHr} bpm`, w.calories && `${num(w.calories)} ${tr('kkal', 'kcal')}`, w.steps && `${num(w.steps)} ${tr('langkah', 'steps')}`,
    w.strength && !w.type.startsWith('Latihan otot') && tr('Latihan otot', 'Strength training'),
    w.photoId && tr('Ada foto', 'Has photo'), w.polyline && tr('Ada rute', 'Has route'),
    w.source === 'strava' && 'Strava', w.source === 'screenshot' && tr('Dari screenshot', 'From screenshot'),
  ].filter(Boolean);
  return (
    <li>
      <span className="row-date">{fmtShort(w.date)}</span>
      <button type="button" className="row-main" onClick={onOpen}>
        <span className="row-title">{w.name || labelOf(w.type)}</span>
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
    if (api.mode === 'demo') return toast(tr('Strava hanya bisa disambungkan di mode cloud.', 'Strava can only be connected in cloud mode.'), 'error');
    window.location.href = stravaAuthorizeUrl();
  };
  const last = strava?.lastSyncAt ? new Date(strava.lastSyncAt).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <Section title="Strava" action={status === 'connected' && <span className="goal-status">{tr('Tersambung', 'Connected')}</span>}>
      <div className="stack">
        {status === 'none' && (
          <>
            <p className="small">{tr('Aktivitas dari Strava, termasuk yang dikirim Huawei Health, masuk otomatis ke sini: durasi, jarak, pace, detak jantung, kalori, dan peta rute.', 'Activities from Strava, including those sent by Huawei Health, arrive here automatically: duration, distance, pace, heart rate, calories, and route map.')}</p>
            <button type="button" className="btn btn-primary" onClick={connect}>{tr('Sambungkan Strava', 'Connect Strava')}</button>
          </>
        )}
        {status === 'pending' && <p className="small">{tr('Menghubungkan ke Strava. Biasanya selesai dalam 5 sampai 15 menit, dan halaman ini berubah sendiri.', 'Connecting to Strava. This usually takes 5 to 15 minutes, and this page updates by itself.')}</p>}
        {status === 'disconnecting' && <p className="small">{tr('Memutuskan sambungan.', 'Disconnecting.')}</p>}
        {status === 'error' && (
          <>
            <p className="small danger-text">{tr('Sambungan gagal', 'Connection failed')}: {strava.error || tr('penyebabnya tidak diketahui', 'unknown cause')}</p>
            <button type="button" className="btn btn-primary" onClick={connect}>{tr('Sambungkan ulang', 'Reconnect')}</button>
          </>
        )}
        {status === 'connected' && (
          <>
            <p className="small">{tr('Akun', 'Account')} <b>{strava.athleteName || 'Strava'}</b>.{last && ` ${tr('Sinkron terakhir', 'Last sync')} ${last}.`}{strava.requestSync ? tr(' Menunggu sinkron berikutnya.', ' Waiting for the next sync.') : ''}</p>
            <p className="note">{tr('Main bola tidak muncul di Strava? Catat lewat “Catat olahraga” dengan screenshot Huawei Health.', 'Football not showing in Strava? Use “Log a workout” with a Huawei Health screenshot.')}</p>
            <div className="page-actions">
              <button type="button" className="btn" onClick={() => { api.update('meta', 'strava', { requestSync: Date.now() }); toast(tr('Sinkron diminta. Data masuk dalam sekitar 5 menit.', 'Sync requested. Data arrives in about 5 minutes.'), 'info'); }}>{tr('Sinkron sekarang', 'Sync now')}</button>
              <button type="button" className="btn btn-plain" onClick={() => confirm(tr('Putuskan sambungan Strava? Aktivitas yang sudah masuk tetap tersimpan.', 'Disconnect Strava? Activities already imported are kept.')) && api.update('meta', 'strava', { status: 'disconnecting' })}>{tr('Putuskan', 'Disconnect')}</button>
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
    setOcr({ busy: true, msg: tr('Menyiapkan pembaca', 'Getting the reader ready') });
    compressImage(file).then(setImg).catch(() => {});
    try {
      const { readWorkoutScreenshot } = await import('../lib/ocr.js');
      const { fields: r } = await readWorkoutScreenshot(file, (m) => {
        const pct = m.progress ? ` ${Math.round(m.progress * 100)}%` : '';
        const msg = m.status === 'recognizing text' ? tr('Membaca angka', 'Reading numbers') + pct : tr('Menyiapkan pembaca, pertama kali agak lama', 'Getting the reader ready, the first time takes a while');
        setOcr((o) => (o && o.busy ? { ...o, msg } : o));
      });
      const patch = {};
      if (r.type) { patch.type = r.type; if (r.type.startsWith('Latihan otot')) patch.strength = true; }
      if (r.date) patch.date = r.date;
      if (r.startTime) patch.startTime = r.startTime;
      if (r.sec) patch.minutes = Math.max(1, Math.round(r.sec / 60));
      if (r.distanceM) patch.km = String(Math.round(r.distanceM) / 1000).replace('.', tr(',', '.'));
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
        warn: dup ? `${tr('Sepertinya aktivitas ini sudah pernah dicatat', 'This activity seems to be logged already')} (${fmtShort(dup.date)}${dup.startTime ? ` ${tr('pukul', 'at')} ${fmtTime(dup.startTime)}` : ''}).` : null,
      });
    } catch (e) {
      console.warn('OCR gagal', e);
      setOcr({ busy: false, found: 0, error: tr('Screenshot gagal dibaca. Coba lagi, atau isi manual di bawah.', 'The screenshot could not be read. Try again, or fill it in below.') });
    }
  };

  const save = () => {
    if (!(Number(f.minutes) > 0)) return toast(tr('Isi durasi', 'Enter a duration'), 'error');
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
    toast(tr('Olahraga tercatat', 'Workout logged'), 'success');
    onClose();
  };
  return (
    <Modal title={tr('Catat olahraga', 'Log a workout')} onClose={onClose}
      footer={<><button type="button" className="btn btn-plain" onClick={onClose}>{tr('Batal', 'Cancel')}</button><button type="button" className="btn btn-primary" onClick={save}>{tr('Simpan', 'Save')}</button></>}>
      <div className="scan">
        <ScreenshotPicker onPicked={fromScreenshot} busy={ocr?.busy} />
        <div className="small" role="status">
          {ocr?.busy && <p>{ocr.msg}</p>}
          {ocr && !ocr.busy && !ocr.error && (ocr.found
            ? <p>{tr(`${ocr.found} data terbaca. Cek kolom berlabel kuning sebelum menyimpan.`, `${plural(ocr.found, 'value')} read. Check the fields with a yellow label before saving.`)}</p>
            : <p className="danger-text">{tr('Tidak ada angka yang terbaca. Isi manual, screenshot tetap dilampirkan.', 'No numbers could be read. Fill it in yourself, the screenshot stays attached.')}</p>)}
          {ocr && !ocr.busy && ocr.found > 0 && ocr.noType && <p>{tr('Jenis olahraga tidak tertulis di screenshot. Pilih di bawah.', 'The screenshot does not say what kind of workout it is. Choose below.')}</p>}
          {ocr?.warn && <p className="danger-text">{ocr.warn}</p>}
          {ocr?.error && <p className="danger-text">{ocr.error}</p>}
          {!ocr && <p className="muted">{tr('Pakai ringkasan dari Huawei Health atau Strava. Gambarnya dibaca langsung di HP-mu.', 'Use a summary from Huawei Health or Strava. The image is read right on your phone.')}</p>}
        </div>
      </div>
      <FieldGroup label={tr('Jenis', 'Type')} flagged={auto.has('type')}>
        <div className="chips">
          {WORKOUT_TYPES.map((t) => (
            <Chip key={t} active={f.type === t}
              onClick={() => { unflag('type'); setF((x) => ({ ...x, type: t, strength: t.startsWith('Latihan otot') ? true : x.strength })); }}>{labelOf(t)}</Chip>
          ))}
        </div>
      </FieldGroup>
      <div className="row2">
        <Field label={tr('Durasi (menit)', 'Duration (minutes)')} flagged={auto.has('minutes')}><input type="number" min="1" inputMode="numeric" value={f.minutes} onChange={set('minutes')} /></Field>
        <Field label={tr('Tanggal', 'Date')} flagged={auto.has('date')}><input type="date" value={f.date} onChange={set('date')} /></Field>
      </div>
      {!auto.has('minutes') && (
        <div className="chips-even" role="group" aria-label={tr('Pilihan durasi', 'Duration options')}>
          {[30, 45, 60, 90].map((m) => <Chip key={m} active={Number(f.minutes) === m} onClick={() => setF((x) => ({ ...x, minutes: m }))}>{m} {tr('menit', 'min')}</Chip>)}
        </div>
      )}
      <details className="more-fields" open={showMore || f.type === 'Sepak bola'} onToggle={(e) => setShowMore(e.currentTarget.open)}>
        <summary>{tr('Detail dari jam (opsional)', 'Details from your watch (optional)')}</summary>
        <div>
          <div className="row2">
            <Field label={tr('Jarak (km)', 'Distance (km)')} flagged={auto.has('km')}><input inputMode="decimal" value={f.km} onChange={set('km')} placeholder={tr('mis. 5,2', 'e.g. 5.2')} /></Field>
            <Field label={tr('Jam mulai', 'Start time')} flagged={auto.has('startTime')}><input type="time" value={f.startTime} onChange={set('startTime')} /></Field>
          </div>
          <div className="row2">
            <Field label={tr('Detak rata-rata (bpm)', 'Average heart rate (bpm)')} flagged={auto.has('avgHr')}><input type="number" inputMode="numeric" value={f.avgHr} onChange={set('avgHr')} /></Field>
            <Field label={tr('Kalori aktif (kkal)', 'Active calories (kcal)')} flagged={auto.has('calories')}><input type="number" inputMode="numeric" value={f.calories} onChange={set('calories')} /></Field>
          </div>
          <div className="row2">
            <Field label={tr('Langkah', 'Steps')} flagged={auto.has('steps')}><input type="number" inputMode="numeric" value={f.steps} onChange={set('steps')} /></Field>
          </div>
        </div>
      </details>
      <label className="checkbox"><input type="checkbox" checked={f.strength} onChange={(e) => setF((x) => ({ ...x, strength: e.target.checked }))} /> {tr('Termasuk latihan otot', 'Includes strength training')}</label>
      <div className="stack">
        {img && <img className="workout-photo" src={img.data} alt={tr('Pratinjau foto olahraga', 'Workout photo preview')} />}
        <PhotoPicker onPicked={setImg} label={img ? tr('Ganti foto', 'Change photo') : tr('Lampirkan foto', 'Attach photo')} />
      </div>
    </Modal>
  );
}

function ScreenshotPicker({ onPicked, busy }) {
  const ref = useRef(null);
  return (
    <>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) onPicked(file); }} />
      <button type="button" className="btn" onClick={() => ref.current.click()} disabled={busy}>{tr('Isi otomatis dari screenshot', 'Fill in from a screenshot')}</button>
    </>
  );
}

function WeightModal({ today, last, onClose }) {
  const { api } = useData();
  const [kg, setKg] = useState(last ? last.kg : '');
  const [date, setDate] = useState(today);
  const save = () => {
    const v = Number(String(kg).replace(',', '.'));
    if (!(v > 20 && v < 300)) return toast(tr('Isi berat antara 20 dan 300 kg', 'Enter a weight between 20 and 300 kg'), 'error');
    api.put('weights', date, { date, kg: v });
    if (last) {
      const d = Math.round((v - last.kg) * 10) / 10;
      const change = `${d < 0 ? tr('Turun', 'Down') : tr('Naik', 'Up')} ${fmtKg(Math.abs(d))} ${tr('sejak', 'since')} ${fmtShort(last.date)}`;
      toast(d === 0 ? tr('Berat tetap', 'Weight unchanged') : change, d <= 0 ? 'success' : 'info');
    }
    onClose();
  };
  return (
    <Modal title={tr('Catat berat badan', 'Log body weight')} onClose={onClose}
      footer={<><button type="button" className="btn btn-plain" onClick={onClose}>{tr('Batal', 'Cancel')}</button><button type="button" className="btn btn-primary" onClick={save}>{tr('Simpan', 'Save')}</button></>}>
      <div className="row2">
        <Field label={tr('Berat (kg)', 'Weight (kg)')}><input type="number" step="0.1" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} autoFocus /></Field>
        <Field label={tr('Tanggal', 'Date')}><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      <p className="note">{tr('Timbang di jam yang sama supaya angkanya bisa dibandingkan, misalnya pagi sebelum makan.', 'Weigh in at the same time of day so the numbers compare, for example in the morning before eating.')}</p>
    </Modal>
  );
}
