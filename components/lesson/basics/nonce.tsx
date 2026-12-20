"use client"
// Send "Hi Bob" again and again: the hash repeats, the encrypted value repeats only if the nonce does.
import { useState } from "react"
import { DEMO_KEY, MESSAGE, MESSAGE_TEXT, demoNonce, seal, sha256, toHex } from "@/lib/basics"
import "./basics.css"

const HASH = toHex(sha256(MESSAGE))
const row = (nonce: number) => {
  const s = seal(MESSAGE, DEMO_KEY, demoNonce(nonce))
  return { nonce, ct: toHex(s.ct), tag: toHex(s.tag).slice(0, 8) }
}

export function NonceLab() {
  const [log, setLog] = useState([1, 2])
  const [next, setNext] = useState(3)
  const [fresh, setFresh] = useState(true)
  const rows = log.map(row)
  const sameHash = true // every row hashes the same bytes
  const distinct = new Set(rows.map((r) => r.ct)).size
  const send = () => {
    if (fresh) { setLog([...log, next].slice(-5)); setNext(next + 1) } else setLog([...log, 1].slice(-5))
  }
  return (
    <figure className="bsc-fig u-panel">
      <div className="bsc-ctl">
        <button type="button" className="u-btn" onClick={send}>Send &ldquo;{MESSAGE_TEXT}&rdquo; again</button>
        <label className="u-toggle"><input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} /> Use a fresh nonce each time</label>
        <button type="button" className="u-link" onClick={() => { setLog([1]); setNext(2) }}>Start over</button>
      </div>
      <ol className="bsc-log" aria-label="Messages sent so far">
        {rows.map((r, i) => (
          <li key={i}>
            <span>Send {i + 1}, nonce #{r.nonce}</span>
            <span className="bsc-val is-datav">hash {HASH.slice(0, 16)}…</span>
            <span className="bsc-val is-lockv">encrypted {r.ct} tag {r.tag}…</span>
          </li>
        ))}
      </ol>
      <p className="u-verdict" role="status">
        {sameHash && "The hash is the same every time. "}
        {distinct === rows.length
          ? `The encrypted value is different every time (${distinct} different values in ${rows.length} sends), so a listener cannot tell the messages are equal.`
          : `Some encrypted values repeat (${distinct} different in ${rows.length} sends). A listener can see that the same message was sent again, and with AES-GCM a repeated nonce under one key is far worse than that: real code never does it.`}
      </p>
    </figure>
  )
}
