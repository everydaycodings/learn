"use client"
// The figure for the validation scrolly. `show` is send, signature, dates, names, ca or trust. Each step shows the real results of that check on the lesson's chain.
import type { ReactNode } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { Scrolly } from "../scrolly"
import { HOST, NOW, SENT, STORE, bank, issuing, root, tbs, validate, type CheckId } from "@/lib/certs"
import { BANK_CHECK, show } from "./data"
import "./certs.css"

const R = validate(SENT, HOST, NOW, STORE)
const rowsFor = (...ids: CheckId[]) => R.results.filter((r) => ids.includes(r.check))

const STEPS: Record<string, { title: string; checks: CheckId[] }> = {
  send: { title: "1. What arrives", checks: [] },
  signature: { title: "2. Signatures", checks: ["issuer", "signature"] },
  dates: { title: "3. Dates", checks: ["dates"] },
  names: { title: "4. The name", checks: ["name"] },
  ca: { title: "5. May it issue?", checks: ["ca", "pathLen"] },
  trust: { title: "6. The root", checks: ["trust"] },
}

function CertFigure({ show: key }: { show: string; cycle: boolean }): ReactNode {
  const st = STEPS[key]
  return (
    <figure className="scr-f" role="group" aria-label={st.title}>
      <figcaption>{st.title}: checking {HOST} on {NOW}</figcaption>
      {key === "send" && (
        <ul className="ct-steps">
          <li className="ct-cert"><h4>From the server</h4><p className="ct-note">1. {bank.subject}, the leaf, issued by {bank.issuer}<br />2. {issuing.subject}, the intermediate, issued by {issuing.issuer}</p></li>
          <li className="ct-cert"><h4>Already on your device</h4><p className="ct-note">{root.subject}, the root. The server does not send it, and you would not believe it if it did.</p></li>
        </ul>
      )}
      {key === "signature" && (
        <>
          <pre className="ct-tbs mono" aria-label="The text of the bank's certificate that was signed">{tbs(bank)}</pre>
          <p className="ct-note ct-mono">Check: s·G = {show(BANK_CHECK.left)} and R + e·Q = {show(BANK_CHECK.right)}, with e = {String(BANK_CHECK.e)} from this text and the issuing CA&apos;s key.</p>
        </>
      )}
      {key === "names" && <p className="ct-note">The certificate lists {bank.names.join(" and ")}. You typed {HOST}.</p>}
      {key === "ca" && <p className="ct-note">{issuing.subject} says CA: yes, path length 0. {root.subject} says CA: yes, no limit.</p>}
      <ul className="ct-checks">
        {rowsFor(...st.checks).map((r, i) => (
          <li key={i} className={r.ok ? undefined : "is-bad"}>
            {r.ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
            <span><b>{r.cert}</b>: {r.why}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

export function CertScrolly({ children }: { children: ReactNode }) {
  return <Scrolly Figure={CertFigure}>{children}</Scrolly>
}
