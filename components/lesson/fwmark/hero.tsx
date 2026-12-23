"use client"
// Hero: alice's first 32 segments are served one by one, each as variant A or B, and the choices spell her frame. Reduced motion shows all 32, finished.
import { useEffect, useRef, useState } from "react"
import { ALICE, FRAME_BITS, crc8, idBytes, schedule } from "@/lib/fwmark"
import { Columns } from "./parts"
import "./fw.css"

const COPY = schedule(ALICE).slice(0, FRAME_BITS)
const HOLD = 8

export function FwmarkHero() {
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
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setTick((x) => (x + 1) % (FRAME_BITS + HOLD)), 330)
    return () => clearTimeout(t)
  }, [running, tick])

  const reveal = motion ? Math.min(FRAME_BITS, tick) : FRAME_BITS
  const done = reveal >= FRAME_BITS
  return (
    <figure className="fw-hero" ref={root} aria-label="One segment at a time, the CDN gives Alice variant A or variant B, and her 32 choices spell her session number">
      <div className="fw-hero-panel u-panel">
        <p className="fw-name">Alice&apos;s copy of the first 32 segments: A means 0, B means 1</p>
        <Columns s={COPY} reveal={reveal} label={`Alice's first 32 segments, ${reveal} chosen so far: ${COPY.slice(0, reveal)}`} />
        <p className="fw-cap" role="status">
          {done ? `Read back, the 32 choices give session ${ALICE} and its check number ${crc8(idBytes(ALICE))}. Nobody watching sees a difference.` : `Segment ${reveal}: the CDN picks one of two copies for Alice.`}
        </p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Every segment exists in two versions that look the same but carry different invisible marks. Which one a viewer gets, segment after segment, spells that viewer&apos;s session number.</span>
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
