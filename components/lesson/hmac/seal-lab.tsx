"use client"
// Signature interaction: edit the message or the key the receiver uses, and watch the seal check pass or fail.
// Two kinds of seal: a plain hash, which anyone can recompute, and an HMAC, which needs the key.
import { useId, useMemo, useState } from "react"
import { ArrowCounterClockwise, CheckCircle, XCircle } from "@phosphor-icons/react"
import { EXAMPLE_KEY, EXAMPLE_MESSAGE, KEY_TEXT, MESSAGE_TEXT, bitDiff, fromText, hmacSha256, sha256, toHex } from "@/lib/hmac"
import "./hm.css"

type Mode = "hash" | "hmac"
const GUESS = fromText("guess-0000") // the key an attacker would have to invent
const seal = (mode: Mode, key: number[], msg: number[]) => (mode === "hash" ? sha256(msg) : hmacSha256(key, msg))

/** Hex of `a` with the characters that differ from `b` underlined. */
function Diff({ a, b }: { a: string; b: string }) {
  return <span className="hm-diff mono">{a.split("").map((c, i) => (c === b[i] ? c : <b key={i}>{c}</b>))}</span>
}

export function SealLab() {
  const uid = useId()
  const [mode, setMode] = useState<Mode>("hash")
  const [message, setMessage] = useState(MESSAGE_TEXT)
  const [keyText, setKeyText] = useState(KEY_TEXT)
  const [received, setReceived] = useState<number[]>(() => seal("hash", EXAMPLE_KEY, EXAMPLE_MESSAGE)) // the seal that travelled with the message
  const [resealed, setResealed] = useState(false)

  const r = useMemo(() => {
    const msg = fromText(message)
    const mine = seal(mode, fromText(keyText), msg)
    const ok = toHex(mine) === toHex(received)
    return { mine, ok, bits: bitDiff(mine, received), changed: message !== MESSAGE_TEXT, keyChanged: keyText !== KEY_TEXT }
  }, [mode, message, keyText, received])

  const pick = (m: Mode) => { setMode(m); setReceived(seal(m, EXAMPLE_KEY, EXAMPLE_MESSAGE)); setResealed(false) }
  const reset = () => { setMessage(MESSAGE_TEXT); setKeyText(KEY_TEXT); setReceived(seal(mode, EXAMPLE_KEY, EXAMPLE_MESSAGE)); setResealed(false) }
  // The attacker's best try: seal the edited message themselves. A hash needs no key. An HMAC does, so they must guess.
  const reseal = () => { setReceived(seal(mode, GUESS, fromText(message))); setResealed(true) }

  const mineHex = toHex(r.mine), recvHex = toHex(received)
  const verdict = (() => {
    if (r.ok && mode === "hash" && resealed) return "Seal valid, and it is a forgery. The attacker changed the message and made a new hash. No key was needed, so a plain hash proves nothing."
    if (r.ok && !r.changed && !r.keyChanged) return "Seal valid. This is exactly the message the sender sealed."
    if (r.ok) return "Seal valid. This message and key make the same seal."
    if (resealed) return "Seal broken, even though the attacker re-sealed. Without the real key they could only guess one, and the receiver's seal uses the real key."
    if (r.changed) return "Seal broken. The message is not the one that was sealed."
    return "Seal broken. The message is the same, but this key is not the one that sealed it."
  })()

  return (
    <section className="hm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Check a seal</p>
      <fieldset className="hm-ctl">
        <legend>How the seal is made</legend>
        <div className="hm-modes">
          <button type="button" className="u-btn-quiet" aria-pressed={mode === "hash"} onClick={() => pick("hash")}>Plain hash of the message</button>
          <button type="button" className="u-btn-quiet" aria-pressed={mode === "hmac"} onClick={() => pick("hmac")}>HMAC with a shared key</button>
        </div>
      </fieldset>

      <div className="hm-ctl is-two">
        <div className="u-field">
          <label htmlFor={`${uid}-m`}>Message as received</label>
          <input id={`${uid}-m`} className="mono" value={message} maxLength={60} spellCheck={false} autoComplete="off" onChange={(e) => setMessage(e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-k`}>Key the receiver checks with</label>
          <input id={`${uid}-k`} className="mono" value={mode === "hash" ? "(a plain hash has no key)" : keyText} disabled={mode === "hash"} maxLength={40} spellCheck={false} autoComplete="off" onChange={(e) => setKeyText(e.target.value)} />
        </div>
      </div>

      <div className="hm-out">
        <p className="hm-line"><b>Seal that came with it</b> <span className="mono">{recvHex.slice(0, 32)}…</span></p>
        <p className="hm-line"><b>Seal the receiver makes</b> <Diff a={mineHex.slice(0, 32)} b={recvHex.slice(0, 32)} /><span className="mono">…</span></p>
        <p className="u-cap">{r.ok ? "All 256 bits are the same." : `${r.bits} of 256 bits differ. Underlined characters are the ones that differ in the part shown.`}</p>
        <p className="hm-res" role="status" aria-live="polite">
          {r.ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
          <span>{r.ok ? "Seal valid" : "Seal broken"}</span>
        </p>
        <p className="u-verdict" aria-live="polite">{verdict}</p>
      </div>

      <div className="hm-btns">
        <button type="button" className="u-btn" onClick={reseal}>Attacker re-seals this message</button>
        <button type="button" className="u-link" onClick={reset}><ArrowCounterClockwise size={14} aria-hidden /> Reset</button>
      </div>
    </section>
  )
}
