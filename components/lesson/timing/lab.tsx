"use client"
// Break-it lab: pick a compare, see the steps it takes for the five fixed guesses, and whether a watcher could tell the guesses apart.
import { useId, useState } from "react"
import { GUESSES, VARIANTS, distinctSteps, stepsFor, type Variant } from "@/lib/timing"
import "./timing.css"

export function VariantLab() {
  const uid = useId()
  const [v, setV] = useState<Variant>("early")
  const info = VARIANTS.find((x) => x.id === v)!
  const d = distinctSteps(v)
  const max = 4
  return (
    <section className="tm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Which compares let the work done depend on the secret</p>
      <fieldset className="tm-ctl">
        <legend>The compare</legend>
        {VARIANTS.map((x) => (
          <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={v === x.id} onClick={() => setV(x.id)}>{x.name}</button>
        ))}
      </fieldset>
      <p className="u-why">{info.blurb}</p>
      <ul className="tm-bars" aria-label="Steps for each guess">
        {GUESSES.map((g) => {
          const s = stepsFor(v, g)
          return (
            <li key={g}><span className="mono">{g}</span><span className="tm-bar" style={{ width: `${(s / max) * 100}%` }} /><span className="num">{s} {s === 1 ? "step" : "steps"}</span></li>
          )
        })}
      </ul>
      <p className="u-verdict" aria-live="polite">
        {d === 1
          ? "All five guesses cost the same work. The step count says nothing about the secret."
          : v === "noisy"
            ? `The random pause changes each reading, but the average work still takes ${d} different values across the guesses. Averaging many readings brings them back.`
            : `The work takes ${d} different values across the guesses, and each value tells how many leading characters were right.`}
      </p>
    </section>
  )
}
