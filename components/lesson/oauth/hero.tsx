"use client"
// Hero: alice lets printshop read her photos without giving it her password. The loop walks the five steps; reduced motion shows all five written out.
import { useEffect, useRef, useState } from "react"
import { PARTIES, STEPS } from "./data"
import { Message, Parties } from "./sequence"
import "./oa.css"

export function OauthHero() {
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
    const t = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), 3200)
    return () => clearTimeout(t)
  }, [running, step])

  return (
    <figure className="oa-hero" ref={root} aria-label="Alice lets printshop.example read her photos without giving it her password">
      <div className="oa-hero-panel u-panel">
        <Parties step={step} all={!motion} />
        {motion ? (
          <div className="oa-msg-wrap">
            <h4 className="oa-lab">Step {step + 1}: {STEPS[step].title}</h4>
            <Message step={step} />
          </div>
        ) : (
          <ol className="oa-flat">
            {STEPS.map((s) => <li key={s.title}>{s.title}</li>)}
          </ol>
        )}
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">{PARTIES[1].name} gets a token that reads photos. Alice&apos;s password goes only to example.com.</span>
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
