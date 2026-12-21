"use client"
// Winternitz chains: one secret hashed over and over. Signing a digit reveals a point on the chain; the verifier finishes it.
import { useId, useState } from "react"
import { chain, lamportSizes, short, wotsCost, wotsKeygen } from "@/lib/hashsig"
import "./hashsig.css"

const W = 16
const KEY = wotsKeygen("learn-hash-signatures", 0, 8, W)
const X = KEY.sk[0]

export function ChainFigure() {
  const uid = useId()
  const [d, setD] = useState(6)
  const nodes = Array.from({ length: W }, (_, i) => short(chain(X, i)).slice(0, 4))
  const x0 = (i: number) => 24 + (i % 8) * 36 // two rows of 8 values
  const y0 = (i: number) => (i < 8 ? 30 : 100)
  return (
    <section className="hs-chain u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>A chain of hashes and the digit it signs</p>
      <div className="u-field">
        <label htmlFor={`${uid}-d`}>Digit to sign: {d}</label>
        <input id={`${uid}-d`} className="u-range" type="range" min={0} max={W - 1} value={d} onChange={(e) => setD(+e.target.value)} aria-valuetext={`digit ${d}, ${W - 1 - d} hashes left for the verifier`} />
      </div>
      <svg className="hs-chainsvg" viewBox="0 0 312 142" role="img" aria-label={`A chain of ${W} values, shown in two rows. The signer shows value number ${d}. The verifier hashes ${W - 1 - d} more times and reaches the last value, which is the public key.`}>
        {nodes.map((_, i) => i > 0 && i !== 8 && <line key={i} className="hs-link" x1={x0(i - 1) + 14} y1={y0(i)} x2={x0(i) - 14} y2={y0(i)} />)}
        {nodes.map((n, i) => (
          <g key={i}>
            <circle className={`hs-node${i === d ? " is-signer" : i > d ? " is-verifier" : ""}${i === W - 1 ? " is-end" : ""}`} cx={x0(i)} cy={y0(i)} r={14} />
            <text className={i === d ? "hs-lbl-strong" : "hs-lbl"} x={x0(i)} y={y0(i) + 3} textAnchor="middle">{i}</text>
            <text className={i === d ? "hs-lbl-strong" : "hs-lbl"} x={x0(i)} y={y0(i) + 28} textAnchor="middle">{n}</text>
          </g>
        ))}
        <text className="hs-lbl" x={x0(0) + 18} y={10} textAnchor="start">value 0 is the secret</text>
        <text className="hs-lbl" x={x0(15)} y={140} textAnchor="middle">public</text>
      </svg>
      <p className="u-verdict" role="status" aria-live="polite">
        To sign the digit {d}, the signer shows value {d} (<span className="mono">{short(chain(X, d)).slice(0, 4)}…</span>). The verifier hashes it {W - 1 - d} more {W - 1 - d === 1 ? "time" : "times"} and must land on value {W - 1}, <span className="mono">{short(KEY.pk[0]).slice(0, 4)}…</span>, the public one. Anyone can walk forward from a shown value, to a bigger digit. Nobody can walk back.
      </p>
      <p className="u-cap">Values are the first 4 hex digits of each hash. The chain has {W} values (0 to {W - 1}), so it signs a digit from 0 to {W - 1}: 4 bits at a time.</p>
    </section>
  )
}

/** Lamport against Winternitz for a full 256-bit digest, from lib/hashsig.ts. */
export function WotsTable() {
  const lam = lamportSizes(256)
  const rows = [4, 16, 256].map((w) => ({ w, ...wotsCost(256, w) }))
  return (
    <div className="hs-tablewrap">
      <table className="hs-table">
        <caption className="u-cap">A 256-bit digest and 32-byte hashes. A chain of w values signs lg w bits. Chains include the checksum chains. Sizes in bytes.</caption>
        <thead><tr><th scope="col">Scheme</th><th scope="col">Secrets or chains</th><th scope="col">Signature</th><th scope="col">Hashes to make a key</th></tr></thead>
        <tbody>
          <tr><th scope="row">Lamport (one bit per pair)</th><td>{lam.secrets}</td><td>{lam.signature.toLocaleString("en-US")}</td><td>{lam.secrets}</td></tr>
          {rows.map((r) => (
            <tr key={r.w}><th scope="row">Chains of w = {r.w}</th><td>{r.len}</td><td>{r.signatureBytes.toLocaleString("en-US")}</td><td>{r.keygenHashes.toLocaleString("en-US")}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
