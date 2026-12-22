"use client"
// Hands-on figure for level 1: pick one of five fixed guesses and see how much work each compare does. The list is fixed on purpose.
import { useState } from "react"
import { GUESSES } from "@/lib/timing"
import { BothRows } from "./compare"
import "./timing.css"

export function GuessPicker() {
  const [guess, setGuess] = useState(GUESSES[0])
  return (
    <section className="tm-lab u-panel" aria-label="Compare a guess with the secret tag">
      <fieldset className="tm-ctl">
        <legend>Guess</legend>
        {GUESSES.map((g) => (
          <button key={g} type="button" className="u-btn-quiet mono" aria-pressed={guess === g} onClick={() => setGuess(g)}>{g}</button>
        ))}
      </fieldset>
      <BothRows guess={guess} />
      <p className="u-cap" aria-live="polite">Guess {guess}: early exit looked at the characters left to right and stopped at the first that differed. Constant time looked at all four every time.</p>
    </section>
  )
}
