"use client"
// The signature interaction: edit one field of one certificate in the chain and see which check refuses it, and why.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { EDITS, HOST, NOW, STORE, edited, summary, validate } from "@/lib/certs"
import { CertCard } from "./cert-card"
import "./certs.css"

export function EditLab() {
  const uid = useId()
  const [which, setWhich] = useState<0 | 1>(0)
  const [editId, setEditId] = useState("none")
  const [skipSig, setSkipSig] = useState(false)
  const edit = EDITS.find((e) => e.id === editId) ?? null
  const chain = edited(which, edit)
  const r = validate(chain, HOST, NOW, STORE, skipSig ? ["signature"] : [])
  const rows = summary(r.results)
  const firstBad = rows.find((x) => !x.ok)
  const changed = (i: number) => (edit && i === which ? [edit.id] : [])
  return (
    <section className="ct-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Edit one field of a certificate and see which check fails</p>
      <div className="ct-row">
        <div className="u-field">
          <label htmlFor={`${uid}-c`}>Certificate to edit</label>
          <select id={`${uid}-c`} value={which} onChange={(e) => setWhich(Number(e.target.value) as 0 | 1)}>
            <option value={0}>bank.example (the leaf)</option>
            <option value={1}>Example Issuing CA (the intermediate)</option>
          </select>
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-f`}>Field to change</label>
          <select id={`${uid}-f`} value={editId} onChange={(e) => setEditId(e.target.value)}>
            <option value="none">Nothing: the chain as sent</option>
            {EDITS.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
          </select>
        </div>
      </div>
      <div className="ct-grid is-2">
        {chain.map((c, i) => <CertCard key={i} c={c} changed={changed(i)} title={`${i === 0 ? "Leaf" : "Intermediate"}: ${c.subject}`} />)}
      </div>
      <ul className="ct-checks" aria-label={`Checks for ${HOST} on ${NOW}`}>
        {rows.map((x) => (
          <li key={x.check} className={x.ok ? undefined : "is-bad"}>
            {x.ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
            <span><b>{x.label}</b>: {x.ok ? "passes" : "FAILS"}. {x.why}</span>
          </li>
        ))}
        {skipSig && <li className="is-off"><span>The signature check is switched off in this run, so it is not listed.</span></li>}
      </ul>
      <label className="u-toggle"><input type="checkbox" checked={skipSig} onChange={(e) => setSkipSig(e.target.checked)} /> Leave the signature check out</label>
      <p className="ct-verdict" role="status" aria-live="polite">
        {r.ok
          ? <><CheckCircle size={20} weight="fill" aria-hidden /> {edit ? `Accepted, and that is the danger: with the signature check off, the edit "${edit.label.toLowerCase()}" goes straight through. An attacker hoped to ${edit.hope}.` : `Accepted: every check passes for ${HOST}.`}</>
          : <><XCircle size={20} weight="fill" aria-hidden /> Refused. {edit && firstBad?.check === "signature" ? `The signature was made over the old text of the certificate. "${edit.label}" changed that text, so the check gets a different challenge and the two sides no longer meet. An attacker hoped to ${edit.hope}.` : firstBad ? `${firstBad.label} fails: ${firstBad.why}.` : ""}</>}
      </p>
    </section>
  )
}
