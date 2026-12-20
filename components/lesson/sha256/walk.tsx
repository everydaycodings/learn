"use client"
// The SHA-256 figure for the level-2 scrolly. `show` names one stage of hashing "abc", e.g. "round/0".
import { Scrolly } from "../scrolly"
import { H0, K, ch, maj, rotr, sigma0, sigma1 } from "@/lib/sha256"
import { ABC_TRACE, TWO_TRACE, VAR_NAMES, w8 } from "./data"
import { Bits, Bytes, Words, type ByteKind } from "./shared"

const B = ABC_TRACE.blocks[0]
const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19]

export function padKinds(len: number, total: number): ByteKind[] {
  return Array.from({ length: total }, (_, i) => (i < len ? "msg" : i === len ? "mark" : i >= total - 8 ? "len" : "zero"))
}

function Figure({ show }: { show: string }) {
  const [stage, arg] = show.split("/")
  const n = Number(arg)
  if (stage === "pad")
    return (
      <div className="sh-fig">
        <h4>Padded &quot;abc&quot;: 64 bytes</h4>
        <Bytes bytes={ABC_TRACE.padded} kinds={padKinds(3, 64)} label="The 64 padded bytes of abc" />
        <p className="sh-legend">Filled and blue: the message, 61 62 63. Thick outline: the 80 marker. Faint: zeros. Dashed: the length, 18 hex, which is 24 bits.</p>
      </div>
    )
  if (stage === "words")
    return (
      <div className="sh-fig">
        <h4>The block as 16 words</h4>
        <Words cols={4} label="The 16 words of the block" items={B.W.slice(0, 16).map((v, i) => ({ label: `W${i}`, value: v, hot: i === 0 || i === 15 }))} />
        <p className="sh-legend">Four bytes make a word. W0 is 61 62 63 80 and W15 is the length.</p>
      </div>
    )
  if (stage === "sigma") {
    const x = B.W[0]
    return (
      <div className="sh-fig">
        <h4>Small sigma 0 of W0</h4>
        <Bits value={x} label="x" />
        <Bits value={rotr(x, 7)} label="rotr 7" />
        <Bits value={rotr(x, 18)} label="rotr 18" />
        <Bits value={x >>> 3} label="shift 3" />
        <Bits value={sigma0(x)} label="XOR" />
        <p className="sh-legend">Bold digits are ones. Rotating moves bits round the corner. Shifting lets them fall off.</p>
      </div>
    )
  }
  if (stage === "schedule") {
    const t = n
    const parts = [
      { label: `W${t - 16}`, value: B.W[t - 16] },
      { label: `σ0(W${t - 15})`, value: sigma0(B.W[t - 15]) },
      { label: `W${t - 7}`, value: B.W[t - 7] },
      { label: `σ1(W${t - 2})`, value: sigma1(B.W[t - 2]) },
    ]
    return (
      <div className="sh-fig">
        <h4>Building W{t}</h4>
        <Words cols={2} label={`The four ingredients of W${t}`} items={parts} />
        <div className="sh-out"><span className="u-cap">Add them, keep 32 bits</span><Words cols={1} label={`W${t}`} items={[{ label: `W${t}`, value: B.W[t], hot: true }]} /></div>
        <p className="sh-legend">The first 16 words are the message. The other 48 are made this way, each from four earlier ones.</p>
      </div>
    )
  }
  if (stage === "chmaj") {
    const [a, b, c, , e, f, g] = H0
    return (
      <div className="sh-fig">
        <h4>Choose and majority, round 0</h4>
        <Bits value={e} label="e" />
        <Bits value={f} label="f" />
        <Bits value={g} label="g" />
        <Bits value={ch(e, f, g)} label="Ch" />
        <hr />
        <Bits value={a} label="a" />
        <Bits value={b} label="b" />
        <Bits value={c} label="c" />
        <Bits value={maj(a, b, c)} label="Maj" />
        <p className="sh-legend">Where a bit of e is 1, Ch copies f. Where it is 0, Ch copies g. Maj keeps whichever value at least two of a, b, c share.</p>
      </div>
    )
  }
  if (stage === "constants")
    return (
      <div className="sh-fig">
        <h4>Where the numbers come from</h4>
        <table className="sh-tbl">
          <thead><tr><th scope="col">Prime</th><th scope="col">Start value, from its square root</th><th scope="col">Constant, from its cube root</th></tr></thead>
          <tbody>{PRIMES.map((p, i) => <tr key={p}><td>{p}</td><td className="mono">{w8(H0[i])}</td><td className="mono">{w8(K[i])}</td></tr>)}</tbody>
        </table>
        <p className="sh-legend">Each is the first 32 bits after the decimal point of a root. The cipher has 64 constants, from the first 64 primes.</p>
      </div>
    )
  if (stage === "round") return <RoundFigure t={n} />
  if (stage === "addback") {
    const items = B.out.map((v, i) => ({ label: `H${i}`, value: v, hot: true }))
    const last = B.rounds[63].after
    return (
      <div className="sh-fig">
        <h4>Add back and read off</h4>
        <Words cols={2} label="Start values" items={H0.map((v, i) => ({ label: `start ${VAR_NAMES[i]}`, value: v }))} />
        <Words cols={2} label="After round 63" items={last.map((v, i) => ({ label: `${VAR_NAMES[i]}`, value: v }))} />
        <div className="sh-out"><span className="u-cap">start + variable, per word</span><Words cols={2} label="The digest words" items={items} /></div>
      </div>
    )
  }
  // blocks
  const [b1, b2] = TWO_TRACE.blocks
  return (
    <div className="sh-fig">
      <h4>Two blocks, chained</h4>
      <div className="sh-chain">
        <span>start</span><span aria-hidden>→</span><span className="is-blk">block 1</span><span aria-hidden>→</span>
        <span><span className="u-cap">after block 1</span><br /><span className="mono">{w8(b1.out[0])}…</span></span><span aria-hidden>→</span>
        <span className="is-blk">block 2</span><span aria-hidden>→</span>
        <span><span className="u-cap">digest</span><br /><span className="mono">{w8(b2.out[0])}…</span></span>
      </div>
      <p className="sh-legend">The 56-byte message from the standard needs two blocks, because the length does not fit after it in one. The result of block 1 is the starting value for block 2.</p>
    </div>
  )
}

/** Eight variables before and after a round, with the numbers that went into it. */
export function RoundFigure({ t, trace = B }: { t: number; trace?: typeof B }) {
  const r = trace.rounds[t]
  const hot = (i: number) => i === 0 || i === 4
  return (
    <div className="sh-fig">
      <h4>Round {t}</h4>
      <Words cols={4} label={`Variables before round ${t}`} items={r.before.map((v, i) => ({ label: VAR_NAMES[i], value: v }))} />
      <p className="sh-eq">
        <span>Round constant K{t} <b className="mono">{w8(r.k)}</b> and word W{t} <b className="mono">{w8(r.w)}</b></span>
        <span>T1 = h + Σ1(e) + Ch + K + W = <b className="mono">{w8(r.t1)}</b></span>
        <span>T2 = Σ0(a) + Maj = <b className="mono">{w8(r.t2)}</b></span>
      </p>
      <Words cols={4} label={`Variables after round ${t}`} items={r.after.map((v, i) => ({ label: VAR_NAMES[i], value: v, hot: hot(i) }))} />
      <p className="sh-legend">Only a and e are new. Every other variable moved one place along.</p>
    </div>
  )
}

export function ShaScrolly({ children }: { children: React.ReactNode }) {
  return <Scrolly Figure={Figure}>{children}</Scrolly>
}
