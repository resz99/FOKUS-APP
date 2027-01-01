import { useState } from 'react';
import { useData, saveDay } from '../lib/store.jsx';
import { todayKey, addDays, fmtShort, fmtLong, weekStart, weekDays, HARI_PENDEK, dayOfWeek } from '../lib/dates.js';
import { entryForDate, prioritiesIn, uniqueEntries } from '../lib/priorities.js';
import { DELAY_REASONS, ACCOUNTS, ACCOUNT_KEYS } from '../lib/constants.js';
import { AccountMarker, Chip, Empty, Field, FieldGroup, Section, toast, num } from '../components/ui.jsx';
import { HISTORY_WEEKS, routineHistory } from '../lib/routines.js';
import { BarChart } from '../components/Charts.jsx';
import RoutineMarks, { RoutineMark } from '../components/RoutineMarks.jsx';

const SCORE_LABEL = ['', 'Berat', 'Kurang', 'Cukup', 'Baik', 'Hebat'];

export default function Review() {
  const today = todayKey();
  const [date, setDate] = useState(today);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Evaluasi</h1>
          <p>Satu menit setiap malam. Jujur saja, ini untukmu sendiri.</p>
        </div>
      </div>
      <div className="columns review">
        <EvalForm key={date} date={date} setDate={setDate} today={today} />
        <WeekStats today={today} />
        <RoutineLog today={today} />
        <ContentWeeks today={today} />
        <Reasons today={today} />
        <History today={today} onOpen={setDate} />
      </div>
    </div>
  );
}

function EvalForm({ date, setDate, today }) {
  const { days, contents, tasks, api } = useData();
  const day = days[date] || {};
  const ev = day.evaluation || {};
  const pr = prioritiesIn(day);
  const postedToday = contents.filter((c) => c.status === 'posted' && c.postedDate === date);
  const tasksDone = tasks.filter((t) => t.type === 'once' && t.done && t.doneDate === date && !pr.some((p) => p.taskId === t.id));
  const perAccount = ACCOUNT_KEYS.map((k) => [ACCOUNTS[k].label, postedToday.filter((c) => c.account === k).length]).filter(([, n]) => n);
  const autoSummary = [
    pr.length ? `Prioritas selesai: ${pr.filter((p) => p.done).length} dari ${pr.length}` : null,
    `Konten diposting: ${perAccount.length ? perAccount.map(([label, n]) => `${label} ${n}`).join(', ') : 0}`,
    tasksDone.length ? `${pr.length ? 'Tugas lain' : 'Tugas'} selesai: ${tasksDone.length}` : null,
  ].filter(Boolean);

  const [f, setF] = useState({
    done: ev.done || '',
    postponed: ev.postponed || '',
    reasons: ev.reasons || [],
    score: ev.score || 0,
    tomorrow: [0, 1, 2].map((i) => ev.tomorrow?.[i] || ''),
  });

  const save = () => {
    if (!f.score) return toast('Beri skor hari ini, 1 sampai 5', 'error');
    const tomorrowList = f.tomorrow.map((t) => t.trim()).filter(Boolean).slice(0, 3);
    saveDay(api, days, date, { evaluation: { ...f, tomorrow: tomorrowList, savedAt: Date.now() } });
    // Rencana besok langsung jadi 3 prioritas besok (bila belum diisi)
    const next = addDays(date, 1);
    const nextDay = days[next] || {};
    if (tomorrowList.length && !prioritiesIn(nextDay).length) {
      const list = uniqueEntries(tomorrowList.map((text) => ({ text, done: false })));
      // Mengisi evaluasi lama tidak perlu membuat tugas yang tanggalnya sudah lewat
      saveDay(api, days, next, { priorities: next < today ? list : list.map((p) => entryForDate(api, tasks, p, next)) });
    }
    toast('Evaluasi tersimpan. Selamat istirahat.', 'success');
  };
  return (
    <Section title={date === today ? 'Hari ini' : fmtLong(date)} className="s-form"
      action={<input type="date" className="date-compact" aria-label="Tanggal evaluasi" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} />}>
      <p className="meta">{autoSummary.map((s) => <span key={s}>{s}</span>)}</p>
      <FieldGroup label="Skor hari ini">
        <div className="score-row">
          {[1, 2, 3, 4, 5].map((s) => (
            <button key={s} type="button" className="score" aria-pressed={f.score === s} onClick={() => setF((x) => ({ ...x, score: s }))}>
              {s}<small>{SCORE_LABEL[s]}</small>
            </button>
          ))}
        </div>
      </FieldGroup>
      <Field label="Apa yang berhasil diselesaikan?"><textarea rows="2" value={f.done} onChange={(e) => setF((x) => ({ ...x, done: e.target.value }))} /></Field>
      <Field label="Apa yang tertunda?"><textarea rows="2" value={f.postponed} onChange={(e) => setF((x) => ({ ...x, postponed: e.target.value }))} /></Field>
      <FieldGroup label="Kenapa tertunda?">
        <div className="chips">
          {DELAY_REASONS.map((r) => (
            <Chip key={r} active={f.reasons.includes(r)}
              onClick={() => setF((x) => ({ ...x, reasons: x.reasons.includes(r) ? x.reasons.filter((y) => y !== r) : [...x.reasons, r] }))}>{r}</Chip>
          ))}
        </div>
      </FieldGroup>
      <FieldGroup label="3 prioritas untuk besok" hint="Besok pagi langsung muncul di halaman Hari ini. Mau pasang jam pengingatnya sekarang? Buka tugas mendatang di halaman itu.">
        {f.tomorrow.map((t, i) => (
          <div key={i} className="numbered-input">
            <span aria-hidden="true">{i + 1}</span>
            <input value={t} aria-label={`Prioritas besok ${i + 1}`}
              onChange={(e) => setF((x) => ({ ...x, tomorrow: x.tomorrow.map((y, j) => (j === i ? e.target.value : y)) }))} />
          </div>
        ))}
      </FieldGroup>
      <div className="actions"><button type="button" className="btn btn-primary" onClick={save}>{ev.savedAt ? 'Perbarui evaluasi' : 'Simpan evaluasi'}</button></div>
    </Section>
  );
}

