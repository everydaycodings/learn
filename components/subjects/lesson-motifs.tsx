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

/** The same password with two salts gives two unrelated hashes. */
function PasswordHashing() {
  return (
    <>
      {[26, 84].map((y, i) => (
        <g key={y}>
          <Cell x={14} y={y} w={74} h={38} text="••••••" />
          <Cell x={96} y={y} w={46} h={38} text={i ? "c4" : "7e"} kind="soft" />
          <Arrow d={right(150, 178, y + 19)} />
          <Cell x={188} y={y} w={76} h={38} text={i ? "e81d…" : "3fa0…"} kind="fill" />
        </g>
      ))}
    </>
  )
}

/** A line through two points of a curve, and its third meeting reflected. */
function EllipticCurves() {
  // y² = x³ − 3x + 3 drawn with x·38 + 130 and 75 − y·17.
  const f = (x: number) => Math.sqrt(Math.max(0, x ** 3 - 3 * x + 3))
  const sx = (x: number) => Math.round((130 + x * 38) * 100) / 100, sy = (y: number) => Math.round((75 - y * 17) * 100) / 100
  const left = -2.1038
  const xs = Array.from({ length: 41 }, (_, i) => left + (2.75 - left) * (i / 40) ** 1.6)
  const half = (s: number) => xs.map((x) => `${sx(x)} ${sy(s * f(x))}`)
  const [x1, x2] = [-1.8, 0.2]
  const m = (f(x2) - f(x1)) / (x2 - x1), x3 = m * m - x1 - x2, y3 = f(x1) + m * (x3 - x1)
  return (
    <>
      <path d={`M${[...half(1).reverse(), ...half(-1).slice(1)].join(" L")}`} className="mf-stroke" />
      <path d={`M${sx(-2.7)} ${sy(f(x1) + m * (-2.7 - x1))} L${sx(2.6)} ${sy(f(x1) + m * (2.6 - x1))}`} className="mf-line" />
      <path d={`M${sx(x3)} ${sy(y3)} V${sy(-y3)}`} className="mf-line" />
      {[[x1, f(x1)], [x2, f(x2)], [x3, y3]].map(([x, y]) => <circle key={x} cx={sx(x)} cy={sy(y)} r="5" className="mf-soft" />)}
      <circle cx={sx(x3)} cy={sy(-y3)} r="7" className="mf-fill" />
    </>
  )
}

/** Root, intermediate and site: each signs the next. */
function Certificates() {
  return (
    <>
      {["root", "CA", "site"].map((t, i) => (
        <g key={t}>
          <rect x={14 + i * 90} y={24 + i * 18} width="72" height="66" rx="7" className={i === 0 ? "mf-fill" : "mf-cell"} />
          <text x={50 + i * 90} y={48 + i * 18} textAnchor="middle" className={`mf-mono ${i === 0 ? "mf-on-fill" : ""}`}>{t}</text>
          {i > 0 && <rect x={26 + i * 90} y={58 + i * 18} width="48" height="7" rx="3" className="mf-soft" />}
          {i > 0 && <circle cx={74 + i * 90} cy={78 + i * 18} r="7" className="mf-fill" />}
          {i < 2 && <Arrow d={`M${86 + i * 90} ${66 + i * 18} H${102 + i * 90} M${96 + i * 90} ${61 + i * 18} L${102 + i * 90} ${66 + i * 18} L${96 + i * 90} ${71 + i * 18}`} />}
        </g>
      ))}
    </>
  )
}

/** One secret fans out into three named keys. */
function KeyDerivation() {
  return (
    <>
      <Cell x={16} y={54} w={72} h={42} text="secret" />
      <Arrow d="M96 75 H124 M124 33 V117 M124 33 H156 M124 75 H156 M124 117 H156" />
      {["encrypt", "sign", "next"].map((t, i) => <Cell key={t} x={164} y={17 + i * 42} w={92} h={32} text={t} kind="fill" />)}
    </>
  )
}

