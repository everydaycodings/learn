"use client"
// Break it: switch checks off and see which attacks get in. Every row is a real run of lib/certs.ts validate().
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { ATTACKS, CHECKS, HOST, NOW, summary, validate, type CheckId } from "@/lib/certs"
import "./certs.css"

export function SkipLab() {
  const uid = useId()
  const [off, setOff] = useState<CheckId[]>([])
  const [open, setOpen] = useState(false)
  const toggle = (id: CheckId) => setOff((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const runs = ATTACKS.map((a) => {
    const r = validate(a.chain(open), a.host, NOW, a.store, off)
    return { a, r, stoppedBy: summary(r.results).filter((x) => !x.ok).map((x) => x.check) }
  })
  const bad = runs.filter((x) => x.a.id !== "real" && x.r.ok)
  const broken = runs.find((x) => x.a.id === "real" && !x.r.ok)
  return (
    <section className="ct-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Switch certificate checks off and see which attacks are accepted</p>
      <fieldset>
        <legend className="u-cap">Checks the verifier runs (untick one to leave it out)</legend>
        <div className="ct-tabs">
          {CHECKS.map((c) => <label key={c.id} className="u-toggle"><input type="checkbox" checked={!off.includes(c.id)} onChange={() => toggle(c.id)} /> {c.label}</label>)}
        </div>
      </fieldset>
      <fieldset>
        <legend className="u-cap">What the issuing CA&apos;s certificate says about path length</legend>
        <div className="ct-tabs">
          <label className="u-toggle"><input type="radio" name={`${uid}-pl`} checked={!open} onChange={() => setOpen(false)} /> 0: no CA may sit below it (as in the lesson)</label>
          <label className="u-toggle"><input type="radio" name={`${uid}-pl`} checked={open} onChange={() => setOpen(true)} /> No limit</label>
        </div>
      </fieldset>
      <table className="ct-table">
        <caption className="u-cap" style={{ textAlign: "left", paddingBottom: "0.5rem" }}>Four chains presented to a verifier for the site named in each row, on {NOW}</caption>
        <thead><tr><th scope="col">Chain</th><th scope="col">Result</th></tr></thead>
        <tbody>
          {runs.map(({ a, r, stoppedBy }) => (
            <tr key={a.id}>
              <th scope="row">{a.label}<br /><span className="ct-note">{a.what} For {a.host}.</span></th>
              <td>
                {r.ok
                  ? <><CheckCircle size={18} weight="fill" aria-hidden /> <b>{a.id === "real" ? "Accepted" : "ACCEPTED"}</b>{a.id === "real" ? "" : ": the attack works"}</>
                  : <><XCircle size={18} weight="fill" aria-hidden /> <b>Refused</b> by {stoppedBy.join(" and ")}</>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ct-verdict" role="status" aria-live="polite">
        {broken
          ? `With these checks off, even the real ${HOST} is refused: ${summary(broken.r.results).find((x) => !x.ok)?.why}.`
          : bad.length
            ? `Accepted by this verifier: ${bad.map((x) => x.a.label).join("; ")}. The check${bad.length > 1 ? "s" : ""} you left out ${bad.length > 1 ? "were" : "was"} the only thing in the way.`
            : off.length ? "Every attack is still refused: another check covers the one you left out. That is cover, not a reason to skip it, because the cover can be taken away." : "Every attack is refused and the real chain is accepted."}
      </p>
    </section>
  )
}
