"use client"
// Break-it lab: five ways of sending alice's credentials, three things an attacker can get hold of. Every cell is run by lib/httpauth.ts.
import { useId, useState } from "react"
import { MOVES, SCHEMES, lab, type Move, type Scheme } from "@/lib/httpauth"
import "./ha.css"

export function HttpLab() {
  const uid = useId()
  const [scheme, setScheme] = useState<Scheme>("basicHttp")
  const [move, setMove] = useState<Move>("copy")
  const m = MOVES.find((x) => x.id === move)!
  const r = lab(scheme, move)
  return (
    <section className="ha-panel u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>An attacker gets hold of something from one of alice&apos;s logins</p>
      <div className="ha-two">
        <fieldset className="ha-opts">
          <legend>How alice sends her credentials</legend>
          {SCHEMES.map((s) => <label key={s.id} className="u-toggle"><input type="radio" name={`${uid}-s`} checked={scheme === s.id} onChange={() => setScheme(s.id)} /> {s.name}</label>)}
        </fieldset>
        <fieldset className="ha-opts">
          <legend>What the attacker gets hold of</legend>
          {MOVES.map((x) => <label key={x.id} className="u-toggle"><input type="radio" name={`${uid}-m`} checked={move === x.id} onChange={() => setMove(x.id)} /> {x.name}</label>)}
        </fieldset>
      </div>
      <p className="u-cap">{m.says}</p>
      <p className="ha-msg mono"><span className="ha-who">What she holds</span><span>{r.seen}</span></p>
      <p className="ha-res u-verdict" role="status"><b>{r.won ? "The attacker gets in." : "The attacker does not get in."}</b> {r.why}</p>
      <div className="ha-scroll">
        <table className="ha-tbl">
          <caption>All fifteen cases (wins means she gets in with what she holds)</caption>
          <thead><tr><th scope="col">Sent as</th>{MOVES.map((x) => <th key={x.id} scope="col">{x.name}</th>)}</tr></thead>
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