/** One word, three fates: encoded, hashed, encrypted. */
function EncodeHashEncrypt() {
  return (
    <>
      <Cell x={14} y={56} w={56} h={38} text="cat" />
      <Arrow d="M76 75 H100 M100 33 V117 M100 33 H124 M100 75 H124 M100 117 H124" />
      <Cell x={132} y={17} w={132} h={32} text="Y2F0" />
      <Cell x={132} y={59} w={132} h={32} text="77af778b…" kind="soft" />
      <Cell x={132} y={101} w={132} h={32} text="locked" kind="fill" />
    </>
  )
}

/** A message strip and a pad strip of the same length. */
function OneTimePad() {
  return (
    <>
      {[0, 1, 2].map((row) => Array.from({ length: 7 }, (_, i) => <Cell key={`${row}${i}`} x={24 + i * 34} y={14 + row * 45} w={28} h={28} kind={(["cell", "soft", "fill"] as const)[row]} />))}
      <text x="140" y="55" textAnchor="middle" className="mf-mono">⊕</text>
      <text x="140" y="100" textAnchor="middle" className="mf-mono">=</text>
    </>
  )
}

/** Same password, different pinch of salt, different hash. */
function Salting() {
  return (
    <>
      {[20, 60, 100].map((y, i) => (
        <g key={y}>
          <Cell x={16} y={y} w={70} text="hunter2" />
          {Array.from({ length: 5 }, (_, k) => <circle key={k} cx={102 + (k % 3) * 11} cy={y + 10 + Math.floor(k / 3) * 11} r="3" className={k % 3 === i ? "mf-fill" : "mf-soft"} />)}
          <Arrow d={right(140, 166, y + 15)} />
          <Cell x={176} y={y} w={88} text={["9c1e…", "04ba…", "d77f…"][i]} kind="fill" />
        </g>
      ))}
    </>
  )
}

/** A sponge: drops soak in on the left and are squeezed out on the right. */
function Sponge() {
  return (
    <>
      <rect x="94" y="32" width="92" height="86" rx="16" className="mf-cell" />
      {[[114, 54, 6], [140, 48, 4], [164, 60, 7], [122, 84, 8], [150, 90, 5], [168, 98, 4], [140, 70, 4]].map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} className="mf-soft" />)}
      {[0, 1, 2].map((i) => <Cell key={i} x={14} y={30 + i * 32} w={38} h={24} />)}
      <Arrow d={right(60, 86, 75)} />
      <Arrow d={right(194, 218, 75)} />
      <Cell x={226} y={54} w={40} h={42} kind="fill" />
    </>
  )
}

/** A hash tree with the path from one leaf to the root lit. */
function MerkleTree() {
  const x = (level: number, i: number) => 140 + (i - (2 ** level - 1) / 2) * [0, 116, 58, 30][level]
  return (
    <>
      {[1, 2, 3].map((l) => Array.from({ length: 2 ** l }, (_, i) => <path key={`${l}${i}`} d={`M${x(l, i)} ${22 + l * 35} L${x(l - 1, i >> 1)} ${22 + (l - 1) * 35}`} className="mf-line" />))}
      {[0, 1, 2, 3].map((l) => Array.from({ length: 2 ** l }, (_, i) => <rect key={`${l}${i}`} x={x(l, i) - 11} y={13 + l * 35} width="22" height="18" rx="4" className={i === 5 >> (3 - l) ? "mf-fill" : i === ((5 >> (3 - l)) ^ 1) ? "mf-soft" : "mf-cell"} />))}
    </>
  )
}

/** Locked data with a tag attached, and a header that stays readable. */
function Aead() {
  return (
    <>
      <Cell x={18} y={52} w={58} h={46} text="header" />
      <Cell x={82} y={52} w={114} h={46} text="9f c2 41 e8" kind="fill" />
      <Cell x={202} y={52} w={60} h={46} text="tag" kind="soft" />
      <Arrow d="M47 108 V122 H232 V108 M227 114 L232 108 L237 114" />
    </>
  )
}

