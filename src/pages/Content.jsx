import { useState } from 'react';
import { useData } from '../lib/store.jsx';
import { ACCOUNTS, ACCOUNT_KEYS } from '../lib/constants.js';
import { todayKey, dayShort, fmtLong, fmtShort, monthCells, monthLong } from '../lib/dates.js';
import { plural, tr } from '../lib/i18n.js';
import { AccountMarker, Empty, Section, Segmented, num } from '../components/ui.jsx';
import { IconClose, IconNext, IconPrev } from '../components/icons.jsx';
import { PostModal, IdeaModal } from '../components/ContentForms.jsx';

export default function Content() {
  const { contents, api } = useData();
  const [acc, setAcc] = useState('pmo');
  const [view, setView] = useState('ide');
  const [modal, setModal] = useState(null); // {type:'idea'|'post', item?}
  const today = todayKey();
  const all = acc === 'semua';
  const mine = contents.filter((c) => all || c.account === acc);
  const ideas = mine.filter((c) => c.status === 'idea').sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const scheduled = mine.filter((c) => c.status === 'scheduled').sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  const posted = mine.filter((c) => c.status === 'posted').sort((a, b) => b.postedDate.localeCompare(a.postedDate));
  const accForNew = all ? 'pmo' : acc;
  const row = (c) => (
    <ContentRow key={c.id} c={c} today={today} showAcc={all}
      onEdit={() => setModal({ type: 'idea', item: c })} onPost={() => setModal({ type: 'post', item: c })}
      onDelete={() => api.remove('contents', c.id)} />
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{tr('Konten', 'Content')}</h1>
          <p>{tr('Simpan idenya, jadwalkan, lalu catat setelah diposting.', 'Save the idea, schedule it, then log it once posted.')}</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn" onClick={() => setModal({ type: 'idea' })}>{tr('Tambah ide', 'Add idea')}</button>
          <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'post' })}>{tr('Catat posting', 'Log a post')}</button>
        </div>
      </div>

      <div className="content-tools">
        <div className="tabs" role="group" aria-label={tr('Akun konten', 'Content account')}>
          {[...ACCOUNT_KEYS, 'semua'].map((k) => (
            <button key={k} type="button" aria-pressed={acc === k} onClick={() => setAcc(k)}>
              {k !== 'semua' && <AccountMarker account={k} />}
              {k === 'semua' ? tr('Semua', 'All') : ACCOUNTS[k].label}
            </button>
          ))}
        </div>
        <Segmented label={tr('Tampilan konten', 'Content view')} value={view} onChange={setView} options={[
          { value: 'ide', label: tr('Ide', 'Ideas'), count: ideas.length },
          { value: 'jadwal', label: tr('Jadwal', 'Planned'), count: scheduled.length },
          { value: 'kalender', label: tr('Kalender', 'Calendar') },
          { value: 'posted', label: tr('Diposting', 'Posted'), count: posted.length },
        ]} />
      </div>

      {view === 'ide' && (
        <Section className="flat">
          {!ideas.length && <Empty>{tr('Belum ada ide. Simpan ide sekecil apa pun di sini supaya tidak bingung mulai dari mana.', 'No ideas yet. Save even the smallest one here so you always know where to start.')}</Empty>}
          <ul className="rows">{ideas.map(row)}</ul>
        </Section>
      )}
      {view === 'jadwal' && (
        <Section className="flat">
          {!scheduled.length && <Empty>{tr('Belum ada konten terjadwal. Isi tanggal pada sebuah ide untuk menjadwalkannya.', 'Nothing planned yet. Give an idea a date to schedule it.')}</Empty>}
          <ul className="rows">{scheduled.map(row)}</ul>
        </Section>
      )}
      {view === 'kalender' && <Calendar items={mine} today={today} onOpen={(c) => setModal({ type: c.status === 'posted' ? 'post' : 'idea', item: c })} />}
      {view === 'posted' && (
        <Section className="flat">
          {!posted.length && <Empty>{tr('Belum ada konten yang tercatat diposting.', 'No posts logged yet.')}</Empty>}
          <ul className="rows">
            {posted.map((c) => (
              <li key={c.id}>
                <span className="row-date">{fmtShort(c.postedDate)}</span>
                <button type="button" className="row-main" onClick={() => setModal({ type: 'post', item: c })}>
                  <span className="row-title">{c.title}</span>
                  <span className="meta">
                    {all && <span><AccountMarker account={c.account} /> {ACCOUNTS[c.account]?.label}</span>}
                    {(c.platforms || []).length > 0 && <span>{c.platforms.join(', ')}</span>}
                    {c.views != null && <span>{tr(`${num(c.views)} tayangan`, `${num(c.views)} ${Number(c.views) === 1 ? 'view' : 'views'}`)}</span>}
                  </span>
                </button>
                {c.link && <a className="btn btn-plain" href={c.link} target="_blank" rel="noreferrer" aria-label={`${tr('Buka postingan', 'Open post')} ${c.title}`}>{tr('Buka', 'Open')}</a>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {modal?.type === 'idea' && <IdeaModal account={accForNew} item={modal.item} onClose={() => setModal(null)} />}
      {modal?.type === 'post' && <PostModal account={accForNew} item={modal.item} onClose={() => setModal(null)} />}
    </div>
  );
}

function ContentRow({ c, today, showAcc, onEdit, onPost, onDelete }) {
  const late = c.scheduledDate && c.scheduledDate < today;
  return (
    <li>
      {c.scheduledDate && <span className={late ? 'row-date danger-text' : 'row-date'}>{fmtShort(c.scheduledDate)}</span>}
      <button type="button" className="row-main" onClick={onEdit}>
        <span className="row-title">{c.title}</span>
        <span className="meta">
          {late && <span className="danger-text">{tr('Lewat jadwal', 'Overdue')}</span>}
          {showAcc && <span><AccountMarker account={c.account} /> {ACCOUNTS[c.account]?.label}</span>}
          {c.notes && <span className="clip">{c.notes}</span>}
        </span>
      </button>
      <button type="button" className="btn" onClick={onPost} aria-label={`${tr('Catat posting', 'Log post')} ${c.title}`}>{tr('Posting', 'Posted')}</button>
      <button type="button" className="icon-btn" aria-label={`${tr('Hapus', 'Delete')} ${c.title}`} onClick={() => confirm(tr('Hapus konten ini?', 'Delete this content?')) && onDelete()}><IconClose /></button>
    </li>
  );
}

function Calendar({ items, today, onOpen }) {
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [sel, setSel] = useState(today);
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const cells = monthCells(year, month);
  const byDay = {};
  items.forEach((c) => {
    const k = c.status === 'posted' ? c.postedDate : c.scheduledDate;
    if (k) (byDay[k] ||= []).push(c);
  });
  const monthName = monthLong(cursor);
  const selItems = byDay[sel] || [];
  return (
    <div className="calendar">
      <Section className="flat">
        <div className="cal-head">
          <button type="button" className="icon-btn" onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label={tr('Bulan sebelumnya', 'Previous month')}><IconPrev /></button>
          <h2 aria-live="polite">{monthName}</h2>
          <button type="button" className="icon-btn" onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label={tr('Bulan berikutnya', 'Next month')}><IconNext /></button>
        </div>
        <div className="cal-grid">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d} className="cal-dow">{dayShort(d)}</div>)}
          {cells.map((k, i) => {
            if (!k) return <div key={`e${i}`} />;
            const list = byDay[k] || [];
            return (
              <button key={k} type="button" className="cal-cell" aria-pressed={k === sel} aria-current={k === today ? 'date' : undefined}
                aria-label={`${fmtShort(k)}, ${tr(`${list.length} konten`, plural(list.length, 'post'))}`} onClick={() => setSel(k)}>
                <span className={k === today ? 'mark' : undefined}>{Number(k.slice(8))}</span>
                <span className="cal-dots">
                  {list.slice(0, 4).map((c) => (
                    <i key={c.id} className={c.status === 'posted' ? 'pip' : 'pip ring'} style={{ '--dc': ACCOUNTS[c.account]?.color }} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <p className="legend"><span><i className="pip" /> {tr('Sudah diposting', 'Posted')}</span><span><i className="pip ring" /> {tr('Terjadwal', 'Planned')}</span></p>
      </Section>
      <Section title={fmtLong(sel)}>
        {!selItems.length ? <Empty>{tr('Tidak ada konten di tanggal ini.', 'No content on this date.')}</Empty> : (
          <ul className="rows">
            {selItems.map((c) => (
              <li key={c.id}>
                <button type="button" className="row-main" onClick={() => onOpen(c)}>
                  <span className="row-title">{c.title}</span>
                  <span className="meta">
                    <span><AccountMarker account={c.account} /> {ACCOUNTS[c.account]?.label}</span>
                    <span>{c.status === 'posted' ? tr('Sudah diposting', 'Posted') : tr('Terjadwal', 'Planned')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
