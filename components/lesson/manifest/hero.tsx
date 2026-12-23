"use client"
// Hero: Lighthouse as 8 segments of 6 seconds. The player picks one quality for each as the line speed changes. Reduced motion shows all 8 at once.
import { useEffect, useRef, useState } from "react"
import { TRACE, simulate } from "@/lib/manifest"
import { Strip, mbit } from "./strip"
import "./mn.css"

const RUN = simulate(TRACE, 0.8, true)

export function ManifestHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [shown, setShown] = useState(8)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setShown(mq.matches ? 1 : 8) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setShown((s) => (s >= 8 ? 1 : s + 1)), shown >= 8 ? 2600 : 900)
    return () => clearTimeout(t)
  }, [running, shown])

  return (
    <figure className="mn-hero" ref={root} aria-label="Eight segments of the film, each fetched at the quality that fits the line speed">
      <div className="mn-hero-panel u-panel">
        <Strip run={RUN} trace={TRACE} shown={shown} />
        <p className="mn-stripcap">
          <span>Bar and name: the quality the player chose</span>
          <span>Number: line speed in Mbit/s</span>
          <span>Dashed box: playback froze</span>
        </p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          Lighthouse is cut into 8 segments of 6 seconds, each stored at 4 qualities. The line speed falls from {mbit(TRACE[2])} to {mbit(TRACE[3])} Mbit/s for three segments and the player steps down, then back up. This run has {RUN.stall.toFixed(1)} seconds of stall.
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
