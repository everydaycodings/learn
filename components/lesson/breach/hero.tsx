"use client"
// Hero: a password goes through the check in five steps, in a loop, and the part that leaves the machine stays in view.
// Default render lists all five steps with none highlighted; the loop (only with motion allowed) lights them one at a time.
import { useEffect, useRef, useState } from "react"
import { sha1Hex, splitHash } from "@/lib/breach"
import "./bp.css"

const PW = "password"
const { prefix, suffix } = splitHash(sha1Hex(PW))
const STEPS = [
  `A new password is typed: ${PW}`,
  "It is hashed with SHA-1: 40 characters",
  `Only the first 5 leave: ${prefix}`,
  "The service returns every hash that starts with them, each with a count",
  `The site looks for its own other 35 characters in the reply: found, so it refuses`,
]

export function BreachHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [at, setAt] = useState(-1)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setAt(-1) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setAt((p) => (p + 1) % STEPS.length), at < 0 ? 400 : 1500)
    return () => clearTimeout(t)
  }, [running, at])

  return (
    <figure className="bp-hero" ref={root} aria-label="A new password is checked against breaches in five steps, and only five characters leave the machine">
      <div className="u-panel">
        <ol className="bp-steps">
          {STEPS.map((s, i) => <li key={s} data-on={at === i ? "" : undefined} aria-current={at === i ? "step" : undefined}>{s}</li>)}
        </ol>
        <div className="bp-hero-hash">
          <span className="u-cap">The hash, cut in two. The first part is sent. The second never leaves.</span>
          <p className="bp-hash mono"><span className="bp-pre">{prefix}</span><span className="bp-suf">{suffix}</span></p>
        </div>
      </div>
      <figcaption className="bp-hero-cap">
        <span className="u-cap">Blue and underlined: sent. Dotted: kept. The password itself is never sent.</span>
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
