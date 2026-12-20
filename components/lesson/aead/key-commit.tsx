"use client"
// Key commitment: one ciphertext and tag that AES-GCM opens under two different keys, and the fix of storing a key check.
import { useId, useMemo, useState } from "react"
import { WarningCircle, XCircle } from "@phosphor-icons/react"
import { ENC_KEY, NONCE, commitCollision, fromHex, fromText, gcmOpen, hmacSha256, sameTag, text } from "@/lib/aead"
import { Run } from "./bytes"
import "./ae.css"

const KEY_B = fromHex("a0a1a2a3a4a5a6a7a8a9aaabacadaeaf")
const commit = (key: number[]) => hmacSha256(key, fromText("key commitment"))

export function KeyCommit() {
  const uid = useId()
  const [check, setCheck] = useState(false)
  const d = useMemo(() => {
    const c = commitCollision(ENC_KEY, KEY_B, NONCE, fromText("PAY 100 TO ALICE"), fromText("PAY 900 TO MALLO"))
    return { ...c, a: gcmOpen(c.ct, c.tag, ENC_KEY, NONCE), b: gcmOpen(c.ct, c.tag, KEY_B, NONCE), stored: commit(ENC_KEY) }
  }, [])
  const row = (name: string, key: number[], pt: number[] | null, from: number) => {
    const rejected = check && !sameTag(commit(key), d.stored)
    const ok = !!pt && !rejected
    return (
      <div className="ae-card">
        <h3>Opened with key {name}</h3>
        <p className="ae-line"><b>Key {name}</b> <Run bytes={key} tone="key" label={`Key ${name}`} limit={16} /></p>
        <p className="ae-verdict is-ok">{ok ? <WarningCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}<span>{ok ? "Tag fits: accepted" : rejected ? "Key check fails: rejected" : "Tag does not fit: rejected"}</span></p>
        {ok && <p className="ae-msg">{text(pt!.slice(from, from + 16))}</p>}
        {ok && <p className="u-cap">{from === 0 ? "Bytes 0 to 15 of the plaintext. The rest is noise." : "Bytes 16 to 31 of the plaintext. Bytes 0 to 15 and the rest are noise."}</p>}
      </div>
    )
  }
  return (
    <section className="ae-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>One ciphertext, two keys</p>
      <div className="ae-out">
        <p className="ae-line"><b>Ciphertext</b> <Run bytes={d.ct} tone="lock" label="Ciphertext, 48 bytes" limit={16} /></p>
        <p className="ae-line"><b>Tag</b> <Run bytes={d.tag} tone="key" label="Tag" /></p>
        <p className="u-cap">The attacker chose both keys and built these 48 bytes, using the maths of the tag (see the GCM tag note in level 2).</p>
      </div>
      <label className="u-toggle"><input type="checkbox" checked={check} onChange={(e) => setCheck(e.target.checked)} /> Store a key check with the record, and verify it first</label>
      <div className="ae-cols" aria-live="polite">
        {row("A", ENC_KEY, d.a, 0)}
        {row("B", KEY_B, d.b, 16)}
      </div>
      <p className="u-verdict">{check ? "The key check is an HMAC made from the key. Key B gives a different value, so the record is refused before the tag matters." : "Both keys open the same bytes and each shows a message the attacker chose. Whoever holds only one of the keys cannot see that the other reading exists."}</p>
    </section>
  )
}
