import { useState } from 'react';
import { Chip, Field, FieldGroup, Modal, toast } from './ui.jsx';
import { useData } from '../lib/store.jsx';
import { ACCOUNTS, ACCOUNT_KEYS } from '../lib/constants.js';
import { todayKey } from '../lib/dates.js';
import { tr } from '../lib/i18n.js';

export function AccountSelect({ value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {ACCOUNT_KEYS.map((k) => <option key={k} value={k}>{ACCOUNTS[k].label}</option>)}
    </select>
  );
}

function SaveFooter({ onClose, onSave }) {
  return (
    <>
      <button type="button" className="btn btn-plain" onClick={onClose}>{tr('Batal', 'Cancel')}</button>
      <button type="button" className="btn btn-primary" onClick={onSave}>{tr('Simpan', 'Save')}</button>
    </>
  );
}

// Tandai konten sudah diposting (dari ide yang ada, atau langsung baru)
export function PostModal({ account = 'pmo', item, onClose }) {
  const { api } = useData();
  const [f, setF] = useState({
    account: item?.account || account,
    title: item?.title || '',
    link: item?.link || '',
    postedDate: item?.postedDate || todayKey(),
    platforms: item?.platforms || ACCOUNTS[item?.account || account].platforms.slice(0, 2),
    views: item?.views ?? '',
  });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const plats = ACCOUNTS[f.account].platforms;
  const save = () => {
    if (!f.title.trim()) return toast(tr('Isi judul konten dulu', 'Enter a title first'), 'error');
    const data = {
      account: f.account, title: f.title.trim(), link: f.link.trim(), postedDate: f.postedDate,
      platforms: f.platforms.filter((p) => plats.includes(p)), views: f.views === '' ? null : Number(f.views), status: 'posted',
    };
    if (item) api.update('contents', item.id, data);
    else api.add('contents', { ...data, notes: '', scheduledDate: null });
    const { label } = ACCOUNTS[f.account];
    toast(tr(`Konten ${label} tercatat`, `${label} post logged`), 'success');
    onClose();
  };
  return (
    <Modal title={tr('Catat posting', 'Log a post')} onClose={onClose} footer={<SaveFooter onClose={onClose} onSave={save} />}>
      <Field label={tr('Akun', 'Account')}><AccountSelect value={f.account} onChange={(v) => setF((x) => ({ ...x, account: v, platforms: ACCOUNTS[v].platforms.slice(0, 2) }))} /></Field>
      <Field label={tr('Judul atau topik', 'Title or topic')}><input value={f.title} onChange={(e) => set('title')(e.target.value)} placeholder={tr('mis. Tips manajemen risiko proyek', 'e.g. Project risk management tips')} autoFocus={!item} /></Field>
      <Field label={tr('Tautan postingan (opsional)', 'Post link (optional)')}><input value={f.link} onChange={(e) => set('link')(e.target.value)} placeholder="https://" inputMode="url" /></Field>
      <div className="row2">
        <Field label={tr('Tanggal posting', 'Date posted')}><input type="date" value={f.postedDate} onChange={(e) => set('postedDate')(e.target.value)} /></Field>
        <Field label={tr('Tayangan (opsional)', 'Views (optional)')}><input type="number" inputMode="numeric" min="0" value={f.views} onChange={(e) => set('views')(e.target.value)} /></Field>
      </div>
      <FieldGroup label={tr('Diposting di', 'Posted on')} hint={tr('Satu konten di beberapa platform tetap dihitung satu.', 'One piece on several platforms still counts as one.')}>
        <div className="chips">
          {plats.map((p) => (
            <Chip key={p} active={f.platforms.includes(p)}
              onClick={() => set('platforms')(f.platforms.includes(p) ? f.platforms.filter((x) => x !== p) : [...f.platforms, p])}>{p}</Chip>
          ))}
        </div>
      </FieldGroup>
    </Modal>
  );
}

export function IdeaModal({ account = 'pmo', item, onClose }) {
  const { api } = useData();
  const [f, setF] = useState({
    account: item?.account || account,
    title: item?.title || '',
    notes: item?.notes || '',
    scheduledDate: item?.scheduledDate || '',
  });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = () => {
    if (!f.title.trim()) return toast(tr('Isi judul ide dulu', 'Enter a title for the idea first'), 'error');
    const data = { account: f.account, title: f.title.trim(), notes: f.notes, scheduledDate: f.scheduledDate || null };
    if (item) api.update('contents', item.id, { ...data, status: item.status === 'posted' ? 'posted' : f.scheduledDate ? 'scheduled' : 'idea' });
    else api.add('contents', { ...data, status: f.scheduledDate ? 'scheduled' : 'idea', link: '', postedDate: null });
    onClose();
  };
  return (
    <Modal title={item ? tr('Ubah ide konten', 'Edit content idea') : tr('Tambah ide konten', 'Add content idea')} onClose={onClose} footer={<SaveFooter onClose={onClose} onSave={save} />}>
      <Field label={tr('Akun', 'Account')}><AccountSelect value={f.account} onChange={(v) => setF((x) => ({ ...x, account: v }))} /></Field>
      <Field label={tr('Judul atau topik', 'Title or topic')}><input value={f.title} onChange={set('title')} placeholder={tr('mis. 5 KPI wajib untuk PMO', 'e.g. 5 KPIs every PMO needs')} autoFocus={!item} /></Field>
      <Field label={tr('Catatan', 'Notes')} hint={tr('Format, poin-poin, atau referensi.', 'Format, key points, or references.')}><textarea rows="4" value={f.notes} onChange={set('notes')} /></Field>
      <Field label={tr('Jadwal posting', 'Planned date')} hint={tr('Kosongkan kalau masih sekadar ide.', 'Leave empty if it is still just an idea.')}><input type="date" value={f.scheduledDate} onChange={set('scheduledDate')} /></Field>
    </Modal>
  );
}
