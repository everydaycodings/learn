"use client"
// Hero: the picture, the same picture with a keyed mark added, the mark itself made visible, and what a detector finds.
// The default render is the finished state; the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { STRENGTH } from "@/lib/watermark"
import { LIMIT, W, H, gray, marked, zOf } from "./data"
import { GrayCanvas, ScoreBar } from "./picture"
import "./wm.css"

const m = marked(STRENGTH)
const zRight = zOf(m)
const zWrong = zOf(m, 20261222)
const DWELL = [1400, 1600, 1800, 3400]

export function WatermarkHero() {
  const root = useRef<HTMLElement>(null)
  const [phase, setPhase] = useState(3)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setPhase(mq.matches ? 0 : 3) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])
  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setPhase((p) => (p + 1) % 4), DWELL[phase])
    return () => clearTimeout(t)
  }, [running, phase])

  // 0: the picture. 1: the marked picture, which looks the same. 2: the mark made visible. 3: the detector's scores.
  const on = (n: number) => (!motion || phase >= n ? "true" : "false")
  return (
    <figure className="wm-hero" ref={root} aria-label="A picture with a hidden watermark, and a detector that finds it only with the right key">
      <div className="wm-hero-panel u-panel">
        <div className="wm-hero-row">
          <div className="wm-fig">
            <GrayCanvas px={gray.px} w={W} h={H} label="The original grey picture: sky, sun and hills" />
            <figcaption><b>Original</b></figcaption>
          </div>
          <div className="wm-fig" data-on={on(1)}>
            <GrayCanvas px={m} w={W} h={H} label="The marked picture. It looks the same as the original." />
            <figcaption><b>Marked</b>, every value moved by {STRENGTH} out of 255</figcaption>
          </div>
          <div className="wm-fig" data-on={on(2)}>
            <GrayCanvas px={m} base={gray.px} gain={24} w={W} h={H} label="The difference between the marked picture and the original, made 24 times stronger: a random-looking pattern of light and dark dots" />
            <figcaption><b>The mark</b>, 24 times stronger</figcaption>
          </div>
        </div>
        <div className="wm-scores" data-on={on(3)} role="group" aria-label="Detector scores on the marked picture">
          <ScoreBar label="Detector with the right key" z={zRight} limit={LIMIT} />
          <ScoreBar label="Detector with a wrong key" z={zWrong} limit={LIMIT} />
          <p className="wm-legend">The tick marks the limit, {LIMIT.toFixed(2)}. Above it the detector says found.</p>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">A watermark adds a faint pattern, made from a secret key, to every pixel. The picture looks the same. A detector that knows the key finds the pattern, and one with the wrong key finds nothing.</span>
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