/** A large locked file travelling with a small wrapped key. */
function Hybrid() {
  return (
    <>
      <rect x="24" y="22" width="232" height="106" rx="10" className="mf-cell" />
      <Cell x={38} y={54} w={58} h={42} text="key" kind="fill" />
      {[38, 56, 74, 92, 110].map((y, i) => <rect key={y} x="112" y={y - 2} width={[130, 118, 130, 104, 72][i]} height="10" rx="4" className="mf-soft" />)}
    </>
  )
}

/** A master key wrapping data keys, each wrapping its own data. */
function KeyManagement() {
  return (
    <>
      <Cell x={14} y={54} w={70} h={42} text="master" kind="fill" />
      {[17, 59, 101].map((y) => (
        <g key={y}>
          <path d={`M84 75 H98 V${y + 16} H110`} className="mf-line" />
          <Cell x={114} y={y} w={52} h={32} text="key" />
          <Arrow d={right(172, 192, y + 16)} />
          <Cell x={200} y={y} w={64} h={32} kind="soft" text="data" />
        </g>
      ))}
    </>
  )
}

/** The three dot-separated parts of a token. */
function Jwt() {
  return (
    <>
      {["header", "claims", "seal"].map((t, i) => <Cell key={t} x={14 + i * 88} y={54} w={76} h={42} text={t} kind={i === 2 ? "fill" : "cell"} />)}
      {[96, 184].map((x) => <circle key={x} cx={x} cy="92" r="3" className="mf-fill" />)}
    </>
  )
}

/** Two chains of keys, each step turning once. */
function Ratchet() {
  return (
    <>
      {[40, 102].map((y, row) => Array.from({ length: 4 }, (_, i) => (
        <g key={`${row}${i}`}>
          <circle cx={44 + i * 64} cy={y} r="15" className={i === 3 ? "mf-fill" : i % 2 === row ? "mf-soft" : "mf-cell"} />
          {i < 3 && <Arrow d={right(64 + i * 64, 88 + i * 64, y)} />}
        </g>
      )))}
    </>
  )
}

/** Two timing bars: the closer guess takes longer. */
function Timing() {
  return (
    <>
      {[["a???", 70], ["s???", 112], ["se??", 154]].map(([t, w], i) => (
        <g key={t}>
          <text x="20" y={44 + i * 36} className="mf-mono">{t}</text>
          <rect x="74" y={31 + i * 36} width={w} height="18" rx="5" className={i === 2 ? "mf-fill" : "mf-soft"} />
        </g>
      ))}
    </>
  )
}

/** A question and an answer, with the secret kept behind a wall. */
function ZeroKnowledge() {
  return (
    <>
      <Cell x={20} y={50} w={60} h={50} text="?" kind="fill" />
      <path d="M100 24 V126" className="mf-stroke" />
      <Arrow d={right(110, 180, 58)} />
      <Arrow d="M180 92 H110 M116 87 L110 92 L116 97" />
      <circle cx="222" cy="75" r="28" className="mf-cell" />
      <path d="M210 76 L219 85 L236 66" className="mf-stroke" />
    </>
  )
}

/** Two locked numbers added without opening either. */
function Homomorphic() {
  return (
    <>
      {["[2]", "[3]", "[5]"].map((t, i) => <Cell key={t} x={18 + i * 92} y={50} w={60} h={50} text={t} kind={i === 2 ? "fill" : "cell"} />)}
      <text x="94" y="80" textAnchor="middle" className="mf-mono">+</text>
      <text x="186" y="80" textAnchor="middle" className="mf-mono">=</text>
    </>
  )
}

/** Pairs of secrets: one of each pair is revealed, chosen by the message bits. */
function HashSignatures() {
  const bits = [1, 0, 1, 1, 0, 0, 1]
  return (
    <>
      {bits.map((b, i) => (
        <g key={i}>
          <Cell x={24 + i * 34} y={18} w={28} h={34} kind={b ? "cell" : "fill"} />
          <Cell x={24 + i * 34} y={58} w={28} h={34} kind={b ? "fill" : "cell"} />
          <text x={38 + i * 34} y="118" textAnchor="middle" className="mf-mono">{b}</text>
        </g>
      ))}
    </>
  )
}

