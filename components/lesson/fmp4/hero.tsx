"use client"
// Hero: the boxes of a real fragmented MP4, read one by one. Reduced motion shows the whole file, grouped, with no highlight.
import { useEffect, useRef, useState } from "react"
import { TREE, info } from "./data"
import { Strip } from "./parts"
import "./fmp4.css"

const GROUPS: [string, number[]][] = [["Init segment", [0, 1]], ["Media segment 1", [2, 3]], ["Media segment 2", [4, 5]], ["Index", [6]]]

export function Fmp4Hero() {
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
    const t = setTimeout(() => setStep((s) => (s + 1) % TREE.length), 2600)
    return () => clearTimeout(t)
  }, [running, step])

  const now = motion ? TREE[step] : null
  return (
    <figure className="fm-hero" ref={root} aria-label="The boxes of a fragmented MP4 file, in the order a player reads them">
      <div className="fm-hero-panel u-panel">
        <div className="fm-groups">
          {GROUPS.map(([name, ids]) => (
            <div className="fm-group" key={name} style={{ flex: `${ids.length} 1 auto` }}>
              <span className="fm-glabel">{name}</span>
              <Strip nodes={ids.map((i) => TREE[i])} on={now ? ids.indexOf(step) : null} dim={!!now} label={`${name}: ${ids.map((i) => TREE[i].type).join(", ")}`} />
            </div>
          ))}
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap" aria-live="off">
          {now
            ? <><b className="mono">{now.type}</b>, {now.size} bytes, starting at byte {now.start}. {info(now.type)}</>
            : "Every piece of this one-second test clip is a box: a size, four letters for its type, and then its contents. A player reads the init segment first, then one media segment at a time. Widths are stretched so that small boxes stay readable."}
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
