import { useMemo, useState } from 'react';
import { useData } from '../lib/store.jsx';
import { analyze, STATUS_LABEL } from '../lib/goals.js';
import { todayKey, fmtShort } from '../lib/dates.js';
import { ACCOUNTS, ACCOUNT_KEYS } from '../lib/constants.js';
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
          <h1>Target</h1>
          <p>Sudah sampai mana, dan perlu secepat apa supaya selesai tepat waktu.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setEdit('new')}>Tambah target</button>
        </div>
      </div>
      {!data.goals.length && <Empty>Belum ada target. Tambahkan satu untuk mulai menghitung.</Empty>}
      <div className="goals">
        {data.goals.map((g) => <GoalSection key={g.id} goal={g} today={today} onEdit={() => setEdit(g)} />)}
      </div>
      {data.archivedGoals.length > 0 && (
        <details className="archived">
          <summary>{data.archivedGoals.length} target diarsipkan</summary>
          <ul className="rows">
            {data.archivedGoals.map((g) => (
              <li key={g.id}><span className="grow">{g.name}</span>
                <button type="button" className="btn" onClick={() => data.api.update('goals', g.id, { archived: false })} aria-label={`Aktifkan lagi ${g.name}`}>Aktifkan lagi</button></li>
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
      {status === 'done' && <IconCheck size={16} />}{STATUS_LABEL[status]}
    </span>
  );
}

function Schedule({ goal, a }) {
  return (
    <>Tenggat {fmtShort(goal.deadline)}, {a.status === 'notstarted' ? `mulai ${fmtShort(goal.startDate)}` : `sisa ${a.daysLeft} hari`}.</>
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
          <Figure value={num(a.current)} of={`dari ${num(a.target)} ${goal.unit || ''}`} />
          {a.target <= MAX_TALLY
            ? <Tally done={a.current} total={a.target} focus={a.neededToday} label={`${a.current} dari ${a.target} ${goal.unit || ''}`} />
            : <Progress value={a.pct} label={goal.name} />}
          <p className="goal-now">
            {a.neededToday > 0 && <span><span className="mark">{a.neededToday} lagi hari ini</span></span>}
            {a.status === 'behind' && a.gap > 0 && <span className="danger-text">Tertinggal {a.gap} dari jadwal</span>}
          </p>
          <p className="note">
            {running && <>Perlu sekitar {num(a.perWeek)} per minggu atau {num(a.perDay)} per hari. </>}
            <Schedule goal={goal} a={a} />
          </p>
          {goal.source === 'manual' && a.status !== 'done' && (
            <div className="page-actions">
              <button type="button" className="btn" onClick={() => addManual(-1)} aria-label={`Kurangi satu dari ${goal.name}`}>−1</button>
              <button type="button" className="btn btn-primary" onClick={() => addManual(1)} aria-label={`Tambah satu ke ${goal.name}`}>+1</button>
            </div>
          )}
        </>
      )}

      {a.kind === 'weight' && (
        <>
          <Figure value={num(a.current)} of={`kg, menuju ${num(a.target)} kg`} />
          <Ruler start={a.start} target={a.target} pct={a.pct} unit="kg" format={num}
            label={`${num(a.current)} kg, dari ${num(a.start)} kg menuju ${num(a.target)} kg`} />
          {a.status === 'behind' && <p className="small danger-text">Menurut jadwal, sekarang seharusnya sekitar {num(a.expected)} kg.</p>}
          <p className="note">
            {a.status !== 'done' && <>Kurang {num(a.need)} kg. </>}
            <Schedule goal={goal} a={a} />
            {!a.lastDate && <> Belum ada data timbangan. <a href="#/sehat">Catat di halaman Sehat</a>.</>}
          </p>
        </>
      )}

      {a.kind === 'weekly' && (
        <>
          <Figure value={fmtMin(a.minutes)} of={`dari ${fmtMin(a.targetMin)} minggu ini`} />
          <Progress value={a.pct} label={goal.name} />
          <dl className="facts">
            <div>
              <dt>Latihan otot</dt>
              <dd>{a.targetStr > 0 ? <Tally done={a.strength} total={a.targetStr} label={`${a.strength} dari ${a.targetStr} sesi`} /> : `${a.strength} sesi`}</dd>
            </div>
            <div><dt>Tercapai beruntun</dt><dd>{a.streak} minggu</dd></div>
          </dl>
        </>
      )}

      {a.realism && a.realism !== 'ok' && a.status !== 'done' && (
        <p className="advice"><span className="with-icon"><IconWarning />{a.realismMsg}</span></p>
      )}
      <button type="button" className="link-btn" onClick={onEdit} aria-label={`Ubah ${goal.name}`}>Ubah target</button>
    </Section>
  );
}

const REALISM_TITLE = { ok: 'Realistis', challenging: 'Menantang', unrealistic: 'Tidak realistis' };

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
    if (!f.name.trim()) return toast('Isi nama target', 'error');
    if (f.kind !== 'weekly' && !f.deadline) return toast('Isi tenggat', 'error');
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
    <Modal title={goal ? 'Ubah target' : 'Tambah target'} onClose={onClose}
      footer={<>
        {goal && (
          <div className="push">
            <button type="button" className="btn btn-danger" onClick={() => { if (confirm('Hapus target ini?')) { data.api.remove('goals', goal.id); onClose(); } }}>Hapus</button>
            <button type="button" className="btn btn-plain" onClick={() => { data.api.update('goals', goal.id, { archived: true }); onClose(); }}>Arsipkan</button>
          </div>
        )}
        <button type="button" className="btn btn-plain" onClick={onClose}>Batal</button>
        <button type="button" className="btn btn-primary" onClick={save}>Simpan</button>
      </>}>
      <Field label="Nama target"><input value={f.name} onChange={set('name')} placeholder="mis. 50 klip YT Shorts" autoFocus={!goal} /></Field>
      <FieldGroup label="Jenis target">
        <Segmented label="Jenis target" value={f.kind} onChange={setKind}
          options={[{ value: 'count', label: 'Hitungan' }, { value: 'weight', label: 'Angka naik/turun' }, { value: 'weekly', label: 'Mingguan' }]} />
      </FieldGroup>

      {f.kind === 'count' && (
        <>
          <Field label="Dihitung dari">
            <select value={f.source} onChange={(e) => setF((x) => ({ ...x, source: e.target.value, unit: e.target.value === 'content' ? 'konten' : x.unit }))}>
              <option value="content">Konten yang diposting (otomatis)</option>
              <option value="manual">Manual (tombol +1)</option>
            </select>
          </Field>
          {f.source === 'content' ? (
            <Field label="Akun konten">
              <select value={f.account} onChange={set('account')}>{ACCOUNT_KEYS.map((k) => <option key={k} value={k}>{ACCOUNTS[k].label}</option>)}</select>
            </Field>
          ) : (
            <Field label="Satuan"><input value={f.unit} onChange={set('unit')} placeholder="mis. buku, sesi, klien" /></Field>
          )}
          <div className="row2">
            <Field label="Sudah tercapai" hint="Sebelum dicatat di Fokus"><input type="number" inputMode="numeric" min="0" value={f.startValue} onChange={set('startValue')} /></Field>
            <Field label="Target"><input type="number" inputMode="numeric" min="1" value={f.targetValue} onChange={set('targetValue')} /></Field>
          </div>
        </>
      )}
      {f.kind === 'weight' && (
        <div className="row2">
          <Field label="Nilai awal"><input type="number" inputMode="decimal" step="0.1" value={f.startValue} onChange={set('startValue')} /></Field>
          <Field label="Target"><input type="number" inputMode="decimal" step="0.1" value={f.targetValue} onChange={set('targetValue')} /></Field>
        </div>
      )}
      {f.kind === 'weekly' && (
        <div className="row2">
          <Field label="Menit per minggu" hint="Anjuran WHO 150–300"><input type="number" inputMode="numeric" min="0" value={f.weeklyMinutes} onChange={set('weeklyMinutes')} /></Field>
          <Field label="Latihan otot per minggu" hint="Anjuran WHO minimal 2"><input type="number" inputMode="numeric" min="0" value={f.weeklyStrength} onChange={set('weeklyStrength')} /></Field>
        </div>
      )}
      {f.kind !== 'weekly' && (
        <div className="row2">
          <Field label="Mulai"><input type="date" value={f.startDate} onChange={set('startDate')} /></Field>
          <Field label="Tenggat"><input type="date" value={f.deadline} onChange={set('deadline')} /></Field>
        </div>
      )}

      {preview && preview.realismMsg && (
        <div className="advice" role="status">
          <b className="with-icon">{preview.realism !== 'ok' && <IconWarning />}{REALISM_TITLE[preview.realism]}</b>
          <span>{preview.realismMsg}</span>
          {preview.suggestDeadline && (
            <button type="button" className="link-btn" onClick={() => setF((x) => ({ ...x, deadline: preview.suggestDeadline }))}>Pakai tenggat yang disarankan</button>
          )}
        </div>
      )}
    </Modal>
  );
}
