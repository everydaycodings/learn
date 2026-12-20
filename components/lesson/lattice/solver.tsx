"use client"
// Signature figure: the same eight clues with and without small errors, and a solver that works on four of them.
import { useId, useState } from "react"
import { A, B_OF, N, SECRET, residuals, solve } from "./data"
import "./lattice.css"

const OPTIONS = [
  { noise: 0, label: "Exact clues" },
  { noise: 1, label: "Tiny errors" },
  { noise: 3, label: "Slightly larger errors" },
]
const L = ["a", "b", "c", "d"]

export function NoisySolver() {
  const uid = useId()
  const [noise, setNoise] = useState(0)
  const [solved, setSolved] = useState(false)
  const b = B_OF(noise)
  const guess = solve(A, b)
  const gaps = guess ? residuals(A, b, guess) : []
  const exact = guess?.every((x, i) => x === SECRET[i])
  const choose = (n: number) => { setNoise(n); setSolved(false) }

  return (
    <section className="lt-solver u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Solve the clues, with and without errors</p>
      <div className="lt-seg" role="group" aria-label="How the clues were made">
        {OPTIONS.map((o) => (
          <button key={o.noise} type="button" className="u-btn-quiet" aria-pressed={noise === o.noise} onClick={() => choose(o.noise)}>{o.label}</button>
        ))}
      </div>

      <table className="lt-clues">
        <caption className="u-cap">Eight clues about the four secret numbers a, b, c, d. Each says: multiply, add up, wrap on the clock of 97, and you get the last number.</caption>
        <thead>
          <tr><th scope="col" colSpan={N}>numbers to multiply by</th><th scope="col">answer</th><th scope="col">{solved ? "off by" : ""}<span className="sr-only">{solved ? "" : "checked after solving"}</span></th></tr>
        </thead>
        <tbody>
          {A.map((row, i) => (
            <tr key={i} className={i < N ? "is-used" : undefined}>
              {row.map((x, j) => <td key={j} className="mono">{x}<small>{L[j]}</small></td>)}
              <td className="mono lt-ans">{b[i]}</td>
              <td className="mono lt-gap">{solved && i >= N ? (gaps[i] > 0 ? `+${gaps[i]}` : gaps[i]) : i < N ? "used" : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="lt-row">
        <button type="button" className="u-btn" onClick={() => setSolved(true)}>Solve using the first four clues</button>
        {solved && <button type="button" className="u-link" onClick={() => setSolved(false)}>Hide the answer</button>}
      </div>

      <div role="status" aria-live="polite" className="lt-out">
        {solved && guess && (
          <>
            <p className="lt-nums">Solver found <b className="mono">a b c d = {guess.join(" ")}</b>. The real secret is <b className="mono lt-key">{SECRET.join(" ")}</b>.</p>
            <p className="u-verdict">
              {exact
                ? `Solved. The four spare clues are off by 0, so the answer fits everything. Anyone who can see these clues can do this.`
                : `Wrong. The spare clues should be off by 0, and they are off by ${gaps.slice(N).map((g) => (g > 0 ? `+${g}` : g)).join(", ")}. Each clue was shifted by at most ${noise}, yet the solver's answer landed nowhere near the secret.`}
            </p>
          </>
        )}
        {solved && !guess && <p className="u-verdict">These four clues do not pin down one answer.</p>}
      </div>
    </section>
  )
}

