// One drawing per subtopic, in the same 280×150 world as motif.tsx, so sibling cards are told apart
// by what they teach. Shapes use the mf-* classes; mf-pulse / mf-travel only move on `live` motifs.

const r2 = (n: number) => Math.round(n * 100) / 100

function Key({ x, y, solid = true }: { x: number; y: number; solid?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cx="7" cy="7" r="7" className={solid ? "mf-fill" : "mf-cell"} />
      <path d="M15 7 H32 M28 7 V13 M22 7 V12" className="mf-stroke" />
    </g>
  )
}

function Lock({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M7 12 V6 a8 8 0 0 1 16 0 V12" className="mf-stroke" />
      <rect y="12" width="30" height="24" rx="5" className="mf-fill" />
    </g>
  )
}

const Arrow = ({ from, to, y }: { from: number; to: number; y: number }) => {
  const d = Math.sign(to - from) * 6
  return <path d={`M${from} ${y} H${to} M${to - d} ${y - 5} L${to} ${y} L${to - d} ${y + 5}`} className="mf-line" />
}

function Symmetric() {
  const boxes = [
    { x: 14, text: "Hi" },
    { x: 112, text: "9f c2", locked: true },
    { x: 210, text: "Hi" },
  ]
  return (
    <>
      <Key x={66} y={40} />
      <text x="140" y="51" textAnchor="middle" className="mf-mono">same key</text>
      <Key x={182} y={40} />
      <Arrow from={74} to={108} y={102} />
      <Arrow from={172} to={206} y={102} />
      {boxes.map((b) => (
        <g key={b.x} className={b.locked ? "mf-pulse" : undefined}>
          <rect x={b.x} y="84" width="56" height="36" rx="6" className={b.locked ? "mf-fill" : "mf-cell"} />
          <text x={b.x + 28} y="106" textAnchor="middle" className={`mf-mono ${b.locked ? "mf-on-fill" : ""}`}>{b.text}</text>
        </g>
      ))}
    </>
  )
}

function PublicKey() {
  return (
    <>
      <Key x={22} y={58} solid={false} />
      <text x="40" y="100" textAnchor="middle" className="mf-mono">public</text>
      <Arrow from={64} to={104} y={65} />
      <g className="mf-pulse">
        <Lock x={119} y={38} scale={1.4} />
      </g>
      <Arrow from={174} to={214} y={65} />
      <Key x={224} y={58} />
      <text x="241" y="100" textAnchor="middle" className="mf-mono">private</text>
    </>
  )
}

function Hashing() {
  const rows = [100, 100, 100, 100, 46]
  return (
    <>
      {rows.map((w, i) => (
        <rect key={i} x="18" y={36 + i * 17} width={w} height="9" rx="3" className="mf-soft" />
      ))}
      <path d="M130 32 L168 62 M130 118 L168 88" className="mf-line" />
      <Arrow from={140} to={172} y={75} />
      {["a3", "f1", "9c"].map((h, i) => (
        <g key={h} className="mf-pulse" style={{ animationDelay: `${i * 0.2}s` }}>
          <rect x={180 + i * 32} y="61" width="28" height="28" rx="6" className="mf-fill" />
          <text x={194 + i * 32} y="79" textAnchor="middle" className="mf-mono mf-on-fill">{h}</text>
        </g>
      ))}
    </>
  )
}

function Cenc() {
  return (
    <>
      <rect x="16" y="26" width="96" height="98" rx="8" className="mf-cell" />
      <text x="26" y="44" className="mf-mono">moov</text>
      <rect x="26" y="54" width="76" height="26" rx="5" className="mf-fill mf-pulse" />
      <text x="64" y="71" textAnchor="middle" className="mf-mono mf-on-fill">pssh</text>
      <rect x="26" y="88" width="76" height="26" rx="5" className="mf-soft" />
      <text x="64" y="105" textAnchor="middle" className="mf-mono">tenc</text>
      <rect x="124" y="26" width="140" height="98" rx="8" className="mf-cell" />
      <text x="134" y="44" className="mf-mono">mdat</text>
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={134 + (i % 5) * 25} y={i < 5 ? 54 : 88} width="20" height="26" rx="4" className={i % 3 === 0 ? "mf-soft" : "mf-fill"} />
      ))}
    </>
  )
}