function WeekStats({ today }) {
  const { days } = useData();
  const wd = weekDays(today);
  const scores = wd.map((k) => ({ label: HARI_PENDEK[dayOfWeek(k)], value: days[k]?.evaluation?.score || 0, highlight: k === today }));
  const prDone = wd.reduce((s, k) => s + (days[k]?.priorities || []).filter((p) => p.done).length, 0);
  const prTotal = wd.reduce((s, k) => s + (days[k]?.priorities || []).filter((p) => p.text).length, 0);
  const filled = wd.filter((k) => days[k]?.evaluation).length;
  const avg = filled ? scores.reduce((s, x) => s + x.value, 0) / filled : 0;
  return (
    <Section title="Skor minggu ini">
      {filled > 0
        ? <BarChart data={scores} height={136} label="Skor evaluasi per hari, minggu ini" />
        : <Empty>Belum ada skor minggu ini. Grafiknya muncul setelah evaluasi pertama.</Empty>}
      <dl className="facts">
        <div><dt>Rata-rata skor</dt><dd>{filled ? num(avg) : 'Belum ada'}</dd></div>
        <div><dt>Prioritas selesai</dt><dd>{prDone} dari {prTotal}</dd></div>
        <div><dt>Hari dievaluasi</dt><dd>{filled} dari 7</dd></div>
      </dl>
    </Section>
  );
}

function RoutineLog({ today }) {
  const { tasks, days } = useData();
  const list = tasks.filter((t) => t.type === 'routine' && t.active !== false)
    .map((t) => ({ t, h: routineHistory(t, days, today) }));
  return (
    <Section title={`Riwayat rutinitas, ${HISTORY_WEEKS} minggu terakhir`}>
      {!list.length ? <Empty>Belum ada rutinitas. <a href="#/hari-ini">Tambahkan di halaman Hari ini</a>.</Empty> : (
        <>
          <ul className="routine-log">
            {list.map(({ t, h }) => {
              const summary = h.total ? `${h.done} dari ${h.total} kali` : 'Belum ada catatan';
              const mini = h.mini > 0 ? `, ${h.mini} versi 2 menit` : '';
              return (
                <li key={t.id}>
                  <span className="row-title">{t.title}</span>
                  {h.weeks.some((w) => w.length) && <RoutineMarks weeks={h.weeks} label={`${t.title}: ${summary}${mini}`} />}
                  <span className="small muted">{summary}{mini}</span>
                </li>
              );
            })}
          </ul>
          <p className="legend">
            <span><RoutineMark status="full" /> Penuh</span>
            <span><RoutineMark status="mini" /> Versi 2 menit</span>
            <span><RoutineMark status="missed" /> Terlewat</span>
          </p>
          <p className="note">Terlewat sekali itu wajar. Yang perlu dijaga, jangan sampai dua kali berturut-turut.</p>
        </>
      )}
    </Section>
  );
}

