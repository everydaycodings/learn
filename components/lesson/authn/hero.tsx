"use client"
// Hero: alice at example.com goes round the five-step login loop. The loop highlights one step at a time; reduced motion shows all five with the attacks.
import { useEffect, useRef, useState } from "react"
import { STAGES, LoopFigure } from "./loop"
import "./authn.css"

export function AuthnHero() {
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
    const t = setTimeout(() => setStep((s) => (s + 1) % STAGES.length), 2200)
    return () => clearTimeout(t)
  }, [running, step])

  return (
    <figure className="an-hero" ref={root} aria-label="Alice logging in to example.com: claim, challenge, proof, verify, remember">
      <div className="an-hero-panel u-panel">
        <div className="an-scene">
          <span>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
            alice
          </span>
          <span>
            example.com
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><rect x="3" y="4" width="18" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M8 21h8M12 18v3" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
          </span>
        </div>
        <LoopFigure active={motion ? step : -1} label="The login loop" />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Every login, on every site, goes round this loop. The attacks are not against the maths. Each one hits a step.</span>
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