function LicenseFlow() {
  return (
    <>
      <rect x="16" y="44" width="84" height="62" rx="8" className="mf-cell" />
      <rect x="24" y="52" width="68" height="40" rx="4" className="mf-soft" />
      <Lock x={49} y={56} scale={0.6} />
      {[40, 64, 88].map((y) => (
        <g key={y}>
          <rect x="196" y={y} width="68" height="18" rx="4" className="mf-cell" />
          <circle cx="207" cy={y + 9} r="3" className="mf-fill" />
        </g>
      ))}
      <Arrow from={108} to={186} y={58} />
      <text x="147" y="49" textAnchor="middle" className="mf-mono">challenge</text>
      <Arrow from={186} to={108} y={98} />
      <Key x={130} y={108} />
      <circle r="5" className="mf-fill mf-travel">
        <animateMotion dur="4s" repeatCount="indefinite" path="M108 58 H186 V98 H108" />
      </circle>
    </>
  )
}

function AdaptiveStreaming() {
  const rows = ["1080", "720", "480"]
  const pick = [2, 2, 1, 0, 0, 1, 0]
  const cx = (i: number) => 72 + i * 30
  const cy = (r: number) => 40 + r * 36
  return (
    <>
      <path d={pick.map((r, i) => `${i ? "L" : "M"}${cx(i)} ${cy(r)}`).join(" ")} className="mf-stroke" />
      {rows.map((label, r) => (
        <g key={label}>
          <text x="14" y={cy(r) + 4} className="mf-mono">{label}</text>
          {pick.map((p, i) => (
            <rect key={i} x={cx(i) - 12} y={cy(r) - 10} width="24" height="20" rx="4" className={p === r ? "mf-fill" : "mf-cell"} />
          ))}
        </g>
      ))}
    </>
  )
}

function Tls() {
  return (
    <>
      <text x="50" y="24" textAnchor="middle" className="mf-mono">client</text>
      <text x="230" y="24" textAnchor="middle" className="mf-mono">server</text>
      <path d="M50 32 V136 M230 32 V136" className="mf-line" />
      <path d="M50 44 L230 60 M221.6 64.3 L230 60 L222.5 54.3" className="mf-stroke" />
      <text x="140" y="44" textAnchor="middle" className="mf-mono">ClientHello</text>
      <path d="M230 72 L50 88 M58.4 92.3 L50 88 L57.5 82.3" className="mf-stroke" />
      <text x="140" y="74" textAnchor="middle" className="mf-mono">ServerHello</text>
      <rect x="58" y="104" width="164" height="22" rx="5" className="mf-fill mf-pulse" />
      <text x="140" y="119" textAnchor="middle" className="mf-mono mf-on-fill">encrypted</text>
    </>
  )
}

function Dns() {
  const nodes = [
    { cx: 140, cy: 28, w: 36, text: ".", on: true },
    { cx: 80, cy: 75, w: 56, text: "com", on: true },
    { cx: 200, cy: 75, w: 56, text: "org" },
    { cx: 80, cy: 122, w: 76, text: "example", on: true },
    { cx: 200, cy: 122, w: 56, text: "wiki" },
  ]
  const edges: [number, number, boolean][] = [[0, 1, true], [0, 2, false], [1, 3, true], [2, 4, false]]
  return (
    <>
      {edges.map(([a, b, on]) => (
        <line key={b} x1={nodes[a].cx} y1={nodes[a].cy + 12} x2={nodes[b].cx} y2={nodes[b].cy - 12} className={on ? "mf-stroke" : "mf-line"} />
      ))}
      {nodes.map((n) => (
        <g key={n.text}>
          <rect x={n.cx - n.w / 2} y={n.cy - 12} width={n.w} height="24" rx="6" className={n.on ? "mf-fill" : "mf-cell"} />
          <text x={n.cx} y={n.cy + 4} textAnchor="middle" className={`mf-mono ${n.on ? "mf-on-fill" : ""}`}>{n.text}</text>
        </g>
      ))}
    </>
  )
}

