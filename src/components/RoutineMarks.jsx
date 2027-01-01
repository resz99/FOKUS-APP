// Goresan per hari, dikelompokkan per minggu. Bentuknya berbeda supaya terbaca tanpa warna.
const PATHS = {
  full: 'M4.3 3L3.7 21',
  pending: 'M4.3 3L3.7 21',
  mini: 'M4.2 13L3.8 21',
  missed: 'M2.5 20.5L5.5 20.5',
};
const STEP = 8;

export function RoutineMark({ status }) {
  return (
    <svg viewBox="0 0 8 24" width="8" height="24" aria-hidden="true">
      <path d={PATHS[status]} className={`mark-${status}`} />
    </svg>
  );
}

export default function RoutineMarks({ weeks, label }) {
  return (
    <div className="routine-marks" role="img" aria-label={label}>
      {weeks.map((week, w) => week.length > 0 && (
        <svg key={w} viewBox={`0 0 ${week.length * STEP} 24`} width={week.length * STEP} height="24">
          {week.map((s, i) => <path key={i} d={PATHS[s]} transform={`translate(${i * STEP} 0)`} className={`mark-${s}`} />)}
        </svg>
      ))}
    </div>
  );
}
