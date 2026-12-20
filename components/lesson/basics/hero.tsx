"use client"
// Hero: "Hi Bob" encoded, hashed and encrypted, then the three "undo" attempts. The default render is the finished picture;
// the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { DEMO_KEY, MESSAGE, MESSAGE_TEXT, base64Encode, demoNonce, seal, sha256, toHex } from "@/lib/basics"
import "./basics.css"

const ENC = base64Encode(MESSAGE)
const HASH = toHex(sha256(MESSAGE))
const S = seal(MESSAGE, DEMO_KEY, demoNonce(1))
const LOCKED = toHex([...S.ct, ...S.tag])
const DWELL = [1200, 1600, 1800, 3200] // phase 0..3, then the loop restarts

export function BasicsHero() {
  const root = useRef<HTMLElement>(null)
  const [phase, setPhase] = useState(3) // 3 = everything visible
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

  // Phase 0: the message. 1: three outputs. 2: first undo attempts. 3: everything.
  const on = (n: number) => (!motion || phase >= n ? "true" : "false")
  return (
    <figure className="bsc-hero" ref={root} aria-label={`The message ${MESSAGE_TEXT} encoded, hashed and encrypted, and what happens when you try to undo each`}>
      <div className="bsc-hero-panel u-panel">
        <p className="bsc-hmsg"><b>Message</b> <span className="bsc-mono">{MESSAGE_TEXT}</span></p>
        <div className="bsc-hrow">
          <h3 data-on={on(1)}>Encoded</h3>
          <p className="bsc-val" data-on={on(1)}>{ENC}</p>
          <p className="bsc-hundo" data-on={on(2)}>Undo: {MESSAGE_TEXT}. No key needed.</p>
        </div>
        <div className="bsc-hrow">
          <h3 data-on={on(1)}>Hashed</h3>
          <p className="bsc-val" data-on={on(1)}>{HASH.slice(0, 32)}…</p>
          <p className="bsc-hundo is-no" data-on={on(2)}>Undo: impossible. You can only compare.</p>
        </div>
        <div className="bsc-hrow is-lock">
          <h3 data-on={on(1)}>Encrypted</h3>
          <p className="bsc-val" data-on={on(1)}>{LOCKED.slice(0, 32)}…</p>
          <p className="bsc-hundo" data-on={on(2)}>Undo: only with the key.</p>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The same six characters, three treatments. Only the last one keeps a secret. The hash and the locked bytes are cut short here.</span>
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
