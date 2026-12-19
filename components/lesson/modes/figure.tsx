"use client"
// Pinned chaining diagrams for the modes lesson. Every hex string is computed by lib/modes from DEMO.
// Colours: blue = data, amber = key (or derived from it), red = ciphertext.
import type { ReactNode } from "react"
import { encrypt } from "@/lib/aes"
import { DEMO, blocks, cbc, counterBlock, ctr, ecb, gcm, xor } from "@/lib/modes"
import { Scrolly } from "../scrolly"
import "./modes.css"

type Tone = "d" | "k" | "l"
const hx = (b: number[]) => b.map((x) => x.toString(16).padStart(2, "0")).join("")
const short = (b: number[]) => `${hx(b.slice(0, 4))}…`
const text = (b: number[]) => `${String.fromCharCode(...b.slice(0, 7))}…`

const PT = [...DEMO.text].map((c) => c.charCodeAt(0))
const P = blocks(PT)
const E = blocks(ecb(PT, DEMO.key)), C = blocks(cbc(PT, DEMO.key, DEMO.iv)), T = blocks(ctr(PT, DEMO.key, DEMO.nonce))
const KS = P.map((p, i) => xor(p, T[i]))
const G = gcm(PT, DEMO.key, DEMO.nonce)
const H = ecb(Array<number>(16).fill(0), DEMO.key)
const EK1 = encrypt(counterBlock(DEMO.nonce, 1), DEMO.key)
const GHASH = xor(G.tag, EK1)
const CX = [50, 150, 250]

function Box({ cx, y, w = 76, h = 32, tone, cap, txt, hot }: { cx: number; y: number; w?: number; h?: number; tone: Tone; cap: string; txt: string; hot?: boolean }) {
  return (
    <g className={`md-b md-${tone}${hot ? " md-hot" : ""}`}>
      <rect x={cx - w / 2} y={y} width={w} height={h} rx={5} />
      <text className="md-cap" x={cx} y={y + 12} textAnchor="middle">{cap}</text>
      <text className="md-hex" x={cx} y={cap ? y + 25 : y + h / 2 + 4} textAnchor="middle">{txt}</text>
    </g>
  )
}
const Pill = ({ cx, cy, label = "AES", w = 36 }: { cx: number; cy: number; label?: string; w?: number }) => (
  <g className="md-pill">
    <rect x={cx - w / 2} y={cy - 9} width={w} height={18} rx={9} />
    <text x={cx} y={cy + 4} textAnchor="middle">{label}</text>
  </g>
)
const Xor = ({ cx, cy }: { cx: number; cy: number }) => (
  <g className="md-xor" aria-hidden>
    <circle cx={cx} cy={cy} r={9} />
    <path d={`M${cx - 5} ${cy}H${cx + 5}M${cx} ${cy - 5}V${cy + 5}`} />
  </g>
)
const Line = ({ d, tone = "ink", arrow = true }: { d: string; tone?: Tone | "ink"; arrow?: boolean }) => <path className={`md-line md-line-${tone}`} d={d} markerEnd={arrow ? "url(#md-arrow)" : undefined} />
const Label = ({ x, y, children, anchor = "middle" }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" }) => (
  <text className="md-note" x={x} y={y} textAnchor={anchor}>{children}</text>
)

function Svg({ w = 300, h, label, children }: { w?: number; h: number; label: string; children: ReactNode }) {
  return (
    <svg className="md-svg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>
      <defs>
        <marker id="md-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L8 4L0 8Z" className="md-head" />
        </marker>
      </defs>
      {children}
    </svg>
  )
}

function Ecb({ cycle }: { cycle: boolean }) {
  return (
    <Svg h={150} label={`ECB with three blocks. Plaintext blocks 1 and 2 are both ${text(P[0])}, and their ciphertext blocks are both ${short(E[0])}. Block 3 differs.`}>
      {CX.map((cx, i) => (
        <g key={i}>
          <Box cx={cx} y={0} tone="d" cap={`Plaintext ${i + 1}`} txt={text(P[i])} hot={i < 2 && cycle} />
          <Line d={`M${cx} 32V50`} />
          <Pill cx={cx} cy={59} />
          <Line d={`M${cx} 68V84`} />
          <Box cx={cx} y={86} tone="l" cap={`Ciphertext ${i + 1}`} txt={short(E[i])} hot={i < 2 && cycle} />
        </g>
      ))}
      <Label x={100} y={20}>=</Label>
      <Label x={100} y={106}>=</Label>
      <path className="md-brace" d="M50 126V132H150V126" />
      <Label x={100} y={146}>equal in, equal out</Label>
    </Svg>
  )
}

