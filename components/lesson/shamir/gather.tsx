"use client"
// Level 1 figure: pick who is at the table. Three or more rebuild the secret; fewer cannot tell it from any other.
import { useState } from "react"
import { K, N, P, SECRET, SHARES, combine, splitRandom, type Share } from "@/lib/shamir"
import { NAMES } from "./data"
import "./shm.css"

export function Gather() {
  const [picked, setPicked] = useState<number[]>([0, 1])
  const [dealt, setDealt] = useState<Share[] | null>(null) // fresh random shares, after the button
  const shares = dealt ?? SHARES
  const held = picked.map((i) => shares[i])
  const toggle = (i: number) => setPicked((p) => (p.includes(i) ? p.filter((v) => v !== i) : [...p, i].sort()))
  const enough = held.length >= K
  const rebuilt = enough ? combine(held, K, P) : null
  const who = picked.map((i) => NAMES[i]).join(", ")
  return (
    <section className="shm-lab u-panel" aria-label="Who is at the table">
      <ul className="shm-chips">
        {shares.map((s, i) => (
          <li key={s.x}>
            <button type="button" className={`shm-chip${picked.includes(i) ? " is-on" : ""}`} aria-pressed={picked.includes(i)} onClick={() => toggle(i)} style={{ width: "100%" }}>
              <b>{NAMES[i]}</b>
              <span className="mono">({s.x}, {s.y})</span>
              <span className="shm-state">{picked.includes(i) ? "at the table" : "tap to bring along"}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="shm-result" role="status">
        <span className={`shm-secret${enough ? "" : " is-hidden"}`}>{enough ? rebuilt : "?"}</span>
        <span>
          {picked.length === 0 && "Nobody is at the table. All 2087 secrets are possible."}
          {picked.length > 0 && !enough && `${who} hold${picked.length === 1 ? "s" : ""} ${picked.length} share${picked.length === 1 ? "" : "s"}. Every one of the ${P} possible secrets fits what they hold, so the secret stays hidden.`}
          {enough && `${who} hold ${picked.length} shares. Together they pin down one curve, and its value at x = 0 is the secret.${dealt ? " (These are freshly dealt shares: the numbers differ, the secret is the same.)" : ""}`}
        </span>
      </p>
      <div className="shm-btns">
        <button type="button" className="u-btn-quiet" onClick={() => setDealt(splitRandom(SECRET, K, N, P))}>Deal fresh shares</button>
        {dealt && <button type="button" className="u-link" onClick={() => setDealt(null)}>Back to the lesson&apos;s shares</button>}
      </div>
      <p className="shm-note">The lesson&apos;s shares come from a fixed curve so the page always shows the same numbers. &quot;Deal fresh shares&quot; uses your browser&apos;s random number generator, which asks the operating system.</p>
    </section>
  )
}
