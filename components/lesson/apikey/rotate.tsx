"use client"
// Level 4 figure: rotate alice's key with or without an overlap and count the seconds her program fails. Verdicts come from lib/apikey.ts.
import { useId, useState } from "react"
import { accepted, type KeyLife } from "@/lib/apikey"
import "./ak.css"

const END = 320
const pct = (t: number) => `${Math.round((t / END) * 1000) / 10}%`

export function RotateLine() {
  const uid = useId()
  const [overlap, setOverlap] = useState(true)
  const [swap, setSwap] = useState(150)
  const [now, setNow] = useState(120)
  const keys: KeyLife[] = [{ id: "old", from: 0, until: overlap ? 200 : 100, revoked: false }, { id: "new", from: 100, until: null, revoked: false }]
  const held = (t: number) => (t < swap ? "old" : "new")
  let down = 0
  for (let t = 0; t < END; t++) if (!accepted(keys, t).includes(held(t))) down++
  const live = accepted(keys, now)
  const ok = live.includes(held(now))
  const oldEnd = keys[0].until as number
  return (
    <section className="ak-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Rotating a key with and without an overlap</p>
      <fieldset className="ak-opts">
        <legend>How is the old key retired?</legend>
        <label className="u-toggle"><input type="radio" name={`${uid}-m`} checked={overlap} onChange={() => setOverlap(true)} /> With a grace period: the old key works until second 200</label>
        <label className="u-toggle"><input type="radio" name={`${uid}-m`} checked={!overlap} onChange={() => setOverlap(false)} /> At once: the old key stops at second 100, when the new one is made</label>
      </fieldset>
      <div className="u-field">
        <label htmlFor={`${uid}-s`}>The program switches to the new key at second {swap}</label>
        <input id={`${uid}-s`} type="range" className="u-range" min={100} max={300} step={10} value={swap} onChange={(e) => setSwap(+e.target.value)} />
      </div>
      <div className="u-field">
        <label htmlFor={`${uid}-n`}>Look at second {now}</label>
        <input id={`${uid}-n`} type="range" className="u-range" min={0} max={END - 1} step={1} value={now} onChange={(e) => setNow(+e.target.value)} />
      </div>
      <ul className="ak-line" aria-label="When each key works">
        <li><span>Old key</span><span className="ak-bar"><span style={{ left: 0, width: pct(oldEnd) }} /><i style={{ left: pct(now) }} /></span></li>
        <li><span>New key</span><span className="ak-bar"><span style={{ left: pct(100), width: pct(END - 100) }} /><i style={{ left: pct(now) }} /></span></li>
        <li><span>Program holds</span><span className="ak-bar"><span style={{ left: 0, width: pct(swap) }} /><i style={{ left: pct(now) }} /></span></li>
      </ul>
      <p className="ak-note">Each bar runs from second 0 to second {END}. The thick line marks the second you are looking at. The bar for the program is the stretch where it holds the old key.</p>
      <p className="u-verdict" role="status">
        At second {now} the keys that work are: {live.length ? live.join(" and ") : "none"}. The program holds the {held(now)} key, so its request is {ok ? "accepted" : "refused"}.
        Over the whole {END} seconds the program fails for {down} {down === 1 ? "second" : "seconds"}.
      </p>
    </section>
  )
}
