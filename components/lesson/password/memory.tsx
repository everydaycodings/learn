"use client"
// Scrolly figures for "fill, then read": a real scrypt table with N = 16 blocks (the first RFC 7914 vector), its real read positions, and an attacker who keeps less.
// Every number comes from lib/password.ts; the full result of a lean attacker is checked equal to the real one in lib/__checks__/password.check.ts.
import { useMemo, useState } from "react"
import { pbkdf2, roMix, roMixLean, scryptBytes, toHex, fromText } from "@/lib/password"
import { Scrolly } from "../scrolly"
import "./pw.css"

const N = 16
const BLOCK = pbkdf2(fromText(""), fromText(""), 1, 128)
const REAL = roMix(BLOCK, N, 1)
const KEEPS = [1, 2, 4, 8, 16]
const LEAN = Object.fromEntries(KEEPS.map((k) => [k, roMixLean(BLOCK, N, 1, k)]))
const cell = (w: number) => w.toString(16).padStart(8, "0").slice(0, 4)
const GPU_BYTES = 24 * 2 ** 30
const ONE = scryptBytes(2 ** 17, 8)

function Cells({ mode, keep }: { mode: "fill" | "read" | "lean"; keep: number }) {
  const counts = REAL.reads.reduce<number[]>((a, j) => (a[j]++, a), new Array(N).fill(0))
  return (
    <div className="pw-grid">
      {Array.from({ length: N }, (_, i) => {
        const kept = i % keep === 0
        const cls = mode === "fill" ? "" : mode === "read" ? (counts[i] ? " is-read" : " is-empty") : kept ? "" : " is-gone"
        return (
          <span key={i} className={`pw-cell${cls}`}>
            <span>row {i}</span>
            <b className="mono">{cell(REAL.firstWord[i])}</b>
            {mode === "read" && <span>read {counts[i]}×</span>}
            {mode === "lean" && <span>{kept ? "kept" : "dropped"}</span>}
          </span>
        )
      })}
    </div>
  )
}

function Lean() {
  const [keep, setKeep] = useState(4)
  const r = LEAN[keep]
  return (
    <>
      <div className="pw-keep" role="group" aria-label="Keep one row in every">
        {KEEPS.map((k) => <button key={k} type="button" className="u-btn-quiet" aria-pressed={keep === k} onClick={() => setKeep(k)}>{k}</button>)}
      </div>
      <Cells mode="lean" keep={keep} />
      <div className="u-stats" role="group" aria-label="What a lean attacker pays">
        <p><b className="num">{r.stored} of {N}</b><span>rows kept in memory</span></p>
        <p><b className="num">{r.calls}</b><span>block mixes instead of {LEAN[1].calls}</span></p>
        <p><b className="num">{(r.calls / LEAN[1].calls).toFixed(1)}×</b><span>the time, for the same answer</span></p>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{`Keeping one row in every ${keep}: ${r.stored} rows stored, ${r.calls} block mixes, same result.`}</p>
    </>
  )
}

function Figure({ show }: { show: string; cycle: boolean }) {
  const same = useMemo(() => KEEPS.every((k) => toHex(LEAN[k].out) === toHex(REAL.out)), [])
  if (show === "fill")
    return (
      <figure className="scr-f" role="group" aria-label="Filling the table">
        <figcaption>Step 1, fill: row 0 is the start. Each row is made from the one before it, so row 5 cannot be made before row 4. The four hex digits are the start of each row.</figcaption>
        <Cells mode="fill" keep={1} />
        <p className="u-cap">{N} rows of 128 bytes is {N * 128} bytes. OWASP&apos;s scrypt setting uses 65,536 times as much: 128 MiB.</p>
      </figure>
    )
  if (show === "read")
    return (
      <figure className="scr-f" role="group" aria-label="Reading the table">
        <figcaption>Step 2, read: {N} reads. Which row comes next depends on the data just computed, so the order cannot be known in advance.</figcaption>
        <Cells mode="read" keep={1} />
        <p className="pw-reads mono">{REAL.reads.join(" ")}</p>
        <p className="u-cap">The rows read, in order. Some are read twice or more, and rows {REAL.reads.length ? Array.from({ length: N }, (_, i) => i).filter((i) => !REAL.reads.includes(i)).join(", ") : ""} are never read.</p>
      </figure>
    )
  if (show === "lean")
    return (
      <figure className="scr-f" role="group" aria-label="An attacker who keeps less memory">
        <figcaption>An attacker with too little memory keeps one row in every few, and rebuilds the others when a read needs them.</figcaption>
        <Lean />
        <p className="u-cap">{same ? "Every choice here ends with exactly the same result as the full table." : ""}</p>
      </figure>
    )
  return (
    <figure className="scr-f" role="group" aria-label="Graphics card memory">
      <figcaption>One graphics card with 24 GiB of memory (the RTX 4090).</figcaption>
      <div className="u-stats" role="group" aria-label="Guesses in flight">
        <p><b className="num">{(ONE / 2 ** 20).toLocaleString("en-US")} MiB</b><span>for one scrypt guess at N = 2^17, r = 8</span></p>
        <p><b className="num">{Math.floor(GPU_BYTES / ONE)}</b><span>guesses that fit at once</span></p>
        <p><b className="num">16,384</b><span>cores that could be working</span></p>
      </div>
      <p className="u-cap">PBKDF2 needs a few hundred bytes per guess, so every core can work. scrypt at this setting leaves most of them waiting for memory.</p>
    </figure>
  )
}

export const MemoryScrolly = ({ children }: { children: React.ReactNode }) => <Scrolly Figure={Figure}>{children}</Scrolly>
