"use client"
// Hero: HELLOWORLD typed into the machine. The keys are typed one by one; the windows change and every repeated letter lights a different lamp.
// Reduced motion shows the finished message and the windows after the last key.
import { useEffect, useRef, useState } from "react"
import { BASE, MESSAGE, run } from "@/lib/enigma"
import { Windows } from "./parts"
import "./enigma.css"

const RESULT = run(MESSAGE, BASE)
const N = MESSAGE.length
const v0 = (n: number) => (n >= N ? 1000 : 520) // wait a little longer once the message is finished

export function EnigmaHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [n, setN] = useState(N) // keys typed so far; the finished state is the one shown without motion

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setN(mq.matches ? 0 : N) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setN((v) => (v >= N + 3 ? 0 : v + 1)), v0(n))
    return () => clearTimeout(t)
  }, [running, n])

  const shown = Math.min(n, N)
  const pos = shown === 0 ? BASE.pos : RESULT.windows[shown - 1]
  return (
    <figure className="en-hero" ref={root} aria-label="HELLOWORLD typed into an Enigma machine and coming out as ILBDAAMTAZ">
      <div className="en-hero-panel u-panel">
        <Windows pos={pos} order={BASE.order} label="Rotor windows after the last key" />
        <div className="en-rows" aria-hidden>
          <p><span className="en-rl">Keys</span>{[...MESSAGE].map((ch, i) => <span key={i} className={i < shown ? "en-ch mono" : "en-ch en-off mono"}>{ch}</span>)}</p>
          <p><span className="en-rl">Lamps</span>{[...RESULT.out].map((ch, i) => <span key={i} className={i < shown ? "en-ch en-lamp mono" : "en-ch en-off mono"}>{ch}</span>)}</p>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          Typing {MESSAGE}: the key L is pressed three times and lights B, D and A, because the right rotor turns one step before every lamp. A new substitution for every letter. Typing {RESULT.out} again, from the same start, gives {MESSAGE} back.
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
