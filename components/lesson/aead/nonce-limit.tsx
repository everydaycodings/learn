"use client"
// How likely is a repeated random nonce? The birthday bound for 96-bit and 192-bit nonces, from lib/aead.ts.
import { useId, useState } from "react"
import { log2Collision } from "@/lib/aead"
import "./ae.css"

const odds = (log2p: number) => {
  const k = -log2p
  if (k <= 0) return "likely"
  return k <= 52 ? `1 in ${(2 ** k).toLocaleString("en-US")}` : `1 in 2^${k}`
}

export function NonceLimit() {
  const uid = useId()
  const [e, setE] = useState(32)
  const [bits, setBits] = useState<96 | 192>(96)
  const p = log2Collision(e, bits)
  const n = 2 ** e
  return (
    <section className="ae-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Chance of a repeated random nonce</p>
      <div className="u-field">
        <label htmlFor={`${uid}-n`}>Messages sealed under one key: 2<sup>{e}</sup> = {n.toLocaleString("en-US")}</label>
        <input id={`${uid}-n`} className="u-range" type="range" min={10} max={64} value={e} onChange={(ev) => setE(+ev.target.value)} aria-valuetext={`2 to the ${e} messages`} />
      </div>
      <div role="group" aria-label="Nonce size" className="ae-pick">
        <button type="button" className="u-btn-quiet" aria-pressed={bits === 96} onClick={() => setBits(96)}>96-bit nonce (AES-GCM)</button>
        <button type="button" className="u-btn-quiet" aria-pressed={bits === 192} onClick={() => setBits(192)}>192-bit nonce (XChaCha20)</button>
      </div>
      <div className="ae-stats" aria-live="polite">
        <div className="ae-stat"><span className="u-cap">Chance that two nonces are equal</span><span className="num">{odds(p)}</span><span className="u-cap">about 2<sup>{p}</sup></span></div>
        <div className="ae-stat">
          <span className="u-cap">Against the NIST limit of 2<sup>32</sup> messages</span>
          <span className="num">{e <= 32 ? "Inside the limit" : "Past the limit"}</span>
          <span className="u-cap">{bits === 96 ? <>For random 96-bit nonces in AES-GCM, SP 800-38D allows 2<sup>32</sup> messages per key.</> : <>The 2<sup>32</sup> limit is for 96-bit nonces. A 192-bit nonce makes a repeat far less likely at this count.</>}</span>
        </div>
      </div>
    </section>
  )
}
