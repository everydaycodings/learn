"use client"
// Hero: the same random 8-letter password, hit by one graphics card, under four ways of storing it.
// Every number comes from lib/password.ts (rates from the hashcat benchmark, see its header). The loop only moves emphasis; all rows are always shown.
import { useEffect, useRef, useState } from "react"
import { avgSeconds, guessesPerSecond, humanTime, type Kind } from "@/lib/password"
import "./pw.css"

const fmt = (n: number) => Math.round(n).toLocaleString("en-US")
const ROWS: { kind: Kind; cost: number; name: string; detail: string }[] = [
  { kind: "sha256", cost: 1, name: "SHA-256, one pass", detail: "fast" },
  { kind: "pbkdf2", cost: 600_000, name: "PBKDF2", detail: "600,000 iterations" },
  { kind: "bcrypt", cost: 10, name: "bcrypt", detail: "work factor 10" },
  { kind: "scrypt", cost: 17, name: "scrypt", detail: "N = 2^17, 128 MiB" },
]
const RATES = ROWS.map((r) => guessesPerSecond(r.kind, r.cost))
const TOP = Math.log10(Math.max(...RATES))

export function PasswordHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [turn, setTurn] = useState(-1) // -1: all rows at full strength

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setTurn(-1) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setTurn((p) => (p >= ROWS.length - 1 ? -1 : p + 1)), turn === -1 ? 1400 : 2200)
    return () => clearTimeout(t)
  }, [running, turn])

  return (
    <figure className="pw-hero" ref={root} aria-label="One graphics card guessing the same random password under four ways of storing it">
      <div className="pw-hero-panel u-panel">
        {ROWS.map((r, i) => (
          <div key={r.name} className="pw-hero-row" data-dim={motion && turn !== -1 && turn !== i ? true : undefined}>
            <div className="pw-hero-head"><b>{r.name}</b><span>{r.detail}</span></div>
            <span className="pw-bar" style={{ width: `${Math.max(2, Math.round((Math.log10(RATES[i]) / TOP) * 100))}%` }} aria-hidden />
            <div className="pw-hero-head">
              <span>{fmt(RATES[i])} guesses a second</span>
              <span className="pw-hero-time">{humanTime(avgSeconds(26, 8, RATES[i]))}</span>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The time to find a random password of 8 lowercase letters, on average, for one NVIDIA RTX 4090 (hashcat benchmark). Bars use a log scale. Only the way the password is stored changed.</span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play animation" : "Pause animation"}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              {paused ? <path d="M4 2.5 L13 8 L4 13.5 Z" fill="currentColor" /> : <path d="M4 2.5 H7 V13.5 H4 Z M9 2.5 H12 V13.5 H9 Z" fill="currentColor" />}
            </svg>
          </button>
        )}
      </figcaption>
    </figure>
  )
}
