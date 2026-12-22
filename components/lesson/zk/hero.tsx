"use client"
// Hero: one round of the proof, message by message. The secret 7 stays with Pia the whole time.
// Reduced motion shows the finished picture, all four rows lit.
import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "@phosphor-icons/react"
import { Handshake } from "./handshake"
import { c, s, t, x, y } from "./data"
import "./zk.css"

export function ZkHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [step, setStep] = useState(4)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setStep(mq.matches ? 1 : 4) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])
  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const id = setTimeout(() => setStep((v) => (v >= 4 ? 1 : v + 1)), step >= 4 ? 3200 : 1600)
    return () => clearTimeout(id)
  }, [running, step])

  return (
    <figure className="zk-hero" ref={root} aria-label={`One round of a zero-knowledge proof. Pia sends ${t}, Vic sends ${c}, Pia sends ${s}, and Vic accepts. The secret ${x} is never sent.`}>
      <div className="zk-hero-panel u-panel">
        <Handshake upto={step} label="The four steps of one round" />
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          Pia proves she knows the secret behind the public number {y}. Vic ends up sure, and still does not know the secret.
        </span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((v) => !v)} aria-label={paused ? "Play animation" : "Pause animation"}>
            {paused ? <Play size={14} weight="fill" aria-hidden /> : <Pause size={14} weight="fill" aria-hidden />}
          </button>
        )}
      </figcaption>
    </figure>
  )
}
