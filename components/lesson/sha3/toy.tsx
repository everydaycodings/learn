"use client"
// The tiny sponge: 16 bits of state, 8 of rate (blue) and 8 of capacity (red, hidden). A toy for following by hand. Never secure.
import { useId, useMemo, useState } from "react"
import { CaretLeft, CaretRight } from "@phosphor-icons/react"
import { TOY_RC, TOY_SBOX, fromText, toHex, toyRound, toyTrace, toyXor, toySub, toyTurn } from "@/lib/sha3"
import "./sha3.css"

const h4 = (n: number) => n.toString(16).padStart(4, "0")
const h2 = (n: number) => n.toString(16).padStart(2, "0")

function Grid({ state, hide }: { state: number; hide?: boolean }) {
  return (
    <div className="s3-toy-grid" role="img" aria-label={`State ${h4(state)} as four rows of four bits. The top two rows are the rate, the bottom two the capacity.`}>
      {[0, 1, 2, 3].map((r) => (
        <div key={r} className={`s3-row ${r > 1 ? "is-cap" : ""}`}>
          <b>{r < 2 ? "rate" : "capacity"}</b>
          {[0, 1, 2, 3].map((c) => { const v = (state >> (15 - (4 * r + c))) & 1; return <span key={c} className={`s3-cell ${v ? "is-1" : ""}`}>{hide && r > 1 ? "?" : v}</span> })}
        </div>
      ))}
    </div>
  )
}

export function ToySponge() {
  const uid = useId()
  const [text, setText] = useState("abc")
  const [at, setAt] = useState(0)
  const [show, setShow] = useState(false)
  const bytes = useMemo(() => fromText(text).slice(0, 8), [text])
  const steps = useMemo(() => toyTrace(bytes), [bytes])
  const i = Math.min(at, steps.length - 1), s = steps[i]
  const prev = steps[Math.max(0, i - 1)]
  const rounds = useMemo(() => { const out: { from: number; xor: number; sub: number; turn: number }[] = []; let v = prev.state; for (let k = 0; k < 4; k++) { const x = toyXor(v, TOY_RC[k]), u = toySub(x), t = toyTurn(u); out.push({ from: v, xor: x, sub: u, turn: t }); v = toyRound(v, k) } return out }, [prev.state])
  const msgByte = s.kind === "soak" ? (s.state ^ prev.state) >> 8 : 0

  let words = ""
  if (s.kind === "start") words = "Nothing has been soaked up yet. All 16 bits are 0."
  else if (s.kind === "soak") words = `XOR the byte 0x${h2(msgByte)} into the top eight bits, the rate. The bottom eight bits, the capacity, are not touched.`
  else if (s.kind === "stir") words = "Stir the whole state four times (below). Now the byte that was soaked into the top has spread to the bottom too."
  else words = `Read the top eight bits: 0x${h2(s.out.at(-1)!)}. The bottom eight bits stay hidden. ${s.out.length < 3 ? "Stir, then read again." : "Three bytes read: that is the fingerprint."}`

  return (
    <figure className="s3-toy u-panel" aria-label="A tiny sponge you can step through">
      <div className="s3-toy-top">
        <div className="u-field">
          <label htmlFor={`${uid}-t`}>Message (up to 8 bytes)</label>
          <input id={`${uid}-t`} value={text} maxLength={8} autoComplete="off" spellCheck={false} onChange={(e) => { setText(e.target.value); setAt(0) }} />
        </div>
        <label className="u-toggle"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show the hidden part</label>
      </div>
      <div className="s3-toy-ctl">
        <button type="button" className="u-icon" onClick={() => setAt(Math.max(0, i - 1))} disabled={i === 0} aria-label="Previous step"><CaretLeft weight="bold" /></button>
        <input className="u-range" type="range" min={0} max={steps.length - 1} value={i} onChange={(e) => setAt(Number(e.target.value))} aria-label="Step" aria-valuetext={`Step ${i + 1} of ${steps.length}: ${s.label}`} />
        <button type="button" className="u-icon" onClick={() => setAt(Math.min(steps.length - 1, i + 1))} disabled={i === steps.length - 1} aria-label="Next step"><CaretRight weight="bold" /></button>
      </div>
      <div className="s3-toy-body">
        <Grid state={s.state} hide={s.kind === "squeeze" && !show} />
        <div className="s3-toy-text">
          <h4>Step {i + 1} of {steps.length}: {s.label}</h4>
          <p className="u-why" role="status">{words}</p>
          <p className="u-cap">State in hex: <span className="mono">{h4(s.state)}</span>. {s.out.length > 0 && <>Fingerprint so far: <span className="mono">{toHex(s.out)}</span></>}</p>
          {s.kind === "stir" && (
            <ul className="s3-stirs" aria-label="The four rounds of the stir">
              {rounds.map((r, k) => <li key={k}><span>round {k + 1}</span><span className="mono">{h4(r.from)} XOR {h4(TOY_RC[k])} = {h4(r.xor)}, table: {h4(r.sub)}, turn: {h4(r.turn)}</span></li>)}
            </ul>
          )}
        </div>
      </div>
      <details>
        <summary className="u-link">How one round of the stir works</summary>
        <div className="s3-toy-text">
          <p className="u-why">Each round has three moves. First XOR in a constant (the digits of pi: {TOY_RC.map(h4).join(", ")}). Second, swap every hex digit for the digit in this table, by looking it up. Third, <em>turn</em> the 4 × 4 grid of bits on its diagonal, so the bit in row r and column c goes to row c and column r. Do it four times. In the list above, each round starts from the result of the last one.</p>
          <div className="s3-table-wrap"><table className="s3-sbox"><tbody>
            <tr><th scope="row">digit</th>{TOY_SBOX.map((_, d) => <td key={d} className="mono">{d.toString(16)}</td>)}</tr>
            <tr><th scope="row">becomes</th>{TOY_SBOX.map((v, d) => <td key={d} className="mono">{v.toString(16)}</td>)}</tr>
          </tbody></table></div>
          <p className="u-cap">This toy is not secure. Its state has only 65,536 values, so a computer finds anything about it at once. It only shows the shape. The real SHA-3 state has 1,600 bits.</p>
        </div>
      </details>
    </figure>
  )
}
