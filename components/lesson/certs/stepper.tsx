"use client"
// The toy chain verifier on the generic step player: code on the left, the real numbers of the chosen case on the right.
import { useMemo, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import type { CodeListing } from "@/lib/lesson-types"
import { CASES, bank, caseLine, firstFailure, issuing, summary, tbs, validate } from "@/lib/certs"
import { StepPlayer, type PlayerStep } from "../step-player"
import { BANK_CHECK, show } from "./data"
import "./certs.css"

function stepsFor(ci: number): PlayerStep[] {
  const c = CASES[ci]
  const r = validate(c.chain, c.host, c.now, c.store)
  const rows = summary(r.results)
  const list = (ids: string[]) => (
    <ul className="ct-checks">
      {rows.filter((x) => ids.includes(x.check)).map((x) => (
        <li key={x.check} className={x.ok ? undefined : "is-bad"}>
          {x.ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
          <span><b>{x.label}</b>: {x.why}</span>
        </li>
      ))}
    </ul>
  )
  const leaf = c.chain[0]
  return [
    { title: "A certificate is text plus a signature", region: "certs", figure: <pre className="ct-tbs mono" aria-label="The signed text of the leaf">{tbs(leaf)}</pre>, text: <p>Every field becomes one line of text, in a fixed order. This text, for {leaf.subject}, is what the issuer signed. Anything that is not in it, nothing protects.</p> },
    { title: "Check the signature", region: "signature", figure: leaf === bank ? <p className="ct-note ct-mono">s·G = {show(BANK_CHECK.left)}, R + e·Q = {show(BANK_CHECK.right)}, with e = {String(BANK_CHECK.e)} for the bank&apos;s certificate under {issuing.subject}&apos;s key.</p> : list(["signature", "issuer"]), text: <p>The verifier hashes R, the issuer&apos;s public key and the certificate&apos;s text into e, and checks s·G = R + e·Q. This is the check of the last lesson, run on the text above. Selected case: {c.label}.</p> },
    { title: "Check the name", region: "names", figure: list(["name"]), text: <p>The site the user typed ({c.host}) must be one of the names in the leaf. A star covers one label and nothing else.</p> },
    { title: "Walk the chain", region: "chain", figure: list(["dates", "ca", "pathLen", "trust"]), text: <p>The root is not sent: it is found in the trust store by the last issuer&apos;s name. Then each certificate is checked for dates, for its signature under the next one up, and for the right to issue. Last, the chain must end at a root in the store.</p> },
    { title: "The six cases", region: "demo", figure: <ul className="ct-checks">{CASES.map((k) => <li key={k.label} className={firstFailure(validate(k.chain, k.host, k.now, k.store)) ? "is-bad" : undefined}><span className="mono ct-mono">{caseLine(k)}</span></li>)}</ul>, text: <p>The listing runs six cases and prints the first check that failed in each. The one you chose above is &quot;{c.label}&quot;: {firstFailure(r) ? `refused at ${firstFailure(r)}` : "accepted"}.</p> },
  ]
}

export function CertStepper({ listings }: { listings: CodeListing[] }) {
  const [ci, setCi] = useState(0)
  const steps = useMemo(() => stepsFor(ci), [ci])
  const header = (
    <div className="u-field">
      <label htmlFor="ct-st-case">Case to run</label>
      <select id="ct-st-case" value={ci} onChange={(e) => setCi(Number(e.target.value))}>
        {CASES.map((k, i) => <option key={k.label} value={i}>{k.label}</option>)}
      </select>
    </div>
  )
  return <StepPlayer label="Check a chain, step by step" listings={listings} steps={steps} header={header} checkedLabel="Run here: output checked" />
}
