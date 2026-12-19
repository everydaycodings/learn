// One drawing per lesson where a subtopic holds several, so sibling cards are told apart.
// Same 280×150 world and mf-* classes as motif.tsx. A subtopic's only lesson reuses the subtopic's drawing.

type CellProps = { x: number; y: number; w?: number; h?: number; text?: string; kind?: "cell" | "fill" | "soft" }
const Cell = ({ x, y, w = 30, h = 30, text, kind = "cell" }: CellProps) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx="6" className={`mf-${kind}`} />
    {text && <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" className={`mf-mono ${kind === "fill" ? "mf-on-fill" : ""}`}>{text}</text>}
  </g>
)
const Arrow = ({ d }: { d: string }) => <path d={d} className="mf-line" />
const right = (x1: number, x2: number, y: number) => `M${x1} ${y} H${x2} M${x2 - 6} ${y - 5} L${x2} ${y} L${x2 - 6} ${y + 5}`
const point = (cx: number, cy: number, r: number, turn: number) => {
  const a = turn * 2 * Math.PI - Math.PI / 2
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)].map((n) => Math.round(n * 100) / 100) as [number, number]
}

/** The 4×4 state before and after ShiftRows: each row has slid one further. */
function AesRounds() {
  const grid = (x: number, shift: boolean) =>
    Array.from({ length: 16 }, (_, i) => {
      const r = Math.floor(i / 4), c = i % 4
      const lit = shift ? (c + r) % 4 === 3 : c === 3
      return <rect key={i} x={x + c * 26} y={24 + r * 26} width="22" height="22" rx="5" className={lit ? "mf-fill" : "mf-cell"} />
    })
  return <>{grid(14, false)}<Arrow d={right(126, 152, 75)} />{grid(164, true)}</>
}

/** Three chained blocks: each output feeds the next input. */
function BlockModes() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <Cell x={20 + i * 92} y={20} w={56} h={28} text={`P${i + 1}`} />
          <Arrow d={`M${48 + i * 92} 48 V60 M${48 + i * 92} 80 V102`} />
          <circle cx={48 + i * 92} cy="70" r="10" className="mf-cell" />
          <path d={`M${43 + i * 92} 70 H${53 + i * 92} M${48 + i * 92} 65 V75`} className="mf-stroke" />
          {i < 2 && <Arrow d={`M${76 + i * 92} 116 H${94 + i * 92} V70 H${130 + i * 92}`} />}
          <Cell x={20 + i * 92} y={102} w={56} h={28} text={`C${i + 1}`} kind="fill" />
        </g>
      ))}
    </>
  )
}

/** The ChaCha 4×4 word state with one diagonal quarter-round lit. */
function ChaCha() {
  return (
    <>
      {Array.from({ length: 16 }, (_, i) => {
        const r = Math.floor(i / 4), c = i % 4
        return <rect key={i} x={56 + c * 44} y={17 + r * 30} width="38" height="24" rx="5" className={r === c ? "mf-fill" : r === 0 ? "mf-soft" : "mf-cell"} />
      })}
    </>
  )
}

/** Two small primes multiply into one modulus. */
function Rsa() {
  return (
    <>
      <Cell x={18} y={54} w={44} h={42} text="p=5" />
      <text x="76" y="80" textAnchor="middle" className="mf-mono">×</text>
      <Cell x={90} y={54} w={50} h={42} text="q=11" />
      <Arrow d={right(150, 180, 75)} />
      <Cell x={190} y={48} w={72} h={54} text="n=55" kind="fill" />
    </>
  )
}

/** Paint mixing: two private colours and one shared base meet in the same blend. */
function DiffieHellman() {
  return (
    <>
      <circle cx="104" cy="62" r="38" className="mf-cell" />
      <circle cx="176" cy="62" r="38" className="mf-cell" />
      <circle cx="140" cy="94" r="38" className="mf-soft" />
      <circle cx="140" cy="76" r="14" className="mf-fill" />
      <text x="84" y="56" textAnchor="middle" className="mf-mono">a</text>
      <text x="196" y="56" textAnchor="middle" className="mf-mono">b</text>
      <text x="140" y="118" textAnchor="middle" className="mf-mono">g</text>
    </>
  )
}

