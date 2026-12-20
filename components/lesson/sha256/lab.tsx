"use client"
// Level-4 labs. LengthExtension: forge a valid tag without the secret. Birthday: find two messages with the same short digest.
import { useId, useMemo, useState } from "react"
import { extend, fromText, hmac, sha256, toHex } from "@/lib/sha256"
import "./sha256.css"
import "./lab.css"

const SECRET = fromText("s3cret-key-16byt") // 16 bytes the attacker never sees
const MSG = fromText("amount=100&to=alice")
const printable = (b: number) => (b >= 32 && b < 127 && b !== 92 ? String.fromCharCode(b) : `\\x${b.toString(16).padStart(2, "0")}`)

export function LengthExtension() {
  const uid = useId()
  const [extra, setExtra] = useState("&amount=9999")
  const [guess, setGuess] = useState(16)
  const [safe, setSafe] = useState(false)

  const r = useMemo(() => {
    const serverTag = (m: number[]) => (safe ? hmac(SECRET, m) : sha256([...SECRET, ...m]))
    const tag = serverTag(MSG)
    const f = extend(tag, guess, MSG, fromText(extra))
    const expected = serverTag(f.message)
    return { tag, f, ok: toHex(expected) === toHex(f.tag) }
  }, [extra, guess, safe])

  return (
    <section className="sh-lab u-panel" aria-label="Length extension lab">
      <p className="sh-lab-know"><span className="u-cap">The attacker sees</span><span>message <b className="mono">{String.fromCharCode(...MSG)}</b></span><span className="mono sh-wrap">tag {toHex(r.tag)}</span></p>
      <fieldset className="sh-lab-ctl">
        <legend className="sr-only">Attack settings</legend>
        <div className="u-field"><label htmlFor={`${uid}-x`}>Text to add</label><input id={`${uid}-x`} value={extra} maxLength={60} onChange={(e) => setExtra(e.target.value)} autoComplete="off" spellCheck={false} /></div>
        <div className="u-field"><label htmlFor={`${uid}-g`}>Guess for the secret&apos;s length (bytes)</label><input id={`${uid}-g`} type="number" min={1} max={64} value={guess} onChange={(e) => setGuess(Math.max(1, Math.min(64, Math.trunc(+e.target.value) || 1)))} /></div>
        <label className="u-toggle"><input type="checkbox" checked={safe} onChange={(e) => setSafe(e.target.checked)} /> Server uses HMAC instead of hashing secret then message</label>
      </fieldset>
      <div className="sh-lab-out">
        <p><span className="u-cap">Forged message ({r.f.message.length} bytes, the added padding shown as escapes)</span><span className="mono sh-wrap">{r.f.message.map(printable).join("")}</span></p>
        <p><span className="u-cap">Forged tag, made without the secret</span><span className="mono sh-wrap">{toHex(r.f.tag)}</span></p>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {r.ok
          ? "Accepted. The server recomputes the tag over the forged message and gets the same value. The attacker never learned the secret."
          : safe
            ? "Rejected. HMAC hashes twice and the outer hash hides the running value, so the tag does not let anyone carry on hashing."
            : "Rejected. The padding in the forged message depends on the secret's length, and this guess is wrong. Try 16."}
      </p>
    </section>
  )
}

const FIRST32 = (d: number[]) => ((d[0] << 24) | (d[1] << 16) | (d[2] << 8) | d[3]) >>> 0

export function Birthday() {
  const uid = useId()
  const [bits, setBits] = useState(16)
  const [done, setDone] = useState<{ bits: number; tries: number; a: string; b: string; short: string } | null>(null)

  function find() {
    const seen = new Map<number, number>()
    for (let i = 0; ; i++) {
      const v = FIRST32(sha256(fromText(`msg-${i}`))) >>> (32 - bits)
      const j = seen.get(v)
      if (j !== undefined) {
        setDone({ bits, tries: i + 1, a: `msg-${j}`, b: `msg-${i}`, short: v.toString(16).padStart(Math.ceil(bits / 4), "0") })
        return
      }
      seen.set(v, i)
    }
  }
  const fresh = done && done.bits === bits

  return (
    <section className="sh-lab u-panel" aria-label="Birthday collision lab">
      <fieldset className="sh-lab-ctl">
        <legend className="sr-only">Collision settings</legend>
        <div className="u-field">
          <label htmlFor={`${uid}-b`}>Keep only the first {bits} bits of the digest</label>
          <input id={`${uid}-b`} className="u-range" type="range" min={8} max={28} step={2} value={bits} onChange={(e) => setBits(+e.target.value)} aria-valuetext={`${bits} bits`} />
        </div>
        <button type="button" className="u-btn" onClick={find}>Hash until two collide</button>
      </fieldset>
      <div className="u-stats" role="status" aria-live="polite">
        {fresh ? (
          <>
            <p><b className="num">{done.tries.toLocaleString("en-US")}</b><span>messages hashed</span></p>
            <p><b className="num">{Math.round(2 ** (bits / 2)).toLocaleString("en-US")}</b><span>2^{bits / 2}, the rough guess</span></p>
            <p><b className="num">{(2 ** bits).toLocaleString("en-US")}</b><span>possible short digests</span></p>
          </>
        ) : <p style={{ gridColumn: "1 / -1" }}><span>Press the button to run it.</span></p>}
      </div>
      <p className="u-verdict" role="status">
        {fresh ? `"${done.a}" and "${done.b}" both start with ${done.short}. Not a break of SHA-256, only of its first ${bits} bits. Collisions appear after about the square root of the number of possible values.` : `With ${bits} bits there are ${(2 ** bits).toLocaleString("en-US")} possible short digests.`}
      </p>
    </section>
  )
}
