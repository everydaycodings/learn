"use client"
// Hero: the picture with MEET AT 6 inside looks like the cover. A detector draws it another way, and the message shows.
// The default render is the finished picture; the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { MagnifyingGlass } from "@phosphor-icons/react"
import { Canvas } from "./picture"
import { H, W, cover, newMarks, redGreen, stego } from "./data"
import { isolated } from "@/lib/detect"
import "./dt.css"

const DWELL = [1500, 1800, 2200, 3400]
const marks = newMarks(stego)
const clean = isolated(redGreen(cover), W).length

export function DetectHero() {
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

  // 0: the picture the eye sees. 1: the same picture drawn as the red-green relation of its last bits (the clean cover). 2: the picture with the message. 3: the new isolated bits are marked.
  const on = (n: number) => (!motion || phase >= n ? "true" : "false")
  return (
    <figure className="dt-hero" ref={root} aria-label="A detector draws the same picture another way and finds the hidden message">
      <div className="dt-hero-panel u-panel">
        <div className="dt-hero-row">
          <div className="dt-fig">
            <Canvas px={stego} w={W} h={H} label="The picture with MEET AT 6 hidden in it. It looks like the cover." />
            <figcaption><b>What the eye sees:</b> the picture with the message inside</figcaption>
          </div>
          <div className="dt-fig" data-on={on(1)}>
            <Canvas bits={redGreen(motion && phase < 2 ? cover : stego)} w={W} h={H} marks={motion && phase < 3 ? [] : marks} label="What the detector draws: where the last bits of red and green differ. Ringed pixels are isolated bits that a clean picture would not have." />
            <figcaption><b>What the detector draws:</b> where the last bits of red and green differ{!motion || phase >= 3 ? ", with the new isolated bits ringed" : ""}</figcaption>
          </div>
        </div>
        <p className="dt-verdict" data-on={on(3)}>
          <MagnifyingGlass size={20} weight="bold" aria-hidden /> A clean picture has {clean} isolated bits here. This one has {clean + marks.length}: something is hidden.
        </p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Steganalysis (looking for hidden messages) draws the picture in a way that shows what hiding changed. The eye sees no difference, and the numbers do.</span>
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
