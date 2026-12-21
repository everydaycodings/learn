"use client"
// What a second signature with the same key gives away, counted exactly. Used in the level 2 lab and in the level 3 stepper.
import { useId, useState } from "react"
import { MESSAGE, bitString, digestBits, forgeSig, forgeableCount, grind, grindLog2, known, knownCount, lamportSign, lamportVerify, type Signed } from "@/lib/hashsig"
import { KEY } from "./data"
import { Columns } from "./columns"
import "./hashsig.css"

const signed = (m: string): Signed => { const b = digestBits(m); return { message: m, bits: b, sig: lamportSign(KEY.sk, b) } }
const WISH = "PAY MALLORY 500"

function analyse(second: string) {
  const held = [signed(MESSAGE), signed(second)]
  const k = known(held)
  const found = grind(WISH, k, 8, 20000)
  const forged = found ? forgeSig(held, digestBits(found.message)) : null
  const ok = !!(found && forged && lamportVerify(KEY.pk, digestBits(found.message), forged))
  const one = grind(WISH, known([held[0]]), 8, 20000)
  return { held, k, count: knownCount(k), signable: forgeableCount(k), found, ok, one, bits2: held[1].bits }
}

export function LeakView({ second }: { second: string }) {
  const r = analyse(second)
  return (
    <div className="hs-view">
      <Columns cells={KEY.sk} kind="secret" state={(i, b) => (r.k[i][b] ? "known" : "unknown")} label="Secrets an attacker holds after two signatures with one key" />
      <p className="hs-line"><b>{r.count} of 16</b> secrets known. <b>{r.signable} of 256</b> digests can be signed without the key.</p>
    </div>
  )
}

export function LeakLab() {
  const uid = useId()
  const [second, setSecond] = useState("PAY EVE 500")
  const r = analyse(second)
  const same = bitString(r.bits2) === bitString(digestBits(MESSAGE))
  return (
    <section className="hs-leak u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Sign a second message with the same key and count what leaks</p>
      <p className="hs-line">The first signature, on <b>{MESSAGE}</b> (digest <span className="mono">{bitString(digestBits(MESSAGE))}</span>), is public. Now the key signs a second message.</p>
      <div className="u-field">
        <label htmlFor={`${uid}-m`}>Second message, signed with the same key</label>
        <input id={`${uid}-m`} type="text" value={second} maxLength={30} onChange={(e) => setSecond(e.target.value)} spellCheck={false} autoComplete="off" />
      </div>
      <p className="hs-line">Its digest is <span className="mono">{bitString(r.bits2)}</span>. The secrets the attacker now holds are marked known.</p>
      <Columns cells={KEY.sk} kind="secret" state={(i, b) => (r.k[i][b] ? "known" : "unknown")} label="Secrets known after both signatures: marked known or unknown" />
      <div className="u-stats" role="group" aria-label="What the attacker holds">
        <p><b className="num">{r.count}</b><span>of 16 secrets known</span></p>
        <p><b className="num">{r.signable}</b><span>of 256 digests signable</span></p>
        <p><b className="num">{r.found ? r.found.tries : "over 20000"}</b><span>messages tried to forge &quot;{WISH}&quot;</span></p>
      </div>
      <p className="u-verdict" role="status" aria-live="polite">
        {same
          ? `Both digests are the same, so nothing new leaked. The attacker holds 8 secrets and can sign only the one digest, 1 of 256.`
          : r.found && r.ok
            ? `Positions where the digests differ now show both secrets: ${r.count - 8} of 8. The attacker tried "${r.found.message}" and its digest uses only secrets they hold. Its forged signature is accepted by the real public key. With only the first signature the same search needs ${r.one ? r.one.tries : "over 20000"} tries.`
            : `No forgery found in 20000 tries for this pair.`}
      </p>
      <p className="u-cap">The attacker never touched the secret key. They only read two public signatures and tried messages until one fitted.</p>
    </section>
  )
}

const cost = (x: number) => (x < 30 ? Math.max(1, Math.round(2 ** x)).toLocaleString("en-US") : <>2<sup>{Math.round(x)}</sup></>)

/** Expected hashes to find a message the attacker can sign, after k signatures on random digests. From lib/hashsig.ts (grindLog2). */
export function LeakTable() {
  return (
    <div className="hs-tablewrap">
      <table className="hs-table">
        <caption className="u-cap">Expected number of messages an attacker must hash to find one they can sign, after k signatures with one key. Each position is covered with probability 1 − 2<sup>−k</sup>, so a digest of n bits is signable with probability (1 − 2<sup>−k</sup>)<sup>n</sup>. 2<sup>106</sup> means 2 multiplied by itself 106 times.</caption>
        <thead><tr><th scope="col">Signatures seen</th><th scope="col">8-bit digest (the toy)</th><th scope="col">256-bit digest (a real key)</th></tr></thead>
        <tbody>
          {[1, 2, 3, 4, 5, 8].map((k) => (
            <tr key={k}><th scope="row">{k}</th><td>{cost(grindLog2(8, k))}</td><td>{cost(grindLog2(256, k))}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
