"use client"
// Level 1 lab: choose how strong the mark is and see the picture, the mark itself, and what a detector says.
import { useId, useState } from "react"
import { KEY } from "@/lib/watermark"
import { LIMIT, W, H, gray, marked, zOf } from "./data"
import { GrayCanvas, ScoreBar } from "./picture"
import "./wm.css"

export function SpreadLab() {
  const uid = useId()
  const [s, setS] = useState(4)
  const m = marked(s)
  const gain = Math.max(1, Math.floor(120 / Math.max(s, 1)))
  const right = zOf(m), wrong = zOf(m, KEY + 1), none = zOf(gray.px)
  const verdict = s === 0
    ? "Strength 0 adds nothing, so there is nothing to find."
    : right <= LIMIT
      ? `Strength ${s} is too faint: the detector cannot tell the mark from chance. Raise it.`
      : `Found with the right key (${right.toFixed(2)}). The wrong key (${wrong.toFixed(2)}) and the unmarked picture (${none.toFixed(2)}) stay low. Every grey value moved by ${s} out of 255 steps.`
  return (
    <section className="wm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Add a watermark and detect it</p>
      <div className="u-field">
        <label htmlFor={`${uid}-s`}>Strength of the mark: {s} grey steps</label>
        <input id={`${uid}-s`} className="u-range" type="range" min={0} max={12} step={1} value={s} onChange={(e) => setS(+e.target.value)} aria-valuetext={`Strength ${s}`} />
      </div>
      <div className="wm-three">
        <figure className="wm-fig">
          <GrayCanvas px={gray.px} w={W} h={H} label="The original picture" />
          <figcaption><b>Original</b></figcaption>
        </figure>
        <figure className="wm-fig">
          <GrayCanvas px={m} w={W} h={H} label={`The picture with a mark of strength ${s}`} />
          <figcaption><b>Marked</b>, strength {s}</figcaption>
        </figure>
        <figure className="wm-fig">
          <GrayCanvas px={m} base={gray.px} gain={gain} w={W} h={H} label={`The mark alone, made ${gain} times stronger`} />
          <figcaption><b>The mark alone</b>, made {gain} times stronger so you can see it</figcaption>
        </figure>
      </div>
      <div className="wm-scores">
        <ScoreBar label="Marked picture, right key" z={right} limit={LIMIT} />
        <ScoreBar label="Marked picture, wrong key" z={wrong} limit={LIMIT} />
        <ScoreBar label="Original picture, right key" z={none} limit={LIMIT} />
        <p className="wm-legend">The tick marks {LIMIT.toFixed(2)}. Level 2 shows where that number comes from.</p>
      </div>
      <p className="u-verdict" aria-live="polite">{verdict}</p>
    </section>
  )
}
