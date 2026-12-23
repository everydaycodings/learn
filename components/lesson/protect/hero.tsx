"use client"
// Hero: the six jobs of the pipeline, one after another, each with what it makes. Reduced motion shows all six finished.
import { useEffect, useRef, useState } from "react"
import { STAGES } from "./data"
import "./protect.css"

export function ProtectHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [step, setStep] = useState(STAGES.length - 1)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setStep(mq.matches ? 0 : STAGES.length - 1) }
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
    <figure className="pv-hero" ref={root} aria-label="The six jobs of a protected video, one after another">
      <div className="pv-hero-panel u-panel">
        <ol className={`pv-chain${motion ? "" : " is-all"}`}>
          {STAGES.map((s, i) => (
            <li key={s.id} className={motion && i === step ? "is-on" : undefined}>
              <span className="pv-name">{i + 1}. {s.name}</span>
              <span className="pv-out">{motion && i !== step ? s.short : s.value}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">A 3-second test pattern, packaged, locked with the course key, announced, licensed and played.</span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((x) => !x)} aria-label={paused ? "Play animation" : "Pause animation"}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              {paused ? <path d="M4 2.5 L13 8 L4 13.5 Z" fill="currentColor" /> : <path d="M4 2.5 H7 V13.5 H4 Z M9 2.5 H12 V13.5 H9 Z" fill="currentColor" />}
            </svg>
          </button>
        )}
      </figcaption>
    </figure>
  )
}
