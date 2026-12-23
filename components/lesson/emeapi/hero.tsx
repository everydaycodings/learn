"use client"
// Hero: the ten calls and events of one playback, one after another, with what each carries. Reduced motion shows the finished playback.
import { useEffect, useRef, useState } from "react"
import { FLOW } from "@/lib/emeapi"
import { Ladder, Payload } from "./ladder"
import { PAYLOAD } from "./data"
import "./ea.css"

export function EmeapiHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [step, setStep] = useState(FLOW.length - 1)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setStep(mq.matches ? 0 : FLOW.length - 1) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStep((s) => (s + 1) % FLOW.length), 2200)
    return () => clearTimeout(t)
  }, [running, step])

  const p = PAYLOAD[FLOW[step].id]
  return (
    <figure className="ea-hero" ref={root} aria-label="The calls a web page makes to play an encrypted video, one after another">
      <div className="ea-hero-panel u-panel">
        <Ladder at={step} compact />
        <Payload title={p.title} body={p.body} />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">One playback with Clear Key. With Widevine or PlayReady only the key system name and the bytes in the middle change.</span>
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
