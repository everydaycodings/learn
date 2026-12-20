"use client"
// "Try to break it": the same key and nonce used for two messages. Real ChaCha20, the RFC 8439 AEAD key and nonce.
import { useId, useMemo, useState } from "react"
import { RFC, encrypt, text } from "@/lib/chacha"
import "./cc.css"

const P1 = text("meet me at the bridge at nine")
const P2 = text("the vault opens at midnight!!")
const OTHER_NONCE = RFC.aeadNonce.map((b, i) => (i === 11 ? b ^ 1 : b))
const hx = (b: number) => b.toString(16).padStart(2, "0")
const show = (b: number[]) => b.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : "·")).join("")

export function NonceReuse() {
  const uid = useId()
  const [fresh, setFresh] = useState(false)
  const [crib, setCrib] = useState("meet me")

  const r = useMemo(() => {
    const c1 = encrypt(RFC.aeadKey, 1, RFC.aeadNonce, P1)
    const c2 = encrypt(RFC.aeadKey, 1, fresh ? OTHER_NONCE : RFC.aeadNonce, P2)
    const x = c1.map((b, i) => b ^ c2[i])
    const guess = text(crib.slice(0, 29))
    const got = guess.map((g, i) => x[i] ^ g)
    return { c1, c2, x, got, hit: got.every((b, i) => b === P2[i]) && got.length > 0 }
  }, [fresh, crib])

  return (
    <section className="cc-lab u-panel" aria-label="Reuse a nonce and read a message">
      <div className="cc-ctl">
        <label className="u-toggle">
          <input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} />
          Give message 2 a fresh nonce
        </label>
        <div className="u-field">
          <label htmlFor={`${uid}-c`}>Your guess for the start of message 1</label>
          <input id={`${uid}-c`} className="cc-text" value={crib} maxLength={29} spellCheck={false} onChange={(e) => setCrib(e.target.value)} />
        </div>
      </div>
      <div className="cc-box">
        <p className="u-cap">Message 1 locked: <span className="cc-mono cc-num">{r.c1.map(hx).join("")}</span></p>
        <p className="u-cap">Message 2 locked: <span className="cc-mono cc-num">{r.c2.map(hx).join("")}</span></p>
        <p className="u-cap">Both XORed together: <span className="cc-mono cc-num">{r.x.map(hx).join("")}</span></p>
      </div>
      <p className="cc-readout" role="status" aria-live="polite">
        XOR that with your guess and you read: <b className="cc-mono">{show(r.got)}</b>
      </p>
      <p className="u-verdict">
        {fresh ? "With a fresh nonce the two keystreams differ, so the XOR of the ciphertexts is noise and your guess reveals nothing." : r.hit && r.got.length > 0 ? "Your guess for message 1 was right, so you have just read the same number of characters of message 2, without the key." : "The keystream cancelled. Each letter you get right in message 1 shows the matching letter of message 2. Try the guess meet me at."}
      </p>
    </section>
  )
}
