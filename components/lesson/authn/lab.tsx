"use client"
// Break-it lab: an attacker copies one login off the network. Which scheme gives the password away, and which one refuses a replay.
import { useId, useState } from "react"
import { MOVES, SCHEMES, lab, type Move, type Scheme } from "@/lib/authn"
import "./authn.css"

export function BasicLab() {
  const uid = useId()
  const [scheme, setScheme] = useState<Scheme>("basicHttp")
  const [move, setMove] = useState<Move>("read")
  const m = MOVES.find((x) => x.id === move)!
  const r = lab(scheme, move)
  return (
    <section className="an-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>An attacker copies one of alice&apos;s logins from the network</p>
      <div className="an-two">
        <fieldset className="an-opts">
          <legend>How alice logs in</legend>
          {SCHEMES.map((s) => (
            <label key={s.id} className="u-toggle"><input type="radio" name={`${uid}-s`} checked={scheme === s.id} onChange={() => setScheme(s.id)} /> {s.name}</label>
          ))}
        </fieldset>
        <fieldset className="an-opts">
          <legend>What the attacker tries</legend>
          {MOVES.map((x) => (
            <label key={x.id} className="u-toggle"><input type="radio" name={`${uid}-m`} checked={move === x.id} onChange={() => setMove(x.id)} /> {x.name}</label>
          ))}
        </fieldset>
      </div>
      <p className="u-cap">{m.says}</p>
      <p className="an-seen mono">{r.seen}</p>
      <p className="an-res u-verdict" role="status"><b>{r.won ? "The attacker wins." : "The attacker fails."}</b> {r.why}</p>
      <div className="an-scroll">
        <table className="an-tbl">
          <caption>All nine cases (win means the attacker gets in or learns the password)</caption>
          <thead><tr><th scope="col">Login</th>{MOVES.map((x) => <th key={x.id} scope="col">{x.name}</th>)}</tr></thead>
          <tbody>
            {SCHEMES.map((s) => (
              <tr key={s.id}>
                <th scope="row">{s.name}</th>
                {MOVES.map((x) => { const w = lab(s.id, x.id).won; return <td key={x.id} className={w ? "is-yes" : "is-no"}>{w ? "wins" : "fails"}</td> })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
