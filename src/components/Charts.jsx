import { useLayoutEffect, useRef, useState } from 'react';

// Grafik SVG tanpa library. Lebarnya diukur supaya ukuran teks tetap sama di HP dan laptop.
function useWidth(initial = 328) {
  const ref = useRef(null);
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setWidth(Math.max(240, Math.round(el.clientWidth)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

const tagWidth = (text) => text.length * 6.6 + 12;

export function BarChart({ data, height = 160, goal, format = (v) => v, colors, label }) {
  // data: [{ label, value, highlight? }], value boleh array (bertumpuk) bila colors diberikan
  const [ref, W] = useWidth();
  const H = height, padB = 28, padT = 20;
  const totals = data.map((d) => (Array.isArray(d.value) ? d.value.reduce((a, b) => a + b, 0) : d.value));
  const max = Math.max(goal || 0, ...totals, 1);
  const bw = W / data.length;
  const w = Math.min(36, bw * 0.6);
  const y = (v) => H - padB - ((H - padB - padT) * v) / max;
  // Kalau kolomnya sempit, sebagian label dilewati dengan patokan kolom terakhir.
  const step = Math.ceil(Math.max(...data.map((d) => tagWidth(d.label))) / bw);
  return (
    <div ref={ref} className="chart-box" style={{ height: H }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={label}>
        <line x1="0" x2={W} y1={y(0)} y2={y(0)} className="chart-grid" />
        {goal ? <line x1="0" x2={W} y1={y(goal)} y2={y(goal)} className="chart-goal" /> : null}
        {data.map((d, i) => {
          const cx = i * bw + bw / 2;
          const vals = Array.isArray(d.value) ? d.value : [d.value];
          const tag = tagWidth(d.label);
          const tx = Math.min(W - tag / 2, Math.max(tag / 2, cx));
          let acc = 0;
          return (
            <g key={i}>
              {vals.map((v, j) => {
                const y0 = y(acc), y1 = y(acc + v);
                acc += v;
                if (!v) return null;
                return (
                  <rect key={j} x={cx - w / 2} y={y1} width={w} height={Math.max(0, y0 - y1 - (j ? 1.5 : 0))} rx="2"
                    className={!colors && d.highlight ? 'bar bar-now' : 'bar'} style={colors ? { fill: colors[j] } : undefined}>
                    <title>{`${d.label}: ${format(v)}`}</title>
                  </rect>
                );
              })}
              {totals[i] > 0 && <text x={cx} y={y(totals[i]) - 6} textAnchor="middle" className="chart-val">{format(totals[i])}</text>}
              {d.highlight && <rect x={tx - tag / 2} y={H - 20} width={tag} height="19" rx="3" className="chart-mark" />}
              {(d.highlight || (data.length - 1 - i) % step === 0) && (
                <text x={d.highlight ? tx : cx} y={H - 6} textAnchor="middle" className={d.highlight ? 'chart-label chart-label-now' : 'chart-label'}>{d.label}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function LineChart({ points, height = 220, targets = [], format = (v) => v, label }) {
  // points: [{ label, value }]
  const [ref, W] = useWidth();
  if (!points.length) return null;
  const H = height, padL = 32, padR = 12, padT = 16, padB = 28;
  const vals = [...points.map((p) => p.value), ...targets];
  const min = Math.min(...vals) - 1, max = Math.max(...vals) + 1;
  const x = (i) => padL + (points.length === 1 ? (W - padL - padR) / 2 : ((W - padL - padR) * i) / (points.length - 1));
  const y = (v) => padT + ((H - padT - padB) * (max - v)) / (max - min || 1);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ');
  const step = Math.ceil(points.length / Math.max(2, Math.floor((W - padL) / 72)));
  const top = Math.round(Math.max(...points.map((p) => p.value)));
  const grid = targets.every((t) => Math.abs(y(t) - y(top)) > 18) ? [top] : [];

  const lastIndex = points.length - 1;
  const last = points[lastIndex];
  const text = format(last.value);
  const tag = tagWidth(text);
  const falling = lastIndex > 0 && points[lastIndex - 1].value >= last.value;
  const tagX = Math.min(W - tag, x(lastIndex) - tag / 2);
  const tagY = falling ? Math.min(H - padB - 24, y(last.value) + 12) : Math.max(0, y(last.value) - 34);
  return (
    <div ref={ref} className="chart-box" style={{ height: H }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={label}>
        {grid.map((v) => (
          <g key={v}>
            <line x1={padL} x2={W} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x="0" y={y(v) + 4} className="chart-label">{format(v, true)}</text>
          </g>
        ))}
        {targets.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className="chart-goal" />
            <text x="0" y={y(t) + 4} className="chart-val">{format(t, true)}</text>
          </g>
        ))}
        <path d={path} className="chart-line" />
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.value)} r={i === lastIndex ? 5 : 3} className="chart-dot"><title>{`${p.label}: ${format(p.value)}`}</title></circle>
            {(i === lastIndex || (i % step === 0 && x(lastIndex) - x(i) > 56)) && (
              <text x={i === lastIndex ? W : x(i)} y={H - 6} textAnchor={i === lastIndex ? 'end' : 'middle'} className="chart-label">{p.label}</text>
            )}
          </g>
        ))}
        <rect x={tagX} y={tagY} width={tag} height="22" rx="3" className="chart-mark" />
        <text x={tagX + tag / 2} y={tagY + 15} textAnchor="middle" className="chart-label-now chart-tag">{text}</text>
      </svg>
    </div>
  );
}

// Penggaris dari nilai awal ke target, untuk angka yang naik atau turun seperti berat badan.
export function Ruler({ start, target, pct, unit, format, label }) {
  const span = Math.abs(target - start) || 1;
  const step = span <= 15 ? 0.5 : span <= 60 ? 1 : span / 40;
  const n = Math.round(span / step);
  const whole = step === 0.5 ? 2 : 5;
  return (
    <div className="ruler" role="img" aria-label={label}>
      <div className="ruler-scale">
        {Array.from({ length: n + 1 }, (_, i) => (
          <i key={i} className={i % whole === 0 ? 'tick tick-lg' : 'tick'} style={{ left: `${(i / n) * 100}%` }} />
        ))}
        <span className="ruler-done" style={{ transform: `scaleX(${pct})` }} />
        <span className="ruler-now" style={{ left: `${pct * 100}%` }} />
      </div>
      <div className="ruler-ends"><span>{format(start)} {unit}</span><span>{format(target)} {unit}</span></div>
    </div>
  );
}
