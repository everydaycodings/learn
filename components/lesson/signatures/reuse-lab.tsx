"use client"
// Break it: two real P-256 ECDSA signatures made with the same nonce give the private key away. Toggle the nonce to see the attack fail.
import { useId, useMemo, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { LAB, hex, labSignatures } from "@/lib/signatures"
import "./sig.css"

const short = (v: bigint) => { const h = hex(v); return `${h.slice(0, 16)}…${h.slice(-8)}` }

export function ReuseLab() {
  const uid = useId()
  const [reuse, setReuse] = useState(true)
  const [shown, setShown] = useState(1)
  const lab = useMemo(() => labSignatures(reuse), [reuse])
  const [a, b] = lab.rows
  const sameR = a.r === b.r
  return (
    <section className="sg-fig u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Recover a private key from a reused nonce</p>
      <label className="u-toggle"><input type="checkbox" checked={reuse} onChange={(e) => { setReuse(e.target.checked); setShown(1) }} /> The signer reuses one nonce for both messages</label>
      <p className="sg-note">Real ECDSA signatures on the P-256 curve, made with the private key and nonce of the published test in RFC 6979 (appendix A.2.5). Numbers are in hex, shortened here: the first 16 and the last 8 digits.</p>

      <table className="sg-table">
        <caption className="u-cap" style={{ textAlign: "left", paddingBottom: "0.5rem" }}>What the attacker sees: two messages, two public signatures</caption>
        <thead><tr><th scope="col">Message</th><th scope="col">Hash z</th><th scope="col">r</th><th scope="col">s</th></tr></thead>
        <tbody>
          {lab.rows.map((r) => (
            <tr key={r.m}><th scope="row">{r.m}</th><td className="mono">{short(r.z)}</td><td className="mono">{short(r.r)}</td><td className="mono">{short(r.s)}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="u-verdict" role="status" aria-live="polite">
        {sameR ? <><XCircle size={20} weight="fill" aria-hidden /> The two r values are identical. That can only happen if the nonce was the same.</> : <><CheckCircle size={20} weight="fill" aria-hidden /> The two r values differ, so the nonces differ.</>}
      </p>

      <ol className="sg-steps" aria-label="The attack">
        <li>
          <h4>1. Subtract the two s values</h4>
          <p className="sg-note">Each s is k⁻¹ × (z + r × d). Subtract them and the secret d cancels: s1 − s2 = k⁻¹ × (z1 − z2). So the nonce is k = (z1 − z2) ÷ (s1 − s2) mod n.</p>
          {shown >= 2 && <p className="sg-eq mono">k = <span className="sg-hex">{hex(lab.recovered.k)}</span>{lab.recovered.k === LAB.k ? "This is exactly the nonce the signer used." : "This is not the signer's nonce: the subtraction only works when the nonce was shared."}</p>}
        </li>
        {shown >= 2 && (
          <li>
            <h4>2. Solve for the private key</h4>
            <p className="sg-note">With k known, rearrange s1 = k⁻¹ × (z1 + r × d) into d = (s1 × k − z1) ÷ r mod n.</p>
            {shown >= 3 && <p className="sg-eq mono">d = <span className="sg-hex">{hex(lab.recovered.d)}</span></p>}
          </li>
        )}
        {shown >= 3 && (
          <li>
            <h4>3. Check it against the public key</h4>
            <p className="sg-note">Hop the generator d times. If the result is the public key, the attacker holds the private key.</p>
            <p className="sg-verdict" role="status" aria-live="polite">
              {lab.works ? <><XCircle size={20} weight="fill" aria-hidden /> d·G is Alice&apos;s public key. The attacker can now sign anything as Alice.</> : <><CheckCircle size={20} weight="fill" aria-hidden /> d·G is not Alice&apos;s public key. With fresh nonces the attack learns nothing.</>}
            </p>
          </li>
        )}
      </ol>
      <div className="sg-row">
        <button type="button" className="u-btn" onClick={() => setShown((n) => Math.min(3, n + 1))} disabled={shown >= 3}>{shown < 2 ? "Compute the nonce" : "Compute the private key and check it"}</button>
        <button type="button" className="u-link" onClick={() => setShown(1)} disabled={shown === 1}>Start over</button>
      </div>
    </section>
  )
}
