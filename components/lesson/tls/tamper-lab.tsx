"use client"
// Level 1 lab: send a short request in a real TLS 1.3 record (the keys of the RFC 8448 trace) and let an attacker try to change it.
import { useId, useMemo, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { fromText, openRecord, sealRecord } from "@/lib/tls13"
import { R, hex } from "./data"
import "./tls.css"

type Attack = "none" | "flip" | "replay"
const ATTACKS: { id: Attack; label: string }[] = [
  { id: "none", label: "Nobody interferes" },
  { id: "flip", label: "Change one byte on the way" },
  { id: "replay", label: "Record it and send it again" },
]

export function TamperLab() {
  const uid = useId()
  const [text, setText] = useState("GET /balance")
  const [attack, setAttack] = useState<Attack>("none")
  const [at, setAt] = useState(8)
  const { key, iv } = R.cApKeys
  const rec = useMemo(() => sealRecord(key, iv, 0, fromText(text)), [key, iv, text])
  const pos = Math.min(Math.max(at, 0), rec.length - 1)
  const received = attack === "flip" ? rec.map((b, i) => (i === pos ? b ^ 1 : b)) : rec
  const first = openRecord(key, iv, 0, received)
  const second = attack === "replay" ? openRecord(key, iv, 1, rec) : null
  const dec = (r: typeof first) => (r ? new TextDecoder().decode(Uint8Array.from(r.content)) : "")
  let verdict: string
  let ok: boolean
  if (attack === "replay") {
    ok = !second
    verdict = `Delivery 1 opens as "${dec(first)}". The copy arrives when the receiver expects record number 1, so its lock does not open and the connection is closed with a bad_record_mac alert. The same bytes cannot be used twice.`
  } else if (!first) {
    ok = true
    verdict = "The receiver cannot open it. The check value does not fit, so it ends the connection with an alert named bad_record_mac, and the changed request is never read."
  } else {
    ok = true
    verdict = `The receiver opens it and reads "${dec(first)}".`
  }
  const cells = rec.map((b, i) => <span key={i} className={`tls-byte${i < 5 ? " is-head" : ""}${attack === "flip" && i === pos ? " is-hit" : ""}`}>{hex([received[i]])}</span>)
  return (
    <section className="u-panel tls-fig" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Send a request in a locked record and let an attacker try to change it</p>
      <div className="u-field">
        <label htmlFor={`${uid}-t`}>Request to send (up to 40 letters)</label>
        <input id={`${uid}-t`} value={text} maxLength={40} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false} />
      </div>
      <fieldset>
        <legend className="u-cap">What the attacker does</legend>
        <div className="tls-tabs">
          {ATTACKS.map((a) => (
            <button key={a.id} type="button" className="u-btn-quiet" aria-pressed={attack === a.id} onClick={() => setAttack(a.id)}>{a.label}</button>
          ))}
        </div>
      </fieldset>
      {attack === "flip" && (
        <div className="u-field">
          <label htmlFor={`${uid}-r`}>Which byte they change: number {pos} of {rec.length}</label>
          <input id={`${uid}-r`} className="u-range" type="range" min={0} max={rec.length - 1} value={pos} onChange={(e) => setAt(+e.target.value)} />
        </div>
      )}
      <div>
        <p className="u-cap">What travels on the wire, byte by byte in hex. The first 5 bytes (outlined) are a header that is not secret. Everything after it looks like noise.{attack === "flip" ? " The changed byte is marked." : ""}</p>
        <p className="tls-bytes mono" aria-label={`The record: ${rec.length} bytes`}>{cells}</p>
      </div>
      <p className="u-verdict tls-verdict" role="status" aria-live="polite">
        {ok ? <CheckCircle width={20} height={20} weight="fill" aria-hidden /> : <XCircle width={20} height={20} weight="fill" aria-hidden />}
        <span>{verdict}</span>
      </p>
    </section>
  )
}
