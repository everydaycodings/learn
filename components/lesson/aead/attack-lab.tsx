"use client"
// The reader is the listener in the middle. Choose how the sender sealed the message, choose an edit, see what the receiver does.
// Used with all schemes (break-it lab) and with the encrypt-then-MAC coverage variants.
import { useId, useMemo, useState } from "react"
import { CheckCircle, WarningCircle, XCircle } from "@phosphor-icons/react"
import {
  HEADER_TEXT, MESSAGE_TEXT, flipTo, fromText, mteOracle, open, pack, seal, shiftBoundary, text, unpack,
  type Cover, type Result, type Scheme, type Sealed,
} from "@/lib/aead"
import { Run } from "./bytes"
import "./ae.css"

type SchemeId = "none" | "eam" | "mte" | "etm-ct" | "etm-nohdr" | "etm-nononce" | "etm-nolen" | "etm"
const SCHEMES: Record<SchemeId, { label: string; scheme: Scheme; cover: Cover }> = {
  none: { label: "Encryption only", scheme: "none", cover: { header: false, nonce: false, lengths: false } },
  eam: { label: "Encrypt-and-MAC", scheme: "eam", cover: { header: false, nonce: false, lengths: false } },
  mte: { label: "MAC-then-encrypt (CBC)", scheme: "mte", cover: { header: false, nonce: false, lengths: false } },
  "etm-ct": { label: "Encrypt-then-MAC, ciphertext only", scheme: "etm", cover: { header: false, nonce: false, lengths: false } },
  "etm-nohdr": { label: "Encrypt-then-MAC, no header", scheme: "etm", cover: { header: false, nonce: true, lengths: true } },
  "etm-nononce": { label: "Encrypt-then-MAC, no nonce", scheme: "etm", cover: { header: true, nonce: false, lengths: true } },
  "etm-nolen": { label: "Encrypt-then-MAC, no lengths", scheme: "etm", cover: { header: true, nonce: true, lengths: false } },
  etm: { label: "Encrypt-then-MAC, everything covered", scheme: "etm", cover: { header: true, nonce: true, lengths: true } },
}
type AttackId = "amount" | "header" | "nonce" | "tag" | "boundary" | "guess" | "replay"
const ATTACKS: Record<AttackId, string> = {
  amount: "Change the amount to 900",
  header: "Change the header to row=42",
  nonce: "Change one byte of the nonce",
  tag: "Change one bit of the tag",
  boundary: "Move the header boundary by one byte",
  guess: "Ask 256 questions (last letter)",
  replay: "Send an exact copy again",
}
const dots = (b: number[] | null) => (b ? text(b) : null)

