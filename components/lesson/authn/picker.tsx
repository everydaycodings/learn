"use client"
// Level 1 figure: pick the proofs alice must give, see how many different factors that makes and which attacks each choice stops.
import { useId, useState } from "react"
import { ATTACKS, PROOFS, factors, stopped, type Kind } from "@/lib/authn"
import "./authn.css"

const KIND: Record<Kind, string> = { know: "something you know", have: "something you have", are: "something you are" }

export function ProofPicker() {
  const uid = useId()
  const [picked, setPicked] = useState<string[]>(["password"])
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const f = factors(picked)
  const ids = PROOFS.filter((p) => picked.includes(p.id))
  return (
    <section className="an-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Choose the proofs alice must give to log in to example.com</p>
      <fieldset className="an-opts">
        <legend>What must alice show to log in?</legend>
        {PROOFS.map((p) => (
          <label key={p.id} className="u-toggle">
            <input type="checkbox" checked={picked.includes(p.id)} onChange={() => toggle(p.id)} />
            <span>{p.name}<span className="an-kind">{KIND[p.kind]}</span></span>
          </label>
        ))}
      </fieldset>
      <p className="an-res" role="status">
        <b>{picked.length} {picked.length === 1 ? "proof" : "proofs"}, {f.length} {f.length === 1 ? "factor" : "factors"}.</b>{" "}
        {f.length === 0 ? "Nothing is asked, so anyone can claim to be alice." : `Kinds: ${f.map((k) => KIND[k]).join(", ")}.`}
        {picked.length > f.length && f.length > 0 ? " Some proofs repeat a kind, so they add no factor." : ""}
      </p>
      <div className="an-scroll">
        <table className="an-tbl">
          <caption>Which attacks this choice stops</caption>
          <thead><tr><th scope="col">Attack</th><th scope="col">Result</th></tr></thead>
          <tbody>
            {ATTACKS.map((a) => {
              const s = picked.length > 0 && stopped(picked, a.id)
              return (
                <tr key={a.id}>
                  <th scope="row">{a.name}<br /><span className="u-cap">{a.says}</span></th>
                  <td className={s ? "is-yes" : "is-no"}>{s ? "Stopped" : "Open"}{s ? ` by: ${ids.filter((p) => p.resists.includes(a.id)).map((p) => p.name.toLowerCase()).join(", ")}` : ""}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <ul className="u-cap" style={{ margin: 0, paddingLeft: "1.1rem" }}>
        {ids.map((p) => <li key={p.id}><b>{p.name}.</b> {p.note}</li>)}
      </ul>
    </section>
  )
}