/** A histogram under a magnifier: pairs of bars have become equal. */
function Steganalysis() {
  const bars = [30, 52, 64, 64, 78, 78, 50, 50, 34, 22]
  return (
    <>
      {bars.map((h, i) => <rect key={i} x={26 + i * 17} y={124 - h} width="13" height={h} rx="3" className={i > 1 && i < 8 ? "mf-fill" : "mf-soft"} />)}
      <circle cx="222" cy="58" r="26" className="mf-cell" />
      <path d="M241 77 L260 100" className="mf-stroke" />
      <text x="222" y="63" textAnchor="middle" className="mf-mono">?</text>
    </>
  )
}

/** The same mark repeated faintly across a picture. */
function Watermarks() {
  return (
    <>
      <rect x="62" y="20" width="156" height="110" rx="10" className="mf-cell" />
      <path d="M64 112 L112 66 L146 98 L172 76 L216 112" className="mf-line" />
      <circle cx="186" cy="48" r="10" className="mf-soft" />
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => <text key={`${r}${c}`} x={92 + c * 46} y={52 + r * 30} textAnchor="middle" className="mf-mono" opacity={r === c ? 1 : 0.4}>©</text>))}
    </>
  )
}

/** Three rotors turning a letter into another. */
function Enigma() {
  return (
    <>
      {[0, 1, 2].map((i) => <circle key={i} cx={90 + i * 50} cy={75} r={22} className="mf-cell" />)}
      <Arrow d={right(20, 62, 75)} />
      <Arrow d={right(218, 262, 75)} />
      <text x="40" y="62" textAnchor="middle" className="mf-mono">A</text>
      <text x="240" y="62" textAnchor="middle" className="mf-mono">Q</text>
    </>
  )
}

/** Client and server agreeing on keys, then a locked channel. */
function Tls13() {
  return (
    <>
      <Cell x={18} y={45} w={60} h={60} text="you" />
      <Cell x={202} y={45} w={60} h={60} text="site" kind="fill" />
      <Arrow d={right(86, 194, 62)} />
      <Arrow d="M194 88 H86 M92 83 L86 88 L92 93" />
      <rect x="128" y="110" width="24" height="18" rx="3" className="mf-soft" />
      <path d="M133 110 V104 A7 7 0 0 1 147 104 V110" className="mf-stroke" />
    </>
  )
}

/** Blocks linked by hashes. */
function Blockchain() {
  return (
    <>
      {[0, 1, 2].map((i) => <Cell key={i} x={14 + i * 92} y={50} w={68} h={50} text={`#${i + 1}`} kind={i === 2 ? "fill" : "cell"} />)}
      <Arrow d={right(84, 104, 75)} />
      <Arrow d={right(176, 196, 75)} />
    </>
  )
}

/** Photons sent through two kinds of filter. */
function Qkd() {
  return (
    <>
      {["|", "/", "—", "\\"].map((t, i) => <Cell key={i} x={20 + i * 64} y={30} w={44} h={40} text={t} />)}
      {["+", "×", "+", "×"].map((t, i) => <Cell key={i} x={20 + i * 64} y={90} w={44} h={40} text={t} kind="fill" />)}
    </>
  )
}

/** Who you are versus what you may do: one badge, two doors. */
function WhatIsAuthentication() {
  return (
    <>
      <rect x="30" y="44" width="70" height="62" rx="9" className="mf-fill" />
      <text x="65" y="80" textAnchor="middle" className="mf-mono mf-on-fill">alice</text>
      <path d="M108 75 H140 M134 70 L140 75 L134 80" className="mf-line" />
      <rect x="150" y="26" width="46" height="98" rx="7" className="mf-cell" />
      <rect x="206" y="26" width="46" height="98" rx="7" className="mf-soft" />
      <text x="173" y="80" textAnchor="middle" className="mf-mono">in</text>
      <text x="229" y="80" textAnchor="middle" className="mf-mono">no</text>
    </>
  )
}