function VirtualMemory() {
  const y = (i: number) => 16 + i * 23
  const map: [number, number][] = [[0, 3], [1, 0], [2, 4], [3, 1]]
  const hot = 2
  return (
    <>
      {map.map(([v, p]) => (
        <line key={v} x1="90" y1={y(v) + 9} x2="190" y2={y(p) + 9} className={v === hot ? "mf-stroke" : "mf-line"} />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x="30" y={y(i)} width="60" height="18" rx="4" className={i === hot ? "mf-fill" : i === 4 ? "mf-soft" : "mf-cell"} />
          <rect x="190" y={y(i)} width="60" height="18" rx="4" className={i === 4 ? "mf-fill" : i === 2 ? "mf-soft" : "mf-cell"} />
        </g>
      ))}
      <text x="60" y="143" textAnchor="middle" className="mf-mono">virtual</text>
      <text x="220" y="143" textAnchor="middle" className="mf-mono">physical</text>
    </>
  )
}

function MemoryBugs() {
  return (
    <>
      <path d="M24 50 V44 H190 V50" className="mf-line" />
      <text x="107" y="36" textAnchor="middle" className="mf-mono">buf[5]</text>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x={24 + i * 34} y="58" width="30" height="34" rx="5" className="mf-soft" />
          <text x={39 + i * 34} y="79" textAnchor="middle" className="mf-mono">41</text>
        </g>
      ))}
      <rect x="200" y="58" width="58" height="34" rx="5" className="mf-fill mf-pulse" />
      <text x="229" y="79" textAnchor="middle" className="mf-mono mf-on-fill">4141</text>
      <text x="229" y="114" textAnchor="middle" className="mf-mono">ret</text>
      <Arrow from={24} to={190} y={108} />
    </>
  )
}

function Modular() {
  return (
    <>
      {Array.from({ length: 14 }, (_, n) => {
        const x = 14 + (n % 7) * 36
        const y = n < 7 ? 26 : 76
        const on = n % 7 === 2
        return (
          <g key={n}>
            <rect x={x} y={y} width="30" height="30" rx="6" className={on ? "mf-fill" : "mf-cell"} />
            <text x={x + 15} y={y + 20} textAnchor="middle" className={`mf-mono ${on ? "mf-on-fill" : ""}`}>{n}</text>
          </g>
        )
      })}
      <text x="140" y="134" textAnchor="middle" className="mf-mono mf-strong">9 ≡ 2 (mod 7)</text>
    </>
  )
}

function Collisions() {
  const iy = (i: number) => 27 + i * 24
  const by = (j: number) => 30 + j * 26
  const to = [3, 1, 0, 2, 1]
  return (
    <>
      {to.map((b, i) => (
        <line key={i} x1="46" y1={iy(i)} x2="200" y2={by(b) + 10} className={b === 1 ? "mf-stroke" : "mf-line"} />
      ))}
      {to.map((b, i) => (
        <circle key={i} cx="40" cy={iy(i)} r="7" className={b === 1 ? "mf-fill" : "mf-cell"} />
      ))}
      {[0, 1, 2, 3].map((j) => (
        <rect key={j} x="200" y={by(j)} width="58" height="20" rx="4" className={j === 1 ? "mf-fill mf-pulse" : "mf-cell"} />
      ))}
    </>
  )
}

// A 9-cycle wave sampled 10 times reads as a 1-cycle wave: the samples sit exactly on the alias.
const FAST = "M" + Array.from({ length: 241 }, (_, i) => `${20 + i} ${r2(75 - 38 * Math.sin((i / 240) * Math.PI * 18))}`).join(" L")
const ALIAS = "M" + Array.from({ length: 121 }, (_, i) => `${20 + i * 2} ${r2(75 + 38 * Math.sin((i / 120) * Math.PI * 2))}`).join(" L")

