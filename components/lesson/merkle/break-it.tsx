"use client"
// Break-it lab: a verifier with checks switched off, and four attacks. The table shows which check stops which attack.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { ATTACKS, labRun, type AttackId, type Config } from "@/lib/merkle"
import "./merkle.css"

const CHECKS: { key: keyof Config; label: string }[] = [
  { key: "prefix", label: "Tag bytes: 00 for a file, 01 for a pair" },
  { key: "exact", label: "Work out left and right from the position, and demand the exact proof length for a tree of 8" },
  { key: "trusted", label: "Compare with the root you already trust, not the root sent along" },
]
const COLUMNS: { name: string; cfg: Config }[] = [
  { name: "No checks", cfg: { prefix: false, exact: false, trusted: false } },
  { name: "Tag bytes only", cfg: { prefix: true, exact: false, trusted: false } },
  { name: "Exact length only", cfg: { prefix: false, exact: true, trusted: false } },
  { name: "Trusted root only", cfg: { prefix: false, exact: false, trusted: true } },
  { name: "All three", cfg: { prefix: true, exact: true, trusted: true } },
]

export function VerifierLab() {
  const uid = useId()
  const [cfg, setCfg] = useState<Config>({ prefix: false, exact: false, trusted: false })
  const [attack, setAttack] = useState<AttackId>("fakeFile")
  const a = ATTACKS.find((x) => x.id === attack)!
  const r = labRun(cfg, attack)
  return (
    <section className="mk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>A verifier with some checks missing</p>
      <div className="mk-two">
        <fieldset className="mk-opts">
          <legend>Checks the verifier makes</legend>
          {CHECKS.map((c) => (
            <label key={c.key} className="u-toggle"><input type="checkbox" checked={cfg[c.key]} onChange={(e) => setCfg({ ...cfg, [c.key]: e.target.checked })} /> {c.label}</label>
          ))}
        </fieldset>
        <fieldset className="mk-opts">
          <legend>The sender tries</legend>
          {ATTACKS.map((x) => (
            <label key={x.id} className="u-toggle"><input type="radio" name={`${uid}-a`} checked={attack === x.id} onChange={() => setAttack(x.id)} /> {x.name}</label>
          ))}
        </fieldset>
      </div>
      <p className="u-cap">The sender says: “{a.says}”</p>
      <p className="mk-res" role="status">
        {r.accepted ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
        <span><b>{r.accepted ? "Accepted: the verifier is fooled." : "Refused."}</b> {r.why}</span>
      </p>
      <div className="mk-scroll">
        <table className="mk-tbl">
          <caption>Which check stops which attack (accepted means the verifier was fooled)</caption>
          <thead>
            <tr><th scope="col">Attack</th>{COLUMNS.map((c) => <th key={c.name} scope="col">{c.name}</th>)}</tr>
          </thead>
          <tbody>
            {ATTACKS.map((x) => (
              <tr key={x.id}>
                <th scope="row">{x.name}</th>
                {COLUMNS.map((c) => { const ok = labRun(c.cfg, x.id).accepted; return <td key={c.name} className={ok ? "" : "is-yes"}>{ok ? "accepted" : "refused"}</td> })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
