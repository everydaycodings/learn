"use client"
// Level 2 lab: how many settings the key has, from the rotors you may pick and the cables you plug.
import { useId, useState } from "react"
import { bits, keySpace } from "@/lib/enigma"
import "./enigma.css"

const YEAR = 31_557_600 // seconds
const fmt = (n: bigint) => n.toLocaleString("en-US")
/** A big count in words a phone can show: its digit count and its first digits as a power of ten. */
const sci = (n: bigint) => { const d = n.toString(); return d.length < 7 ? d : `${d[0]}.${d.slice(1, 3)} × 10${sup(d.length - 1)}` }
const rate = 1e9
const sup = (n: number) => String(n).replace(/\d/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c])

export function KeysLab() {
  const uid = useId()
  const [rotors, setRotors] = useState(5)
  const [cables, setCables] = useState(10)
  const k = keySpace(rotors, cables)
  const years = Number(k.total) / rate / YEAR
  return (
    <section className="en-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Size of the key</p>
      <div className="en-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-r`}>Rotors in the box (you use three): {rotors}</label>
          <input id={`${uid}-r`} className="u-range" type="range" min={3} max={5} value={rotors} onChange={(e) => setRotors(+e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-c`}>Cables on the plugboard: {cables}</label>
          <input id={`${uid}-c`} className="u-range" type="range" min={0} max={13} value={cables} onChange={(e) => setCables(+e.target.value)} />
        </div>
      </div>
      <div className="u-stats">
        <p><b className="num">{fmt(k.orders)}</b><span>ways to choose and order the rotors</span></p>
        <p><b className="num">{fmt(k.positions)}</b><span>starting windows (26 × 26 × 26)</span></p>
        <p><b className="num">{fmt(k.plugs)}</b><span>ways to plug {cables} cables</span></p>
      </div>
      <div role="status" className="en-res">
        <p className="u-verdict">Together: about {sci(k.total)} settings, which is {bits(k.total)} bits of key.</p>
        <p>Written out: <span className="mono en-wrap">{fmt(k.total)}</span>. A computer that tried a billion settings every second would need about {years < 1 ? "less than a year" : `${Math.round(years).toLocaleString("en-US")} years`} to try them all.</p>
      </div>
    </section>
  )
}
