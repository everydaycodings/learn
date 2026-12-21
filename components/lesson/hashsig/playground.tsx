"use client"
// Level 1: edit the message the verifier sees after the signature was made, and watch which secrets stop matching.
import { useId, useState } from "react"
import { H, MESSAGE, bitString, digestBits, toHex } from "@/lib/hashsig"
import { KEY, SIG } from "./data"
import { Columns } from "./columns"
import "./hashsig.css"

export function LamportPlayground() {
  const uid = useId()
  const [seen, setSeen] = useState(MESSAGE)
  const bits = digestBits(seen)
  const marks = bits.map((b, i) => toHex(H(SIG[i])) === toHex(KEY.pk[i][b]))
  const bad = marks.filter((m) => !m).length
  const signedBits = digestBits(MESSAGE)
  return (
    <section className="hs-play u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Check a signature against a message you can change</p>
      <p className="hs-line">The signer signed <b>{MESSAGE}</b>, whose digest is <span className="mono">{bitString(signedBits)}</span>. Their signature shows the amber cells marked &quot;sent&quot;.</p>
      <Columns cells={KEY.sk} kind="secret" bits={signedBits} state={(i, b) => (signedBits[i] === b ? "sent" : "kept")} label="The signer's secrets: one shown for each bit, one kept" />
      <div className="u-field">
        <label htmlFor={`${uid}-m`}>Message the verifier receives</label>
        <input id={`${uid}-m`} type="text" value={seen} maxLength={30} onChange={(e) => setSeen(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <p className="hs-line">The verifier hashes this message and reads the first 8 bits: <span className="mono">{bitString(bits)}</span>. For each bit it hashes the secret that was sent and looks for the result in the public hash for that bit.</p>
      <Columns cells={KEY.pk} kind="public" bits={bits} marks={marks} label="The public hashes, with a check for each bit" />
      <p className="u-verdict" role="status" aria-live="polite">
        {bad === 0
          ? seen === MESSAGE
            ? "Accepted: all 8 secrets match."
            : `Accepted, but this is not the message that was signed. Its digest starts with the same 8 bits, and a toy digest this short has only 256 possible values. A real key signs all 256 bits.`
          : `Rejected: ${bad} of 8 secrets do not match. Each wrong bit would need the other secret of its pair, and the signer never showed it.`}
      </p>
    </section>
  )
}
