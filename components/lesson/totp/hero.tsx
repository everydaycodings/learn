"use client"
// Hero: alice's phone and example.com read the same clock and the same secret. The loop moves the clock; reduced motion shows the moment 1700000000.
import { useEffect, useRef, useState } from "react"
import { ALICE_KEY, NOW, PERIOD, timeStep, totp } from "@/lib/totp"
import { Code, Window } from "./parts"
import "./tp.css"

export function TotpHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [t, setT] = useState(NOW)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setT(NOW) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setT((v) => v + 1), 250)
    return () => clearInterval(id)
  }, [running])

  const step = timeStep(t)
  const code = totp(ALICE_KEY, t)
  const into = t - step * PERIOD
  return (
    <figure className="tp-hero" ref={root} aria-label="Alice's authenticator app and the server, both computing the same six digits from the time">
      <div className="tp-hero-panel u-panel">
        <div className="tp-two">
          <div className="tp-box">
            <h4>Alice&apos;s phone</h4>
            <Code code={code} label={`Alice's code ${code.split("").join(" ")}`} />
            <div className="tp-bar" role="img" aria-label={`${PERIOD - into} seconds left in this code`}><i style={{ width: `${Math.round((into / PERIOD) * 100)}%` }} /></div>
            <p className="tp-note num">Step {step}, {PERIOD - into} s left</p>
          </div>
          <div className="tp-box">
            <h4>example.com</h4>
            <Window serverStep={step} span={1} phoneStep={step} />
            <p className="tp-note">Same secret, same clock: the phone&apos;s code is one of the three the server accepts.</p>
          </div>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Neither side sends the code to the other when it is made. Both work it out from the secret they share and the number of the current 30-second step.</span>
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
