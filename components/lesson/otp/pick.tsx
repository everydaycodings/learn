"use client"
// Level 1 figure: type any six characters; the figure computes the key that makes the fixed ciphertext open to them.
import { useId, useMemo, useState } from "react"
import { WarningCircle } from "@phosphor-icons/react"
import { EXAMPLE, decrypt, encrypt, keyFor, show, text, toHex } from "@/lib/otp"
import { Op, Row, group } from "./parts"

const CIPHER = encrypt(text(EXAMPLE.message), EXAMPLE.pad)!
const OK = /^[\x20-\x7e]{6}$/
const TOTAL = 256 ** 6

export function OtpPick() {
  const uid = useId()
  const [typed, setTyped] = useState(EXAMPLE.other)
  const valid = OK.test(typed)
  const [last, setLast] = useState(EXAMPLE.other)
  const wanted = valid ? typed : last
  const r = useMemo(() => {
    const key = keyFor(CIPHER, text(wanted))
    return { key, opened: show(decrypt(CIPHER, key)!), real: toHex(key) === toHex(EXAMPLE.pad) }
  }, [wanted])
  const set = (v: string) => { setTyped(v); if (OK.test(v)) setLast(v) }

  return (
    <section className="otp-fig u-panel" aria-label="Pick any message and find the key that proves it">
      <div className="otp-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-m`}>Pick any message of exactly 6 characters</label>
          <input id={`${uid}-m`} className="otp-text" value={typed} maxLength={6} spellCheck={false} autoComplete="off" aria-invalid={!valid} aria-describedby={`${uid}-e`} onChange={(e) => set(e.target.value)} />
        </div>
        {[EXAMPLE.message, EXAMPLE.other, "RETIRE", "BANANA"].map((m) => (
          <button key={m} type="button" className="u-btn-quiet" aria-pressed={wanted === m} onClick={() => set(m)}>{m}</button>
        ))}
      </div>
      <p id={`${uid}-e`} className="u-err" hidden={valid}>
        <WarningCircle size={16} aria-hidden /> Type exactly 6 letters, digits or symbols. Showing {last} until then.
      </p>
      <Row label="The locked message that was sent" bytes={CIPHER} tone="lock" />
      <Op>⊕ the key you just found</Op>
      <Row label="A key that proves it" bytes={r.key} tone="key" />
      <Op>=</Op>
      <Row label="What the locked message opens to" bytes={text(r.opened)} tone="data" letters={r.opened} />
      <p className="otp-read" role="status" aria-live="polite">
        With the key {toHex(r.key)} the locked message {toHex(CIPHER)} opens to {r.opened}.
        {r.real ? " That is the real pad, so it is the real message." : " This key was made up just now, and nothing about it looks wrong."}
      </p>
      <div className="u-stats">
        <p><b className="otp-num">{group(TOTAL)}</b><span>possible 6-byte keys</span></p>
        <p><b className="otp-num">{group(TOTAL)}</b><span>6-byte messages, one key each</span></p>
        <p><b>0</b><span>messages ruled out by seeing the locked bytes</span></p>
      </div>
    </section>
  )
}
