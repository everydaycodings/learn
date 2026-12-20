"use client"
// Hero: one fixed ciphertext. The real message and its real pad sit on top; below, other six-letter messages come with the key that "proves" each one.
// The default render is the finished picture (two messages); the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { EXAMPLE, encrypt, keyFor, text } from "@/lib/otp"
import { Op, Row } from "./parts"

const REAL = text(EXAMPLE.message)
const CIPHER = encrypt(REAL, EXAMPLE.pad)!
const OTHERS = [EXAMPLE.other, "RETIRE", "SURVEY", "BANANA"]

export function OtpHero() {
  const root = useRef<HTMLElement>(null)
  const [i, setI] = useState(0)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setI(0) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setI((n) => (n + 1) % OTHERS.length), 2600)
    return () => clearInterval(t)
  }, [running])

  const other = OTHERS[i]
  const otherKey = keyFor(CIPHER, text(other))
  return (
    <figure className="otp-hero" ref={root} aria-label="One ciphertext that fits two different messages">
      <div className="u-panel">
        <div className="otp-eq">
          <Row label="The real message" bytes={REAL} tone="data" letters={EXAMPLE.message} />
          <Op>⊕</Op>
          <Row label="Real pad" bytes={EXAMPLE.pad} tone="key" />
        </div>
        <Row label="The locked message, sent in the open" bytes={CIPHER} tone="lock" />
        <div className="otp-eq" aria-live="off">
          <Row label="Another message that fits" bytes={text(other)} tone="data" letters={other} />
          <Row label="The key that proves it" bytes={otherKey} tone="key" />
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The same six locked bytes open to ATTACK with one key and to {other} with another. Any six-letter message has a key, so seeing the locked bytes tells you nothing.</span>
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
