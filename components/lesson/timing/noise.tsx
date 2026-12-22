"use client"
// Averaging lab: two sliders, one formula. The numbers are made up, to show how the cost grows. Nothing is measured.
import { useId, useState } from "react"
import { samplesNeeded } from "@/lib/timing"
import "./timing.css"

export function NoiseLab() {
  const uid = useId()
  const [noise, setNoise] = useState(50)
  const [gap, setGap] = useState(2)
  const n = samplesNeeded(noise, gap)
  return (
    <section className="tm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>How noise changes the number of readings to average</p>
      <div className="tm-slide">
        <label className="u-field" htmlFor={`${uid}-n`}>Noise in one reading: <span className="num">{noise}</span></label>
        <input id={`${uid}-n`} className="u-range" type="range" min={10} max={1000} step={10} value={noise} onChange={(e) => setNoise(Number(e.target.value))} />
        <label className="u-field" htmlFor={`${uid}-g`}>Extra work from one more matching character: <span className="num">{gap}</span></label>
        <input id={`${uid}-g`} className="u-range" type="range" min={1} max={20} step={1} value={gap} onChange={(e) => setGap(Number(e.target.value))} />
      </div>
      <p className="tm-total" aria-live="polite">Readings to average: <strong className="num">{n.toLocaleString("en-US")}</strong></p>
      <p className="u-verdict">Ten times more noise means a hundred times more readings, not ten times. That is a bill, not a wall: more readings take longer, and a defender cannot count on the bill being too high.</p>
    </section>
  )
}
