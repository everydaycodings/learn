"use client"
// Break-it lab: switch on server mistakes one at a time and count the wrong tokens that get in.
import { useId, useMemo, useState } from "react"
import { ArrowCounterClockwise } from "@phosphor-icons/react"
import { CAREFUL, CASES, verifyToken, type Flaws } from "@/lib/jwt"
import "./jw.css"

const FLAWS: { id: keyof Flaws; label: string }[] = [
  { id: "noSignatureCheck", label: "Only decodes the token and never checks the signature" },
  { id: "allowNone", label: 'Believes the header, so "alg": "none" means no signature needed' },
  { id: "skipExp", label: "Never looks at exp" },
  { id: "skipClaims", label: "Never checks iss or aud" },
  { id: "skipTyp", label: "Never checks the token type (typ)" },
]

export function BreakLab() {
  const uid = useId()
  const [flaws, setFlaws] = useState<Flaws>(CAREFUL)
  const rows = useMemo(() => CASES.map((c) => ({ ...c, verdict: verifyToken(c.token, flaws) })), [flaws])
  const wrong = rows.filter((r) => r.id !== "genuine" && r.verdict.accepted)
  const real = rows.find((r) => r.id === "genuine")!

  return (
    <section className="jw-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Break the server</p>
      <fieldset className="jw-ctl">
        <legend>Give the server a mistake</legend>
        <div className="jw-flags">
          {FLAWS.map((f) => (
            <label key={f.id} className="u-toggle"><input type="checkbox" checked={flaws[f.id]} onChange={(e) => setFlaws({ ...flaws, [f.id]: e.target.checked })} /> {f.label}</label>
          ))}
        </div>
      </fieldset>
      <div className="u-stats">
        <p><b>{wrong.length} of 6</b><span>wrong tokens let in</span></p>
        <p><b>{real.verdict.accepted ? "yes" : "no"}</b><span>the real token still works</span></p>
        <p><b>{rows.length - 1 - wrong.length}</b><span>wrong tokens kept out</span></p>
      </div>
      <table className="jw-table">
        <caption className="sr-only">What the server decided for each token</caption>
        <thead><tr><th scope="col">Token</th><th scope="col">Decision</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            const bad = r.id !== "genuine" && r.verdict.accepted
            return (
              <tr key={r.id} data-bad={bad}>
                <th scope="row">{r.title}</th>
                <td>{bad ? "Let in by mistake. " : ""}{r.verdict.reason.replace("accepted ", "Accepted: ").replace("rejected: ", "Rejected: ")}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="u-verdict" role="status" aria-live="polite">
        {wrong.length === 0
          ? "The careful server keeps all six wrong tokens out, each for its own reason."
          : `Let in by mistake: ${wrong.map((w) => w.title.toLowerCase()).join("; ")}.`}
      </p>
      <div className="jw-btns">
        <button type="button" className="u-btn-quiet" onClick={() => setFlaws({ noSignatureCheck: true, allowNone: true, skipExp: true, skipClaims: true, skipTyp: true })}>Switch every mistake on</button>
        <button type="button" className="u-link" onClick={() => setFlaws(CAREFUL)}><ArrowCounterClockwise size={14} aria-hidden /> Careful server again</button>
      </div>
    </section>
  )
}
