"use client"
// Level 2 lab: hold two shares, pick any secret, and see the one curve that makes it true. Then count them all.
import { useId, useMemo, useState } from "react"
import { CheckCircle } from "@phosphor-icons/react"
import { P, SECRET, SHARES, evaluate, fitFor, possibleSecrets } from "@/lib/shamir"
import { NAMES, PAIRS } from "./data"
import "./shm.css"

export function FitLab() {
  const uid = useId()
  const [pair, setPair] = useState(0)
  const [guess, setGuess] = useState(500)
  const [count, setCount] = useState<number | null>(null)
  const held = useMemo(() => PAIRS[pair].map((i) => SHARES[i]), [pair])
  const f = fitFor(held, guess, P)
  const others = SHARES.filter((_, i) => !PAIRS[pair].includes(i))
  const through = held.every((h) => evaluate(f, h.x, P) === h.y)
  return (
    <section className="shm-lab u-panel" aria-labelledby={`${uid}-h`}>
      <p className="sr-only" id={`${uid}-h`}>Which secrets fit two shares</p>
      <div className="shm-row">
        <div className="u-field">
          <label htmlFor={`${uid}-p`}>Two people meet</label>
          <select id={`${uid}-p`} value={pair} onChange={(e) => { setPair(+e.target.value); setCount(null) }}>
            {PAIRS.map(([a, b], i) => <option key={i} value={i}>{NAMES[a]} and {NAMES[b]}: ({SHARES[a].x}, {SHARES[a].y}) and ({SHARES[b].x}, {SHARES[b].y})</option>)}
          </select>
        </div>
        <div className="u-field">
          <label htmlFor={`${uid}-n`}>A guess for the secret, 0 to {P - 1}</label>
          <input id={`${uid}-n`} type="number" min={0} max={P - 1} step={1} inputMode="numeric" value={guess} onChange={(e) => setGuess(Math.min(P - 1, Math.max(0, Math.floor(+e.target.value || 0))))} />
        </div>
      </div>
      <input className="u-range" type="range" min={0} max={P - 1} value={guess} onChange={(e) => setGuess(+e.target.value)} aria-label="Guess" aria-valuetext={`Guess ${guess}`} />
      <ul className="shm-eq" aria-live="polite">
        <li><span>The one curve with {guess} at x = 0 that passes through both shares</span><span className="mono">{f[0]} + {f[1]}x + {f[2]}x²</span></li>
        <li><span>Check: {held.map((h) => `f(${h.x}) = ${evaluate(f, h.x, P)}`).join(" and ")}</span><span>{through ? "both match" : "does not match"}</span></li>
        <li><span>It would give the other three people</span><span className="mono">{others.map((o) => `${NAMES[o.x - 1]} ${evaluate(f, o.x, P)}`).join(", ")}</span></li>
        <li><span>{guess === SECRET ? "This guess is the real secret." : "This guess is not the real secret, and the pair cannot tell."}</span><span>{guess === SECRET ? "real" : "also possible"}</span></li>
      </ul>
      <div className="shm-btns">
        <button type="button" className="u-btn" onClick={() => setCount(possibleSecrets(held, P))}>Try every secret from 0 to {P - 1}</button>
      </div>
      {count !== null && (
        <p className="shm-res" role="status"><CheckCircle size={20} weight="fill" aria-hidden /><span><b>{count} of {P} secrets fit.</b> For each one there is exactly one curve through the two shares, so none is likelier than another.</span></p>
      )}
    </section>
  )
}
