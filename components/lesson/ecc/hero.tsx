"use client"
// Hero: the generator G hopped round the dots of the tiny curve y² = x³ + 2x + 2 mod 17, one hop at a time.
// The default render is the finished picture (all 18 hops); the loop starts after mount only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { DotGrid, TRAIL } from "./dots"
import "./ecc.css"

export function EccHero() {
  const root = useRef<HTMLElement>(null)
  const [hops, setHops] = useState(18)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setHops(mq.matches ? 1 : 18) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setHops((h) => (h >= 19 ? 1 : h + 1)), hops >= 19 ? 1400 : hops === 18 ? 1000 : 520)
    return () => clearTimeout(t)
  }, [running, hops])

  const shown = Math.min(hops, 18)
  const cur = TRAIL[shown - 1]
  const wrapped = hops >= 19
  return (
    <figure className="ec-hero" ref={root} aria-label="The point G hopped round the dots of a tiny elliptic curve">
      <div className="u-panel ec-hero-panel">
        <DotGrid trail={shown} labelled={motion ? 0 : 5} marks={motion ? [{ kind: "cur", at: cur, label: wrapped ? undefined : `${shown}G` }] : []} label="The 18 points of the tiny curve on a 17 by 17 grid, joined in the order G, 2G, 3G up to 18G" />
        <p className="ec-readout" aria-live="off">
          {motion ? (
            <><b className="mono">{wrapped ? "19G" : `${shown}G`}</b> = <b className="mono">{wrapped ? "infinity" : `(${cur.x}, ${cur.y})`}</b></>
          ) : (
            <><b className="mono">18G</b> = <b className="mono">({cur.x}, {cur.y})</b>, and one more hop is 19G = infinity</>
          )}
        </p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Start at G = (5, 1) and keep adding G. The hops jump all over the grid, visit all 18 dots, then reach the point at infinity and start again. Finding where the 13th hop lands is easy. Finding how many hops led to a given dot is the hard part.</span>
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
