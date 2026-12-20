"use client"
// Level 2 figure: how many seeds an attacker has to try for a clock-based seed, and what that is in bits.
import { useState } from "react"
import { SECONDS_PER_DAY, TOKEN_SPACE, bitsNeeded, entropyBits } from "@/lib/random"
import "./rnd.css"

const WINDOWS = [
  { id: "min", label: "one minute", seconds: 60 },
  { id: "hour", label: "one hour", seconds: 3600 },
  { id: "day", label: "one day", seconds: SECONDS_PER_DAY },
  { id: "year", label: "one year", seconds: 365 * SECONDS_PER_DAY },
]
const fmt = (n: number) => n.toLocaleString("en-US")
const bits1 = (n: number) => entropyBits(n).toFixed(1)

export function SeedsFigure() {
  const [at, setAt] = useState(1)
  const w = WINDOWS[at]
  const perSecond = 1_000_000
  return (
    <section className="rnd-fig u-panel" aria-label="How many clock seeds are there">
      <fieldset className="rnd-ctl">
        <legend>You know the generator was seeded from the clock, in a window of</legend>
        {WINDOWS.map((x, i) => (
          <button key={x.id} type="button" className="u-btn-quiet" aria-pressed={i === at} onClick={() => setAt(i)}>{x.label}</button>
        ))}
      </fieldset>
      <div className="u-stats rnd-stats" role="status" aria-live="polite">
        <p><b>{fmt(w.seconds)}</b><span>seeds to try, one per second of the window</span></p>
        <p><b>{bits1(w.seconds)}</b><span>bits of entropy ({bitsNeeded(w.seconds)} bits to write one seed down)</span></p>
        <p><b>{w.seconds / perSecond < 1 ? `${(w.seconds / perSecond).toFixed(3)} s` : `${(w.seconds / perSecond).toFixed(1)} s`}</b><span>to try them all at one million seeds a second</span></p>
      </div>
      <p className="u-why">For comparison, a random six-digit code has {fmt(TOKEN_SPACE)} values, which is {bits1(TOKEN_SPACE)} bits. A clock seed taken from the last hour has fewer bits than that, and the attacker never has to guess a digit: they try the seconds.</p>
    </section>
  )
}
