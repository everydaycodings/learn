"use client"
// Hero: one license fetch, hop by hop, over and over. Reduced motion shows the finished picture with every hop drawn.
import { useEffect, useRef, useState } from "react"
import { FlowFigure, STAGES } from "./flow"
import "./licfetch.css"

export function LicfetchHero() {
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
    const t = setTimeout(() => setAt((a) => (a + 1) % (STAGES.length + 1)), at === STAGES.length ? 2600 : 2000)
    return () => clearTimeout(t)
  }, [running, at])

  const finished = !motion || at === STAGES.length
  return (
    <figure className="lf-hero" ref={root} aria-label="A license fetch: the CDM asks, the page forwards bytes it cannot read, the license server answers, the CDM opens the answer">
      <div className="lf-hero-panel u-panel">
        <FlowFigure stage={finished ? 7 : at + 1} />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          {finished
            ? "The whole fetch: the page only carries two sealed messages. The key is unlocked inside the CDM and never appears in the page."
            : STAGES[at]}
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