/** Many guesses against one login, slowed down. */
function PasswordLogin() {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={28 + i * 26} y={40 + (i % 2) * 14} width="20" height="54" rx="5" className={i === 4 ? "mf-fill" : "mf-soft"} />)}
      <path d="M168 75 H196 M190 70 L196 75 L190 80" className="mf-line" />
      <circle cx="226" cy="75" r="26" className="mf-cell" />
      <path d="M226 59 V75 L238 83" className="mf-stroke" />
    </>
  )
}

/** A session ID on the server, a cookie in the browser. */
function SessionsAndCookies() {
  return (
    <>
      <circle cx="74" cy="75" r="38" className="mf-cell" />
      {[[60, 62], [88, 68], [70, 92]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" className="mf-fill" />)}
      <path d="M120 75 H156 M150 70 L156 75 L150 80" className="mf-line" />
      <rect x="166" y="40" width="90" height="70" rx="8" className="mf-cell" />
      <text x="211" y="80" textAnchor="middle" className="mf-mono">sid=7Kq…</text>
    </>
  )
}

/** A code that changes every thirty seconds. */
function Totp() {
  return (
    <>
      <circle cx="70" cy="75" r="40" className="mf-cell" />
      <path d="M70 75 L70 43" className="mf-stroke" />
      <path d="M70 35 A40 40 0 0 1 108 63" className="mf-line mf-pulse" />
      <rect x="128" y="52" width="128" height="46" rx="10" className="mf-fill" />
      <text x="192" y="81" textAnchor="middle" className="mf-mono mf-on-fill">287 082</text>
    </>
  )
}

/** A hash cut to five characters and sent for its range. */
function BreachedPasswords() {
  return (
    <>
      <text x="40" y="58" className="mf-mono">5baa6</text>
      <text x="104" y="58" className="mf-mono" opacity="0.4">1e4c9b93f3f0…</text>
      <path d="M60 68 V96 M54 90 L60 96 L66 90" className="mf-line" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={36 + i * 52} y="104" width="44" height="22" rx="5" className={i === 2 ? "mf-fill" : "mf-soft"} />)}
    </>
  )
}

/** A hidden form on another site that sends a request with your cookie. */
function Csrf() {
  return (
    <>
      <rect x="28" y="36" width="96" height="78" rx="9" className="mf-cell" />
      <rect x="44" y="84" width="64" height="18" rx="5" className="mf-fill" />
      <path d="M132 75 H186 M180 70 L186 75 L180 80" className="mf-line" />
      <rect x="196" y="36" width="56" height="78" rx="9" className="mf-soft" />
      <text x="224" y="80" textAnchor="middle" className="mf-mono">?</text>
    </>
  )
}

/** A selector and a validator, the second replaced on each use. */
function RememberMe() {
  return (
    <>
      <rect x="34" y="56" width="90" height="38" rx="8" className="mf-cell" />
      <text x="79" y="80" textAnchor="middle" className="mf-mono">sel</text>
      <rect x="136" y="56" width="110" height="38" rx="8" className="mf-fill mf-pulse" />
      <text x="191" y="80" textAnchor="middle" className="mf-mono mf-on-fill">validator</text>
    </>
  )
}

/** A stream of approve prompts on a phone. */
function SmsAndPush() {
  return (
    <>
      <rect x="104" y="18" width="72" height="116" rx="12" className="mf-cell" />
      {[0, 1, 2].map((i) => <rect key={i} x="114" y={34 + i * 30} width="52" height="22" rx="5" className={i === 0 ? "mf-fill" : "mf-soft"} />)}
    </>
  )
}

/** A short access token and a long refresh token. */
function BearerTokens() {
  return (
    <>
      <rect x="34" y="44" width="70" height="26" rx="6" className="mf-fill" />
      <rect x="34" y="84" width="210" height="26" rx="6" className="mf-cell" />
      <path d="M114 57 H150" className="mf-line" />
    </>
  )
}

