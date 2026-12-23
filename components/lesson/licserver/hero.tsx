"use client"
// Hero: three requests to the license server in turn, with the nine checks appearing one by one. Reduced motion shows the first request, finished.
import { useEffect, useRef, useState } from "react"
import { CASES, trace } from "@/lib/licserver"
import { CheckList, TokenCard, Ticket } from "./parts"
import "./licserver.css"

const SHOW = ["phone", "fifth", "expired"].map((id) => CASES.find((c) => c.id === id)!)
const SHOWN = SHOW.map((c) => ({ c, d: c.go(), marks: trace(c.go()) }))
const HOLD = 3

export function LicserverHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setTick(0) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  const per = 9 + HOLD
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setTick((x) => (x + 1) % (per * SHOWN.length)), 520)
    return () => clearTimeout(t)
  }, [running, tick, per])

  const at = motion ? Math.floor(tick / per) : 0
  const reveal = motion ? Math.min(9, tick % per) : 9
  const { c, d, marks } = SHOWN[at]
  const done = reveal >= 9
  return (
    <figure className="ls-hero" ref={root} aria-label="A license server checks a request in nine steps and answers with a license policy or a refusal">
      <div className="ls-hero-panel u-panel">
        <p className="ls-name">{c.name}</p>
        <div className="ls-stage">
          <TokenCard token={c.token} />
          <CheckList marks={marks} reveal={reveal} />
          <Ticket d={done ? d : null} />
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">{c.blurb} The server runs the same nine checks every time, in the same order, and stops at the first one that fails.</span>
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
