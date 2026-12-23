"use client"
// Hero: four flows in turn. Each shows the tables it touches and the attack it must withstand. Reduced motion shows the first, "Sign up".
import { useEffect, useRef, useState } from "react"
import { flowOf } from "@/lib/authplan"
import { TableChips } from "./chips"
import "./ap.css"

const ORDER = ["signup", "login", "reset", "factor"]

export function AuthplanHero() {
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
    const t = setTimeout(() => setStep((s) => (s + 1) % ORDER.length), 3600)
    return () => clearTimeout(t)
  }, [running, step])

  const f = flowOf(ORDER[step])
  return (
    <figure className="ap-hero" ref={root} aria-label="Four flows of a login system, with the tables each one touches and the attack it must withstand">
      <div className="ap-hero-panel u-panel">
        <h3>{f.name}</h3>
        <TableChips lit={f.tables} />
        <p className="ap-threat"><b>The attack it must withstand</b>{f.attack}</p>
        <p className="ap-ctl"><b>The control</b>{f.control}</p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Every flow of example.com&apos;s login system reads or writes some of seven tables, and each has an attack waiting for it. This page plans all of them before any code.</span>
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
