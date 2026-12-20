"use client"
// Level 1: the reader picks the amount they want, and the ciphertext edit that gets it is worked out and shown.
// Two receivers: one decrypts only, one checks the seal first.
import { useId, useMemo, useState } from "react"
import { ArrowCounterClockwise, WarningCircle, XCircle } from "@phosphor-icons/react"
import { MESSAGE_TEXT, flipTo, fromText, open, seal, text, toHex } from "@/lib/aead"
import { Msg, Run } from "./bytes"
import "./ae.css"

const NONE = seal("none")
const ETM = seal("etm")

export function FlipLab() {
  const uid = useId()
  const [amount, setAmount] = useState("900")
  const ok = /^\d{3}$/.test(amount)
  const r = useMemo(() => {
    if (!ok) return null
    const ct = flipTo(NONE.ct, 4, "100", amount)
    const xor = fromText("100").map((v, i) => v ^ fromText(amount)[i])
    const changed = ct.map((v, i) => (v !== NONE.ct[i] ? i : -1)).filter((i) => i >= 0)
    return { ct, xor, changed, plain: text(open("none", { ...NONE, ct }).plaintext!), sealed: open("etm", { ...ETM, ct }) }
  }, [amount, ok])

  return (
    <section className="ae-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Change the amount without the key</p>
      <div className="u-field">
        <label htmlFor={`${uid}-a`}>Amount you want the receiver to read (three digits)</label>
        <input id={`${uid}-a`} className="mono" value={amount} inputMode="numeric" maxLength={3} spellCheck={false} autoComplete="off" onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
        {!ok && <p className="u-err">Type exactly three digits, such as 900.</p>}
      </div>

      <div className="ae-out">
        <p className="ae-line"><b>Sender sent</b> <Run bytes={NONE.ct} tone="lock" label="Ciphertext the sender sent" /></p>
        <p className="ae-line"><b>Listener sends</b> <Run bytes={r ? r.ct : NONE.ct} tone="lock" label="Ciphertext the listener forwards" mark={(i) => !!r?.changed.includes(i)} /></p>
        <p className="u-cap">
          {r ? (r.changed.length ? `The listener XORs the old digits with the new ones (${toHex(r.xor)}) into the same place in the ciphertext. ${r.changed.length} of 16 bytes changed, and they never needed the key.` : "Same amount as before: nothing to change.") : "Waiting for three digits."}
        </p>
      </div>

      <div className="ae-cols" aria-live="polite">
        <div className="ae-card">
          <h3>Receiver 1: decrypts only</h3>
          <Msg text={r?.plain ?? MESSAGE_TEXT} base={MESSAGE_TEXT} />
          <p className="ae-verdict"><WarningCircle size={20} weight="fill" aria-hidden /> {r && r.plain !== MESSAGE_TEXT ? `Accepts it. It pays ${amount}.` : "Accepts it. Nothing was changed."}</p>
        </div>
        <div className="ae-card">
          <h3>Receiver 2: checks the seal first</h3>
          <p className="ae-msg">{r && r.sealed.ok ? MESSAGE_TEXT : "(nothing released)"}</p>
          <p className="ae-verdict is-ok">
            <XCircle size={20} weight="fill" aria-hidden /> {r && !r.sealed.ok ? "Rejects it. The seal covers the ciphertext, and the ciphertext changed." : "Accepts it. This is exactly what was sealed."}
          </p>
        </div>
      </div>
      <div className="ae-btns">
        <button type="button" className="u-link" onClick={() => setAmount("900")}><ArrowCounterClockwise size={14} aria-hidden /> Back to 900</button>
      </div>
    </section>
  )
}
