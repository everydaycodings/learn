"use client"
// Hero: seven groups of launch checks light up one at a time. Reduced motion shows all seven, finished.
import { useEffect, useRef, useState } from "react"
import { CHECKLIST, GROUPS } from "@/lib/authprod"
import "./ad.css"

export function AuthprodHero() {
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
    const t = setTimeout(() => setStep((s) => (s + 1) % GROUPS.length), 1400)
    return () => clearTimeout(t)
  }, [running, step])
  const lines = (g: string) => CHECKLIST.filter((c) => c.group === g)
  return (
    <figure className="ad-hero" ref={root} aria-label="Seven groups of checks before launch">
      <div className="ad-hero-panel u-panel">
        <p className="ad-req"><span>Works on my machine</span><code>NODE_ENV=development</code><span>is not yet</span><code>production</code></p>
        <ol className="ad-gate">
          {GROUPS.map((g, i) => {
            const on = !motion || i <= step
            const tested = lines(g).filter((c) => "set" in c.proof).length
            return (
              <li key={g} className={`ad-door${on ? " is-on" : ""}`}>
                <b>{g}</b>
                <span>{lines(g).length} checks</span>
                <span className="ad-tick">{tested} backed by a test</span>
              </li>
            )
          })}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Every launch check has an owner: a test in this lesson, or a named manual check.</span>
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
