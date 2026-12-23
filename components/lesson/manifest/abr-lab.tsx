"use client"
// Lab: choose a line-speed story, a safety margin and the buffer rule, and see what the player does and what it costs.
import { useId, useState } from "react"
import { TRACES, simulate } from "@/lib/manifest"
import { Strip, mbit } from "./strip"
import "./mn.css"

const m2 = (bps: number) => (bps / 1e6).toFixed(2)

export function AbrLab() {
  const uid = useId()
  const [trace, setTrace] = useState("drop")
  const [pct, setPct] = useState(100)
  const [rule, setRule] = useState(false)
  const t = TRACES.find((x) => x.id === trace)!
  const run = simulate(t.trace, pct / 100, rule)
  const careful = simulate(t.trace, 0.8, true)
  const verdict =
    run.stall === 0
      ? `No freeze. The average quality was ${m2(run.mean)} Mbit/s with ${run.switches} switches.`
      : `The picture froze for ${run.stall.toFixed(1)} seconds in total. Average quality ${m2(run.mean)} Mbit/s, ${run.switches} switches.`
  return (
    <section className="mn-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>A player choosing qualities while the line speed changes</p>
      <fieldset className="mn-opts">
        <legend>What the line does</legend>
        {TRACES.map((x) => (
          <label key={x.id} className="u-toggle"><input type="radio" name={`${uid}-t`} checked={trace === x.id} onChange={() => setTrace(x.id)} /> {x.name}: {x.trace.map((b) => mbit(b)).join(", ")} Mbit/s</label>
        ))}
      </fieldset>
      <div className="u-field">
        <label htmlFor={`${uid}-m`}>Safety margin: count on {pct} percent of the measured speed</label>
        <input id={`${uid}-m`} className="u-range" type="range" min={50} max={100} step={5} value={pct} onChange={(e) => setPct(+e.target.value)} aria-valuetext={`${pct} percent`} />
      </div>
      <label className="u-toggle"><input type="checkbox" checked={rule} onChange={(e) => setRule(e.target.checked)} /> Buffer rule: under 8 seconds of video buffered, take the smallest quality</label>
      <Strip run={run} trace={t.trace} />
      <p className="mn-stripcap"><span>Bar and name: quality chosen</span><span>Number: line speed in Mbit/s</span><span>Dashed box: playback froze</span></p>
      <div className="u-stats" role="group" aria-label="Result">
        <p><b>{run.stall.toFixed(1)} s</b><span>frozen</span></p>
        <p><b>{m2(run.mean)}</b><span>average Mbit/s</span></p>
        <p><b>{run.switches}</b><span>switches</span></p>
      </div>
      <p className="u-verdict" role="status">{verdict} For comparison, margin 80 percent with the buffer rule freezes {careful.stall.toFixed(1)} seconds at {m2(careful.mean)} Mbit/s on average.</p>
    </section>
  )
}
