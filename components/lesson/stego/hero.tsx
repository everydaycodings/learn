"use client"
// Hero: a cover picture, the same picture with "MEET AT 6" inside, and the numbers that differ.
// The default render is the finished picture; the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { CheckCircle } from "@phosphor-icons/react"
import { MESSAGE, compare, embed, makePicture, readText, toBytes } from "@/lib/stego"
import { Chips, PixelCanvas } from "./picture"
import "./st.css"

const cover = makePicture()
const stego = embed(cover.px, toBytes(MESSAGE))
const d = compare(cover.px, stego)
const DWELL = [1400, 1600, 1800, 3200]

export function StegoHero() {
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

  // 0: the cover. 1: the message goes in. 2: the new picture looks the same. 3: the lowest bits give the message back.
  const on = (n: number) => (!motion || phase >= n ? "true" : "false")
  return (
    <figure className="st-hero" ref={root} aria-label="A picture with the message MEET AT 6 hidden in its lowest bits">
      <div className="st-hero-panel u-panel">
        <div className="st-hero-row">
          <div className="st-fig">
            <PixelCanvas px={cover.px} w={cover.w} h={cover.h} label="The cover picture: sky, sun and hills" />
            <figcaption><b>Cover</b> picture</figcaption>
          </div>
          <div className="st-fig" data-on={on(2)}>
            <PixelCanvas px={stego} w={cover.w} h={cover.h} label="The same picture with the message inside. It looks the same." />
            <figcaption><b>Stego</b> picture, with a message inside</figcaption>
          </div>
        </div>
        <div className="st-fig" data-on={on(1)}>
          <Chips values={stego} start={18} count={9} hit={() => true} label="Nine colour values of the stego picture" />
          <figcaption>Nine of its {d.total.toLocaleString("en")} colour values. Only the last bit of each (underlined) carries the message. {d.changed} values changed, by 1 at most.</figcaption>
        </div>
        <p className="st-verdict" data-on={on(3)}>
          <CheckCircle size={20} weight="fill" aria-hidden /> Read the last bits in order and out comes: {readText(stego).text}
        </p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Steganography (hiding that a message exists) puts the message in the picture itself. The cover picture and the stego picture look the same, and only someone who knows where to read can find it.</span>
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
