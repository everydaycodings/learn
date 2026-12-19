"use client"
// "Try to break it": remove parts of AES and measure the avalanche effect (flip each of 128 plaintext bits, count output bits changed).
import { useId, useMemo, useState } from "react"
import { EXAMPLE, encryptVariant, parseBlock, type Variant } from "@/lib/aes"
import "./break-it.css"

const PT = parseBlock(EXAMPLE.plaintext)!
const KEY = parseBlock(EXAMPLE.key)!
const OTHER = KEY // second operand for the linearity check
const bitOf = (b: number[], n: number) => (b[n >> 3] >> (7 - (n & 7))) & 1
const flipBit = (b: number[], n: number) => b.map((v, i) => (i === n >> 3 ? v ^ (0x80 >> (n & 7)) : v))
const xor = (a: number[], b: number[]) => a.map((v, i) => v ^ b[i])
const same = (a: number[], b: number[]) => a.every((v, i) => v === b[i])

export function BreakIt() {
  const uid = useId()
  const [sub, setSub] = useState(true)
  const [shift, setShift] = useState(true)
  const [mix, setMix] = useState(true)
  const [rounds, setRounds] = useState(10)

  const r = useMemo(() => {
    const opts: Variant = { rounds, skipSubBytes: !sub, skipShiftRows: !shift, skipMixColumns: !mix }
    const E = (x: number[]) => encryptVariant(x, KEY, opts)
    const base = E(PT)
    const counts = Array.from({ length: 128 }, (_, n) => {
      const out = E(flipBit(PT, n))
      return Array.from({ length: 128 }, (_, k) => (bitOf(out, k) !== bitOf(base, k) ? 1 : 0))
    })
    const totals = counts.map((c) => c.reduce<number>((a, b) => a + b, 0))
    const avg = totals.reduce((a, b) => a + b, 0) / 128
    const bit0 = counts[0]
    const bytes0 = new Set(bit0.flatMap((v, k) => (v ? [k >> 3] : []))).size
    const linear = same(xor(E(xor(PT, OTHER)), E(new Array(16).fill(0))), xor(E(PT), E(OTHER)))
    return { avg, min: Math.min(...totals), max: Math.max(...totals), bit0, n0: totals[0], bytes0, linear }
  }, [sub, shift, mix, rounds])

  const verdict = (() => {
    if (r.avg >= 60 && r.min >= 40) return sub ? "Full avalanche: about half the output bits flip whichever input bit you change. This behaves like real AES." : "Bits flip like AES does, but see the line below: this cipher is secretly linear."
    if (!shift && mix) return `Bit 0 reaches only ${r.n0} output bits: without ShiftRows, columns never mix.`
    if (!mix) return `Bit 0 reaches only ${r.n0} output bits in ${r.bytes0} byte${r.bytes0 === 1 ? "" : "s"}: without MixColumns, a change never spreads past its own byte.`
    if (rounds < 4) return `After ${rounds} round${rounds === 1 ? "" : "s"}, bit 0 has reached ${r.n0} of 128 output bits. A few more rounds are needed to spread everywhere.`
    return `Bit 0 reaches ${r.n0} of 128 output bits; on average a flipped bit changes ${r.avg.toFixed(1)}, short of the ideal 64.`
  })()

  const toggles = [
    { id: "sub", label: "SubBytes", on: sub, set: setSub },
    { id: "shift", label: "ShiftRows", on: shift, set: setShift },
    { id: "mix", label: "MixColumns", on: mix, set: setMix },
  ]

  return (
    <section className="bk u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Try to break it</p>
      <fieldset className="bk-ctl">
        <legend className="sr-only">Parts of AES to keep</legend>
        {toggles.map((t) => (
          <label key={t.id} className="u-toggle">
            <input type="checkbox" checked={t.on} onChange={(e) => t.set(e.target.checked)} />
            {t.label}
          </label>
        ))}
        <div className="u-field bk-rounds">
          <label htmlFor={`${uid}-r`}>Rounds: {rounds}</label>
          <input id={`${uid}-r`} className="u-range" type="range" min={1} max={10} value={rounds} onChange={(e) => setRounds(+e.target.value)} aria-valuetext={`${rounds} round${rounds === 1 ? "" : "s"}`} />
        </div>
      </fieldset>

      <div className="u-stats" role="group" aria-label="Output bits changed when one plaintext bit is flipped, over all 128 bits">
        <p><b className="num">{r.avg.toFixed(1)}</b><span>average bits changed (ideal 64)</span></p>
        <p><b className="num">{r.min}</b><span>fewest</span></p>
        <p><b className="num">{r.max}</b><span>most</span></p>
      </div>

      <figure className="bk-field" aria-label={`Ciphertext bits that change when plaintext bit 0 is flipped: ${r.n0} of 128`}>
        <div className="bk-bits" aria-hidden>
          {Array.from({ length: 128 }, (_, n) => {
            const byte = n >> 3, bit = n & 7 // columns are bytes, rows are bits (top = most significant)
            return <i key={n} className={r.bit0[n] ? "is-on" : undefined} style={{ gridColumn: byte + 1, gridRow: bit + 1 }} />
          })}
        </div>
        <figcaption className="u-cap">Flip bit 0 of the plaintext: the {r.n0} lit cells are the ciphertext bits that change. Columns are bytes, rows are bits.</figcaption>
      </figure>

      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>
      <p className="u-cap bk-lin">
        {sub ? "With" : "Without"} SubBytes, <span className="mono">E(a ⊕ b) ⊕ E(0) {r.linear ? "=" : "≠"} E(a) ⊕ E(b)</span>. Is it linear: <b className={r.linear ? "is-yes" : undefined}>{r.linear ? "yes" : "no"}</b>
      </p>
    </section>
  )
}
