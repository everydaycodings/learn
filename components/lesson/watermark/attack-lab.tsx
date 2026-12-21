"use client"
// Level 4 lab: pick an attack, see the damaged picture and what the detector says.
import { useId, useMemo, useState } from "react"
import { STRENGTH, W, H } from "@/lib/watermark"
import { LIMIT, f2, marked, runAttacks } from "./data"
import { GrayCanvas } from "./picture"
import "./wm.css"

const SCALE = 16
const pct = (v: number) => `${Math.max(0, Math.min(100, (v / SCALE) * 100))}%`

export function AttackLab() {
  const uid = useId()
  const [s, setS] = useState(STRENGTH)
  const [id, setId] = useState("noise32")
  const rows = useMemo(() => runAttacks(s), [s])
  const sel = rows.find((r) => r.id === id)!
  const m = marked(s)
  const found = sel.z > sel.limit
  const changed = sel.pic.w === W && sel.pic.h === H ? Math.round((sel.pic.px.reduce((a, v, i) => a + Math.abs(v - m[i]), 0) / m.length) * 10) / 10 : null
  return (
    <section className="wm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Attack the watermark</p>
      <div className="u-field">
        <label htmlFor={`${uid}-s`}>Strength of the mark: {s} grey steps</label>
        <input id={`${uid}-s`} className="u-range" type="range" min={1} max={12} step={1} value={s} onChange={(e) => setS(+e.target.value)} aria-valuetext={`Strength ${s}`} />
      </div>
      <ul className="wm-attacks" aria-label="Attacks. Each shows the detector's score afterwards.">
        {rows.map((r) => (
          <li key={r.id}>
            <button type="button" className="wm-attack" aria-pressed={id === r.id} onClick={() => setId(r.id)}>
              <span>{r.short}</span>
              <b>{f2(r.z)}</b>
              <span className="wm-bar" aria-hidden><i className={r.z > r.limit ? "is-found" : ""} style={{ width: pct(r.z) }} /><u style={{ left: pct(r.limit) }} /></span>
              <small>{r.z > r.limit ? "found" : "not found"}</small>
            </button>
          </li>
        ))}
      </ul>
      <div className="wm-two">
        <figure className="wm-fig">
          <GrayCanvas px={m} w={W} h={H} label={`The marked picture, strength ${s}`} />
          <figcaption><b>Marked</b>, as made</figcaption>
        </figure>
        <figure className="wm-fig">
          <GrayCanvas px={sel.pic.px} w={sel.pic.w} h={sel.pic.h} label={`After the attack: ${sel.label}`} />
          <figcaption><b>After:</b> {sel.label.toLowerCase()}{changed !== null ? `. On average each grey value is ${changed} away from the marked one.` : "."}</figcaption>
        </figure>
      </div>
      <p className="u-verdict" aria-live="polite">
        {sel.label}: score {f2(sel.z)}, limit {f2(sel.limit)}. {found ? "The mark is found." : "The mark is not found."}{sel.note ? ` (${sel.note}.)` : ""} {note(sel.id, found)}
      </p>
      <p className="wm-legend">The tick on each bar is the limit. Bars run from 0 to {SCALE}. Limit for the single detector: {f2(LIMIT)}.</p>
    </section>
  )
}

function note(id: string, found: boolean): string {
  switch (id) {
    case "none": return "This is the baseline."
    case "bright": return "Brightness cancels in the high-pass step, so the score does not move at all."
    case "cut-unknown": return "Cutting from the top left moved every pixel, so the pattern no longer lines up. The detector sees noise."
    case "cut-known": return "With the offset known, the pattern lines up again. The detector has to know the offset."
    case "cut-search": return "Trying every offset finds it, but 25 tries raise the chance of a false alarm 25 times, so the limit rises too."
    case "resize": return "Averaging 2 by 2 blocks adds four independent signs into one, which mostly cancels. A mark of single pixels does not survive a resize."
    case "blur": return "A blur is a low-pass filter, the opposite of the detector's first step. It removes exactly the fine grain the mark lives in."
    case "remove": return "Someone who knows the key can subtract the pattern and gets the original back, exactly."
    case "forge": return "Someone who knows the key can also add the mark to a picture it was never on. A detector cannot tell the two apart."
    default: return found ? "The mark outlives this attack at this strength." : "At this strength the attack wins. Raise the strength and watch the score come back, along with a picture that is easier to spot as altered."
  }
}