function ContentWeeks({ today }) {
  const { contents } = useData();
  const data = Array.from({ length: 8 }, (_, i) => {
    const s = addDays(weekStart(today), -7 * (7 - i));
    const e = addDays(s, 6);
    const inWeek = contents.filter((c) => c.status === 'posted' && c.postedDate >= s && c.postedDate <= e);
    return { label: fmtShort(s), value: ACCOUNT_KEYS.map((k) => inWeek.filter((c) => c.account === k).length), highlight: i === 7 };
  });
  return (
    <Section title="Konten per minggu">
      {data.some((d) => d.value.some((v) => v > 0)) ? (
        <>
          <BarChart data={data} colors={ACCOUNT_KEYS.map((k) => ACCOUNTS[k].color)} label="Konten diposting per minggu, 8 minggu terakhir" />
          <p className="legend">{ACCOUNT_KEYS.map((k) => <span key={k}><AccountMarker account={k} /> {ACCOUNTS[k].label}</span>)}</p>
        </>
      ) : <Empty>Belum ada konten diposting dalam 8 minggu ini.</Empty>}
    </Section>
  );
}

const TIPS = {
  Lupa: 'Pastikan notifikasi aktif dan isi 3 prioritas tiap pagi.',
  Menunda: 'Mulai dengan langkah 5 menit saja. Tugas yang ditunda 3x bisa dipecah di halaman Hari ini.',
  'Terlalu banyak tugas': 'Batasi ke 3 prioritas. Tunda atau hapus yang tidak berdampak ke target.',
  Capek: 'Cek jam tidur dan olahragamu minggu ini.',
  'Ada urusan mendadak': 'Sisakan 1 sampai 2 jam kosong di jadwal harian.',
  Lainnya: 'Tulis detailnya di kolom “Apa yang tertunda?” supaya polanya terlihat.',
};

function Reasons({ today }) {
  const { days } = useData();
  const from = addDays(today, -29);
  const counts = {};
  Object.values(days).forEach((d) => {
    if (d.date >= from && d.evaluation?.reasons) d.evaluation.reasons.forEach((r) => { counts[r] = (counts[r] || 0) + 1; });
  });
  const list = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return (
    <Section title="Penyebab tertunda, 30 hari terakhir">
      {!list.length ? <Empty>Belum ada data. Isi evaluasi malam supaya polanya terlihat.</Empty> : (
        <>
          <ul className="bars">
            {list.map(([r, n]) => (
              <li key={r}><span>{r}</span><i style={{ transform: `scaleX(${n / list[0][1]})` }} /><b>{n}</b></li>
            ))}
          </ul>
          <p className="note">{TIPS[list[0][0]]}</p>
        </>
      )}
    </Section>
  );
}

function History({ today, onOpen }) {
  const { days } = useData();
  const list = Object.values(days).filter((d) => d.evaluation && d.date < today).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
  return (
    <Section title="Evaluasi sebelumnya">
      {!list.length ? <Empty>Belum ada evaluasi sebelum hari ini.</Empty> : (
        <ul className="rows">
          {list.map((d) => (
            <li key={d.date}>
              <span className="row-date">{fmtShort(d.date)}</span>
              <button type="button" className="row-main" onClick={() => { onOpen(d.date); window.scrollTo(0, 0); }}>
                <span className="row-title">{d.evaluation.score} {SCORE_LABEL[d.evaluation.score]}</span>
                {d.evaluation.done && <span className="meta"><span className="clip">{d.evaluation.done}</span></span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
