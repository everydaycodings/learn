"use client"
// Hero: five guesses against one secret tag, with the steps each compare takes. The loop moves through the guesses; reduced motion shows K7XZ.
import { useEffect, useRef, useState } from "react"
import { GUESSES, SECRET, bytes, earlyExit, xorAccumulate } from "@/lib/timing"
import { BothRows } from "./compare"
import "./timing.css"

const ORDER = [0, 1, 2, 3] // the guesses the loop visits
const STATIC = 2 // K7XZ, the one shown without motion

export function TimingHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [step, setStep] = useState(STATIC)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setStep(mq.matches ? 0 : STATIC) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStep((s) => (s + 1) % ORDER.length), 2600)
    return () => clearTimeout(t)
  }, [running, step])

  const guess = GUESSES[ORDER[step]]
  const e = earlyExit(bytes(SECRET), bytes(guess)).steps
  const c = xorAccumulate(bytes(SECRET), bytes(guess)).steps
  return (
    <figure className="tm-hero" ref={root} aria-label="One secret tag compared with a guess, by an early-exit compare and a constant-time compare">
      <div className="tm-hero-panel u-panel">
        <BothRows guess={guess} />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          Guess {guess}. The early-exit compare took {e} {e === 1 ? "step" : "steps"} and the constant-time compare took {c}. The first number changes with the guess, and anyone who can see the work done can read it. These are step counts, not clock times.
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