/** A key with a readable prefix and a secret tail. */
function ApiKeys() {
  return (
    <>
      <rect x="30" y="56" width="220" height="38" rx="8" className="mf-cell" />
      <text x="44" y="80" className="mf-mono">sk_live_</text>
      {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={150 + i * 16} cy="75" r="5" className="mf-fill" />)}
    </>
  )
}

/** A redirect out and back with a code. */
function Oauth2() {
  return (
    <>
      <rect x="30" y="50" width="64" height="50" rx="8" className="mf-cell" />
      <rect x="186" y="50" width="64" height="50" rx="8" className="mf-cell" />
      <path d="M98 64 Q140 30 182 64 M176 58 L182 64 L174 66" className="mf-line" />
      <path d="M182 88 Q140 122 98 88 M106 84 L98 88 L104 94" className="mf-line" />
      <text x="140" y="118" textAnchor="middle" className="mf-mono">code</text>
    </>
  )
}

/** An ID token with its three parts. */
function OpenidConnect() {
  return (
    <>
      {[0, 1, 2].map((i) => <rect key={i} x={30 + i * 76} y="56" width="68" height="38" rx="7" className={i === 1 ? "mf-fill" : "mf-cell"} />)}
      <text x="140" y="80" textAnchor="middle" className="mf-mono mf-on-fill">sub</text>
    </>
  )
}

