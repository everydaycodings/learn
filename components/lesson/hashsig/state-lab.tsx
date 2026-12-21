"use client"
// Level 4 lab: a stateful signer with four one-time keys. Restore an old counter, sign again, and see what the attacker can do.
import { useId, useState } from "react"
import { HEIGHT, MESSAGE, digestBits, forgeSig, forgeableCount, grind, heldAt, known, knownCount, newSigner, rootOf, short, signNext, treeVerify, type Signer } from "@/lib/hashsig"
import { TREE } from "./data"
import "./hashsig.css"

const ROOT = rootOf(TREE)
const WISH = "PAY MALLORY 500"
const start = (): Signer => newSigner(TREE)

export function StateLab() {
  const uid = useId()
  const [signer, setSigner] = useState<Signer>(start)
  const [text, setText] = useState(MESSAGE)
  const sign = () => { setSigner((s) => signNext(s, text)); }
  const used = (i: number) => signer.issued.filter((x) => x.index === i)
  const twice = [0, 1, 2, 3].find((i) => new Set(used(i).map((x) => x.message)).size > 1)
  let attack: { held: number; signable: number; message: string | null; ok: boolean } | null = null
  if (twice !== undefined) {
    const held = heldAt(signer, twice)
    const k = known(held)
    const g = grind(WISH, k, 8, 20000)
    const sig = g ? forgeSig(held, digestBits(g.message)) : null
    const ok = !!(g && sig && treeVerify(ROOT, HEIGHT, g.message, { ...signer.issued.find((x) => x.index === twice)!.sig, sig }))
    attack = { held: knownCount(k), signable: forgeableCount(k), message: g ? g.message : null, ok }
  }
  const done = signer.next >= 4
  return (
    <section className="hs-state u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>A stateful signer with four one-time keys</p>
      <div className="u-field">
        <label htmlFor={`${uid}-m`}>Message to sign next</label>
        <input id={`${uid}-m`} type="text" value={text} maxLength={30} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <div className="hs-seg">
        <button type="button" className="u-btn" onClick={sign} disabled={done}>Sign with key {Math.min(signer.next, 3)}</button>
        <button type="button" className="u-btn-quiet" onClick={() => setSigner((s) => ({ ...s, next: 0 }))} disabled={signer.next === 0}>Restore the old counter (back to 0)</button>
        <button type="button" className="u-btn-quiet" onClick={() => setSigner(start())}>Start over</button>
      </div>
      <p className="hs-line">The signer&apos;s counter says the next unused key is <b>{done ? "none: all 4 are used" : `key ${signer.next}`}</b>. The public key is the root, <span className="mono">{short(ROOT)}</span>…, and does not change.</p>
      {signer.issued.length > 0 && (
        <table className="hs-log">
          <caption className="u-cap">Signatures that have left the signer. Anyone who sees them can check them against the root.</caption>
          <thead><tr><th scope="col">Key</th><th scope="col">Message</th><th scope="col">Check</th></tr></thead>
          <tbody>
            {signer.issued.map((x, n) => (
              <tr key={n} className={twice === x.index ? "is-twice" : undefined}>
                <td>{x.index}{twice === x.index ? " (used twice)" : ""}</td>
                <td>{x.message}</td>
                <td>{treeVerify(ROOT, HEIGHT, x.message, x.sig) ? "accepted" : "rejected"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="u-verdict" role="status" aria-live="polite">
        {attack
          ? `Key ${twice} signed two different messages. Both signatures are valid, so nothing looks wrong to a verifier. An attacker who saw both holds ${attack.held} of the 16 secrets of that key and can sign ${attack.signable} of 256 digests. ${attack.message ? `Searching, they found "${attack.message}": ${attack.ok ? "the real public key accepts their forged signature, and the owner never signed it" : "this does not verify"}.` : "They found no fitting message in 20000 tries."}`
          : signer.issued.length === 0
            ? "Sign a message. Each signature uses a fresh key and moves the counter forward."
            : done
              ? "All four keys are used. A stateful signer must stop here and make a new public key. Try restoring the counter to see why that is tempting and dangerous."
              : "Every key has signed at most one message so far. Now press the restore button and sign a different message."}
      </p>
    </section>
  )
}
