"use client"
// Level 1 figure: the reader guesses the toy generator's next number, then sees that the last number alone gives every later one.
import { useId, useState } from "react"
import { CheckCircle, Info } from "@phosphor-icons/react"
import { TINY, lcgNext, lcgRun } from "@/lib/random"
import "./rnd.css"

const SEEDS = [42, 7, 63]
const SHOWN = 4

export function ToyGuess() {
  const uid = useId()
  const [seedAt, setSeedAt] = useState(0)
  const [guess, setGuess] = useState("")
  const [checked, setChecked] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [secure, setSecure] = useState<number[] | null>(null)

  const seed = SEEDS[seedAt]
  const seen = lcgRun(seed, SHOWN)
  const last = seen[SHOWN - 1]
  const next = lcgNext(last)
  const later = lcgRun(last, 4)
  const right = guess.trim() !== "" && Number(guess) === next

  const again = () => { setSeedAt((i) => (i + 1) % SEEDS.length); setGuess(""); setChecked(false); setRevealed(false) }
  const draw = () => {
    const out: number[] = []
    const buf = new Uint8Array(1)
    while (out.length < SHOWN) { crypto.getRandomValues(buf); if (buf[0] < 200) out.push(buf[0] % 100) } // below 200 so that mod 100 is fair
    setSecure(out)
  }

  return (
    <section className="rnd-fig u-panel" aria-label="Guess the toy generator">
      <div>
        <p className="u-cap">The toy generator gave these four numbers, each from 0 to 99:</p>
        <ul className="rnd-seq" aria-label={`Numbers seen: ${seen.join(", ")}`}>{seen.map((n, i) => <li key={i}><span className="rnd-num">{n}</span></li>)}<li><span className="rnd-num is-guess" aria-hidden>?</span></li></ul>
      </div>
      <div className="rnd-row">
        <div className="u-field">
          <label htmlFor={`${uid}-g`}>Your guess for the next number</label>
          <input id={`${uid}-g`} className="mono" inputMode="numeric" value={guess} onChange={(e) => { setGuess(e.target.value.replace(/\D/g, "").slice(0, 3)); setChecked(false) }} autoComplete="off" />
        </div>
        <button type="button" className="u-btn" disabled={guess.trim() === ""} onClick={() => setChecked(true)}>Check my guess</button>
        <button type="button" className="u-btn-quiet" onClick={again}>Another run</button>
      </div>
      <div role="status" aria-live="polite">
        {checked && <p className="u-verdict">{right ? <CheckCircle size={20} weight="fill" aria-hidden /> : <Info size={20} weight="fill" aria-hidden />} {right ? `Yes, the next number was ${next}. Was that luck, or did you see a pattern?` : `The next number was ${next}, and you said ${guess}. With 100 possible numbers, a blind guess is right one time in 100.`}</p>}
      </div>
      <div>
        <button type="button" className="u-btn-quiet" aria-expanded={revealed} onClick={() => setRevealed((r) => !r)}>{revealed ? "Hide the trick" : "Show the trick"}</button>
      </div>
      {revealed && (
        <div className="rnd-fig">
          <p className="u-why">The generator keeps one number, its state, and the number it shows is the state itself. Its rule is: multiply by {TINY.a}, add {TINY.c}, keep the remainder after dividing by {TINY.m} (the last two digits). From the last number you saw, {last}:</p>
          <p className="rnd-math">{TINY.a} × {last} + {TINY.c} = {TINY.a * last + TINY.c}, and {TINY.a * last + TINY.c} mod {TINY.m} = {next}</p>
          <p className="u-cap">Keep going and you know every later number, with no guessing:</p>
          <ul className="rnd-seq" aria-label={`Predicted: ${later.join(", ")}`}>{later.map((n, i) => <li key={i}><span className="rnd-num">{n}</span></li>)}</ul>
          <p className="u-why">One number gave away all that follow. That is why a generator is not secret just because its numbers look scrambled.</p>
        </div>
      )}
      <div>
        <p className="u-cap">For comparison, four numbers from your browser&apos;s secure generator. Try to predict the next one:</p>
        <div className="rnd-row">
          <button type="button" className="u-btn-quiet" onClick={draw}>Draw four secure numbers</button>
          {secure && <ul className="rnd-seq" aria-label={`Secure numbers: ${secure.join(", ")}`}>{secure.map((n, i) => <li key={i}><span className="rnd-num">{n}</span></li>)}</ul>}
        </div>
        {secure && <p className="u-cap">No rule connects them that you can compute from outside. They are different on every draw.</p>}
      </div>
    </section>
  )
}
