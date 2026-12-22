"use client"
// Fiat-Shamir in the toy group: a hash stands in for Vic. Change the message, or check the proof against a different one.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { MESSAGE, TOY, X, challenge, challengeHex, commit, publicKey, respond, verify } from "@/lib/zk"
import { q } from "./data"
import "./zk.css"

export function FiatLab() {
  const uid = useId()
  const [message, setMessage] = useState(MESSAGE)
  const [r, setR] = useState(5)
  const [checked, setChecked] = useState(MESSAGE)
  const [synced, setSynced] = useState(true)
  const against = synced ? message : checked

  const y = publicKey(TOY, X)
  const t = commit(TOY, BigInt(r))
  const c = challenge(TOY, y, t, message)
  const s = respond(TOY, BigInt(r), c, X)
  const cCheck = challenge(TOY, y, t, against)
  const verdict = verify(TOY, y, t, cCheck, s)
  const luck = verdict.ok && against !== message

  return (
    <section className="zk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Fiat-Shamir lab: the challenge is a hash of the commitment and the message</p>
      <div className="zk-row">
        <div className="u-field">
          <label htmlFor={`${uid}-m`}>Message the proof is tied to</label>
          <input id={`${uid}-m`} type="text" value={message} maxLength={40} onChange={(e) => setMessage(e.target.value)} autoComplete="off" spellCheck={false} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-r`}>One-time number r</label>
          <select id={`${uid}-r`} value={r} onChange={(e) => setR(+e.target.value)}>{Array.from({ length: q }, (_, i) => <option key={i} value={i}>{i}</option>)}</select>
        </div>
      </div>
      <div className="zk-eq">
        <p><span className="zk-l">1. commit</span><span>t = g<sup>r</sup> = <b>{String(t)}</b></span></p>
        <p><span className="zk-l">2. hash</span><span>SHA-256 of g, t, y and the message gives <span className="mono">{challengeHex(TOY, y, t, message).slice(0, 8)}…</span>. Its remainder on dividing by {q} is the challenge <b>c = {String(c)}</b>.</span></p>
        <p><span className="zk-l">3. respond</span><span>s = r + c × x on the clock = <b>{String(s)}</b></span></p>
        <p><span className="zk-l">the proof</span><span><b>(t, s) = ({String(t)}, {String(s)})</b>. No one needs to be online to receive it.</span></p>
      </div>
      <div className="zk-row">
        <label className="u-toggle"><input type="checkbox" checked={synced} onChange={(e) => { setSynced(e.target.checked); setChecked(message) }} /> The verifier checks it against the same message</label>
        {!synced && (
          <div className="u-field">
            <label htmlFor={`${uid}-v`}>Message the verifier uses</label>
            <input id={`${uid}-v`} type="text" value={checked} maxLength={40} onChange={(e) => setChecked(e.target.value)} autoComplete="off" spellCheck={false} />
          </div>
        )}
      </div>
      <p className="zk-res" role="status">
        {verdict.ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
        <span>
          <b>{verdict.ok ? "The verifier accepts." : "The verifier refuses."}</b>{" "}
          {verdict.ok && !luck && "The verifier hashes the same things, gets the same challenge, and the check g^s = t × y^c holds."}
          {luck && `The hash of the other message happens to give the same challenge ${String(cCheck)}. With only ${q} challenges that is 1 chance in ${q}. With a 256-bit hash it would be 1 in 2^256.`}
          {!verdict.ok && `Another message gives the challenge ${String(cCheck)}, not ${String(c)}, so g^s no longer equals t × y^c.`}
        </span>
      </p>
    </section>
  )
}
