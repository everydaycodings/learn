"use client"
// Hero: the store's license server closes, and the days go by. Which purchases still play? Reduced motion shows day 130, finished.
import { useEffect, useRef, useState } from "react"
import { Grid, serverWord } from "./parts"
import "./drmlimit.css"

const DAYS = [90, 99, 100, 110, 124, 125, 130]

export function DrmlimitHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [i, setI] = useState(DAYS.length - 1)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setI(mq.matches ? 0 : DAYS.length - 1) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setI((x) => (x + 1) % DAYS.length), 1600)
    return () => clearTimeout(t)
  }, [running, i])

  const day = DAYS[i]
  return (
    <figure className="dl-hero" ref={root} aria-label="A store closes its license server: the streamed film stops, the offline copies stop later or never, the DRM-free file keeps playing">
      <div className="dl-hero-panel u-panel">
        <p className="dl-day">Day {day}: the license server is {serverWord(day)}</p>
        <Grid day={day} />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">A made-up store closes its license server on day 100. Only what is already on the device keeps playing, and only until its license ends.</span>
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