export function AttackLab({ schemes, initial }: { schemes: SchemeId[]; initial: SchemeId }) {
  const uid = useId()
  const [sid, setSid] = useState<SchemeId>(initial)
  const [attack, setAttack] = useState<AttackId>("amount")
  const { scheme, cover } = SCHEMES[sid]

  const available = (Object.keys(ATTACKS) as AttackId[]).filter((a) => {
    if (a === "tag") return scheme === "eam" || scheme === "etm"
    if (a === "boundary") return scheme === "etm"
    if (a === "guess") return scheme === "mte"
    return true
  })
  const chosen: AttackId = available.includes(attack) ? attack : "amount"

  const r = useMemo(() => {
    const sent: Sealed = seal(scheme, fromText(MESSAGE_TEXT), fromText(HEADER_TEXT), cover)
    let got: Sealed = sent
    if (chosen === "amount") got = scheme === "mte" ? { ...sent, iv: flipTo(sent.iv, 4, "100", "900") } : { ...sent, ct: flipTo(sent.ct, 4, "100", "900") } // CBC: the IV edits the first block
    else if (chosen === "header") got = { ...sent, header: fromText("v1|row=42") }
    else if (chosen === "nonce") got = { ...sent, iv: sent.iv.map((v, i) => (i === 0 ? v ^ 1 : v)) }
    else if (chosen === "tag") got = { ...sent, tag: sent.tag.map((v, i) => (i === 0 ? v ^ 1 : v)) }
    else if (chosen === "boundary") got = unpack(shiftBoundary(pack(sent)))
    if (chosen === "guess") {
      const o = mteOracle(sent)
      return { guess: o, sent, got, result: null as Result | null, changed: true }
    }
    const result: Result = open(scheme, got, cover)
    const changed = chosen !== "replay"
    return { guess: null, sent, got, result, changed }
  }, [scheme, cover, chosen])

  const res = r.result
  const forged = !!res && res.ok && r.changed && (dots(res.plaintext) !== MESSAGE_TEXT || text(r.got.header) !== HEADER_TEXT)
  const verdict = (() => {
    if (r.guess) {
      const g = r.guess
      return `${g.badPadding} replies said "bad padding" and ${g.other} said something else. That one guess made the padding valid, and it gives away the letter ${text([g.recovered])}. The receiver's two different error messages are the leak.`
    }
    if (!res) return ""
    if (!r.changed) return "Accepted, and it is exactly what the sender sent. A copy of a genuine message passes every check here. Stopping copies needs a counter or a time inside what is sealed."
    if (res.ok) {
      const sameAll = dots(res.plaintext) === MESSAGE_TEXT && text(r.got.header) === HEADER_TEXT
      if (sameAll) return "Accepted, but nothing the receiver acts on changed. The edit was to something this scheme does not use."
      return scheme === "none"
        ? "Forgery. There is no tag at all, so nothing can notice the change."
        : "Forgery. The receiver accepted something the sender never sent: the changed part was not covered by the tag."
    }
    return res.decryptedFirst
      ? `Rejected (${res.reason}). But this receiver had to decrypt the bytes first, and the check came after. Anything it did with them in between was done on data the attacker shaped.`
      : "Rejected. The tag did not fit, so the receiver stopped before it decrypted anything."
  })()

  return (
    <section className="ae-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Edit a sealed message as the listener in the middle</p>
      <fieldset className="ae-ctl">
        <legend>How the sender sealed it</legend>
        <div className="ae-pick">
          {schemes.map((s) => <button key={s} type="button" className="u-btn-quiet" aria-pressed={sid === s} onClick={() => setSid(s)}>{SCHEMES[s].label}</button>)}
        </div>
      </fieldset>
      <fieldset className="ae-ctl">
        <legend>What you change on the way</legend>
        <div className="ae-pick">
          {available.map((a) => <button key={a} type="button" className="u-btn-quiet" aria-pressed={chosen === a} onClick={() => setAttack(a)}>{ATTACKS[a]}</button>)}
        </div>
      </fieldset>

      <div className="ae-out">
        <p className="ae-line"><b>Header</b> <span className="mono">{text(r.got.header)}</span></p>
        <p className="ae-line"><b>{scheme === "mte" ? "IV" : "Nonce"}</b> <Run bytes={r.got.iv} tone="data" label="Nonce or IV as received" limit={16} mark={(i) => r.got.iv[i] !== r.sent.iv[i]} /></p>
        <p className="ae-line"><b>Ciphertext</b> <Run bytes={r.got.ct} tone="lock" label="Ciphertext as received" limit={16} mark={(i) => r.got.ct[i] !== r.sent.ct[i]} /></p>
        {r.got.tag.length > 0 && <p className="ae-line"><b>Tag</b> <Run bytes={r.got.tag} tone="key" label="Tag as received" limit={8} mark={(i) => r.got.tag[i] !== r.sent.tag[i]} /></p>}
      </div>

      <div className="ae-card" aria-live="polite">
        <h3>What the receiver does</h3>
        {res ? (
          <>
            <p className="ae-verdict is-ok">
              {res.ok ? (forged ? <WarningCircle size={20} weight="fill" aria-hidden /> : <CheckCircle size={20} weight="fill" aria-hidden />) : <XCircle size={20} weight="fill" aria-hidden />}
              <span>{res.ok ? "Accepted" : `Rejected: ${res.reason}`}</span>
            </p>
            <p className="ae-line"><b>Plaintext it holds</b> <span className="mono">{dots(res.plaintext) ?? "(none, nothing was decrypted)"}</span></p>
            <p className="ae-line"><b>Decrypted before checking</b> <span>{scheme === "none" ? "yes, and it never checks" : res.decryptedFirst ? "yes" : "no"}</span></p>
          </>
        ) : null}
        <p className="u-verdict">{verdict}</p>
      </div>
    </section>
  )
}
