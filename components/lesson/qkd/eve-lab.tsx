"use client"
// Level 4 lab: how much of the traffic Eve touches against the error rate Alice and Bob see.
import { useId, useState } from "react"
import { LIMIT_PERMILLE, PHOTONS, SEED, percent, permille, run } from "@/lib/qkd"
import "./qkd.css"

export function EveLab() {
  const uid = useId()
  const [pct, setPct] = useState(100)
  const r = run(SEED, PHOTONS, pct)
  const pm = permille(r.errors, r.kept)
  const over = pm > LIMIT_PERMILLE
  const ideal = Math.floor((pct * 10) / 4)
  return (
    <section className="qkd-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Eve listens to some of the photons</p>
      <div className="u-field">
        <label htmlFor={`${uid}-r`}>Eve intercepts {pct} in every 100 photons</label>
        <input id={`${uid}-r`} className="u-range" type="range" min={0} max={100} step={10} value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-valuetext={`${pct} percent of photons`} />
      </div>
      <dl className="qkd-tally">
        <div><dt>Kept after sifting</dt><dd>{r.kept}</dd></div>
        <div><dt>Wrong among them</dt><dd>{r.errors}</dd></div>
        <div><dt>Error rate</dt><dd>{percent(pm)}</dd></div>
      </dl>
      <div>
        <div className="qkd-gauge" role="img" aria-label={`Error rate ${percent(pm)} against the limit of ${percent(LIMIT_PERMILLE)}`}>
          <i style={{ width: `${Math.min(100, Math.round(pm / 3))}%` }} />
          <b style={{ left: `${Math.round(LIMIT_PERMILLE / 3)}%` }} />
        </div>
        <p className="qkd-gauge-lab"><span>0%</span><span>dashed line: limit {percent(LIMIT_PERMILLE)}</span><span>30%</span></p>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {pct === 0 ? "Eve is silent: no errors, and Alice and Bob keep the key." : over ? `Error rate ${percent(pm)} is over the limit: Alice and Bob throw the key away.` : `Error rate ${percent(pm)} is under the limit: Alice and Bob keep a key that Eve partly knows. She intercepted ${r.eveSeen} of the ${r.kept} kept photons and used the right basis for ${r.eveRight}, so she knows those bits for certain.`}
      </p>
      <p className="u-cap">Theory says about {percent(ideal)} ({pct} ÷ 4). The run differs a little because 2000 photons is a finite sample.</p>
    </section>
  )
}
