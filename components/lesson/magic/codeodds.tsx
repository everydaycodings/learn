"use client"
// Level 2 figure: how likely a guesser is to hit an emailed code. The numbers come from guessChance in lib/magic.ts.
import { useId, useState } from "react"
import { CODE_TRIES, SEND_LIMIT, guessChance } from "@/lib/magic"
import "./ml.css"

const fmt = (p: number) => `1 in ${Math.round(1 / p).toLocaleString("en-US")}`

export function CodeOdds() {
  const uid = useId()
  const [digits, setDigits] = useState(6)
  const [tries, setTries] = useState(CODE_TRIES)
  const one = guessChance(digits, tries)
  const hour = guessChance(digits, tries * SEND_LIMIT)
  return (
    <section className="ml-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Chance of guessing an emailed code</p>
      <div className="ml-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-d`}>Digits in the code: {digits}</label>
          <input id={`${uid}-d`} type="range" className="u-range" min={4} max={8} value={digits} onChange={(e) => setDigits(Number(e.target.value))} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-t`}>Wrong guesses allowed per code: {tries}</label>
          <input id={`${uid}-t`} type="range" className="u-range" min={1} max={20} value={tries} onChange={(e) => setTries(Number(e.target.value))} />
        </div>
      </div>
      <ul className="ml-list" role="status">
        <li><b>{(10 ** digits).toLocaleString("en-US")} possible codes</b>One of them is right.</li>
        <li><b>{fmt(one)} for one code</b>A guesser who may try {tries} {tries === 1 ? "time" : "times"} before the code locks.</li>
        <li><b>{fmt(hour)} in an hour</b>If the guesser can also ask for new codes: {SEND_LIMIT} mails an hour, so {tries * SEND_LIMIT} guesses in all.</li>
      </ul>
      <p className="ml-note">The limits belong to the account, not to the guesser&apos;s address: a guesser can change address, the account cannot.</p>
    </section>
  )
}
