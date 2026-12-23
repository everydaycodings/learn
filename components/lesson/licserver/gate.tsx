"use client"
// Level 1: choose who asks for a license and watch the nine checks run on the real toy.
import { useId, useState } from "react"
import { XCircle, CheckCircle } from "@phosphor-icons/react"
import { CASES, describe, trace } from "@/lib/licserver"
import { CheckList, TokenCard, Ticket } from "./parts"
import "./licserver.css"

export function GateLab() {
  const uid = useId()
  const [id, setId] = useState("phone")
  const c = CASES.find((x) => x.id === id)!
  const d = c.go()
  return (
    <section className="u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Who asks the license server for a license</p>
      <fieldset className="ls-opts">
        <legend>Who asks</legend>
        <div className="ls-opts-grid">
          {CASES.map((x) => (
            <label key={x.id} className="u-toggle"><input type="radio" name={`${uid}-c`} checked={id === x.id} onChange={() => setId(x.id)} /> {x.name}</label>
          ))}
        </div>
      </fieldset>
      <p className="u-cap">{c.blurb}</p>
      <div className="ls-stage">
        <TokenCard token={c.token} title={`The token, sent from ${c.device}`} />
        <CheckList marks={trace(d)} />
        <Ticket d={d} />
      </div>
      <p className="u-verdict ls-res" role="status">
        {d.ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}{" "}
        <span>{d.ok ? "A license is issued. " : "No license. "}<span className="mono">{describe(d)}</span></span>
      </p>
    </section>
  )
}
