"use client"
// What HMAC does to a key of any length: pad it with zeros to 64 bytes, or hash it first when it is longer than 64.
import { useId, useState } from "react"
import { keyBlock, BLOCK } from "@/lib/hmac"
import "./hm.css"

export function KeyLength() {
  const uid = useId()
  const [len, setLen] = useState(10)
  const key = Array.from({ length: len }, (_, i) => (i * 7 + 3) & 255)
  const block = keyBlock(key)
  const hashed = len > BLOCK
  const used = hashed ? 32 : len // bytes of the block that come from the key
  const zeros = BLOCK - used
  const cells = Array.from({ length: BLOCK }, (_, i) => (i < used ? (hashed ? "is-hashed" : "is-key") : "is-zero"))
  const text = hashed
    ? `A ${len}-byte key is longer than 64, so it is hashed first. SHA-256 gives 32 bytes, and ${zeros} zero bytes follow.`
    : len === BLOCK
      ? "A 64-byte key fits the block exactly. Nothing is added."
      : `A ${len}-byte key gets ${zeros} zero bytes after it.`
  return (
    <section className="hm-keylen u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>The key block</p>
      <div className="u-field">
        <label htmlFor={`${uid}-r`}>Key length: {len} bytes</label>
        <input id={`${uid}-r`} className="u-range" type="range" min={0} max={140} value={len} onChange={(e) => setLen(+e.target.value)} aria-valuetext={`${len} bytes`} />
      </div>
      <div className="hm-cells" aria-hidden>
        {cells.map((c, i) => <i key={i} className={c} />)}
      </div>
      <p className="u-cap">The 64 boxes are the 64 bytes of the key block. Solid boxes come from the key{hashed ? " (its hash)" : ""}, dashed boxes are zero bytes. The block is always {block.length} bytes.</p>
      <p className="u-verdict" role="status" aria-live="polite">{text}</p>
    </section>
  )
}