/** A box tree: moov holds the two protection boxes. */
function CencBoxes() {
  return (
    <>
      <Cell x={18} y={56} w={62} h={38} text="moov" />
      <Arrow d="M80 75 H108 M108 33 V117 M108 33 H132 M108 75 H132 M108 117 H132" />
      <Cell x={132} y={18} w={62} text="pssh" kind="fill" />
      <Cell x={132} y={60} w={62} text="tenc" kind="fill" />
      <Cell x={132} y={102} w={62} text="senc" kind="fill" />
      {[18, 60, 102].map((y, i) => <rect key={y} x="206" y={y + 10} width={[54, 40, 48][i]} height="10" rx="4" className="mf-soft" />)}
    </>
  )
}

/** Every block encrypted, against one block in ten. */
function CbcsVsCenc() {
  return (
    <>
      {[0, 1].map((row) => (
        <g key={row}>
          <text x="18" y={38 + row * 62} className="mf-mono">{row ? "cbcs" : "cenc"}</text>
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x={18 + i * 24.6} y={46 + row * 62} width="20" height="24" rx="4" className={!row || i === 0 ? "mf-fill" : "mf-cell"} />
          ))}
        </g>
      ))}
    </>
  )
}

/** Challenge up to the server, licence back down. */
function Widevine() {
  return (
    <>
      <rect x="18" y="38" width="76" height="74" rx="8" className="mf-cell" />
      <Cell x={30} y={64} w={52} h={36} text="CDM" kind="fill" />
      <Arrow d={right(104, 174, 60)} />
      <Arrow d="M174 92 H104 M110 87 L104 92 L110 97" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="186" y={38 + i * 26} width="76" height="22" rx="5" className={i === 1 ? "mf-soft" : "mf-cell"} />
          <circle cx="198" cy={49 + i * 26} r="3" className="mf-fill" />
        </g>
      ))}
    </>
  )
}

/** A browser window playing a video, with the key call underneath. */
function Eme() {
  return (
    <>
      <rect x="46" y="18" width="188" height="114" rx="9" className="mf-cell" />
      <path d="M46 40 H234" className="mf-line" />
      {[60, 72, 84].map((x) => <circle key={x} cx={x} cy="29" r="3" className="mf-fill" />)}
      <rect x="60" y="52" width="160" height="66" rx="5" className="mf-soft" />
      <path d="M130 69 L156 85 L130 101 Z" className="mf-fill" />
    </>
  )
}

/** A 12-hour face: 9 plus 5 lands on 2. */
function ClockMaths() {
  const cx = 140, cy = 75
  const [x1, y1] = point(cx, cy, 40, 9 / 12), [x2, y2] = point(cx, cy, 40, 2 / 12)
  return (
    <>
      <circle cx={cx} cy={cy} r="60" className="mf-cell" />
      {Array.from({ length: 12 }, (_, i) => {
        const [x, y] = point(cx, cy, 50, i / 12)
        return <circle key={i} cx={x} cy={y} r={i === 9 || i === 2 ? 6 : 2.5} className={i === 9 || i === 2 ? "mf-fill" : "mf-soft"} />
      })}
      <path d={`M${x1} ${y1} A40 40 0 0 1 ${x2} ${y2}`} className="mf-stroke" />
      <text x={cx} y={cy + 16} textAnchor="middle" className="mf-mono">9+5=2</text>
    </>
  )
}

/** Euclid's algorithm as a rectangle cut into ever smaller squares (21 × 13). */
function ModularInverse() {
  const u = 9, x0 = 45, y0 = 16
  const squares = [[0, 0, 13], [13, 0, 8], [16, 8, 5], [13, 8, 3], [13, 11, 2], [15, 11, 1], [15, 12, 1]]
  const kinds = ["cell", "soft", "cell", "soft", "cell", "fill", "fill"]
  return (
    <>
      {squares.map(([x, y, s], i) => <rect key={i} x={x0 + x * u} y={y0 + y * u} width={s * u - 2} height={s * u - 2} rx={s > 2 ? 4 : 1.5} className={`mf-${kinds[i]}`} />)}
      {squares.slice(0, 3).map(([x, y, s], i) => <text key={i} x={x0 + (x + s / 2) * u} y={y0 + (y + s / 2) * u + 4} textAnchor="middle" className="mf-mono">{s}</text>)}
    </>
  )
}

export const LESSON_ART: Record<string, () => React.JSX.Element> = {
  "aes-rounds": AesRounds,
  "block-modes": BlockModes,
  chacha20: ChaCha,
  "rsa-by-hand": Rsa,
  "diffie-hellman": DiffieHellman,
  "cenc-boxes": CencBoxes,
  "cbcs-vs-cenc": CbcsVsCenc,
  "widevine-license": Widevine,
  "eme-api": Eme,
  "clock-maths": ClockMaths,
  "modular-inverse": ModularInverse,
}
