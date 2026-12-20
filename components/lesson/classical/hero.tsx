"use client"
// Hero: the locked running message, and the wheel turning through every shift until one of them reads as English.
// The first render is the finished picture (shift 3); the loop starts after mount when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { caesar, SHIFT, SHORT } from "@/lib/classical"
import { Wheel } from "./wheel"
import "./classical.css"

const LOCKED = caesar(SHORT, SHIFT)
const dwell = (s: number) => (s === SHIFT ? 2400 : 480)

export function ClassicalHero() {
  const root = useRef<HTMLElement>(null)
  const [s, setS] = useState(SHIFT) // the shift being tried
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setS(mq.matches ? 0 : SHIFT) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])
  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setS((v) => (v + 1) % 26), dwell(s))
    return () => clearTimeout(t)
  }, [running, s])

  const found = s === SHIFT
  return (
    <figure className="cls-hero" ref={root} aria-label="A Caesar wheel trying every shift on a locked message">
      <div className="cls-herobox u-panel">
        <Wheel shift={s} label={`Caesar wheel at shift ${s}`} />
        <div className="cls-herotext">
          <span className="u-cap">Locked message</span>
          <p className="mono cls-big">{LOCKED}</p>
          <span className="u-cap">Moved back by {s}</span>
          <p className={`mono cls-big${found ? " is-found" : ""}`} aria-live="off">{caesar(LOCKED, -s)}</p>
          <p className="u-verdict">{found ? "Shift 3 reads as English." : "Not English."}</p>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">A Caesar cipher slides the alphabet by a fixed number of places. There are only 25 useful shifts, so an attacker simply tries them all.</span>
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
