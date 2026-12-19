"use client"
// "Someone is listening" figure for level 1: the same 16 characters, in the clear and locked with real AES.
import { useId, useMemo, useState } from "react"
import { EXAMPLE, encrypt, parseBlock, toHex } from "@/lib/aes"
import "./intro-lock.css"

const KEY = parseBlock(EXAMPLE.key)!
const KEY_HEX = KEY.map((b) => b.toString(16).padStart(2, "0"))

export function IntroLock() {
  const uid = useId()
  const [text, setText] = useState("meet me at nine!")
  const [locked, setLocked] = useState(false)

  const sent = useMemo(() => text.slice(0, 16).replace(/[^\x20-\x7e]/g, "?").padEnd(16, " "), [text])
  const bytes = useMemo(() => parseBlock(sent)!, [sent])
  const out = useMemo(() => toHex(encrypt(bytes, KEY)).match(/../g)!, [bytes])

  return (
    <figure className="il u-panel">
      <div className="il-ctl">
        <div className="u-field il-msg">
          <label htmlFor={`${uid}-msg`}>Your message (16 characters)</label>
          <input id={`${uid}-msg`} value={text} maxLength={16} spellCheck={false} onChange={(e) => setText(e.target.value)} />
        </div>
        <label className="u-toggle">
          <input type="checkbox" checked={locked} onChange={(e) => setLocked(e.target.checked)} />
          Lock it with the key
        </label>
      </div>

      <div className="il-row il-data">
        <p className="il-label">What you send</p>
        <ol aria-label={`Your message: ${sent}`}>{Array.from(sent, (c, i) => <li key={i} aria-hidden>{c === " " ? "\u00a0" : c}</li>)}</ol>
      </div>
      {locked && (
        <div className="il-row il-key">
          <p className="il-label">The key, known only to you and your friend</p>
          <ol aria-label={`The key: ${KEY_HEX.join(" ")}`}>{KEY_HEX.map((h, i) => <li key={i} aria-hidden>{h}</li>)}</ol>
        </div>
      )}
      <div className={`il-row ${locked ? "il-lock" : "il-data"}`} role="status">
        <p className="il-label">What the listener on the wire sees</p>
        <ol aria-label={locked ? `Locked bytes: ${out.join(" ")}` : `The message in the clear: ${sent}`}>
          {locked ? out.map((h, i) => <li key={i} aria-hidden>{h}</li>) : Array.from(sent, (c, i) => <li key={i} aria-hidden>{c === " " ? "\u00a0" : c}</li>)}
        </ol>
      </div>
      <p className="u-cap">
        {locked
          ? "Locked with real AES. Edit one letter above and nearly every byte below changes. Your friend runs the same steps backwards with the same key and gets your message back."
          : "Anyone who can see the wire can read this. Switch the lock on."}
      </p>
    </figure>
  )
}
