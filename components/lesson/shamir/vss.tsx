"use client"
// Toy Feldman check: the dealer publishes three commitments, and each person can test their own share against them.
import { useId, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { BIG, G, LESSON_POLY, P, SHARES, feldmanCheck, feldmanCommitments, feldmanLeak } from "@/lib/shamir"
import { NAMES } from "./data"
import "./shm.css"

const C = feldmanCommitments(LESSON_POLY)

export function FeldmanFigure() {
  const uid = useId()
  const [who, setWho] = useState(2)
  const [cheat, setCheat] = useState(false)
  const [leak, setLeak] = useState<ReturnType<typeof feldmanLeak> | undefined>(undefined)
  const s = SHARES[who]
  const given = { x: s.x, y: cheat ? (s.y + 1) % P : s.y }
  const r = feldmanCheck(given, C)
  return (
    <section className="shm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>A toy check of a share against public commitments</p>
      <p className="shm-note">Toy group: numbers mod {BIG} ({BIG} = 18 × {P} + 1, prime). The base g = {G} has size {P}, so exponents live on the clock of {P}, the same clock as the shares. Commitments: {C.map((c, j) => `C${j} = g^${["secret", "a1", "a2"][j]} = ${c}`).join(", ")}.</p>
      <div className="shm-row">
        <div className="u-field">
          <label htmlFor={`${uid}-w`}>Person checking their share</label>
          <select id={`${uid}-w`} value={who} onChange={(e) => setWho(+e.target.value)}>{SHARES.map((sh, i) => <option key={i} value={i}>{NAMES[i]}: ({sh.x}, {sh.y})</option>)}</select>
        </div>
        <label className="u-toggle"><input type="checkbox" checked={cheat} onChange={(e) => setCheat(e.target.checked)} /> The dealer changed this share by 1</label>
      </div>
      <ul className="shm-eq" aria-live="polite">
        <li><span>Left side: g^y = {G}^{given.y} mod {BIG}</span><span className="mono">{r.left}</span></li>
        <li><span>Right side: C0 × C1^{given.x} × C2^{given.x ** 2} mod {BIG}</span><span className="mono">{r.right}</span></li>
      </ul>
      <p className="shm-res" role="status">
        {r.ok ? <CheckCircle size={20} weight="fill" aria-hidden /> : <XCircle size={20} weight="fill" aria-hidden />}
        <span><b>{r.ok ? "The sides agree: this share lies on the committed curve." : "The sides differ: this share is not on the committed curve."}</b></span>
      </p>
      <div className="shm-btns"><button type="button" className="u-btn-quiet" onClick={() => setLeak(feldmanLeak(C[0]))}>Search for the secret using C0</button></div>
      {leak !== undefined && <p className="shm-res" role="status"><XCircle size={20} weight="fill" aria-hidden /><span>{leak ? `Found: ${leak.secret}, after ${leak.tries} tries. In this toy group C0 = g^secret can be searched. In a real group the search is out of reach, but the commitment still hides the secret only against attackers who cannot take discrete logarithms.` : "Not found."}</span></p>}
    </section>
  )
}
