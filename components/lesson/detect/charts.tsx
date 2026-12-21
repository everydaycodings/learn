// Two small SVG charts. Every number they show is also in text beside them.
import "./dt.css"

const r1 = (n: number) => Math.round(n * 10) / 10

/** Counts of the values from..to-1, grouped in pairs (2k, 2k+1). The first of a pair is a solid bar, the second a lighter bar with an outline. */
export function PairChart({ counts, from, to, label, means = true }: { counts: number[]; from: number; to: number; label: string; means?: boolean }) {
  const n = to - from, bw = 18, gap = 6, left = 6, top = 14, base = 112
  const width = left * 2 + n * bw + (n / 2 - 1) * gap
  const max = Math.max(1, ...counts.slice(from, to))
  const hgt = (c: number) => r1(((base - top) * c) / max)
  const x = (v: number) => left + (v - from) * bw + Math.floor((v - from) / 2) * gap
  const pairs = Array.from({ length: n / 2 }, (_, k) => from + 2 * k)
  return (
    <svg className="dt-chart" viewBox={`0 0 ${width} ${base + 24}`} role="img" aria-label={label}>
      <line className="dt-axis" x1={0} x2={width} y1={base} y2={base} />
      {pairs.map((v) => {
        const [a, b] = [counts[v], counts[v + 1]], m = (a + b) / 2
        return (
          <g key={v}>
            <rect className="dt-bar" x={x(v)} y={r1(base - hgt(a))} width={bw} height={hgt(a)} />
            <rect className="dt-bar is-odd" x={x(v + 1)} y={r1(base - hgt(b))} width={bw} height={hgt(b)} />
            {means && <line className="dt-mean" x1={x(v)} x2={x(v + 1) + bw} y1={r1(base - hgt(m))} y2={r1(base - hgt(m))} />}
            <text x={r1(x(v) + bw)} y={base + 13} textAnchor="middle">{v}</text>
            <text x={r1(x(v) + bw)} y={base + 23} textAnchor="middle">{v + 1}</text>
            <text x={r1(x(v) + bw / 2)} y={r1(Math.min(base - hgt(a), base - hgt(b)) - 3)} textAnchor="middle">{a}</text>
            <text x={r1(x(v + 1) + bw / 2)} y={r1(Math.min(base - hgt(a), base - hgt(b)) - 3)} textAnchor="middle">{b}</text>
          </g>
        )
      })}
    </svg>
  )
}

export const PairLegend = () => (
  <ul className="dt-legend" aria-label="Key">
    <li><i />The first value of a pair (even)</li>
    <li><i className="is-odd" />The second (odd)</li>
    <li>Dashed line: the mean of the two</li>
  </ul>
)

/** p of the pairs test on the first `end` values, for each window end. A gap where the test has too few pairs. `edge` marks where the message stops. */
export function CurveChart({ points, total, edge, label }: { points: { end: number; p: number | null }[]; total: number; edge?: number; label: string }) {
  const [w, h, l, t, b] = [300, 130, 30, 8, 108]
  const x = (e: number) => r1(l + ((w - l - 8) * e) / total)
  const y = (p: number) => r1(b - (b - t) * p)
  const drawn = points.filter((q) => q.p !== null) as { end: number; p: number }[]
  return (
    <svg className="dt-chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      <line className="dt-axis" x1={l} x2={w - 8} y1={b} y2={b} />
      <line className="dt-axis" x1={l} x2={l} y1={t} y2={b} />
      <line className="dt-line" x1={l} x2={w - 8} y1={y(0.5)} y2={y(0.5)} />
      {[0, 0.5, 1].map((p) => <text key={p} x={l - 4} y={y(p) + 3} textAnchor="end">{p}</text>)}
      {[0, 0.5, 1].map((f) => <text key={f} x={x(total * f)} y={h - 8} textAnchor={f === 0 ? "start" : f === 1 ? "end" : "middle"}>{Math.round(total * f)}</text>)}
      {edge !== undefined && <line className="dt-edge" x1={x(edge)} x2={x(edge)} y1={t} y2={b} />}
      <polyline className="dt-curve" points={drawn.map((q) => `${x(q.end)},${y(q.p)}`).join(" ")} />
      {drawn.map((q) => <circle key={q.end} className="dt-dot" cx={x(q.end)} cy={y(q.p)} r={2.5} />)}
    </svg>
  )
}
