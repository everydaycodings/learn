"use client"
// Level 1 figure: a flood of prompts, with number matching on or off. Every result comes from bomb() in lib/push.ts.
import { useState } from "react"
import { BOMB_MAX, bomb } from "@/lib/push"
import { Msg, Phone } from "./parts"
import "./pu.css"

export function FloodFigure() {
  const [matching, setMatching] = useState(false)
  const [tapOn, setTapOn] = useState(7)
  const run = bomb({ matching, limit: 0, tapOn, relay: false })
  return (
    <div className="pu-fig u-panel" style={{ padding: "1rem" }}>
      <p className="pu-lab">The attacker has alice&apos;s password and keeps pressing &quot;sign in&quot;. Alice is half asleep.</p>
      <div className="pu-ctl">
        <label className="u-toggle"><input type="checkbox" checked={matching} onChange={(e) => setMatching(e.target.checked)} /> Number matching is on</label>
        <div className="u-field">
          <label htmlFor="pu-tap">Alice taps approve on prompt {tapOn}</label>
          <input id="pu-tap" className="u-range" type="range" min={1} max={BOMB_MAX} value={tapOn} onChange={(e) => setTapOn(+e.target.value)} aria-valuetext={`prompt ${tapOn}`} />
        </div>
      </div>
      <div className="pu-two">
        <Phone title="Alice's phone">
          {run.lines.slice(-3).map((l, i, a) => <Msg key={i} now={i === a.length - 1} old={i < a.length - 1}>{l}</Msg>)}
        </Phone>
        <div className="pu-box">
          <h4>The attacker&apos;s screen</h4>
          <p className="u-verdict" role="status" aria-live="polite">
            {run.outcome === "in" ? `Signed in as alice after ${run.prompts} prompts (${run.seconds} seconds).` : `Still locked out after ${run.prompts} prompts.`}
          </p>
          <p className="pu-note">
            {matching
              ? "With number matching, tapping is not enough. The number is on the attacker's screen, and alice cannot see it."
              : "Without it, one tap on any prompt, even a mistaken one, is all the attacker needs."}
          </p>
        </div>
      </div>
    </div>
  )
}
