"use client"
// Level 1: type a message, see the real ChaCha20 keystream for it, and the locked bytes. Counter changes the keystream.
import { useId, useMemo, useState } from "react"
import { RFC, block, text } from "@/lib/chacha"
import "./cc.css"

const hx = (b: number) => b.toString(16).padStart(2, "0")
const show = (c: string) => (c === " " ? "\u00a0" : c)

export function Keystream() {
  const uid = useId()
  const [msg, setMsg] = useState("meet me at nine!")
  const [counter, setCounter] = useState(1)
  const [unlock, setUnlock] = useState(false)

  const sent = useMemo(() => msg.slice(0, 16).replace(/[^\x20-\x7e]/g, "?"), [msg])
  const bytes = useMemo(() => text(sent), [sent])
  const stream = useMemo(() => block(RFC.key, counter, RFC.encNonce).slice(0, bytes.length), [counter, bytes.length])
  const locked = bytes.map((b, i) => b ^ stream[i])
  const back = locked.map((b, i) => b ^ stream[i])

  return (
    <figure className="cc-fig u-panel">
      <div className="cc-ctl">
        <div className="u-field">
          <label htmlFor={`${uid}-m`}>Your message (up to 16 characters)</label>
          <input id={`${uid}-m`} className="cc-text" value={msg} maxLength={16} spellCheck={false} onChange={(e) => setMsg(e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-c`}>Counter (which 64 bytes of keystream)</label>
          <select id={`${uid}-c`} value={counter} onChange={(e) => setCounter(+e.target.value)}>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <label className="u-toggle">
          <input type="checkbox" checked={unlock} onChange={(e) => setUnlock(e.target.checked)} />
          Unlock with the same keystream
        </label>
      </div>
      <div className="cc-bytes cc-data">
        <p className="cc-label">Message, one byte per character</p>
        <ol aria-label={`Message: ${sent}`}>{Array.from(sent, (c, i) => <li key={i} aria-hidden>{show(c)}</li>)}</ol>
      </div>
      <div className="cc-bytes cc-key">
        <p className="cc-label">Keystream, from the key, the nonce and counter {counter}</p>
        <ol aria-label={`Keystream: ${stream.map(hx).join(" ")}`}>{stream.map((b, i) => <li key={i} aria-hidden>{hx(b)}</li>)}</ol>
      </div>
      <div className="cc-bytes cc-lock" role="status">
        <p className="cc-label">Message XOR keystream: the locked bytes</p>
        <ol aria-label={`Locked bytes: ${locked.map(hx).join(" ")}`}>{locked.map((b, i) => <li key={i} aria-hidden>{hx(b)}</li>)}</ol>
      </div>
      {unlock && (
        <div className="cc-bytes cc-data">
          <p className="cc-label">Locked bytes XOR the same keystream: the message is back</p>
          <ol aria-label={`Unlocked: ${String.fromCharCode(...back)}`}>{back.map((b, i) => <li key={i} aria-hidden>{show(String.fromCharCode(b))}</li>)}</ol>
        </div>
      )}
      <p className="u-cap">
        Real ChaCha20 with the key 00 to 1f from the standard. Change one letter: only that one locked byte changes. Change the counter: all the locked bytes change, because the keystream is different. Equal letters give different bytes, because every position has its own keystream byte.
      </p>
    </figure>
  )
}