function Cbc() {
  return (
    <Svg h={156} label={`CBC with three blocks. Each plaintext block is XORed with the previous ciphertext block, the first with the IV, before AES. Blocks 1 and 2 are equal but ciphertext ${short(C[0])} and ${short(C[1])} differ.`}>
      <Label x={6} y={44} anchor="start">IV</Label>
      <Line d="M6 58H41" tone="d" />
      {CX.map((cx, i) => (
        <g key={i}>
          <Box cx={cx} y={0} tone="d" cap={`Plaintext ${i + 1}`} txt={text(P[i])} />
          <Line d={`M${cx} 32V49`} />
          <Xor cx={cx} cy={58} />
          <Line d={`M${cx} 67V82`} />
          <Pill cx={cx} cy={91} />
          <Line d={`M${cx} 100V116`} />
          <Box cx={cx} y={118} tone="l" cap={`Ciphertext ${i + 1}`} txt={short(C[i])} />
          {i < 2 && <Line d={`M${cx + 38} 134H${cx + 50}V58H${cx + 91}`} tone="l" />}
        </g>
      ))}
    </Svg>
  )
}

function CbcDecrypt() {
  return (
    <Svg h={156} label="CBC decryption. Each ciphertext block goes through AES in reverse, then is XORed with the previous ciphertext block, which you already have. Every block can be decrypted at the same time.">
      <Label x={6} y={44} anchor="start">IV</Label>
      <Line d="M6 90H41" tone="d" />
      {CX.map((cx, i) => (
        <g key={i}>
          <Box cx={cx} y={0} tone="l" cap={`Ciphertext ${i + 1}`} txt={short(C[i])} />
          <Line d={`M${cx} 32V47`} />
          <Pill cx={cx} cy={56} label="AES⁻¹" w={46} />
          <Line d={`M${cx} 65V81`} />
          <Xor cx={cx} cy={90} />
          <Line d={`M${cx} 99V116`} />
          <Box cx={cx} y={118} tone="d" cap={`Plaintext ${i + 1}`} txt={text(P[i])} />
          {i < 2 && <Line d={`M${cx + 38} 16H${cx + 50}V90H${cx + 91}`} tone="l" />}
        </g>
      ))}
    </Svg>
  )
}

function Ctr() {
  return (
    <Svg h={222} label={`CTR with three blocks. AES encrypts the counter, giving a keystream. The keystream is XORed with the plaintext. Equal plaintext blocks 1 and 2 give different ciphertext ${short(T[0])} and ${short(T[1])}.`}>
      {CX.map((cx, i) => (
        <g key={i}>
          <Box cx={cx} y={0} tone="d" cap={`Plaintext ${i + 1}`} txt={text(P[i])} />
          <Box cx={cx} y={44} tone="d" cap={`Counter ${i + 1}`} txt={`…${hx(counterBlock(DEMO.nonce, i + 1).slice(12))}`} />
          <Line d={`M${cx} 76V86`} />
          <Pill cx={cx} cy={95} />
          <Line d={`M${cx} 104V116`} />
          <Box cx={cx} y={118} tone="k" cap="Keystream" txt={short(KS[i])} />
          <Line d={`M${cx} 150V157`} />
          <Xor cx={cx} cy={166} />
          <Line d={`M${cx - 38} 16H${cx - 46}V166H${cx - 9}`} tone="d" />
          <Line d={`M${cx} 175V186`} />
          <Box cx={cx} y={186} tone="l" cap={`Ciphertext ${i + 1}`} txt={short(T[i])} />
        </g>
      ))}
    </Svg>
  )
}

const M1 = [..."PAY 100 TO ALICE"].map((c) => c.charCodeAt(0)), M2 = [..."PAY 900 TO MALLO"].map((c) => c.charCodeAt(0))
const R1 = ctr(M1, DEMO.key, DEMO.nonce), R2 = ctr(M2, DEMO.key, DEMO.nonce)
const KR = xor(M1, R1)
const spaced = (b: number[]) => b.map((x) => x.toString(16).padStart(2, "0")).join(" ")

