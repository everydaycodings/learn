"use client"
// Level 2: a title's sales window and the day of the first public break. How many days did DRM cover?
import { useId, useState } from "react"
import { protectedDays } from "@/lib/drmlimit"
import "./drmlimit.css"

const WINDOW = 90 // made up: the days in which most of a title's sales happen

export function Window({ broken }: { broken: number }) {
  const held = protectedDays(0, broken, WINDOW)
  const cut = Math.min(broken, WINDOW)
  return (
    <div>
      <div className="dl-bar" style={{ "--dl-a": `${cut}fr`, "--dl-b": `${Math.max(WINDOW - cut, 0.0001)}fr` } as React.CSSProperties}>
        <span className="dl-held">{held > 0 ? held : ""}</span>
        <span className="dl-open">{WINDOW - held > 0 ? WINDOW - held : ""}</span>
      </div>
      <p className="u-cap">The bar is the sales window of {WINDOW} days (made up). The solid part ({held} days) passed before the first public break on day {broken}. The hatched part ({WINDOW - held} days) came after it.</p>
    </div>
  )
}

export function DelayLab() {
  const uid = useId()
  const [b, setB] = useState(20)
  const held = protectedDays(0, b, WINDOW)
  return (
    <section className="u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Move the day of the first public break</p>
      <div className="dl-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-b`}>The first public break comes on day {b}</label>
          <input id={`${uid}-b`} className="u-range" type="range" min={0} max={180} step={1} value={b} onChange={(e) => setB(Number(e.target.value))} />
        </div>
      </div>
      <Window broken={b} />
      <p className="u-verdict dl-res" role="status">{held} of the {WINDOW} days of the sales window passed before the break{b >= WINDOW ? ". The delay covered the whole window." : "."}</p>
    </section>
  )
}
