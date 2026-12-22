// The compare figure: the secret tag, a guess, and which byte pairs each compare looked at. It counts steps and reads no clock.
import { GUESSES, SECRET, bytes, earlyExit, xorAccumulate } from "@/lib/timing"
import "./timing.css"

type Mode = "early" | "xor"
const WORD = { same: "same", diff: "differs", skip: "not looked at", seen: "looked at" }

/** One compare, drawn as four cells under the secret. */
export function CompareRow({ guess, mode, title }: { guess: string; mode: Mode; title: string }) {
  const a = bytes(SECRET), b = bytes(guess)
  const run = mode === "early" ? earlyExit(a, b) : xorAccumulate(a, b)
  return (
    <div className="tm-pair">
      <h4>{title}</h4>
      <ol className="tm-row" aria-label={`${title}: guess ${guess}`}>
        {b.map((x, i) => {
          const looked = i < run.steps
          const state = !looked ? "skip" : a[i] === x ? "same" : "diff"
          return (
            <li key={i} className={`tm-cell tm-cell--${state}`}>
              <span className="tm-ch mono">{guess[i]}</span>
              <span className="tm-st">{looked ? (mode === "xor" ? `${WORD.seen}, ${WORD[state === "skip" ? "same" : state]}` : WORD[state]) : WORD.skip}</span>
            </li>
          )
        })}
      </ol>
      <p className="tm-total">Steps taken: <strong className="num">{run.steps}</strong>. Answer: <strong>{run.equal ? "equal" : "different"}</strong>.</p>
    </div>
  )
}

export function SecretRow() {
  return (
    <div className="tm-pair tm-secret">
      <h4>The secret tag</h4>
      <ol className="tm-row" aria-label={`The secret tag is ${SECRET}`}>
        {SECRET.split("").map((c, i) => (<li key={i} className="tm-cell"><span className="tm-ch mono">{c}</span><span className="tm-st">secret</span></li>))}
      </ol>
    </div>
  )
}

/** Both compares for one fixed guess. */
export function BothRows({ guess }: { guess: string }) {
  return (
    <div className="tm-fig">
      <SecretRow />
      <div className="tm-two">
        <CompareRow guess={guess} mode="early" title="Early exit" />
        <CompareRow guess={guess} mode="xor" title="Constant time" />
      </div>
    </div>
  )
}

/** Steps for the five fixed guesses, as a table. */
export function StepsTable({ constantToo = true }: { constantToo?: boolean }) {
  const a = bytes(SECRET)
  return (
    <div className="tm-scroll">
      <table className="tm-tbl">
        <caption>Steps taken against the secret {SECRET}, for five fixed guesses</caption>
        <thead><tr><th scope="col">Guess</th><th scope="col">Leading characters right</th><th scope="col">Early exit</th>{constantToo && <th scope="col">Constant time</th>}</tr></thead>
        <tbody>
          {GUESSES.map((g, i) => (
            <tr key={g}><td className="tm-name mono">{g}</td><td className="num">{i}</td><td className="num">{earlyExit(a, bytes(g)).steps}</td>{constantToo && <td className="num">{xorAccumulate(a, bytes(g)).steps}</td>}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
