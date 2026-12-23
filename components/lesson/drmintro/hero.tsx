"use client"
// Hero: one pass of the license loop, over and over. Reduced motion shows the finished loop with every step drawn.
import { useEffect, useRef, useState } from "react"
import { SCENARIOS, run } from "@/lib/drmintro"
import { LoopFigure, ORDER, loopState } from "./loop"
import "./drmintro.css"

const STEPS = run(SCENARIOS[0]).steps

export function DrmintroHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [at, setAt] = useState(0)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setAt(0) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setAt((a) => (a + 1) % (STEPS.length + 1)), at === STEPS.length ? 2600 : 1900)
    return () => clearTimeout(t)
  }, [running, at])

  const finished = !motion || at === STEPS.length
  const state = finished ? { done: ORDER, current: null, failed: null } : loopState(STEPS[at].stage)
  return (
    <figure className="di-hero" ref={root} aria-label="The license loop: the player finds a key ID, asks the license server, the CDM unwraps the key, and the film plays">
      <div className="di-hero-panel u-panel">
        <LoopFigure state={state} label="Diagram: an encrypted film on Alice's phone. The player reads its key ID, asks the license server, the server sends back the key locked for her phone, the CDM unlocks it and decrypts the film, and the screen shows the frames." />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          {finished
            ? "The whole loop for Alice: the file carries only a key ID, the license brings the key locked for her phone, and the CDM does the unlocking and decrypting. The film is never stored in clear."
            : STEPS[at].text}
        </span>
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
