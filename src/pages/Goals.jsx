import { useMemo, useState } from 'react';
import { useData } from '../lib/store.jsx';
import { analyze, statusLabel } from '../lib/goals.js';
import { todayKey, fmtShort } from '../lib/dates.js';
import { ACCOUNTS, ACCOUNT_KEYS, labelOf } from '../lib/constants.js';
import { plural, tr } from '../lib/i18n.js';
import { AccountMarker, Empty, Field, FieldGroup, Figure, Modal, Progress, Section, Segmented, toast, fmtMin, num } from '../components/ui.jsx';
import { IconCheck, IconWarning } from '../components/icons.jsx';
import { Ruler } from '../components/Charts.jsx';
import Tally from '../components/Tally.jsx';

// Di atas jumlah ini turus terlalu rapat untuk dibaca, jadi diganti bilah.
const MAX_TALLY = 150;

export default function Goals() {
  const data = useData();
  const [edit, setEdit] = useState(null); // goal | 'new'
  const today = todayKey();
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{tr('Target', 'Goals')}</h1>
          <p>{tr('Sudah sampai mana, dan perlu secepat apa supaya selesai tepat waktu.', 'Where you are, and how fast you need to go to finish on time.')}</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setEdit('new')}>{tr('Tambah target', 'Add goal')}</button>
        </div>
      </div>
      {!data.goals.length && <Empty>{tr('Belum ada target. Tambahkan satu untuk mulai menghitung.', 'No goals yet. Add one to start counting.')}</Empty>}
      <div className="goals">
        {data.goals.map((g) => <GoalSection key={g.id} goal={g} today={today} onEdit={() => setEdit(g)} />)}
      </div>
      {data.archivedGoals.length > 0 && (
        <details className="archived">
          <summary>{tr(`${data.archivedGoals.length} target diarsipkan`, plural(data.archivedGoals.length, 'archived goal'))}</summary>
          <ul className="rows">
            {data.archivedGoals.map((g) => (
              <li key={g.id}><span className="grow">{g.name}</span>
                <button type="button" className="btn" onClick={() => data.api.update('goals', g.id, { archived: false })} aria-label={`${tr('Aktifkan lagi', 'Restore')} ${g.name}`}>{tr('Aktifkan lagi', 'Restore')}</button></li>
            ))}
          </ul>
        </details>
      )}
      {edit && <GoalModal goal={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function GoalStatus({ status }) {
  return (
    <span className={status === 'behind' || status === 'ended' ? 'goal-status danger-text' : 'goal-status'}>
      {status === 'done' && <IconCheck size={16} />}{statusLabel(status)}
    </span>
  );
}

function Schedule({ goal, a }) {
  return (
    <>{tr('Tenggat', 'Deadline')} {fmtShort(goal.deadline)}, {a.status === 'notstarted'
      ? `${tr('mulai', 'starts')} ${fmtShort(goal.startDate)}`
      : tr(`sisa ${a.daysLeft} hari`, `${plural(a.daysLeft, 'day')} left`)}.</>
  );
}

function GoalSection({ goal, today, onEdit }) {
  const data = useData();
  const a = analyze(goal, data, today);
  const running = ['ontrack', 'behind'].includes(a.status);
  const addManual = (n) => {
    const log = { ...(goal.manualLog || {}) };
    log[today] = Math.max(0, (log[today] || 0) + n);
    data.api.update('goals', goal.id, { manualCount: Math.max(0, (goal.manualCount || 0) + n), manualLog: log });
  };
  return (
    <Section title={<>{goal.kind === 'count' && goal.source === 'content' && <><AccountMarker account={goal.account} /> </>}{goal.name}</>}
      action={<GoalStatus status={a.status} />} className="goal">
      {a.kind === 'count' && (
        <>
          <Figure value={num(a.current)} of={`${tr('dari', 'of')} ${num(a.target)} ${labelOf(goal.unit || '')}`} />
          {a.target <= MAX_TALLY
            ? <Tally done={a.current} total={a.target} focus={a.neededToday} label={`${a.current} ${tr('dari', 'of')} ${a.target} ${labelOf(goal.unit || '')}`} />
            : <Progress value={a.pct} label={goal.name} />}
          <p className="goal-now">
            {a.neededToday > 0 && <span><span className="mark">{a.neededToday} {tr('lagi hari ini', 'more today')}</span></span>}
            {a.status === 'behind' && a.gap > 0 && <span className="danger-text">{tr(`Tertinggal ${a.gap} dari jadwal`, `${a.gap} behind schedule`)}</span>}
          </p>
          <p className="note">
            {running && tr(`Perlu sekitar ${num(a.perWeek)} per minggu atau ${num(a.perDay)} per hari. `, `Needs about ${num(a.perWeek)} a week or ${num(a.perDay)} a day. `)}
            <Schedule goal={goal} a={a} />
          </p>
          {goal.source === 'manual' && a.status !== 'done' && (
            <div className="page-actions">
              <button type="button" className="btn" onClick={() => addManual(-1)} aria-label={`${tr('Kurangi satu dari', 'Remove one from')} ${goal.name}`}>−1</button>
              <button type="button" className="btn btn-primary" onClick={() => addManual(1)} aria-label={`${tr('Tambah satu ke', 'Add one to')} ${goal.name}`}>+1</button>
            </div>
          )}
        </>
      )}

      {a.kind === 'weight' && (
        <>
          <Figure value={num(a.current)} of={tr(`kg, menuju ${num(a.target)} kg`, `kg, aiming for ${num(a.target)} kg`)} />
          <Ruler start={a.start} target={a.target} pct={a.pct} unit="kg" format={num}
            label={tr(`${num(a.current)} kg, dari ${num(a.start)} kg menuju ${num(a.target)} kg`, `${num(a.current)} kg, from ${num(a.start)} kg to ${num(a.target)} kg`)} />
          {a.status === 'behind' && <p className="small danger-text">{tr(`Menurut jadwal, sekarang seharusnya sekitar ${num(a.expected)} kg.`, `By schedule, you should be at about ${num(a.expected)} kg now.`)}</p>}
          <p className="note">
            {a.status !== 'done' && tr(`Kurang ${num(a.need)} kg. `, `${num(a.need)} kg to go. `)}
            <Schedule goal={goal} a={a} />
            {!a.lastDate && tr(
              <> Belum ada data timbangan. <a href="#/sehat">Catat di halaman Sehat</a>.</>,
              <> No weigh-ins yet. <a href="#/sehat">Log one on the Health page</a>.</>,
            )}
          </p>
        </>
      )}

      {a.kind === 'weekly' && (
        <>
          <Figure value={fmtMin(a.minutes)} of={tr(`dari ${fmtMin(a.targetMin)} minggu ini`, `of ${fmtMin(a.targetMin)} this week`)} />
          <Progress value={a.pct} label={goal.name} />
          <dl className="facts">
            <div>
              <dt>{tr('Latihan otot', 'Strength training')}</dt>
              <dd>{a.targetStr > 0
                ? <Tally done={a.strength} total={a.targetStr} label={tr(`${a.strength} dari ${a.targetStr} sesi`, `${a.strength} of ${plural(a.targetStr, 'session')}`)} />
                : tr(`${a.strength} sesi`, plural(a.strength, 'session'))}</dd>
            </div>
            <div><dt>{tr('Tercapai beruntun', 'Reached in a row')}</dt><dd>{tr(`${a.streak} minggu`, plural(a.streak, 'week'))}</dd></div>
          </dl>
        </>
      )}

      {a.realism && a.realism !== 'ok' && a.status !== 'done' && (
        <p className="advice"><span className="with-icon"><IconWarning />{a.realismMsg}</span></p>
      )}
      <button type="button" className="link-btn" onClick={onEdit} aria-label={`${tr('Ubah', 'Edit')} ${goal.name}`}>{tr('Ubah target', 'Edit goal')}</button>
    </Section>
  );
}

const realismTitle = (realism) => ({
  ok: tr('Realistis', 'Realistic'), challenging: tr('Menantang', 'Challenging'), unrealistic: tr('Tidak realistis', 'Unrealistic'),
}[realism]);

function GoalModal({ goal, onClose }) {
  const data = useData();
  const today = todayKey();
  const [f, setF] = useState(() => goal ? { ...goal } : {
    name: '', kind: 'count', source: 'content', account: 'clipper', startValue: 0, targetValue: 100, unit: 'konten',
    startDate: today, deadline: '', weeklyMinutes: 150, weeklyStrength: 2,
  });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const setKind = (kind) => setF((x) => ({
    ...x, kind,
    unit: kind === 'weight' ? 'kg' : kind === 'weekly' ? 'menit' : x.source === 'content' ? 'konten' : '',
    deadline: kind === 'weekly' ? '2099-12-31' : x.deadline === '2099-12-31' ? '' : x.deadline,
  }));

  const preview = useMemo(() => {
    if (f.kind !== 'weekly' && (!f.deadline || f.deadline < f.startDate)) return null;
    const g = { ...f, startValue: Number(f.startValue), targetValue: Number(f.targetValue), manualCount: f.manualCount || 0 };
    // Untuk cek realistis target baru, anggap progres mulai dari nilai awal
    const fakeData = goal ? data : { ...data, contents: f.source === 'content' ? [] : data.contents, weights: [] };
    return analyze(g, fakeData, today > f.startDate ? today : f.startDate);
  }, [f, data, goal, today]);

  const save = () => {
    if (!f.name.trim()) return toast(tr('Isi nama target', 'Enter a goal name'), 'error');
    if (f.kind !== 'weekly' && !f.deadline) return toast(tr('Isi tenggat', 'Enter a deadline'), 'error');
    const clean = {
      name: f.name.trim(), kind: f.kind, unit: f.unit || '', startDate: f.startDate, deadline: f.deadline,
      startValue: Number(f.startValue) || 0, targetValue: Number(f.targetValue) || 0,
    };
    if (f.kind === 'count') { clean.source = f.source; clean.account = f.source === 'content' ? f.account : null; }
    if (f.kind === 'weekly') { clean.weeklyMinutes = Number(f.weeklyMinutes) || 0; clean.weeklyStrength = Number(f.weeklyStrength) || 0; }
    if (goal) data.api.update('goals', goal.id, clean);
    else data.api.add('goals', { ...clean, order: Date.now(), manualCount: 0 });
    onClose();
  };

  return (
    <Modal title={goal ? tr('Ubah target', 'Edit goal') : tr('Tambah target', 'Add goal')} onClose={onClose}
      footer={<>
        {goal && (
          <div className="push">
            <button type="button" className="btn btn-danger" onClick={() => { if (confirm(tr('Hapus target ini?', 'Delete this goal?'))) { data.api.remove('goals', goal.id); onClose(); } }}>{tr('Hapus', 'Delete')}</button>
            <button type="button" className="btn btn-plain" onClick={() => { data.api.update('goals', goal.id, { archived: true }); onClose(); }}>{tr('Arsipkan', 'Archive')}</button>
          </div>
        )}
        <button type="button" className="btn btn-plain" onClick={onClose}>{tr('Batal', 'Cancel')}</button>
        <button type="button" className="btn btn-primary" onClick={save}>{tr('Simpan', 'Save')}</button>
      </>}>
      <Field label={tr('Nama target', 'Goal name')}><input value={f.name} onChange={set('name')} placeholder={tr('mis. 50 klip YT Shorts', 'e.g. 50 YT Shorts clips')} autoFocus={!goal} /></Field>
      <FieldGroup label={tr('Jenis target', 'Goal type')}>
        <Segmented label={tr('Jenis target', 'Goal type')} value={f.kind} onChange={setKind}
          options={[
            { value: 'count', label: tr('Hitungan', 'Count') },
            { value: 'weight', label: tr('Angka naik/turun', 'Number up/down') },
            { value: 'weekly', label: tr('Mingguan', 'Weekly') },
          ]} />
      </FieldGroup>

      {f.kind === 'count' && (
        <>
          <Field label={tr('Dihitung dari', 'Counted from')}>
            <select value={f.source} onChange={(e) => setF((x) => ({ ...x, source: e.target.value, unit: e.target.value === 'content' ? 'konten' : x.unit }))}>
              <option value="content">{tr('Konten yang diposting (otomatis)', 'Posted content (automatic)')}</option>
              <option value="manual">{tr('Manual (tombol +1)', 'Manual (+1 button)')}</option>
            </select>
          </Field>
          {f.source === 'content' ? (
            <Field label={tr('Akun konten', 'Content account')}>
              <select value={f.account} onChange={set('account')}>{ACCOUNT_KEYS.map((k) => <option key={k} value={k}>{ACCOUNTS[k].label}</option>)}</select>
            </Field>
          ) : (
            <Field label={tr('Satuan', 'Unit')}><input value={f.unit} onChange={set('unit')} placeholder={tr('mis. buku, sesi, klien', 'e.g. books, sessions, clients')} /></Field>
          )}
          <div className="row2">
            <Field label={tr('Sudah tercapai', 'Done so far')} hint={tr('Sebelum dicatat di Fokus', 'Before logging in Fokus')}><input type="number" inputMode="numeric" min="0" value={f.startValue} onChange={set('startValue')} /></Field>
            <Field label="Target"><input type="number" inputMode="numeric" min="1" value={f.targetValue} onChange={set('targetValue')} /></Field>
          </div>
        </>
      )}
      {f.kind === 'weight' && (
        <div className="row2">
          <Field label={tr('Nilai awal', 'Starting value')}><input type="number" inputMode="decimal" step="0.1" value={f.startValue} onChange={set('startValue')} /></Field>
          <Field label="Target"><input type="number" inputMode="decimal" step="0.1" value={f.targetValue} onChange={set('targetValue')} /></Field>
        </div>
      )}
      {f.kind === 'weekly' && (
        <div className="row2">
          <Field label={tr('Menit per minggu', 'Minutes per week')} hint={tr('Anjuran WHO 150–300', 'WHO advises 150–300')}><input type="number" inputMode="numeric" min="0" value={f.weeklyMinutes} onChange={set('weeklyMinutes')} /></Field>
          <Field label={tr('Latihan otot per minggu', 'Strength sessions per week')} hint={tr('Anjuran WHO minimal 2', 'WHO advises at least 2')}><input type="number" inputMode="numeric" min="0" value={f.weeklyStrength} onChange={set('weeklyStrength')} /></Field>
        </div>
      )}
      {f.kind !== 'weekly' && (
        <div className="row2">
          <Field label={tr('Mulai', 'Start')}><input type="date" value={f.startDate} onChange={set('startDate')} /></Field>
          <Field label={tr('Tenggat', 'Deadline')}><input type="date" value={f.deadline} onChange={set('deadline')} /></Field>
        </div>
      )}

      {preview && preview.realismMsg && (
        <div className="advice" role="status">
          <b className="with-icon">{preview.realism !== 'ok' && <IconWarning />}{realismTitle(preview.realism)}</b>
          <span>{preview.realismMsg}</span>
          {preview.suggestDeadline && (
            <button type="button" className="link-btn" onClick={() => setF((x) => ({ ...x, deadline: preview.suggestDeadline }))}>{tr('Pakai tenggat yang disarankan', 'Use the suggested deadline')}</button>
          )}
        </div>
      )}
    </Modal>
  );
}
