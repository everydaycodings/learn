"use client"
// Hero: one message, damaged in two ways, sent to a server that answers with two messages and to one that checks the tag first.
// The loop walks down the six rows of one CBC decryption. Reduced motion shows the finished first scene.
import { useEffect, useRef, useState } from "react"
import { Flow, scene } from "./flow"
import "./oracle.css"

const SCENES = [scene("split", "before-last"), scene("split", "first"), scene("etm", "before-last")]
const LAST = 5

export function OracleHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [tick, setTick] = useState(0) // counts stages across scenes: LAST + 3 rows of rest per scene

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
    const t = setTimeout(() => setTick((n) => n + 1), 1100)
    return () => clearTimeout(t)
  }, [running, tick])

  const per = LAST + 4 // six rows, then a pause of three beats on the finished picture
  const s = motion ? SCENES[Math.floor(tick / per) % SCENES.length] : SCENES[0]
  const stage = motion ? Math.min(tick % per, LAST) : LAST
  return (
    <figure className="oracle-hero" ref={root} aria-label="One CBC decryption and the reply a server gives">
      <div className="oracle-hero-panel u-panel">
        <Flow s={s} stage={stage} />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          Server: {s.who}. The message it received: {s.what.charAt(0).toLowerCase() + s.what.slice(1)}. Reply: {stage === LAST ? `\u201c${s.reply}\u201d` : "…"}. Two different failure replies tell the sender something about the hidden plaintext. One reply tells nothing. Only the last 4 of 16 bytes of each block are drawn, each as two characters of hex (level 2 explains).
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
