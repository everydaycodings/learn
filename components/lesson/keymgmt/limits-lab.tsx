"use client"
// How many random 96-bit nonces can one main key hand out? The estimate is n(n-1)/2 over 2^96, about n squared over 2^97.
import { useId, useState } from "react"
import { GCM_LIMIT_LOG2, log2Repeat } from "@/lib/keymgmt"
import "./km.css"

const group = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")
const RATES = [10, 1000, 100000]
function span(s: number): string {
  if (s < 60) return `${s < 10 ? s.toFixed(1) : Math.round(s)} seconds`
  if (s < 3600) return `${Math.round(s / 60)} minutes`
  if (s < 86400) return `${(s / 3600).toFixed(1)} hours`
  if (s < 365.25 * 86400) return `${(s / 86400).toFixed(1)} days`
  return `${Math.round(s / (365.25 * 86400)).toLocaleString("en-US")} years`
}

export function LimitsLab() {
  const uid = useId()
  const [k, setK] = useState(32)
  const [rate, setRate] = useState(1000)
  const n = 2 ** k
  const e = -log2Repeat(k)
  const chance = e > 3 ? `1 in 2^${e}` : e > 0 ? `about 1 in ${2 ** e}` : "about 1: a repeat is certain"
  const ok = k <= GCM_LIMIT_LOG2
  return (
    <div className="km-lab u-panel" role="group" aria-label="Nonce limits for one main key">
      <div className="u-field">
        <label htmlFor={`${uid}-k`}>Wraps under one main key: 2^{k}</label>
        <input id={`${uid}-k`} className="u-range" type="range" min={0} max={48} value={k} onChange={(ev) => setK(+ev.target.value)} aria-valuetext={`2 to the power ${k}, ${group(n)} wraps`} />
      </div>
      <fieldset className="km-ctl">
        <legend>Wraps per second</legend>
        <div className="km-opts">
          {RATES.map((r) => <button key={r} type="button" className="u-btn-quiet" aria-pressed={rate === r} onClick={() => setRate(r)}>{group(r)}</button>)}
        </div>
      </fieldset>
      <div className="u-stats">
        <p><b>{group(n)}</b><span>wraps so far</span></p>
        <p><b>{chance}</b><span>estimated chance that two of them used the same random nonce</span></p>
        <p><b>{span(n / rate)}</b><span>to reach that many at {group(rate)} per second</span></p>
      </div>
      <p className="u-verdict" role="status">{ok ? "Within the limit: NIST allows at most 2^32 (4,294,967,296) random-nonce uses of one key." : "Over the limit of 2^32 random-nonce uses. Rotate the main key before this point."}</p>
    </div>
  )
}
