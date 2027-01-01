import { useState } from 'react';
import { useData, saveDay } from '../lib/store.jsx';
import { todayKey, addDays, dayShort, fmtShort, fmtLong, fromKey, monthCells, monthLong, weekStart, weekDays, dayOfWeek } from '../lib/dates.js';
import { plural, tr } from '../lib/i18n.js';
import { dayWin, winCandidates } from '../lib/wins.js';
import { IconNext, IconPrev } from '../components/icons.jsx';
import { entryForDate, prioritiesIn, uniqueEntries } from '../lib/priorities.js';
import { DELAY_REASONS, ACCOUNTS, ACCOUNT_KEYS, labelOf } from '../lib/constants.js';
import { AccountMarker, Chip, Empty, Field, FieldGroup, Section, toast, num } from '../components/ui.jsx';
import { HISTORY_WEEKS, routineHistory } from '../lib/routines.js';
import { BarChart } from '../components/Charts.jsx';
import RoutineMarks, { RoutineMark } from '../components/RoutineMarks.jsx';

const scoreLabel = (s) => tr(['', 'Berat', 'Kurang', 'Cukup', 'Baik', 'Hebat'], ['', 'Rough', 'Poor', 'Okay', 'Good', 'Great'])[s];
const SCORE_EMOJI = ['', '😣', '😕', '🙂', '😄', '🤩'];

export default function Review() {
  const today = todayKey();
  const [date, setDate] = useState(today);
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{tr('Evaluasi', 'Review')}</h1>
          <p>{tr('Satu menit setiap malam. Jujur saja, ini untukmu sendiri.', 'One minute every night. Be honest, this is just for you.')}</p>
        </div>
      </div>
      <div className="columns review">
        <EvalForm key={date} date={date} setDate={setDate} today={today} />
        <Wins today={today} />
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
    pr.length ? `${tr('Prioritas selesai', 'Priorities done')}: ${pr.filter((p) => p.done).length} ${tr('dari', 'of')} ${pr.length}` : null,
    `${tr('Konten diposting', 'Posts')}: ${perAccount.length ? perAccount.map(([label, n]) => `${label} ${n}`).join(', ') : 0}`,
    tasksDone.length ? `${pr.length ? tr('Tugas lain selesai', 'Other tasks done') : tr('Tugas selesai', 'Tasks done')}: ${tasksDone.length}` : null,
  ].filter(Boolean);

  const [f, setF] = useState({
    done: ev.done || '',
    postponed: ev.postponed || '',
    reasons: ev.reasons || [],
    score: ev.score || 0,
    tomorrow: [0, 1, 2].map((i) => ev.tomorrow?.[i] || ''),
  });

  const save = () => {
    if (!f.score) return toast(tr('Beri skor hari ini, 1 sampai 5', 'Score your day from 1 to 5'), 'error');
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
    toast(tr('Evaluasi tersimpan. Selamat istirahat.', 'Review saved. Rest well.'), 'success');
  };
  return (
    <Section title={date === today ? tr('Hari ini', 'Today') : fmtLong(date)} className="s-form"
      action={<input type="date" className="date-compact" aria-label={tr('Tanggal evaluasi', 'Review date')} value={date} max={today} onChange={(e) => setDate(e.target.value || today)} />}>
      <p className="meta">{autoSummary.map((s) => <span key={s}>{s}</span>)}</p>
      <FieldGroup label={tr('Skor hari ini', 'Score for the day')}>
        <div className="score-row">
          {[1, 2, 3, 4, 5].map((s) => (
            <button key={s} type="button" className="score" aria-pressed={f.score === s} onClick={() => setF((x) => ({ ...x, score: s }))}>
              <span className="score-emoji" aria-hidden="true">{SCORE_EMOJI[s]}</span>{s}<small>{scoreLabel(s)}</small>
            </button>
          ))}
        </div>
      </FieldGroup>
      <Field label={tr('Apa yang berhasil diselesaikan?', 'What did you get done?')}><textarea rows="2" value={f.done} onChange={(e) => setF((x) => ({ ...x, done: e.target.value }))} /></Field>
      <Field label={tr('Apa yang tertunda?', 'What got put off?')}><textarea rows="2" value={f.postponed} onChange={(e) => setF((x) => ({ ...x, postponed: e.target.value }))} /></Field>
      <FieldGroup label={tr('Kenapa tertunda?', 'Why was it put off?')}>
        <div className="chips">
          {DELAY_REASONS.map((r) => (
            <Chip key={r} active={f.reasons.includes(r)}
              onClick={() => setF((x) => ({ ...x, reasons: x.reasons.includes(r) ? x.reasons.filter((y) => y !== r) : [...x.reasons, r] }))}>{labelOf(r)}</Chip>
          ))}
        </div>
      </FieldGroup>
      <FieldGroup label={tr('3 prioritas untuk besok', '3 priorities for tomorrow')} hint={tr('Besok pagi langsung muncul di halaman Hari ini. Mau pasang jam pengingatnya sekarang? Buka tugas mendatang di halaman itu.', 'They show up on the Today page in the morning. Want to set a reminder time now? Open the upcoming tasks there.')}>
        {f.tomorrow.map((t, i) => (
          <div key={i} className="numbered-input">
            <span aria-hidden="true">{i + 1}</span>
            <input value={t} aria-label={`${tr('Prioritas besok', 'Priority for tomorrow')} ${i + 1}`}
              onChange={(e) => setF((x) => ({ ...x, tomorrow: x.tomorrow.map((y, j) => (j === i ? e.target.value : y)) }))} />
          </div>
        ))}
      </FieldGroup>
      <div className="actions"><button type="button" className="btn btn-primary" onClick={save}>{ev.savedAt ? tr('Perbarui evaluasi', 'Update review') : tr('Simpan evaluasi', 'Save review')}</button></div>
    </Section>
  );
}

