import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ACCOUNTS } from '../lib/constants.js';
import { locale, tr } from '../lib/i18n.js';
import { IconCheck, IconClose } from './icons.jsx';

// ---------- Toast sederhana ----------
let pushToast = null;
export function toast(msg, type = 'info') {
  if (pushToast) pushToast({ msg, type, id: Math.random() });
}
export function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    pushToast = (t) => {
      setItems((x) => [...x, t]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== t.id)), 3500);
    };
    return () => { pushToast = null; };
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => <div key={t.id} className={`toast toast-${t.type}`}>{t.msg}</div>)}
    </div>
  );
}

// ---------- Modal ----------
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([hidden]):not([disabled]), select, textarea, summary, [tabindex="0"]';

export function Modal({ title, onClose, children, footer }) {
  const box = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  // Dicatat saat render, karena autoFocus sudah memindahkan fokus sebelum useEffect berjalan
  const opener = useRef(undefined);
  if (opener.current === undefined) opener.current = document.activeElement;

  useEffect(() => {
    // Jendela yang dibuka dari jendela lain: tombol pembukanya sudah hilang, pakai fokus terakhir di halaman
    if (!opener.current?.isConnected) opener.current = document.activeElement;
    if (!box.current.contains(document.activeElement)) box.current.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') return close.current();
      if (e.key !== 'Tab') return;
      const list = [...box.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent);
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (opener.current?.isConnected) opener.current.focus();
    };
  }, []);

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={tr('Tutup', 'Close')}><IconClose /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------- Formulir ----------
export function Field({ label, hint, flagged, children }) {
  return (
    <label className="field">
      <span className="field-label">{flagged ? <span className="mark">{label}</span> : label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

// Untuk kumpulan tombol atau beberapa input di bawah satu judul.
export function FieldGroup({ label, hint, flagged, children }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="field-label">{flagged ? <span className="mark">{label}</span> : label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

export function Chip({ active, onClick, children }) {
  return <button type="button" className="chip" aria-pressed={active} onClick={onClick}>{children}</button>;
}

export function Segmented({ label, options, value, onChange }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}{o.count != null && <span className="count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Check({ checked, onChange, label, large }) {
  return (
    <button type="button" role="checkbox" aria-checked={!!checked} aria-label={label} className={large ? 'check check-lg' : 'check'} onClick={onChange}>
      <span className="check-box">{checked && <IconCheck size={large ? 20 : 16} />}</span>
    </button>
  );
}

// ---------- Isi halaman ----------
export function Section({ title, action, children, className = '' }) {
  return (
    <section className={`section ${className}`}>
      {(title || action) && (
        <div className="section-head">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>;
}

export function AccountMarker({ account }) {
  return <span className="marker" style={{ background: ACCOUNTS[account]?.color }} aria-hidden="true" />;
}

export function Figure({ value, of }) {
  return <p className="figure"><span>{value}</span> {of && <span className="figure-of">{of}</span>}</p>;
}

export function Progress({ value, label }) {
  const pct = Math.round(Math.max(0, Math.min(1, value || 0)) * 100);
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
      <div className="progress-fill" style={{ transform: `scaleX(${pct / 100})` }} />
    </div>
  );
}

// ---------- Angka ----------
export const num = (v, digits = 1) => Number(v).toLocaleString(locale(), { maximumFractionDigits: digits });

export const fmtMin = (m) => {
  m = Math.round(m || 0);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r}m`;
  const hours = h + tr('j', 'h');
  return r ? `${hours} ${r}m` : hours;
};
