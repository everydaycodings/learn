// A small illustration from each subject's world, drawn in the subject accent (var(--subj)).
// Used at card size on the home grid and large on the subject page, where `live` adds one quiet loop
// (disabled under prefers-reduced-motion; the static drawing is the complete picture).

import { LESSON_ART } from "./lesson-motifs"
import { SUBTOPIC_ART } from "./subtopic-motifs"

type Props = { slug: string; live?: boolean; className?: string }

export function SubjectMotif({ slug, live = false, className }: Props) {
  const Art = ART[slug] ?? Fallback
  return (
    <svg viewBox="0 0 280 150" className={`mf ${live ? "mf-live" : ""} ${className ?? ""}`} aria-hidden focusable="false">
      <Art />
    </svg>
  )
}

const HEX = ["48", "65", "6c", "6c", "6f"]
const CIPHER = ["3f", "9a", "c1", "07", "5e"]

function Cryptography() {
  return (
    <>
      {HEX.map((h, i) => (
        <g key={i} transform={`translate(${24 + i * 36} 34)`}>
          <rect width="30" height="30" rx="6" className="mf-cell" />
          <text x="15" y="20" textAnchor="middle" className="mf-mono">{h}</text>
        </g>
      ))}
      {CIPHER.map((h, i) => (
        <g key={i} transform={`translate(${24 + i * 36} 86)`} className="mf-pulse" style={{ animationDelay: `${i * 0.18}s` }}>
          <rect width="30" height="30" rx="6" className="mf-fill" />
          <text x="15" y="20" textAnchor="middle" className="mf-mono mf-on-fill">{h}</text>
        </g>
      ))}
      <path d="M200 49 H222 V101 H200" className="mf-line" />
      <g transform="translate(226 62)">
        <rect y="10" width="30" height="24" rx="5" className="mf-fill" />
        <path d="M7 10 V6 a8 8 0 0 1 16 0 V10" className="mf-stroke" />
      </g>
    </>
  )
}

function Drm() {
  return (
    <>
      <rect x="18" y="30" width="244" height="90" rx="8" className="mf-cell" />
      {Array.from({ length: 11 }, (_, i) => (
        <g key={i}>
          <rect x={28 + i * 22} y="36" width="10" height="8" rx="2" className="mf-soft" />
          <rect x={28 + i * 22} y="106" width="10" height="8" rx="2" className="mf-soft" />
        </g>
      ))}
      {[0, 1, 2].map((i) => (
        <rect key={i} x={30 + i * 78} y="52" width="66" height="46" rx="4" className={i === 1 ? "mf-fill mf-pulse" : "mf-soft"} />
      ))}
      <g transform="translate(148 62)">
        <rect y="9" width="24" height="18" rx="4" className="mf-cutout" />
        <path d="M6 9 V6 a6 6 0 0 1 12 0 V9" className="mf-cutout-stroke" />
      </g>
    </>
  )
}

const NODES: [number, number][] = [[40, 75], [110, 35], [110, 115], [185, 75], [245, 40]]
const EDGES: [number, number][] = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [1, 2]]

function Networking() {
  return (
    <>
      {EDGES.map(([a, b], i) => (
        <line key={i} x1={NODES[a][0]} y1={NODES[a][1]} x2={NODES[b][0]} y2={NODES[b][1]} className="mf-line" />
      ))}
      {NODES.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === 4 ? 13 : 10} className={i === 4 ? "mf-fill" : "mf-cell"} />
      ))}
      <circle r="5" className="mf-fill mf-travel">
        <animateMotion dur="4s" repeatCount="indefinite" path="M40 75 L110 35 L185 75 L245 40" />
      </circle>
    </>
  )
}

function Systems() {
  return (
    <>
      <rect x="22" y="58" width="70" height="34" rx="6" className="mf-cell" />
      <text x="57" y="80" textAnchor="middle" className="mf-mono">0x7f3a</text>
      <path d="M92 75 H128" className="mf-line" />
      {[0, 1, 2, 3].map((r) => (
        <g key={r}>
          {[0, 1, 2, 3].map((c) => (
            <rect
              key={c}
              x={134 + c * 32}
              y={26 + r * 25}
              width="26"
              height="19"
              rx="4"
              className={r === 2 && c === 1 ? "mf-fill mf-pulse" : "mf-cell"}
            />
          ))}
        </g>
      ))}
    </>
  )
}

