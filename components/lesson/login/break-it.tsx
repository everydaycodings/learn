"use client"
// Level 4 lab: attack a naive login, then switch on one fix at a time and watch which attack stops working.
import { useId, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { NAIVE, attacks, type Attack, type Fixes } from "@/lib/login"
import "./login.css"

const FIXES: { id: keyof Fixes; label: string }[] = [
  { id: "same", label: "Same message for every failure" },
  { id: "dummy", label: "Hash a dummy for unknown names" },
  { id: "pad", label: "Top up old, cheap accounts to today's cost" },
  { id: "throttle", label: "Throttle after 5 failures, for any name" },
]
const TITLES = { message: "Attack 1: read the message", timing: "Attack 2: read the work", guess: "Attack 3: guess bob's password" }
const OPEN = { message: "the message names who exists", timing: "the work names who exists", guess: "the guesses get through" }

const learned = (a: Attack) => (a.closed ? "Nothing learned." : a.id === "guess" ? "bob's password is known." : `Learned that ${a.found.join(" and ")} ${a.found.length > 1 ? "exist" : "exists"}.`)

export function BreakIt() {
  const uid = useId()
  const [fix, setFix] = useState<Fixes>(NAIVE)
  const result = attacks(fix)
  const open = result.filter((a) => !a.closed).length
  return (
    <section className="u-panel lg-stack" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Attack a login and switch on fixes</p>
      <div className="lg-toggles" role="group" aria-label="Fixes">
        {FIXES.map((f) => (
          <label key={f.id} className="u-toggle"><input type="checkbox" checked={fix[f.id]} onChange={(e) => setFix({ ...fix, [f.id]: e.target.checked })} /> {f.label}</label>
        ))}
        <button type="button" className="u-btn-quiet" onClick={() => setFix(NAIVE)}><ArrowCounterClockwise size={16} aria-hidden /> Naive login</button>
      </div>
      <div className="lg-cards" aria-live="polite">
        {result.map((a) => (
          <div key={a.id} className="lg-card">
            <h4>{TITLES[a.id]}</h4>
            <span className="lg-mark" data-on={a.closed ? "yes" : undefined}>{a.closed ? "closed" : "open"}</span>
            <ul className="mono">{a.lines.map((l) => <li key={l}>{l}</li>)}</ul>
            <p className="u-cap">{learned(a)}</p>
          </div>
        ))}
      </div>
      <p className="u-verdict" role="status">{open === 0 ? "All three attacks fail." : `${open} of 3 attacks still work: ${result.filter((a) => !a.closed).map((a) => OPEN[a.id]).join("; ")}.`}</p>
      <p className="u-cap">Each login here really hashes (at a tiny cost); the work numbers are the nominal iterations a real site would spend.</p>
    </section>
  )
}
