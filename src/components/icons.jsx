// Satu set ikon garis: kanvas 24, tebal 1.75. Warna mengikuti teks di sekitarnya.
function Icon({ size = 20, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
  );
}

export const IconToday = (p) => <Icon {...p}><rect x="3" y="4" width="18" height="17" rx="3" /><path d="M8 2v4M16 2v4M3 10h18M9 15l2 2 4-4" /></Icon>;
export const IconTarget = (p) => <Icon {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></Icon>;
export const IconContent = (p) => <Icon {...p}><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M10 8.5v7l6-3.5z" /></Icon>;
export const IconHealth = (p) => <Icon {...p}><path d="M3 12h4l2-5 4 10 2-5h6" /></Icon>;
export const IconReview = (p) => <Icon {...p}><path d="M4 5h14M4 10h9M4 15h4" /><path d="M19 10.5l2.5 2.5-6.5 6.5-3.2.7.7-3.2z" /></Icon>;
export const IconGear = (p) => <Icon {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></Icon>;
export const IconCheck = (p) => <Icon {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Icon>;
export const IconClose = (p) => <Icon {...p}><path d="M6 6l12 12M18 6L6 18" /></Icon>;
export const IconCalendar = (p) => <Icon {...p}><rect x="3" y="4" width="18" height="17" rx="3" /><path d="M8 2v4M16 2v4M3 10h18" /></Icon>;
export const IconWarning = (p) => <Icon {...p}><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17v.01" /></Icon>;
export const IconPrev = (p) => <Icon {...p}><path d="M14.5 6l-6 6 6 6" /></Icon>;
export const IconNext = (p) => <Icon {...p}><path d="M9.5 6l6 6-6 6" /></Icon>;

export function Logo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <circle cx="256" cy="256" r="190" fill="none" stroke="var(--faint)" strokeWidth="56" />
      <path d="M256 66 A190 190 0 1 1 74 312" fill="none" stroke="var(--text)" strokeWidth="56" strokeLinecap="round" />
      <circle cx="256" cy="256" r="68" fill="var(--mark)" />
    </svg>
  );
}
