"use client"
// Level 2: repeated pieces of a Vigenère message, the distances between them, and which key lengths divide those distances.
import { KEYWORD, repeatVotes, repeats } from "@/lib/classical"
import { TEXTS } from "./data"
import "./classical.css"

const CT = TEXTS.vigenere
const ALL = repeats(CT)
const VOTES = repeatVotes(CT)
const MOST = Math.max(...VOTES.map((v) => v.votes))

export function Kasiski() {
  const rows = ALL.slice(0, 8)
  const n = KEYWORD.length
  return (
    <section className="cls-lab u-panel" aria-label="Repeated pieces and key lengths">
      <table className="cls-table">
        <caption className="u-cap">The first {rows.length} of {ALL.length} three-letter pieces that appear twice in the locked paragraph.</caption>
        <thead><tr><th scope="col">Piece</th><th scope="col">First at</th><th scope="col">Again after</th><th scope="col">Divisible by {n}?</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.piece}><td className="mono">{r.piece}</td><td className="num">{r.at}</td><td className="num">{r.distance}</td><td>{r.distance % n === 0 ? "yes" : "no"}</td></tr>)}</tbody>
      </table>
      <div>
        <p className="u-cap">For every key length from 2 to 12: how many of the {ALL.length} distances it divides evenly.</p>
        <ol className="cls-votes" aria-label="Votes for each key length">
          {VOTES.map((v) => (
            <li key={v.length} className={v.votes === MOST ? "is-top" : undefined}>
              <span className="num">{v.length}</span>
              <i style={{ width: `${Math.round((v.votes / ALL.length) * 100)}%` }} aria-hidden />
              <b className="num">{v.votes}</b>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
