import { useState } from 'react';
import { useData } from '../lib/store.jsx';
import { ACCOUNTS, ACCOUNT_KEYS } from '../lib/constants.js';
import { todayKey, fmtLong, fmtShort, toKey, HARI_PENDEK } from '../lib/dates.js';
import { AccountMarker, Empty, Section, Segmented } from '../components/ui.jsx';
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
          <h1>Konten</h1>
          <p>Simpan idenya, jadwalkan, lalu catat setelah diposting.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn" onClick={() => setModal({ type: 'idea' })}>Tambah ide</button>
          <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'post' })}>Catat posting</button>
        </div>
      </div>

      <div className="content-tools">
        <div className="tabs" role="group" aria-label="Akun konten">
          {[...ACCOUNT_KEYS, 'semua'].map((k) => (
            <button key={k} type="button" aria-pressed={acc === k} onClick={() => setAcc(k)}>
              {k !== 'semua' && <AccountMarker account={k} />}
              {k === 'semua' ? 'Semua' : ACCOUNTS[k].label}
            </button>
          ))}
        </div>
        <Segmented label="Tampilan konten" value={view} onChange={setView} options={[
          { value: 'ide', label: 'Ide', count: ideas.length },
          { value: 'jadwal', label: 'Jadwal', count: scheduled.length },
          { value: 'kalender', label: 'Kalender' },
          { value: 'posted', label: 'Diposting', count: posted.length },
        ]} />
      </div>

      {view === 'ide' && (
        <Section className="flat">
          {!ideas.length && <Empty>Belum ada ide. Simpan ide sekecil apa pun di sini supaya tidak bingung mulai dari mana.</Empty>}
          <ul className="rows">{ideas.map(row)}</ul>
        </Section>
      )}
      {view === 'jadwal' && (
        <Section className="flat">
          {!scheduled.length && <Empty>Belum ada konten terjadwal. Isi tanggal pada sebuah ide untuk menjadwalkannya.</Empty>}
          <ul className="rows">{scheduled.map(row)}</ul>
        </Section>
      )}
      {view === 'kalender' && <Calendar items={mine} today={today} onOpen={(c) => setModal({ type: c.status === 'posted' ? 'post' : 'idea', item: c })} />}
      {view === 'posted' && (
        <Section className="flat">
          {!posted.length && <Empty>Belum ada konten yang tercatat diposting.</Empty>}
          <ul className="rows">
            {posted.map((c) => (
              <li key={c.id}>
                <span className="row-date">{fmtShort(c.postedDate)}</span>
                <button type="button" className="row-main" onClick={() => setModal({ type: 'post', item: c })}>
                  <span className="row-title">{c.title}</span>
                  <span className="meta">
                    {all && <span><AccountMarker account={c.account} /> {ACCOUNTS[c.account]?.label}</span>}
                    {(c.platforms || []).length > 0 && <span>{c.platforms.join(', ')}</span>}
                    {c.views != null && <span>{Number(c.views).toLocaleString('id-ID')} tayangan</span>}
                  </span>
                </button>
                {c.link && <a className="btn btn-plain" href={c.link} target="_blank" rel="noreferrer" aria-label={`Buka postingan ${c.title}`}>Buka</a>}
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
          {late && <span className="danger-text">Lewat jadwal</span>}
          {showAcc && <span><AccountMarker account={c.account} /> {ACCOUNTS[c.account]?.label}</span>}
          {c.notes && <span className="clip">{c.notes}</span>}
        </span>
      </button>
      <button type="button" className="btn" onClick={onPost} aria-label={`Catat posting ${c.title}`}>Posting</button>
      <button type="button" className="icon-btn" aria-label={`Hapus ${c.title}`} onClick={() => confirm('Hapus konten ini?') && onDelete()}><IconClose /></button>
    </li>
  );
}

function Calendar({ items, today, onOpen }) {
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [sel, setSel] = useState(today);
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(toKey(new Date(year, month, d)));
  const byDay = {};
  items.forEach((c) => {
    const k = c.status === 'posted' ? c.postedDate : c.scheduledDate;
    if (k) (byDay[k] ||= []).push(c);
  });
  const monthName = cursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const selItems = byDay[sel] || [];
  return (
    <div className="calendar">
      <Section className="flat">
        <div className="cal-head">
          <button type="button" className="icon-btn" onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label="Bulan sebelumnya"><IconPrev /></button>
          <h2 aria-live="polite">{monthName}</h2>
          <button type="button" className="icon-btn" onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label="Bulan berikutnya"><IconNext /></button>
        </div>
        <div className="cal-grid">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <div key={d} className="cal-dow">{HARI_PENDEK[d]}</div>)}
          {cells.map((k, i) => {
            if (!k) return <div key={`e${i}`} />;
            const list = byDay[k] || [];
            return (
              <button key={k} type="button" className="cal-cell" aria-pressed={k === sel} aria-current={k === today ? 'date' : undefined}
                aria-label={`${fmtShort(k)}, ${list.length} konten`} onClick={() => setSel(k)}>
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
        <p className="legend"><span><i className="pip" /> Sudah diposting</span><span><i className="pip ring" /> Terjadwal</span></p>
      </Section>
      <Section title={fmtLong(sel)}>
        {!selItems.length ? <Empty>Tidak ada konten di tanggal ini.</Empty> : (
          <ul className="rows">
            {selItems.map((c) => (
              <li key={c.id}>
                <button type="button" className="row-main" onClick={() => onOpen(c)}>
                  <span className="row-title">{c.title}</span>
                  <span className="meta">
                    <span><AccountMarker account={c.account} /> {ACCOUNTS[c.account]?.label}</span>
                    <span>{c.status === 'posted' ? 'Sudah diposting' : 'Terjadwal'}</span>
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