function Sampling() {
  return (
    <>
      <line x1="16" y1="75" x2="264" y2="75" className="mf-line" />
      <path d={FAST} className="mf-soft-stroke" />
      <path d={ALIAS} className="mf-stroke" />
      {Array.from({ length: 11 }, (_, k) => (
        <circle key={k} cx={20 + k * 24} cy={r2(75 + 38 * Math.sin((k / 10) * Math.PI * 2))} r="4.5" className="mf-fill" />
      ))}
    </>
  )
}

// Three epicycles (harmonics 1, 3, 5 of a square wave) and the trace they draw.
const TH = 0.9
const HARM: [number, number][] = [[1, 40], [3, 40 / 3], [5, 8]]
const sq = (t: number) => HARM.reduce((y, [k, r]) => y + r * Math.sin(k * t), 0)
const CIRCLES = HARM.reduce<{ x: number; y: number; r: number }[]>((acc, [, r], i) => {
  const prev = i ? acc[i - 1] : null
  const x = prev ? prev.x + prev.r * Math.cos(HARM[i - 1][0] * TH) : 64
  const y = prev ? prev.y - prev.r * Math.sin(HARM[i - 1][0] * TH) : 75
  return [...acc, { x: r2(x), y: r2(y), r: r2(r) }]
}, [])
const TIP_Y = r2(75 - sq(TH))
const TRACE = "M" + Array.from({ length: 117 }, (_, i) => `${150 + i} ${r2(75 - sq(TH - (i / 116) * Math.PI * 2))}`).join(" L")

function Fourier() {
  const last = CIRCLES[2]
  const tipX = r2(last.x + last.r * Math.cos(5 * TH))
  return (
    <>
      {CIRCLES.map((c, i) => (
        <g key={i}>
          <circle cx={c.x} cy={c.y} r={c.r} className="mf-soft-stroke" />
          <line x1={c.x} y1={c.y} x2={i < 2 ? CIRCLES[i + 1].x : tipX} y2={i < 2 ? CIRCLES[i + 1].y : TIP_Y} className="mf-stroke" />
        </g>
      ))}
      <line x1={tipX} y1={TIP_Y} x2="150" y2={TIP_Y} className="mf-line" />
      <path d={TRACE} className="mf-stroke" />
      <circle cx={tipX} cy={TIP_Y} r="4" className="mf-fill" />
    </>
  )
}

/** A message with a tag made from it and a key. */
function MessageAuth() {
  return (
    <>
      <rect x="18" y="44" width="104" height="62" rx="8" className="mf-cell" />
      {[58, 72, 86].map((y, i) => <rect key={y} x="30" y={y} width={[80, 68, 46][i]} height="7" rx="3" className="mf-soft" />)}
      <Key x={136} y={30} />
      <Arrow from={130} to={176} y={75} />
      <g className="mf-pulse">
        <rect x="186" y="56" width="76" height="38" rx="8" className="mf-fill" />
        <text x="224" y="79" textAnchor="middle" className="mf-mono mf-on-fill">tag</text>
      </g>
    </>
  )
}

/** A page signed with the private key and ticked with the public one. */
function Signatures() {
  return (
    <>
      <rect x="88" y="18" width="104" height="114" rx="8" className="mf-cell" />
      {[34, 48, 62].map((y, i) => <rect key={y} x="102" y={y} width={[76, 62, 70][i]} height="7" rx="3" className="mf-soft" />)}
      <path d="M102 108 C110 84 118 84 118 104 C118 114 128 90 134 98 C140 106 144 104 152 98 H176" className="mf-stroke mf-pulse" />
      <Key x={28} y={94} />
      <Key x={222} y={94} solid={false} />
      <text x="45" y="126" textAnchor="middle" className="mf-mono">sign</text>
      <text x="239" y="126" textAnchor="middle" className="mf-mono">check</text>
    </>
  )
}

