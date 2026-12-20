"use client"
// Lab: change a message you know without the pad. XOR (known ⊕ wanted) into the ciphertext.
import { useId, useMemo, useState } from "react"
import { WarningCircle } from "@phosphor-icons/react"
import { EXAMPLE, decrypt, encrypt, show, tamper, text, xor } from "@/lib/otp"
import { Op, Row } from "./parts"

const KNOWN = text(EXAMPLE.message)
const C = encrypt(KNOWN, EXAMPLE.pad)!
const OK = /^[\x20-\x7e]{6}$/
const ONE_BIT = (() => { const m = KNOWN.slice(); m[5] ^= 1; return show(m) })()

export function OtpTamper() {
  const uid = useId()
  const [typed, setTyped] = useState(EXAMPLE.other)
  const [last, setLast] = useState(EXAMPLE.other)
  const valid = OK.test(typed)
  const wanted = valid ? typed : last
  const r = useMemo(() => {
    const mask = xor(KNOWN, text(wanted)), forged = tamper(C, KNOWN, text(wanted))
    const opened = decrypt(forged, EXAMPLE.pad)!
    const changedBytes = mask.filter((b) => b !== 0).length
    return { mask, forged, opened: show(opened), changedBytes, changedBits: mask.reduce((n, b) => n + b.toString(2).replace(/0/g, "").length, 0) }
  }, [wanted])
  const set = (v: string) => { setTyped(v); if (OK.test(v)) setLast(v) }
  return (
    <section className="otp-fig u-panel" aria-label="Change a locked message without the pad">
      <div className="otp-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-w`}>You know the message was ATTACK. Change it into (6 characters)</label>
          <input id={`${uid}-w`} className="otp-text" value={typed} maxLength={6} spellCheck={false} autoComplete="off" aria-invalid={!valid} onChange={(e) => set(e.target.value)} />
        </div>
        <button type="button" className="u-btn-quiet" aria-pressed={wanted === EXAMPLE.other} onClick={() => set(EXAMPLE.other)}>DEFEND</button>
        <button type="button" className="u-btn-quiet" aria-pressed={wanted === ONE_BIT} onClick={() => set(ONE_BIT)}>Flip one bit ({ONE_BIT})</button>
      </div>
      <p className="u-err" hidden={valid}><WarningCircle size={16} aria-hidden /> Type exactly 6 letters, digits or symbols. Showing {last} until then.</p>
      <Row label="Locked message, as sent" bytes={C} tone="lock" />
      <Op>⊕ the change: ATTACK ⊕ your message</Op>
      <Row label="The change (the pad is not needed to make it)" bytes={r.mask} tone="data" />
      <Op>=</Op>
      <Row label="Forged locked message" bytes={r.forged} tone="lock" hot={r.mask.flatMap((b, i) => (b ? [i] : []))} />
      <p className="otp-read" role="status" aria-live="polite">
        The receiver, using the real pad, reads <b className="otp-mono">{r.opened}</b>. {r.changedBytes === 0 ? "Nothing was changed." : `${r.changedBits} bit${r.changedBits === 1 ? "" : "s"} flipped in ${r.changedBytes} byte${r.changedBytes === 1 ? "" : "s"}, and exactly those bits flipped in the message.`}
      </p>
    </section>
  )
}