const MAX_PICKS = 6;

function Wins({ today }) {
  const { days, tasks } = useData();
  const [cursor, setCursor] = useState(() => fromKey(`${today.slice(0, 7)}-01`));
  const won = (keys) => keys.filter((k) => k && k <= today && dayWin(days, tasks, k).win);
  const week = weekDays(today);
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const cells = monthCells(year, month);
  const monthName = monthLong(cursor);
  const winCount = (list) => tr(`${list.length} hari menang`, plural(list.length, 'day won', 'days won'));
  const weekWins = won(week);
  const monthWins = won(cells);
  const remembered = [...new Set(cells.filter(Boolean).map((k) => weekStart(k)))]
    .filter((k) => k !== week[0] && days[k]?.weekWin);
  return (
    <Section title={tr('Hari menang', 'Days won')}>
      <div className="win-block">
        <h3>{tr('Minggu ini', 'This week')} <span className="muted-part">{winCount(weekWins)}</span></h3>
        <WinGrid cells={week} wins={weekWins} today={today} label={tr('Minggu ini', 'This week')} />
      </div>
      <WeekPick today={today} week={week} />
      <div className="win-block">
        <div className="cal-head">
          <button type="button" className="icon-btn" onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label={tr('Bulan sebelumnya', 'Previous month')}><IconPrev /></button>
          <h3 aria-live="polite">{monthName} <span className="muted-part">{winCount(monthWins)}</span></h3>
          <button type="button" className="icon-btn" disabled={cells.includes(today)} onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label={tr('Bulan berikutnya', 'Next month')}><IconNext /></button>
        </div>
        <WinGrid cells={cells} wins={monthWins} today={today} label={monthName} />
      </div>
      {remembered.length > 0 && (
        <ul className="rows">
          {remembered.map((k) => (
            <li key={k}>
              <div className="row-main">
                <span className="row-title">{days[k].weekWin}</span>
                <span className="meta">{fmtShort(k)} {tr('sampai', 'to')} {fmtShort(addDays(k, 6))}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="note">{tr('Sebuah hari menang kalau semua prioritasnya selesai dan minimal satu rutinitas dikerjakan. Versi 2 menit dihitung.', 'A day is won when all its priorities are done and at least one routine is done. The 2-minute version counts.')}</p>
    </Section>
  );
}

function WinGrid({ cells, wins, today, label }) {
  const list = wins.length ? wins.map((k) => Number(k.slice(8))).join(', ') : tr('belum ada', 'none yet');
  return (
    <div className="cal-grid" role="img" aria-label={`${label}, ${tr('tanggal menang', 'dates won')}: ${list}`}>
      {[1, 2, 3, 4, 5, 6, 0].map((d) => <span key={d} className="cal-dow">{dayShort(d)}</span>)}
      {cells.map((k, i) => {
        if (!k) return <span key={`e${i}`} />;
        const state = wins.includes(k) ? ' won' : k > today ? ' later' : '';
        return <span key={k} className={`win-day${state}${k === today ? ' now' : ''}`}>{Number(k.slice(8))}</span>;
      })}
    </div>
  );
}

// Disimpan di dokumen hari Senin minggu itu sebagai weekWin.
function WeekPick({ today, week }) {
  const { days, tasks, contents, api } = useData();
  const [editing, setEditing] = useState(false);
  const [all, setAll] = useState(false);
  const title = tr('Kemenangan minggu ini', 'This week’s win');
  const saved = days[week[0]]?.weekWin;
  const list = winCandidates(days, tasks, contents, today);
  const pick = (weekWin) => { saveDay(api, days, week[0], { weekWin }); setEditing(false); };
  if (saved && !editing) {
    return (
      <div className="win-block">
        <h3>{title}</h3>
        <p className="win-pick">{saved}</p>
        <button type="button" className="link-btn" onClick={() => setEditing(true)} aria-label={tr('Ganti kemenangan minggu ini', 'Change this week’s win')}>{tr('Ganti', 'Change')}</button>
      </div>
    );
  }
  return (
    <div className="win-block">
      <h3>{title}</h3>
      {!list.length ? <p className="note">{tr('Belum ada yang selesai minggu ini. Pilihannya muncul setelah ada prioritas atau rutinitas yang dicentang.', 'Nothing finished this week yet. Choices appear once you tick a priority or routine.')}</p> : (
        <>
          <p className="note">{tr('Pilih satu yang paling ingin kamu ingat.', 'Pick the one you most want to remember.')}</p>
          <div className="chips" role="group" aria-label={title}>
            {(all ? list : list.slice(0, MAX_PICKS)).map((t) => <Chip key={t} active={t === saved} onClick={() => pick(t)}>{t}</Chip>)}
          </div>
        </>
      )}
      {(list.length > MAX_PICKS && !all) && <button type="button" className="link-btn" onClick={() => setAll(true)}>{tr(`Lihat ${list.length - MAX_PICKS} lainnya`, `Show ${list.length - MAX_PICKS} more`)}</button>}
      {editing && <button type="button" className="link-btn" onClick={() => setEditing(false)}>{tr('Batal ganti', 'Keep the current one')}</button>}
    </div>
  );
}

function WeekStats({ today }) {
  const { days } = useData();
  const wd = weekDays(today);
  const scores = wd.map((k) => ({ label: dayShort(dayOfWeek(k)), value: days[k]?.evaluation?.score || 0, highlight: k === today }));
  const prDone = wd.reduce((s, k) => s + (days[k]?.priorities || []).filter((p) => p.done).length, 0);
  const prTotal = wd.reduce((s, k) => s + (days[k]?.priorities || []).filter((p) => p.text).length, 0);
  const filled = wd.filter((k) => days[k]?.evaluation).length;
  const avg = filled ? scores.reduce((s, x) => s + x.value, 0) / filled : 0;
  return (
    <Section title={tr('Skor minggu ini', 'This week’s scores')}>
      {filled > 0
        ? <BarChart data={scores} height={136} label={tr('Skor evaluasi per hari, minggu ini', 'Review score per day, this week')} />
        : <Empty>{tr('Belum ada skor minggu ini. Grafiknya muncul setelah evaluasi pertama.', 'No scores this week yet. The chart appears after your first review.')}</Empty>}
      <dl className="facts">
        <div><dt>{tr('Rata-rata skor', 'Average score')}</dt><dd>{filled ? num(avg) : tr('Belum ada', 'None yet')}</dd></div>
        <div><dt>{tr('Prioritas selesai', 'Priorities done')}</dt><dd>{prDone} {tr('dari', 'of')} {prTotal}</dd></div>
        <div><dt>{tr('Hari dievaluasi', 'Days reviewed')}</dt><dd>{filled} {tr('dari', 'of')} 7</dd></div>
      </dl>
    </Section>
  );
}

function RoutineLog({ today }) {
  const { tasks, days } = useData();
  const list = tasks.filter((t) => t.type === 'routine' && t.active !== false)
    .map((t) => ({ t, h: routineHistory(t, days, today) }));
  return (
    <Section title={tr(`Riwayat rutinitas, ${HISTORY_WEEKS} minggu terakhir`, `Routine history, last ${HISTORY_WEEKS} weeks`)}>
      {!list.length ? <Empty>{tr(
        <>Belum ada rutinitas. <a href="#/hari-ini">Tambahkan di halaman Hari ini</a>.</>,
        <>No routines yet. <a href="#/hari-ini">Add one on the Today page</a>.</>,
      )}</Empty> : (
        <>
          <ul className="routine-log">
            {list.map(({ t, h }) => {
              const summary = h.total ? tr(`${h.done} dari ${h.total} kali`, `${h.done} of ${plural(h.total, 'time')}`) : tr('Belum ada catatan', 'Nothing logged yet');
              const mini = h.mini > 0 ? tr(`, ${h.mini} versi 2 menit`, `, ${h.mini} as the 2-minute version`) : '';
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
            <span><RoutineMark status="full" /> {tr('Penuh', 'Full')}</span>
            <span><RoutineMark status="mini" /> {tr('Versi 2 menit', '2-minute version')}</span>
            <span><RoutineMark status="missed" /> {tr('Terlewat', 'Missed')}</span>
          </p>
          <p className="note">{tr('Terlewat sekali itu wajar. Yang perlu dijaga, jangan sampai dua kali berturut-turut.', 'Missing once is normal. Just try not to miss twice in a row.')}</p>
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
    <Section title={tr('Konten per minggu', 'Posts per week')}>
      {data.some((d) => d.value.some((v) => v > 0)) ? (
        <>
          <BarChart data={data} colors={ACCOUNT_KEYS.map((k) => ACCOUNTS[k].color)} label={tr('Konten diposting per minggu, 8 minggu terakhir', 'Posts per week, last 8 weeks')} />
          <p className="legend">{ACCOUNT_KEYS.map((k) => <span key={k}><AccountMarker account={k} /> {ACCOUNTS[k].label}</span>)}</p>
        </>
      ) : <Empty>{tr('Belum ada konten diposting dalam 8 minggu ini.', 'Nothing posted in the last 8 weeks.')}</Empty>}
    </Section>
  );
}

const tipFor = (reason) => ({
  Lupa: tr('Pastikan notifikasi aktif dan isi 3 prioritas tiap pagi.', 'Keep notifications on and set 3 priorities every morning.'),
  Menunda: tr('Mulai dengan langkah 5 menit saja. Tugas yang ditunda 3x bisa dipecah di halaman Hari ini.', 'Start with just a 5-minute step. Tasks put off 3 times can be split on the Today page.'),
  'Terlalu banyak tugas': tr('Batasi ke 3 prioritas. Tunda atau hapus yang tidak berdampak ke target.', 'Stick to 3 priorities. Postpone or delete whatever does not move a goal.'),
  Capek: tr('Cek jam tidur dan olahragamu minggu ini.', 'Check your sleep and exercise this week.'),
  'Ada urusan mendadak': tr('Sisakan 1 sampai 2 jam kosong di jadwal harian.', 'Leave 1 to 2 hours free in your day.'),
  Lainnya: tr('Tulis detailnya di kolom “Apa yang tertunda?” supaya polanya terlihat.', 'Write the details under “What got put off?” so the pattern shows.'),
}[reason]);

function Reasons({ today }) {
  const { days } = useData();
  const from = addDays(today, -29);
  const counts = {};
  Object.values(days).forEach((d) => {
    if (d.date >= from && d.evaluation?.reasons) d.evaluation.reasons.forEach((r) => { counts[r] = (counts[r] || 0) + 1; });
  });
  const list = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return (
    <Section title={tr('Penyebab tertunda, 30 hari terakhir', 'Why things slipped, last 30 days')}>
      {!list.length ? <Empty>{tr('Belum ada data. Isi evaluasi malam supaya polanya terlihat.', 'No data yet. Fill in your nightly review to see the pattern.')}</Empty> : (
        <>
          <ul className="bars">
            {list.map(([r, n]) => (
              <li key={r}><span>{labelOf(r)}</span><i style={{ transform: `scaleX(${n / list[0][1]})` }} /><b>{n}</b></li>
            ))}
          </ul>
          <p className="note">{tipFor(list[0][0])}</p>
        </>
      )}
    </Section>
  );
}

function History({ today, onOpen }) {
  const { days } = useData();
  const list = Object.values(days).filter((d) => d.evaluation && d.date < today).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
  return (
    <Section title={tr('Evaluasi sebelumnya', 'Past reviews')}>
      {!list.length ? <Empty>{tr('Belum ada evaluasi sebelum hari ini.', 'No reviews before today.')}</Empty> : (
        <ul className="rows">
          {list.map((d) => (
            <li key={d.date}>
              <span className="row-date">{fmtShort(d.date)}</span>
              <button type="button" className="row-main" onClick={() => { onOpen(d.date); window.scrollTo(0, 0); }}>
                <span className="row-title"><span aria-hidden="true">{SCORE_EMOJI[d.evaluation.score]}</span> {d.evaluation.score} {scoreLabel(d.evaluation.score)}</span>
                {d.evaluation.done && <span className="meta"><span className="clip">{d.evaluation.done}</span></span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