/** Dice in, keys out. */
function Keys() {
  const pips = [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]
  return (
    <>
      <rect x="26" y="41" width="68" height="68" rx="12" className="mf-cell" />
      {pips.map(([x, y]) => <circle key={`${x}${y}`} cx={43 + x * 17} cy={58 + y * 17} r="5" className="mf-fill" />)}
      <path d="M104 75 H136 M136 34 V116 M136 34 H160 M136 75 H160 M136 116 H160" className="mf-line" />
      {[27, 68, 109].map((y) => <g key={y} className="mf-pulse"><Key x={172} y={y} /></g>)}
    </>
  )
}

/** A lattice of points and a target that misses the nearest one by a little. */
function PostQuantum() {
  return (
    <>
      {Array.from({ length: 24 }, (_, i) => {
        const r = Math.floor(i / 6), c = i % 6
        return <circle key={i} cx={38 + c * 36 + r * 9} cy={27 + r * 32} r="4" className="mf-soft" />
      })}
      <path d="M128 91 L142 79" className="mf-stroke" />
      <circle cx="128" cy="91" r="6" className="mf-fill" />
      <circle cx="144" cy="77" r="9" className="mf-stroke mf-pulse" />
    </>
  )
}

/** Each letter moved three along: the oldest cipher. */
function Foundations() {
  return (
    <>
      {["A", "B", "C", "D"].map((ch, i) => (
        <g key={ch}>
          <rect x={38 + i * 54} y="26" width="42" height="36" rx="6" className="mf-cell" />
          <text x={59 + i * 54} y="48" textAnchor="middle" className="mf-mono">{ch}</text>
          <path d={`M${59 + i * 54} 68 V84 M${54 + i * 54} 79 L${59 + i * 54} 84 L${64 + i * 54} 79`} className="mf-line" />
          <rect x={38 + i * 54} y="90" width="42" height="36" rx="6" className="mf-fill" />
          <text x={59 + i * 54} y="112" textAnchor="middle" className="mf-mono mf-on-fill">{"DEFG"[i]}</text>
        </g>
      ))}
    </>
  )
}

/** Two phones with a locked message between them. */
function Protocols() {
  return (
    <>
      {[24, 204].map((x) => (
        <g key={x}>
          <rect x={x} y="24" width="52" height="102" rx="9" className="mf-cell" />
          <rect x={x + 9} y="42" width="34" height="12" rx="4" className="mf-soft" />
          <rect x={x + 9} y="62" width="26" height="12" rx="4" className="mf-fill" />
        </g>
      ))}
      <Arrow from={84} to={120} y={75} />
      <g className="mf-pulse"><Lock x={125} y={52} /></g>
      <Arrow from={160} to={196} y={75} />
    </>
  )
}

/** A lock with a crack through it. */
function Attacks() {
  return (
    <>
      <path d="M118 66 V48 a22 22 0 0 1 44 0 V66" className="mf-stroke" />
      <rect x="100" y="64" width="80" height="62" rx="10" className="mf-cell" />
      <path d="M146 64 L132 84 L150 96 L136 126" className="mf-stroke mf-pulse" />
      <path d="M30 95 H84 M78 90 L84 95 L78 100 M250 95 H196 M202 90 L196 95 L202 100" className="mf-line" />
    </>
  )
}

/** Five shares around one secret; three are enough. */
function Advanced() {
  return (
    <>
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * 2 * Math.PI - Math.PI / 2, x = r2(140 + 52 * Math.cos(a)), y = r2(79 + 52 * Math.sin(a))
        return <g key={i}>{i < 3 && <path d={`M140 79 L${x} ${y}`} className="mf-stroke" />}<circle cx={x} cy={y} r="11" className={i < 3 ? "mf-fill" : "mf-cell"} /></g>
      })}
      <circle cx="140" cy="79" r="17" className="mf-fill mf-pulse" />
      <text x="140" y="83" textAnchor="middle" className="mf-mono mf-on-fill">?</text>
    </>
  )
}