function CtrReuse() {
  const c = [75, 225]
  const m = [M1, M2], r = [R1, R2]
  return (
    <Svg h={206} label={`CTR with the same key, nonce and counter used for two messages. Both get the keystream ${hx(KR.slice(0, 8))}…. XORing the two ciphertexts cancels it and leaves the XOR of the two plaintexts: ${spaced(xor(R1, R2).slice(0, 8))}.`}>
      <Box cx={150} y={0} w={260} tone="k" cap="Same key and nonce: same keystream" txt={`${hx(KR.slice(0, 8))}…`} />
      {c.map((cx, i) => (
        <g key={i}>
          <Box cx={cx} y={46} w={130} tone="d" cap={`Message ${i + 1}`} txt={String.fromCharCode(...m[i])} />
          <Line d={`M${cx} 78V91`} />
          <Xor cx={cx} cy={100} />
          <Line d={i ? "M280 16H295V100H234" : "M20 16H5V100H66"} tone="k" />
          <Line d={`M${cx} 109V120`} />
          <Box cx={cx} y={120} w={130} tone="l" cap={`Ciphertext ${i + 1}`} txt={`${hx(r[i].slice(0, 8))}…`} />
          <Line d={`M${cx} 152V166`} />
        </g>
      ))}
      <Box cx={150} y={168} w={260} tone="d" cap="Ciphertexts XORed = message 1 ⊕ message 2" txt={spaced(xor(R1, R2).slice(0, 8))} hot />
    </Svg>
  )
}

function Gcm() {
  const chips = [37, 112, 187, 262]
  return (
    <Svg h={178} label={`GCM. The ciphertext blocks and a length block feed GHASH, which uses H, the encryption of 16 zero bytes. The result ${short(GHASH)} is XORed with AES of counter 1, ${short(EK1)}, to give the 16-byte tag ${short(G.tag)}.`}>
      {chips.map((cx, i) => (
        <g key={i}>
          <Box cx={cx} y={0} w={60} h={26} tone={i < 3 ? "l" : "d"} cap="" txt={i < 3 ? `C${i + 1}` : "Lengths"} />
          <Line d={`M${cx} 26V40`} arrow={false} tone={i < 3 ? "l" : "d"} />
        </g>
      ))}
      <Line d="M37 40H262" arrow={false} />
      <Line d="M150 40V56" />
      <Box cx={150} y={58} w={210} tone="k" cap={`GHASH with H = AES(0) = ${short(H)}`} txt={short(GHASH)} />
      <Line d="M150 90V103" />
      <Xor cx={150} cy={112} />
      <Box cx={246} y={96} w={96} tone="k" cap="AES(counter 1)" txt={short(EK1)} />
      <Line d="M198 112H159" tone="k" />
      <Line d="M150 121V136" />
      <Box cx={150} y={138} w={160} tone="l" cap="Tag (16 bytes)" txt={short(G.tag)} />
    </Svg>
  )
}

const TITLE: Record<string, string> = {
  ecb: "ECB: every block on its own",
  cbc: "CBC: each block mixes in the one before",
  "cbc-decrypt": "CBC decryption: each ⊕ uses a block you already have",
  ctr: "CTR: encrypt a counter, XOR the result in",
  "ctr-reuse": "CTR with a repeated nonce",
  gcm: "GCM: CTR plus a tag",
}

export function ModesFigure({ show, cycle }: { show: string; cycle: boolean }) {
  const title = TITLE[show] ?? TITLE.ecb
  return (
    <figure className="scr-f md-fig" role="group" aria-label={title}>
      <figcaption>{title}</figcaption>
      {show === "cbc" ? <Cbc /> : show === "cbc-decrypt" ? <CbcDecrypt /> : show === "ctr" ? <Ctr /> : show === "ctr-reuse" ? <CtrReuse /> : show === "gcm" ? <Gcm /> : <Ecb cycle={cycle} />}
    </figure>
  )
}

export const ModesScrolly = ({ children }: { children: ReactNode }) => <Scrolly Figure={ModesFigure}>{children}</Scrolly>
