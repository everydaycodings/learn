"use client"
// Hero: the attacker has alice's password and sends prompts. The loop adds one prompt at a time; reduced motion shows the finished stack.
import { useEffect, useRef, useState } from "react"
import { NUMBER_BYTES, pickNumber } from "@/lib/push"
import { Msg, Phone } from "./parts"
import "./pu.css"

const PROMPTS = NUMBER_BYTES.slice(0, 5).map((b) => pickNumber(b)!)

export function PushHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [n, setN] = useState(PROMPTS.length)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setN(PROMPTS.length) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setN((v) => (v >= PROMPTS.length + 1 ? 1 : v + 1)), 900)
    return () => clearInterval(id)
  }, [running])

  const shown = Math.min(n, PROMPTS.length)
  return (
    <figure className="pu-hero" ref={root} aria-label="Alice's phone receiving prompt after prompt: a text code, then a stack of approve requests">
      <div className="pu-hero-panel u-panel">
        <div className="pu-two">
          <Phone title="Text message">
            <Msg now>example.com: your code is <b className="num">709511</b>. It works for 5 minutes.</Msg>
            <Msg old>Nobody can stop a text from arriving. Anyone holding the phone number gets the same text.</Msg>
          </Phone>
          <Phone title={`Push prompts (${shown})`}>
            {PROMPTS.slice(0, shown).map((num, i) => (
              <Msg key={i} now={i === shown - 1} old={i < shown - 1}>
                <b>Approve sign-in?</b> Prompt {i + 1}. Login screen shows <b className="num">{num}</b>.
              </Msg>
            ))}
          </Phone>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">A text code can be read by whoever gets the number. A push prompt can be tapped by mistake at 2 a.m. This lesson is about how each is attacked, and what a careful server does.</span>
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