/** A picture whose lit pixels carry a message. */
function Hidden() {
  const lit = new Set([4, 9, 10, 17, 22, 28, 31])
  return (
    <>
      {Array.from({ length: 35 }, (_, i) => (
        <rect key={i} x={73 + (i % 7) * 19.5} y={27 + Math.floor(i / 7) * 19.5} width="17" height="17" rx="3" className={lit.has(i) ? "mf-fill mf-pulse" : i % 3 === 0 ? "mf-cell" : "mf-soft"} />
      ))}
    </>
  )
}

/** A claim, a proof and a yes: the authentication loop. */
function AuthBasics() {
  return (
    <>
      {["who?", "proof", "yes"].map((t, i) => (
        <g key={t} transform={`translate(${30 + i * 82} 56)`}>
          <rect width="62" height="38" rx="8" className={i === 2 ? "mf-fill" : "mf-cell"} />
          <text x="31" y="24" textAnchor="middle" className={i === 2 ? "mf-mono mf-on-fill" : "mf-mono"}>{t}</text>
        </g>
      ))}
      <path d="M94 75 H110 M104 70 L110 75 L104 80 M176 75 H192 M186 70 L192 75 L186 80" className="mf-line" />
    </>
  )
}

/** A password field of dots, stored as a hash. */
function Passwords() {
  return (
    <>
      <rect x="34" y="32" width="212" height="40" rx="8" className="mf-cell" />
      {Array.from({ length: 8 }, (_, i) => <circle key={i} cx={58 + i * 22} cy="52" r="5" className="mf-fill" />)}
      <path d="M140 78 V96 M134 90 L140 96 L146 90" className="mf-line" />
      <text x="140" y="124" textAnchor="middle" className="mf-mono">$scrypt$9f3a…</text>
    </>
  )
}

/** A cookie carried on every request. */
function Sessions() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <path d={`M40 ${40 + i * 34} H210`} className="mf-line" />
          <circle cx={64 + i * 50} cy={40 + i * 34} r="11" className="mf-fill mf-pulse" style={{ animationDelay: `${i * 0.3}s` }} />
        </g>
      ))}
      <rect x="216" y="24" width="40" height="100" rx="8" className="mf-cell" />
    </>
  )
}

/** A password and a six-digit code together. */
function MultiFactor() {
  return (
    <>
      <rect x="30" y="50" width="96" height="50" rx="10" className="mf-cell" />
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={52 + i * 17} cy="75" r="5" className="mf-fill" />)}
      <text x="140" y="82" textAnchor="middle" className="mf-mono">+</text>
      <rect x="154" y="30" width="96" height="90" rx="12" className="mf-cell" />
      <text x="202" y="82" textAnchor="middle" className="mf-mono">287 082</text>
    </>
  )
}

