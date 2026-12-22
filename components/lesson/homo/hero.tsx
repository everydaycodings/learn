"use client"
// Hero: two numbers are locked, a server adds them without the key, and the owner opens the answer. Reduced motion shows all four rows at once.
import { useEffect, useRef, useState } from "react"
import { KEY, R_A, R_B, VOTE_A, VOTE_B, addC, decrypt, encrypt } from "@/lib/homo"
import { Chip, Row } from "./parts"
import "./homo.css"

const cA = encrypt(KEY, VOTE_A, R_A)
const cB = encrypt(KEY, VOTE_B, R_B)
const cS = addC(KEY, cA, cB)
const OPEN = decrypt(KEY, cS)
const LAST = 3

export function HomoHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [stage, setStage] = useState(LAST)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setStage(mq.matches ? 0 : LAST) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStage((s) => (s + 1) % (LAST + 1)), delay(stage))
    return () => clearTimeout(t)
  }, [running, stage])

  const at = stage
  return (
    <figure className="homo-hero" ref={root} aria-label="Two numbers are locked, added while locked, and opened">
      <div className="homo-hero-panel u-panel">
        <ol className="homo-flow">
          <Row title="Owner has"><Chip kind="open">{String(VOTE_A)}</Chip><Chip kind="open">{String(VOTE_B)}</Chip></Row>
          <Row title="Owner locks and sends" off={at < 1}><Chip kind="locked">{String(cA)}</Chip><Chip kind="locked">{String(cB)}</Chip></Row>
          <Row title="Server multiplies, no key" off={at < 2}><span className="homo-op num">{String(cA)} × {String(cB)} mod 1225 =</span><Chip kind="locked">{String(cS)}</Chip></Row>
          <Row title="Owner opens with the key" off={at < 3}><Chip kind="key">secret key</Chip><span className="homo-op">gives</span><Chip kind="open">{String(OPEN)}</Chip></Row>
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          The server only ever holds the three locked numbers. It multiplies two of them, and the result unlocks to {String(VOTE_A)} + {String(VOTE_B)} = {String(OPEN)}. The numbers are tiny so you can check them by hand.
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
const delay = (s: number) => (s >= LAST ? 3200 : 1800)

