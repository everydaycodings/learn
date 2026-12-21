"use client"
// Which sites does a name in a certificate cover? Pick a pattern, type a site, read the reason.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { hostMatches, hostWhy } from "@/lib/certs"
import "./certs.css"

const PATTERNS = ["bank.example", "*.bank.example", "w*.bank.example", "www.*.example", "*.example"]

export function HostMatch() {
  const uid = useId()
  const [pattern, setPattern] = useState("*.bank.example")
  const [host, setHost] = useState("www.bank.example")
  const ok = hostMatches(pattern, host)
  return (
    <section className="ct-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Does a name in a certificate cover a site?</p>
      <div className="ct-row">
        <div className="u-field">
          <label htmlFor={`${uid}-p`}>Name in the certificate</label>
          <select id={`${uid}-p`} value={pattern} onChange={(e) => setPattern(e.target.value)}>
            {PATTERNS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-s`}>Site the user typed</label>
          <input id={`${uid}-s`} className="mono" value={host} onChange={(e) => setHost(e.target.value)} autoComplete="off" spellCheck={false} />
        </div>
      </div>
      <p className="ct-verdict" role="status" aria-live="polite">
        {ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
        <span>{ok ? "Covered" : "Not covered"}: {hostWhy(pattern, host)}.</span>
      </p>
    </section>
  )
}
