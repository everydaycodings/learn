"use client"
// Hero: a bit hidden on a clock. A 0 sits at 0, a 1 half a turn away, small errors nudge it, and the reader still sees which half it is in.
// The default render is the finished picture; the loop only starts after mount when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { Clock, type Hand } from "./clock"
import "./lattice.css"

const PHASES = [
  "A 0 is stored at 0 on a clock of 97 positions.",
  "A 1 is stored half a turn away, at 48.",
  "Small errors nudge it: this one adds 3, so 48 becomes 51.",
  "51 is still far from 0, so the reader sees a 1.",
]
const LAST = PHASES.length - 1

export function LatticeHero() {
  const root = useRef<HTMLElement>(null)
  const [pos, setPos] = useState(LAST)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [tabVisible, setTabVisible] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setPos(mq.matches ? 0 : LAST) }
    sync()
    mq.addEventListener("change", sync)
    const vis = () => setTabVisible(!document.hidden)
    document.addEventListener("visibilitychange", vis)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); document.removeEventListener("visibilitychange", vis); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen && tabVisible
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setPos((p) => (p + 1) % PHASES.length), pos === LAST ? 3200 : 2200)
    return () => clearTimeout(t)
  }, [running, pos])

  const hands: Hand[] =
    pos === 0 ? [{ at: 0, label: "0" }]
    : pos === 1 ? [{ at: 48, label: "48" }]
    : pos === 2 ? [{ at: 48, label: "", tone: "ghost" }, { at: 51, label: "51" }]
    : [{ at: 0, label: "", tone: "ghost" }, { at: 48, label: "", tone: "ghost" }, { at: 51, label: "51" }]

  return (
    <figure className="lt-hero" ref={root} aria-label="A bit hidden on a clock, nudged by a small error, and still readable">
      <div className="lt-hero-panel u-panel">
        <Clock hands={hands} bands={pos === LAST} err={pos >= 2 ? [48, 51] : undefined} label={`A clock of 97 positions. ${PHASES[pos]}`} />
        <ol className="lt-hero-steps">
          {PHASES.map((p, i) => <li key={i} className={i === pos ? "is-on" : i < pos ? "is-done" : undefined}>{p}</li>)}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Learning with errors in one picture: the message is hidden as a position on a clock, and small errors blur it without hiding which half it sits in.</span>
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
