"use client"
// Hero: Alice's photons arrive one row at a time at Bob. Rows with the same basis are kept. Reduced motion shows all rows at once.
import { useEffect, useRef, useState } from "react"
import { SEED } from "@/lib/qkd"
import { PhotonTable } from "./parts"
import "./qkd.css"

const ROWS = 8

export function QkdHero() {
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
    const t = setTimeout(() => setStep((s) => (s + 1) % (ROWS + 3)), step >= ROWS ? 1800 : 700)
    return () => clearTimeout(t)
  }, [running, step])

  const shown = motion ? Math.min(step, ROWS) || 1 : ROWS
  return (
    <figure className="qkd-hero" ref={root} aria-label="Alice sends photons, Bob measures them, and they keep the rows where the bases match">
      <div className="qkd-hero-panel u-panel">
        <div>
          <PhotonTable seed={SEED} rows={shown} cols={["alice", "bob", "kept"]} eve={false} caption={`Alice's photons and Bob's measurements, seed ${SEED}`} />
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Alice sends each photon with a random bit in a random basis. Bob measures in a random basis. They then compare bases, not bits, and keep the rows marked &quot;keep&quot;. A simulation on an ordinary computer.</span>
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
