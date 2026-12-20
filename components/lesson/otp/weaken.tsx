"use client"
// Break-it lab: weaken the pad. A short key that repeats, or key bytes from a small alphabet, and see which messages can still be the answer.
import { useMemo, useState } from "react"
import { EXAMPLE, ANY_BYTE, LOWER, WEAK_ANY, WEAK_LOWER, candidates, encrypt, repeat, text, weaken } from "@/lib/otp"
import { Row, group } from "./parts"

const LENGTHS = [1, 2, 3, 6]
const ALL = 256 ** 6
const CAPS = 26 ** 6

export function OtpWeaken() {
  const [n, setN] = useState(6)
  const [lower, setLower] = useState(false)
  const r = useMemo(() => {
    const key = (lower ? WEAK_LOWER : WEAK_ANY).slice(0, n)
    const alpha = lower ? LOWER : ANY_BYTE
    const full = repeat(key, 6)
    const cipher = encrypt(text(EXAMPLE.message), full)!
    const w = weaken(cipher, n, alpha)
    return { full, cipher, w, list: w.readable <= 20 ? candidates(cipher, n, alpha, 20) : [] }
  }, [n, lower])
  const rule = r.w.possible < ALL ? `1 in ${group(Math.round(ALL / r.w.possible))}` : "all"
  const keep = Math.round((r.w.readable / CAPS) * 100)
  const verdict =
    r.w.readable === CAPS
      ? "Every capital-letter message of six letters is still possible. There is nothing to find: this is the one-time pad."
      : r.list.length
        ? `Only ${r.w.readable} capital-letter messages fit, and you can read the whole list. Only one reads as a word: ATTACK. The attacker has found the message.`
        : r.w.readable < 1000
          ? `Only ${group(r.w.readable)} capital-letter messages fit, a short list a person can read.`
          : `${group(r.w.readable)} capital-letter messages fit, ${keep}% of all ${group(CAPS)}. Most of the six-letter space is already ruled out, and the attacker can search the rest by looking for real words.`
  return (
    <section className="otp-fig u-panel" aria-label="Weaken the pad and count what is left">
      <fieldset className="otp-seg">
        <legend>How many key bytes (repeated to cover the 6 letters)</legend>
        {LENGTHS.map((k) => (
          <button key={k} type="button" className="u-btn-quiet" aria-pressed={n === k} onClick={() => setN(k)}>{k} byte{k === 1 ? "" : "s"}{k === 6 ? " (a real pad)" : ""}</button>
        ))}
      </fieldset>
      <label className="u-toggle"><input type="checkbox" checked={lower} onChange={(e) => setLower(e.target.checked)} /> Key bytes are random lowercase letters only</label>
      <Row label="Key, repeated over the message" bytes={r.full} tone="key" />
      <Row label="Locked message the attacker sees" bytes={r.cipher} tone="lock" />
      <div className="u-stats">
        <p><b className="otp-num">{group(r.w.possible)}</b><span>different keys, so this many different messages are still possible</span></p>
        <p><b className="otp-num">{group(r.w.readable)}</b><span>of those are six capital letters (out of {group(CAPS)})</span></p>
        <p><b className="otp-num">{rule}</b><span>of the {group(ALL)} six-byte messages can still be the answer</span></p>
      </div>
      {r.list.length > 0 && <p className="otp-read otp-mono" aria-label="Messages that still fit">{r.list.join("  ")}</p>}
      <p className="u-verdict" role="status" aria-live="polite">{verdict}</p>
    </section>
  )
}
