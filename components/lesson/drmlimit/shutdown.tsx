"use client"
// Level 1: move the day and watch which purchases still play.
import { useId, useState } from "react"
import { DAYS, PURCHASES, SHUTDOWN, plays } from "@/lib/drmlimit"
import { Grid, serverWord } from "./parts"
import "./drmlimit.css"

export function ShutdownLab() {
  const uid = useId()
  const [day, setDay] = useState(90)
  const n = PURCHASES.filter((p) => plays(p, day)).length
  return (
    <section className="u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Choose a day and see which of Alice&apos;s purchases still play</p>
      <div className="dl-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-d`}>Day {day} (the server closes on day {SHUTDOWN})</label>
          <input id={`${uid}-d`} className="u-range" type="range" min={90} max={135} step={1} value={day} onChange={(e) => setDay(Number(e.target.value))} />
        </div>
        <div className="dl-btns">
          {DAYS.map((d) => <button key={d} type="button" className="u-btn-quiet" onClick={() => setDay(d)} aria-pressed={day === d}>Day {d}</button>)}
        </div>
      </div>
      <Grid day={day} />
      <p className="u-verdict dl-res" role="status">On day {day} the license server is {serverWord(day)}, and {n} of {PURCHASES.length} purchases play.</p>
    </section>
  )
}
