"use client"
// Hero: one sign-in request passes four layers. The loop lights one at a time; reduced motion shows all four, finished.
import { useEffect, useRef, useState } from "react"
import { LAYERS, ROUTES } from "@/lib/authbuild"
import "./authbuild.css"

const ORDER = ["origin", "limit", "library", "guard"] as const
const NOTE: Record<(typeof ORDER)[number], string> = {
  origin: "Is it from our own page?",
  limit: "Too many tries from here?",
  library: "Check the password, make a session",
  guard: "Later requests: is the session alive?",
}

export function AuthbuildHero() {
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
    const t = setTimeout(() => setStep((s) => (s + 1) % ORDER.length), 1600)
    return () => clearTimeout(t)
  }, [running, step])
  const route = ROUTES[2]
  return (
    <figure className="ab-hero" ref={root} aria-label="One sign-in request passing four layers">
      <div className="ab-hero-panel u-panel">
        <p className="ab-req"><span>Request</span><code>{route.py.replace("POST ", "POST ")}</code><span>from alice@example.com</span></p>
        <ol className="ab-lane">
          {ORDER.map((l, i) => {
            const on = !motion || (running ? i === step : i === step)
            return (
              <li key={l} className={`ab-layer${on ? " is-on" : ""}`}>
                <b>{i + 1}. {LAYERS[l].split(":")[0]}</b>
                <span>{NOTE[l]}</span>
                <span className="ab-mark">{route.layers.includes(l) ? "on this route" : "later requests"}</span>
              </li>
            )
          })}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The library does the hard part of layer 3. You still wire up layers 1, 2 and 4, and you choose their settings.</span>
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
