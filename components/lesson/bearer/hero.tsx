"use client"
// Hero: one token, three moments. Alice and a copy of the token are both let in, then both are refused when it expires.
// The loop highlights one row at a time; without motion all three rows are shown at once.
import { useEffect, useRef, useState } from "react"
import { ACCESS_TTL, NOW, TOKEN, handle } from "@/lib/bearer"
import "./br.css"

const ROWS: { who: string; at: number }[] = [
  { who: "alice's app, second 0", at: 0 },
  { who: "a copy from a log file, second 899", at: ACCESS_TTL - 1 },
  { who: "either of them, second 900", at: ACCESS_TTL },
]

export function BearerHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setStep(0) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStep((s) => (s + 1) % ROWS.length), 2400)
    return () => clearTimeout(t)
  }, [running, step])

  return (
    <figure className="br-hero" ref={root} aria-label="One bearer token used by alice and by someone holding a copy">
      <div className="br-hero-panel u-panel">
        <p className="br-hdr mono">Authorization: <b>Bearer {TOKEN.slice(0, 26)}…</b></p>
        <ul className="br-list">
          {ROWS.map((r, i) => (
            <li key={r.who} className={`br-hero-row${motion && i === step ? " is-on" : ""}${handle(`Bearer ${TOKEN}`, NOW + r.at).startsWith("401") ? " is-no" : ""}`}>
              <b>{r.who}</b><span className="mono">{handle(`Bearer ${TOKEN}`, NOW + r.at)}</span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The server never asks who is holding the token. Whoever sends it is let in, until it expires {ACCESS_TTL / 60} minutes after it was made.</span>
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