/** Tables for users, sessions and factors, linked. */
function AuthDesign() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${28 + i * 84} ${36 + (i % 2) * 30})`}>
          <rect width="64" height="56" rx="7" className="mf-cell" />
          <rect width="64" height="14" rx="5" className={i === 0 ? "mf-fill" : "mf-soft"} />
        </g>
      ))}
      <path d="M92 64 H112 M176 82 H196" className="mf-line" />
    </>
  )
}

/** A server answering with a session cookie. */
function AuthBuild() {
  return (
    <>
      <rect x="40" y="30" width="86" height="90" rx="9" className="mf-cell" />
      {[0, 1, 2].map((i) => <rect key={i} x="52" y={44 + i * 22} width="62" height="12" rx="4" className="mf-soft" />)}
      <path d="M134 75 H170 M164 70 L170 75 L164 80" className="mf-line" />
      <rect x="178" y="56" width="72" height="38" rx="8" className="mf-fill" />
    </>
  )
}

/** A checklist, every item ticked. */
function AuthProduction() {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x="64" y={26 + i * 26} width="18" height="18" rx="4" className="mf-fill" />
          <rect x="94" y={30 + i * 26} width={120 - i * 14} height="10" rx="4" className="mf-soft" />
        </g>
      ))}
    </>
  )
}

/** A 401 challenge answered by an Authorization line. */
function HttpAuth() {
  return (
    <>
      <rect x="30" y="34" width="220" height="32" rx="6" className="mf-cell" />
      <text x="44" y="55" className="mf-mono">401 WWW-Authenticate</text>
      <rect x="30" y="84" width="220" height="32" rx="6" className="mf-soft" />
      <text x="44" y="105" className="mf-mono">Authorization: Basic</text>
    </>
  )
}

/** An email holding a one-time link. */
function MagicLinks() {
  return (
    <>
      <rect x="40" y="36" width="200" height="80" rx="8" className="mf-cell" />
      <path d="M40 42 L140 88 L240 42" className="mf-line" />
      <rect x="92" y="94" width="96" height="16" rx="5" className="mf-fill mf-pulse" />
    </>
  )
}

/** A challenge going to a device and a signature coming back. */
function PasskeysInPractice() {
  return (
    <>
      <rect x="30" y="46" width="78" height="58" rx="8" className="mf-cell" />
      <rect x="196" y="36" width="54" height="78" rx="10" className="mf-cell" />
      <circle cx="223" cy="75" r="11" className="mf-fill" />
      <path d="M112 62 H190 M184 56 L190 62 L184 68" className="mf-line" />
      <path d="M190 90 H112 M118 84 L112 90 L118 96" className="mf-line" />
    </>
  )
}

/** A signed assertion passed from one box to another. */
function Saml() {
  return (
    <>
      <rect x="28" y="50" width="60" height="50" rx="8" className="mf-cell" />
      <rect x="192" y="50" width="60" height="50" rx="8" className="mf-cell" />
      <rect x="110" y="40" width="60" height="70" rx="6" className="mf-soft" />
      <text x="140" y="70" textAnchor="middle" className="mf-mono">&lt;/&gt;</text>
      <circle cx="140" cy="92" r="8" className="mf-fill" />
    </>
  )
}

/** A locked film, a license carrying the key, and the screen that plays it. */
function WhatIsDrm() {
  return (
    <>
      <Cell x={18} y={50} w={70} h={50} text="film" kind="cell" />
      <Cell x={105} y={58} w={70} h={34} text="license" kind="fill" />
      <rect x="192" y="42" width="72" height="66" rx="8" className="mf-soft" />
      <path d="M218 62 L240 75 L218 88 Z" className="mf-fill" />
    </>
  )
}

/** Nested boxes: ftyp, moov, then moof and mdat pairs. */
function FragmentedMp4() {
  return (
    <>
      <Cell x={18} y={56} w={42} h={38} text="ftyp" kind="cell" />
      <Cell x={66} y={56} w={50} h={38} text="moov" kind="soft" />
      {[0, 1].map((i) => (
        <g key={i}>
          <Cell x={122 + i * 72} y={56} w={30} h={38} text="moof" kind="fill" />
          <rect x={154 + i * 72} y="56" width="36" height="38" rx="5" className="mf-cell" />
        </g>
      ))}
    </>
  )
}

/** A playlist with a few lines, one of them the key line. */
function Manifests() {
  return (
    <>
      <rect x="40" y="24" width="200" height="104" rx="8" className="mf-cell" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x="56" y={40 + i * 21} width={[150, 110, 168, 130][i]} height="10" rx="4" className={i === 1 ? "mf-fill" : "mf-soft"} />)}
    </>
  )
}

/** A token checked against rules before a key is handed out. */
function LicenseServers() {
  return (
    <>
      <Cell x={18} y={58} w={58} h={34} text="token" kind="soft" />
      <rect x="100" y="30" width="90" height="90" rx="8" className="mf-cell" />
      {[0, 1, 2].map((i) => <rect key={i} x="114" y={46 + i * 22} width="62" height="12" rx="4" className="mf-soft" />)}
      <Cell x={212} y={58} w={52} h={34} text="key" kind="fill" />
    </>
  )
}

/** A chip-like secure area inside a device, holding the key. */
function SecurityLevels() {
  return (
    <>
      <rect x="40" y="26" width="200" height="100" rx="10" className="mf-cell" />
      <rect x="150" y="44" width="72" height="64" rx="6" className="mf-soft" />
      <circle cx="186" cy="76" r="10" className="mf-fill" />
      {[0, 1, 2].map((i) => <rect key={i} x="58" y={46 + i * 22} width="72" height="12" rx="4" className="mf-soft" />)}
    </>
  )
}

/** Three systems feeding one shared file. */
function DrmSystems() {
  return (
    <>
      {[0, 1, 2].map((i) => <Cell key={i} x={18} y={22 + i * 38} w={70} h={28} kind="soft" />)}
      <Cell x={190} y={52} w={72} h={46} text="file" kind="fill" />
      {[0, 1, 2].map((i) => <Arrow key={i} d={`M88 ${36 + i * 38} L184 75`} />)}
    </>
  )
}

/** Film frames with a faint mark traced back to one account. */
function ForensicWatermarking() {
  return (
    <>
      {[0, 1, 2].map((i) => <rect key={i} x={18 + i * 62} y="40" width="54" height="44" rx="5" className="mf-cell" />)}
      {[0, 1, 2].map((i) => <circle key={i} cx={45 + i * 62} cy="62" r="5" className="mf-fill" />)}
      <Arrow d={right(200, 230, 62)} />
      <circle cx="248" cy="62" r="14" className="mf-soft" />
      <rect x="18" y="98" width="178" height="10" rx="4" className="mf-soft" />
    </>
  )
}

/** A screen with a camera pointed at it. */
function DrmLimits() {
  return (
    <>
      <rect x="22" y="34" width="130" height="84" rx="8" className="mf-cell" />
      <path d="M76 60 L102 76 L76 92 Z" className="mf-fill" />
      <rect x="196" y="58" width="58" height="38" rx="6" className="mf-soft" />
      <circle cx="210" cy="77" r="11" className="mf-cell" />
      <path d="M196 77 H158" className="mf-line" />
    </>
  )
}

/** A film going through lock, license and play. */
function ProtectAVideo() {
  return (
    <>
      <Cell x={14} y={52} w={60} h={46} text="film" kind="soft" />
      <Arrow d={right(76, 104, 75)} />
      <Cell x={108} y={52} w={60} h={46} kind="fill" />
      <Arrow d={right(170, 198, 75)} />
      <rect x="202" y="44" width="64" height="62" rx="8" className="mf-cell" />
      <path d="M226 62 L246 75 L226 88 Z" className="mf-fill" />
    </>
  )
}

export const LESSON_ART: Record<string, () => React.JSX.Element> = {
  "aes-rounds": AesRounds,
  "block-modes": BlockModes,
  chacha20: ChaCha,
  "password-hashing": PasswordHashing,
  "encode-hash-encrypt": EncodeHashEncrypt,
  "one-time-pad": OneTimePad,
  salting: Salting,
  "what-is-authentication": WhatIsAuthentication,
  "password-login": PasswordLogin,
  "sessions-and-cookies": SessionsAndCookies,
  totp: Totp,
  "breached-passwords": BreachedPasswords,
  csrf: Csrf,
  "remember-me": RememberMe,
  "sms-and-push": SmsAndPush,
  "bearer-tokens": BearerTokens,
  "http-auth": HttpAuth,
  "magic-links": MagicLinks,
  "passkeys-in-practice": PasskeysInPractice,
  saml: Saml,
  "api-keys": ApiKeys,
  oauth2: Oauth2,
  "openid-connect": OpenidConnect,
  "auth-design": AuthDesign,
  "auth-build": AuthBuild,
  "auth-production": AuthProduction,
  steganalysis: Steganalysis,
  watermarks: Watermarks,
  "sha3-sponge": Sponge,
  "merkle-trees": MerkleTree,
  "authenticated-encryption": Aead,
  "hybrid-encryption": Hybrid,
  "key-management": KeyManagement,
  "tokens-and-jwt": Jwt,
  "double-ratchet": Ratchet,
  "timing-attacks": Timing,
  "zero-knowledge": ZeroKnowledge,
  enigma: Enigma,
  tls13: Tls13,
  blockchain: Blockchain,
  "quantum-key-distribution": Qkd,
  "homomorphic-encryption": Homomorphic,
  "hash-signatures": HashSignatures,
  "elliptic-curves": EllipticCurves,
  certificates: Certificates,
  "key-derivation": KeyDerivation,
  "rsa-by-hand": Rsa,
  "diffie-hellman": DiffieHellman,
  "cenc-boxes": CencBoxes,
  "cbcs-vs-cenc": CbcsVsCenc,
  "widevine-license": Widevine,
  "eme-api": Eme,
  "what-is-drm": WhatIsDrm,
  "fragmented-mp4": FragmentedMp4,
  manifests: Manifests,
  "license-servers": LicenseServers,
  "security-levels": SecurityLevels,
  "drm-systems": DrmSystems,
  "forensic-watermarking": ForensicWatermarking,
  "drm-limits": DrmLimits,
  "protect-a-video": ProtectAVideo,
  "clock-maths": ClockMaths,
  "modular-inverse": ModularInverse,
}