/** A token stamped onto each request. */
function Tokens() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${36 + i * 72} ${40 + (i % 2) * 22})`}>
          <rect width="60" height="40" rx="7" className="mf-cell" />
          <rect x="8" y="12" width="24" height="16" rx="4" className="mf-fill" />
        </g>
      ))}
    </>
  )
}

/** You, an app and a provider: a ticket passed between them. */
function Delegated() {
  return (
    <>
      <circle cx="54" cy="75" r="24" className="mf-cell" />
      <rect x="116" y="51" width="48" height="48" rx="8" className="mf-cell" />
      <circle cx="226" cy="75" r="24" className="mf-fill" />
      <path d="M80 75 H110 M104 70 L110 75 L104 80 M170 75 H200 M194 70 L200 75 L194 80" className="mf-line" />
    </>
  )
}

/** Pieces joined into one working system. */
function EndToEnd() {
  return (
    <>
      {[0, 1, 2, 3].map((i) => <rect key={i} x={26 + i * 60} y="56" width="48" height="38" rx="8" className={i === 3 ? "mf-fill" : "mf-cell"} />)}
      <path d="M74 75 H86 M134 75 H146 M194 75 H206" className="mf-line" />
    </>
  )
}

/** An envelope whose letter is a link, beside a fingerprint-style key. */
function Passwordless() {
  return (
    <>
      <rect x="30" y="44" width="110" height="66" rx="8" className="mf-cell" />
      <path d="M30 50 L85 84 L140 50" className="mf-line" />
      <circle cx="200" cy="77" r="32" className="mf-soft" />
      <path d="M186 77 a14 14 0 0 1 28 0 M193 77 a7 7 0 0 1 14 0 M200 77 V96" className="mf-stroke" />
    </>
  )
}

/** One sign-in hub fanning out to several apps. */
function Sso() {
  return (
    <>
      <rect x="28" y="55" width="70" height="40" rx="8" className="mf-fill" />
      {[0, 1, 2].map((i) => <rect key={i} x="186" y={26 + i * 36} width="66" height="26" rx="6" className="mf-cell" />)}
      <path d="M98 75 L186 39 M98 75 H186 M98 75 L186 111" className="mf-line" />
    </>
  )
}

/** A locked film on a screen, with its key held apart. */
function DrmBasics() {
  return (
    <>
      <rect x="24" y="34" width="150" height="90" rx="8" className="mf-cell" />
      <path d="M86 62 L118 79 L86 96 Z" className="mf-fill" />
      <Lock x={196} y={52} scale={0.9} />
    </>
  )
}

/** A device with a chip-like inner box holding the key. */
function DeviceTrust() {
  return (
    <>
      <rect x="60" y="24" width="160" height="104" rx="12" className="mf-cell" />
      <rect x="104" y="50" width="72" height="52" rx="6" className="mf-soft" />
      <circle cx="140" cy="76" r="10" className="mf-fill" />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${112 + i * 18} 102 V114 M${112 + i * 18} 50 V38`} className="mf-line" />)}
    </>
  )
}

/** Frames of a film, one carrying a faint mark. */
function BeyondEncryption() {
  return (
    <>
      {[0, 1, 2].map((i) => <rect key={i} x={24 + i * 82} y="44" width="70" height="62" rx="6" className={i === 1 ? "mf-soft" : "mf-cell"} />)}
      <circle cx="129" cy="75" r="9" className="mf-fill mf-pulse" />
    </>
  )
}

/** File, lock, key server and screen in a row. */
function DrmPipeline() {
  return (
    <>
      {[0, 1, 2, 3].map((i) => <rect key={i} x={16 + i * 66} y="54" width="50" height="44" rx="6" className={i === 1 ? "mf-fill" : "mf-cell"} />)}
      {[0, 1, 2].map((i) => <Arrow key={i} from={68 + i * 66} to={80 + i * 66} y={76} />)}
    </>
  )
}

export const SUBTOPIC_ART: Record<string, () => React.JSX.Element> = {
  foundations: Foundations,
  "auth-basics": AuthBasics,
  passwords: Passwords,
  sessions: Sessions,
  "multi-factor": MultiFactor,
  tokens: Tokens,
  delegated: Delegated,
  "end-to-end": EndToEnd,
  passwordless: Passwordless,
  sso: Sso,
  hidden: Hidden,
  symmetric: Symmetric,
  protocols: Protocols,
  attacks: Attacks,
  advanced: Advanced,
  "public-key": PublicKey,
  hashing: Hashing,
  "message-auth": MessageAuth,
  signatures: Signatures,
  keys: Keys,
  "post-quantum": PostQuantum,
  cenc: Cenc,
  "license-flow": LicenseFlow,
  "adaptive-streaming": AdaptiveStreaming,
  "drm-basics": DrmBasics,
  "device-trust": DeviceTrust,
  "beyond-encryption": BeyondEncryption,
  "drm-pipeline": DrmPipeline,
  tls: Tls,
  dns: Dns,
  "virtual-memory": VirtualMemory,
  "memory-bugs": MemoryBugs,
  modular: Modular,
  collisions: Collisions,
  sampling: Sampling,
  fourier: Fourier,
}
