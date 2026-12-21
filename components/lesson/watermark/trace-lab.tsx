"use client"
// Level 4 lab: eight recipients each have a different mark. Pick who leaks, how they hide it, and who gets accused.
import { useId, useMemo, useState } from "react"
import { MASTER, RECIPIENTS, W, H, addNoise, average, embed, interleave, recipientKey, trace } from "@/lib/watermark"
import { f2, gray } from "./data"
import { GrayCanvas, ScoreBar } from "./picture"
import "./wm.css"

const ids = Array.from({ length: RECIPIENTS }, (_, i) => i)
const names = (a: number[]) => (a.length ? a.join(", ") : "nobody")

export function TraceLab() {
  const uid = useId()
  const [who, setWho] = useState<number[]>([5])
  const [merge, setMerge] = useState<"average" | "pick">("average")
  const [s, setS] = useState(4)
  const [noise, setNoise] = useState(false)
  const copies = useMemo(() => ids.map((i) => embed(gray.px, recipientKey(MASTER, i), s)), [s])
  const t = useMemo(() => {
    const picks = who.map((i) => copies[i])
    let leak = picks.length === 1 ? picks[0] : merge === "average" ? average(picks) : interleave(picks)
    if (noise) leak = addNoise(leak, 8)
    return { leak, ...trace(leak, W, H, MASTER, RECIPIENTS) }
  }, [who, merge, copies, noise])
  const caught = who.filter((i) => t.accused.includes(i))
  const missed = who.filter((i) => !t.accused.includes(i))
  const innocent = t.accused.filter((i) => !who.includes(i))
  const toggle = (i: number) => setWho((w) => (w.includes(i) ? (w.length > 1 ? w.filter((x) => x !== i) : w) : [...w, i].sort((a, b) => a - b)))
  const verdict = who.length === 1
    ? (caught.length ? `Recipient ${who[0]} is accused: the score ${f2(t.z[who[0]])} is above the limit ${f2(t.limit)}.` : `Recipient ${who[0]} is not accused: the score ${f2(t.z[who[0]])} is below the limit ${f2(t.limit)}. The leak got away.`)
    : `Leakers: ${names(who)}. Accused: ${names(t.accused)}. ${caught.length ? `Caught: ${names(caught)}.` : "Caught: nobody."} ${missed.length ? `Got away: ${names(missed)}.` : ""} ${innocent.length ? `Wrongly accused: ${names(innocent)}.` : "Nobody innocent was accused."}`
  return (
    <section className="wm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Trace a leak to the recipients</p>
      <fieldset className="wm-ctl">
        <legend>Who leaks? Tick one recipient, or several to make them work together</legend>
        <div className="wm-pick">
          {ids.map((i) => <label key={i} className="u-toggle"><input type="checkbox" checked={who.includes(i)} onChange={() => toggle(i)} /> Recipient {i}</label>)}
        </div>
      </fieldset>
      <div className="wm-ctl is-two">
        <fieldset className="wm-ctl">
          <legend>How several leakers combine their copies</legend>
          <div className="wm-btns">
            <button type="button" className="u-btn-quiet" aria-pressed={merge === "average"} onClick={() => setMerge("average")}>Average the values</button>
            <button type="button" className="u-btn-quiet" aria-pressed={merge === "pick"} onClick={() => setMerge("pick")}>Pick each value from one copy</button>
          </div>
        </fieldset>
        <div className="u-field">
          <label htmlFor={`${uid}-s`}>Strength of every mark: {s} grey steps</label>
          <input id={`${uid}-s`} className="u-range" type="range" min={1} max={12} step={1} value={s} onChange={(e) => setS(+e.target.value)} aria-valuetext={`Strength ${s}`} />
        </div>
      </div>
      <label className="u-toggle"><input type="checkbox" checked={noise} onChange={(e) => setNoise(e.target.checked)} /> The leaker also adds noise of up to 8</label>
      <div className="wm-two">
        <figure className="wm-fig">
          <GrayCanvas px={t.leak} w={W} h={H} label="The leaked picture" />
          <figcaption><b>The leaked picture.</b> It is all the tracer has.</figcaption>
        </figure>
        <div className="wm-scores" role="group" aria-label="Score of every recipient's pattern in the leaked picture">
          {ids.map((i) => <ScoreBar key={i} label={`Recipient ${i}${who.includes(i) ? " (leaker)" : ""}`} z={t.z[i]} limit={t.limit} verdict={t.accused.includes(i) ? "accused" : "not accused"} />)}
        </div>
      </div>
      <p className="wm-legend">The tick is the limit for 8 recipients, {f2(t.limit)}: each try gets an eighth of the 1-in-a-million budget. Bars run from 0 to 16.</p>
      <p className="u-verdict" aria-live="polite">{verdict}</p>
    </section>
  )
}
