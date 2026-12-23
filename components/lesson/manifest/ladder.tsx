"use client"
// Level 1 figure: move the line speed and see which of the four qualities the player would take, and how long one segment takes to arrive.
import { useId, useState } from "react"
import { BANDWIDTHS, LADDER, SEG_SECONDS, pick } from "@/lib/manifest"
import { mbit } from "./strip"
import "./mn.css"

const MARGIN = 0.8

export function LadderPick() {
  const uid = useId()
  const [tenths, setTenths] = useState(40) // line speed in tenths of a Mbit/s
  const speed = tenths * 100000
  const rung = pick(BANDWIDTHS, speed, 100, MARGIN, false)
  const r = LADDER[rung]
  const seconds = (r.bandwidth * SEG_SECONDS) / speed
  const fits = r.bandwidth <= speed * MARGIN
  return (
    <section className="mn-pick u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Pick a quality from the line speed</p>
      <div className="u-field">
        <label htmlFor={`${uid}-s`}>Line speed: {mbit(speed)} Mbit/s</label>
        <input id={`${uid}-s`} className="u-range" type="range" min={3} max={80} step={1} value={tenths} onChange={(e) => setTenths(+e.target.value)} aria-valuetext={`${mbit(speed)} megabits per second`} />
      </div>
      <ul className="mn-rungs">
        {LADDER.map((x, i) => (
          <li key={x.id} className={`mn-rung${i === rung ? " is-pick" : ""}${x.bandwidth > speed * MARGIN && i !== rung ? " is-over" : ""}`}>
            <span className="mn-name">{x.name}</span>
            <span className="mn-meter" aria-hidden><i style={{ width: `${Math.min(100, (x.bandwidth / speed) * 100)}%` }} /></span>
            <span className="mn-mark">{mbit(x.bandwidth)} Mbit/s{i === rung ? " : chosen" : ""}</span>
          </li>
        ))}
      </ul>
      <p className="u-verdict" role="status">
        {fits
          ? `The player keeps 20 percent in reserve, so it counts on ${mbit(speed * MARGIN)} Mbit/s. The best fit is ${r.name} at ${mbit(r.bandwidth)} Mbit/s. One 6 second segment is ${mbit(r.bandwidth * SEG_SECONDS)} megabits and takes ${seconds.toFixed(1)} seconds to arrive.`
          : `Even with 20 percent in reserve nothing fits under ${mbit(speed * MARGIN)} Mbit/s. The player takes the smallest, ${r.name} at ${mbit(r.bandwidth)} Mbit/s. A 6 second segment takes ${seconds.toFixed(1)} seconds to arrive, longer than it plays, so the picture will freeze.`}
      </p>
      <p className="u-cap">The bar in each row shows its rate compared with the line speed. A bar that fills the row is the whole line.</p>
    </section>
  )
}
