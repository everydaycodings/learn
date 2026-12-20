"use client"
// Hero: the real ChaCha20 state of RFC 8439 section 2.4.2 goes through twenty rounds and the final addition, then the keystream hides a message.
// The default render is the finished picture; the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { RFC, roundQrs, roundStates, serialize, setup, text, word } from "@/lib/chacha"
import { CcGrid, START_TONES } from "./grid"
import "./cc.css"

const START = setup(RFC.key, 1, RFC.encNonce)
const STATES = roundStates(START) // 0 = before round 1, r = after round r
const FINAL = STATES[20].map((w, i) => (w + START[i]) >>> 0)
const STREAM = serialize(FINAL).slice(0, 8)
const MSG = text("Ladies a")
const CIPHER = MSG.map((b, i) => b ^ STREAM[i])
const hx = (b: number) => b.toString(16).padStart(2, "0")
const ADD = 21, HOLD = 22 // loop positions: 0..20 rounds, 21 final addition, 22 the message is hidden
const dwell = (p: number) => (p === 0 ? 1100 : p === ADD ? 1000 : p === HOLD ? 2600 : 330)

export function ChachaHero() {
  const root = useRef<HTMLElement>(null)
  const [pos, setPos] = useState(HOLD)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [tabVisible, setTabVisible] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setPos(mq.matches ? 0 : HOLD) }
    sync()
    mq.addEventListener("change", sync)
    const vis = () => setTabVisible(!document.hidden)
    document.addEventListener("visibilitychange", vis)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); document.removeEventListener("visibilitychange", vis); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen && tabVisible
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setPos((p) => (p + 1) % (HOLD + 1)), dwell(pos))
    return () => clearTimeout(t)
  }, [running, pos])

  const r = Math.min(pos, 20)
  const shown = pos >= ADD ? FINAL : STATES[r]
  const hot = pos < 20 && pos >= 0 ? roundQrs(pos + 1)[0] : undefined
  const done = pos >= HOLD || !motion
  const caption = !motion || pos === HOLD ? "Final state: the rounds, plus the starting state added back in" : pos === ADD ? "Adding the starting state back in" : pos === 0 ? "Starting state" : `After round ${r} of 20`

  return (
    <figure className="cc-fig" ref={root} aria-label="ChaCha20 turning a starting state into a keystream, then hiding a message with it">
      <div className="cc-hero-pair u-panel">
        <div className="cc-box">
          <span className="u-cap">{caption}</span>
          <CcGrid words={shown} label={pos === 0 && motion ? "Starting state" : "State"} tones={pos === 0 && motion ? START_TONES : undefined} tone={pos >= ADD || !motion ? "key" : "data"} hot={hot} />
          <div className="cc-hero-bar" aria-hidden>{Array.from({ length: 20 }, (_, i) => <i key={i} className={!motion || i < r || pos >= ADD ? "on" : ""} />)}</div>
        </div>
        <div className="cc-box" style={{ opacity: done ? 1 : 0.3, transition: "opacity 0.5s" }}>
          <div className="cc-bytes">
            <p className="cc-label">Message</p>
            <ol aria-label={`Message: Ladies a`} className="cc-n8">{Array.from("Ladies a", (c, i) => <li key={i} aria-hidden>{c === " " ? "\u00a0" : c}</li>)}</ol>
          </div>
          <p className="cc-x" aria-hidden>⊕ XOR</p>
          <div className="cc-bytes cc-key">
            <p className="cc-label">First 8 keystream bytes</p>
            <ol aria-label={`Keystream: ${STREAM.map(hx).join(" ")}`} className="cc-n8">{STREAM.map((b, i) => <li key={i} aria-hidden>{hx(b)}</li>)}</ol>
          </div>
          <p className="cc-x" aria-hidden>=</p>
          <div className="cc-bytes cc-lock">
            <p className="cc-label">Locked message</p>
            <ol aria-label={`Locked: ${CIPHER.map(hx).join(" ")}`} className="cc-n8">{CIPHER.map((b, i) => <li key={i} aria-hidden>{hx(b)}</li>)}</ol>
          </div>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Twenty rounds of adding, rotating and XORing sixteen 32-bit words turn a key and a counter into a keystream. XOR it with the message and the message is locked. First word now: <span className="cc-mono cc-num">{word(shown[0])}</span>.</span>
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
