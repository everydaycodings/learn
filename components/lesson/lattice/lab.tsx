"use client"
// Break-it lab: change the size of the errors. Too small and a solver recovers the secret; too big and the owner cannot decrypt either.
import { useId, useMemo, useState } from "react"
import { BUDGET, GUESSES, HALF, M, SECRET, errors, makeB, mod, totalError, wrongCount } from "@/lib/lattice"
import { A, solve } from "./data"
import { Clock } from "./clock"
import "./lattice.css"

export function BreakLab() {
  const uid = useId()
  const [noise, setNoise] = useState(0)
  const r = useMemo(() => {
    const e = errors(noise)
    const guess = solve(A, makeB(A, SECRET, e))
    let worst = 0
    for (let m = 0; m < 1 << M; m++) { const t = totalError(e, m); if (Math.abs(t) > Math.abs(worst)) worst = t }
    return { wrong: wrongCount(noise), guess, worst, found: !!guess && guess.every((x, i) => x === SECRET[i]) }
  }, [noise])
  const landing = mod(HALF + r.worst)
  const verdict =
    noise === 0
      ? "No errors: the solver reads the secret straight off the public numbers, so anyone can decrypt. The lock is not there."
      : r.wrong === 0
        ? `All 512 cases decrypt right and the solver's answer is wrong. The errors are small enough for the owner and big enough to ruin the solver.`
        : `${r.wrong} of 512 cases decrypt to the wrong bit. In the worst case the errors add up to ${r.worst}, which reaches the budget of ${BUDGET}. Now even the owner cannot read their own messages.`

  return (
    <section className="lt-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Try to break it: change the size of the errors</p>
      <div className="u-field">
        <label htmlFor={`${uid}-n`}>Size of the errors: {noise}</label>
        <input id={`${uid}-n`} className="u-range" type="range" min={0} max={16} value={noise} onChange={(e) => setNoise(+e.target.value)} aria-valuetext={noise === 0 ? "no errors" : `each error is ${noise} times its pattern`} />
        <p className="u-cap">Each of the 8 errors is this size times 0, 1 or −1 (the fixed pattern 1, −1, 0, 1, −1, 1, 0, −1).</p>
      </div>
      <div className="u-stats" role="group" aria-label="Results at this error size">
        <p><b className="num">{r.wrong}</b><span>of 512 decrypt wrong</span></p>
        <p><b className="num">{Math.abs(r.worst)}</b><span>worst added-up error (budget {BUDGET})</span></p>
        <p><b className="num">{r.found ? "yes" : "no"}</b><span>solver recovers the secret</span></p>
      </div>
      <div className="lt-lab-clock">
        <Clock bands hands={[{ at: HALF, label: "", tone: "ghost" }, { at: landing, label: String(landing) }]} err={r.worst === 0 ? undefined : [HALF, HALF + r.worst]} label={`Worst case for a hidden 1: the errors add up to ${r.worst} and it lands on ${landing}.`} />
        <p className="u-cap">Worst case for a hidden 1: it starts at 48 and the errors move it to {landing}.</p>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>
      <p className="u-cap">Solver output: {r.guess ? r.guess.join(" ") : "no single answer"}. The secret is {SECRET.join(" ")}. This toy has only {GUESSES.toLocaleString("en-US")} possible secrets. A loop that tries every one and keeps those whose eight gaps are all within the error size finds the secret in about two seconds, so the toy protects nothing. ML-KEM-768 hides 768 numbers.</p>
    </section>
  )
}
