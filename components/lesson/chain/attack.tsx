"use client"
// Lab for level 4: the chance that an attacker with a share of the hash power ever catches up from z blocks behind (Bitcoin paper, section 11).
import { useId, useState } from "react"
import { catchUp } from "@/lib/chain"
import "./chain.css"

const pct = (p: number) => (p >= 0.9995 ? "100%" : p >= 0.01 ? `${(p * 100).toFixed(1)}%` : p >= 0.0001 ? `${(p * 100).toFixed(3)}%` : `${(p * 100).toExponential(1).replace("e-", " × 10⁻")}%`)
const GRID = [1, 2, 3, 6, 10, 20]

export function AttackLab() {
  const uid = useId()
  const [share, setShare] = useState(30)
  const [z, setZ] = useState(6)
  const q = share / 100
  const p = catchUp(q, z)
  return (
    <section className="chain-lab u-panel" aria-label="How likely is a rewrite of recent blocks?">
      <div className="chain-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-q`}>Attacker&apos;s share of all the hash power: {share}%</label>
          <input id={`${uid}-q`} className="u-range" type="range" min={5} max={60} step={1} value={share} onChange={(e) => setShare(+e.target.value)} aria-valuetext={`${share} percent`} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-z`}>Blocks the payment is buried under: {z}</label>
          <input id={`${uid}-z`} className="u-range" type="range" min={0} max={20} step={1} value={z} onChange={(e) => setZ(+e.target.value)} aria-valuetext={`${z} blocks`} />
        </div>
      </div>
      <p className="u-verdict" role="status">
        {q >= 0.5
          ? `With ${share}% of the power the attacker catches up whatever the depth, so the chance is 100%.`
          : `With ${share}% of the power, the chance of ever catching up from ${z} block${z === 1 ? "" : "s"} behind is ${pct(p)}.`}
      </p>
      <div className="chain-scroll">
        <table className="chain-tbl">
          <caption>Chance of ever catching up, for this attacker share and other depths</caption>
          <thead><tr><th scope="col">Blocks behind</th>{GRID.map((g) => <th key={g} scope="col" className="num">{g}</th>)}</tr></thead>
          <tbody><tr><th scope="row">Chance</th>{GRID.map((g) => <td key={g} className="num">{pct(catchUp(q, g))}</td>)}</tr></tbody>
        </table>
      </div>
    </section>
  )
}
