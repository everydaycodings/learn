"use client"
// Level 2: what an eavesdropper learns when the same one-time number r is used for two proofs.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { TOY, X, commit, extract, powMod, publicKey, respond } from "@/lib/zk"
import { q } from "./data"
import "./zk.css"

export function NonceLab() {
  const uid = useId()
  const [c1, setC1] = useState(3)
  const [c2, setC2] = useState(8)
  const [same, setSame] = useState(true)
  const [r2, setR2] = useState(2)
  const r1 = 5n
  const y = publicKey(TOY, X)
  const rUsed = same ? r1 : BigInt(r2)
  const s1 = respond(TOY, r1, BigInt(c1), X)
  const s2 = respond(TOY, rUsed, BigInt(c2), X)
  const t2 = commit(TOY, rUsed)
  const equal = c1 === c2
  const guess = equal ? null : extract(TOY, BigInt(c1), s1, BigInt(c2), s2)
  const fits = guess !== null && powMod(TOY.g, guess, TOY.p) === y
  const found = same && !equal && fits

  return (
    <section className="zk-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Reusing the one-time number: an eavesdropper sees two proofs and divides</p>
      <div className="zk-row">
        <div className="u-field">
          <label htmlFor={`${uid}-a`}>First challenge c: <span className="num">{c1}</span></label>
          <input id={`${uid}-a`} className="u-range" type="range" min={0} max={q - 1} value={c1} onChange={(e) => setC1(+e.target.value)} />
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-b`}>Second challenge c: <span className="num">{c2}</span></label>
          <input id={`${uid}-b`} className="u-range" type="range" min={0} max={q - 1} value={c2} onChange={(e) => setC2(+e.target.value)} />
        </div>
      </div>
      <div className="zk-row">
        <label className="u-toggle"><input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} /> Pia uses the same one-time number r = {String(r1)} for both proofs</label>
        {!same && (
          <div className="u-field">
            <label htmlFor={`${uid}-r`}>One-time number for the second proof</label>
            <select id={`${uid}-r`} value={r2} onChange={(e) => setR2(+e.target.value)}>{Array.from({ length: q }, (_, i) => <option key={i} value={i}>{i}</option>)}</select>
          </div>
        )}
      </div>
      <table className="zk-tbl">
        <caption>What the eavesdropper sees on the wire</caption>
        <thead><tr><th>proof</th><th>t</th><th>c</th><th>s</th></tr></thead>
        <tbody>
          <tr><td>first</td><td className="mono">{String(commit(TOY, r1))}</td><td className="mono">{c1}</td><td className="mono">{String(s1)}</td></tr>
          <tr><td>second</td><td className="mono">{String(t2)}</td><td className="mono">{c2}</td><td className="mono">{String(s2)}</td></tr>
        </tbody>
      </table>
      <p className="u-cap">
        {equal ? "Both challenges are the same, so the two answers are the same and there is nothing to divide by." : <>The eavesdropper computes (s₁ − s₂) ÷ (c₁ − c₂) = ({String(s1)} − {String(s2)}) ÷ ({c1} − {c2}) on the clock with {q} hours, and gets <b>{String(guess)}</b>.</>}
      </p>
      <p className="zk-res" role="status">
        {found ? <XCircle size={20} weight="fill" aria-hidden /> : <CheckCircle size={20} weight="fill" aria-hidden />}
        <span>
          {equal && <><b>Nothing leaked.</b> Two identical questions get one answer. Vic learns nothing new, but he also never asked a second question.</>}
          {!equal && same && <><b>The secret is out: x = {String(guess)}.</b> {String(guess)} fits the public number, since g^{String(guess)} = {String(powMod(TOY.g, guess!, TOY.p))} = y. Two proofs from one r give the secret away.</>}
          {!equal && !same && (fits
            ? <><b>The eavesdropper&apos;s number {String(guess)} happens to fit.</b> With a different r this is luck (1 in {q}), not a method.</>
            : <><b>Safe.</b> The eavesdropper gets {String(guess)}, and g^{String(guess)} = {String(powMod(TOY.g, guess!, TOY.p))}, which is not y = {String(y)}. They can tell it is wrong. A fresh r hides x.</>)}
        </span>
      </p>
    </section>
  )
}