function Maths() {
  return (
    <>
      <circle cx="140" cy="75" r="52" className="mf-cell" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2
        const r1 = 44
        const r2 = i % 3 === 0 ? 36 : 40
        const f = (n: number) => Math.round(n * 100) / 100
        return <line key={i} x1={f(140 + r1 * Math.cos(a))} y1={f(75 + r1 * Math.sin(a))} x2={f(140 + r2 * Math.cos(a))} y2={f(75 + r2 * Math.sin(a))} className="mf-stroke" />
      })}
      <line x1="140" y1="75" x2="164" y2="61" className="mf-stroke mf-hand" />
      <circle cx="140" cy="75" r="4" className="mf-fill" />
      <text x="216" y="70" className="mf-mono">9 + 5</text>
      <text x="216" y="92" className="mf-mono mf-strong">≡ 2</text>
    </>
  )
}

// Wave and samples come from the same function so the dots sit exactly on the curve.
const wave = (x: number) => Math.round((75 - 38 * Math.sin(((x - 20) / 240) * Math.PI * 2)) * 100) / 100
const WAVE = "M" + Array.from({ length: 121 }, (_, i) => `${20 + i * 2} ${wave(20 + i * 2)}`).join(" L")

function Science() {
  const pts = Array.from({ length: 13 }, (_, i) => {
    const x = 20 + i * 20
    return [x, wave(x)] as const
  })
  return (
    <>
      <line x1="16" y1="75" x2="264" y2="75" className="mf-line" />
      <path d={WAVE} className="mf-stroke mf-wave" />
      {pts.map(([x, y], i) => (
        <g key={i}>
          <line x1={x} y1="75" x2={x} y2={y} className="mf-soft-stroke" />
          <circle cx={x} cy={y} r="4" className="mf-fill" />
        </g>
      ))}
    </>
  )
}

function ComputerScience() {
  const pins = [0, 1, 2, 3, 4]
  return (
    <>
      {pins.map((i) => (
        <g key={i}>
          <line x1={104 + i * 18} y1="20" x2={104 + i * 18} y2="38" className="mf-line" />
          <line x1={104 + i * 18} y1="112" x2={104 + i * 18} y2="130" className="mf-line" />
        </g>
      ))}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <line x1="66" y1={57 + i * 18} x2="84" y2={57 + i * 18} className="mf-line" />
          <line x1="196" y1={57 + i * 18} x2="214" y2={57 + i * 18} className="mf-line" />
        </g>
      ))}
      <rect x="84" y="38" width="112" height="74" rx="10" className="mf-cell" />
      <rect x="104" y="56" width="72" height="38" rx="6" className="mf-fill mf-pulse" />
      <text x="140" y="80" textAnchor="middle" className="mf-mono mf-on-fill">0101</text>
    </>
  )
}

function Probability() {
  // 23 people; two share a birthday.
  const pair = new Set([6, 17])
  return (
    <>
      {Array.from({ length: 23 }, (_, i) => {
        const x = 52 + (i % 8) * 25
        const y = 40 + Math.floor(i / 8) * 34
        return <circle key={i} cx={x} cy={y} r="8" className={pair.has(i) ? "mf-fill mf-pulse" : "mf-cell"} />
      })}
      <path d="M202 40 C 222 60, 222 74, 202 108" className="mf-stroke" />
    </>
  )
}

function Fallback() {
  return (
    <>
      {[56, 40, 24].map((r, i) => (
        <circle key={r} cx="140" cy="75" r={r} className={i === 2 ? "mf-fill" : "mf-cell"} />
      ))}
    </>
  )
}

/** A badge held up to a door that checks it. */
function Authentication() {
  return (
    <>
      <rect x="46" y="34" width="82" height="96" rx="10" className="mf-cell" />
      <circle cx="87" cy="66" r="14" className="mf-soft" />
      <path d="M64 112 a23 16 0 0 1 46 0" className="mf-line" />
      <path d="M144 82 H178 M171 76 L178 82 L171 88" className="mf-line" />
      <rect x="190" y="26" width="58" height="110" rx="8" className="mf-cell" />
      <circle cx="219" cy="80" r="15" className="mf-fill mf-pulse" />
      <path d="M212 80 L217 85 L227 74" className="mf-stroke" />
    </>
  )
}

const ART: Record<string, () => React.JSX.Element> = {
  "computer-science": ComputerScience,
  cryptography: Cryptography,
  authentication: Authentication,
  drm: Drm,
  networking: Networking,
  systems: Systems,
  maths: Maths,
  "number-theory": Maths,
  probability: Probability,
  science: Science,
  signals: Science,
  ...SUBTOPIC_ART,
  ...LESSON_ART,
}

/** Whether a slug has its own drawing (topics without one get no illustration rather than the generic fallback). */
export const hasMotif = (slug: string) => slug in ART
