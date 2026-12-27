// Turus: hitungan lima-lima, garis kelima menyilang. Dipakai untuk hal yang dihitung satu per satu
// (konten, sesi latihan), bukan untuk menit atau berat badan.

// Kemiringan kecil yang tetap per garis, supaya terbaca seperti goresan pena.
const TILT = [0.5, -0.4, 0.2, -0.6, 0.4, 0.1, -0.3];
const MARKS = [6, 12, 18, 24];

function strokePath(index, group) {
  const t = TILT[(index + group * 3) % TILT.length];
  if (index === 4) return `M2 ${17 + t}L28 ${7 - t}`;
  return `M${MARKS[index] + t} ${3 + Math.abs(t)}L${MARKS[index] - t} 21`;
}

export default function Tally({ done, total, focus = 0, label }) {
  const count = Math.max(total, done);
  const field = count > 25;
  const groups = Array.from({ length: Math.ceil(count / 5) }, (_, g) => g);
  return (
    <div className={field ? 'tally tally-field' : 'tally'} role="img" aria-label={label}>
      {groups.map((g) => {
        const marks = Array.from({ length: Math.min(5, count - g * 5) }, (_, i) => {
          const n = g * 5 + i;
          return { d: strokePath(i, g), state: n < done ? 'on' : n < done + focus ? 'next' : 'off' };
        });
        const width = field || marks.length === 5 ? 30 : MARKS[marks.length - 1] + 4;
        return (
          <svg key={g} viewBox={`0 0 ${width} 24`} width={width} height="24">
            {marks.map((m, i) => m.state === 'next' && <path key={`h${i}`} d={m.d} className="tally-high" />)}
            {marks.map((m, i) => <path key={i} d={m.d} className={`tally-${m.state}`} />)}
          </svg>
        );
      })}
    </div>
  );
}
