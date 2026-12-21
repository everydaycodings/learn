"use client"
// Hero: sign "PAY BOB 5" with a lesson-sized Lamport key. Four phases; the default render and reduced motion show the finished picture.
import { useEffect, useRef, useState } from "react"
import { MESSAGE, bitString } from "@/lib/hashsig"
import { BITS_OF_MESSAGE, KEY } from "./data"
import { Columns } from "./columns"
import "./hashsig.css"

const PHASES = [
  "The key holds two secrets for each of 8 bit positions. The public key is the hash of each one.",
  "The message is hashed and the first 8 bits of the hash are read: 01100101.",
  "For each bit, the signer shows the one secret that matches it. The others stay hidden.",
  "The verifier hashes each shown secret and finds it among the public hashes: accepted.",
]
const LAST = PHASES.length - 1

export function HashsigHero() {
  const root = useRef<HTMLElement>(null)
  const [pos, setPos] = useState(LAST)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [tabVisible, setTabVisible] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setPos(mq.matches ? 0 : LAST) }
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
    const t = setTimeout(() => setPos((p) => (p + 1) % PHASES.length), pos === LAST ? 3200 : 2400)
    return () => clearTimeout(t)
  }, [running, pos])

  const bits = BITS_OF_MESSAGE
  return (
    <figure className="hs-hero" ref={root} aria-label="Signing a message with a one-time key made only of hashes">
      <div className="hs-hero-panel u-panel">
        <p className="hs-hero-msg"><span className="u-cap">Message</span> <b>{MESSAGE}</b> {pos >= 1 && <span className="mono">{bitString(bits)}</span>}</p>
        {pos === 0 || pos === 1 ? (
          <Columns cells={KEY.pk} kind="public" bits={pos >= 1 ? bits : undefined} label="The public hashes, two for each bit position" />
        ) : (
          <Columns cells={KEY.sk} kind="secret" bits={bits} state={(i, b) => (bits[i] === b ? "sent" : "kept")} marks={pos === LAST ? bits.map(() => true) : undefined} label="The secrets: the one for each bit is shown, the other kept" />
        )}
        <ol className="hs-hero-steps">
          {PHASES.map((p, i) => <li key={i} className={i === pos ? "is-on" : undefined}>{p}</li>)}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">A hash-based signature in one picture: the secrets stay hidden, the signature shows only some of them, and the public hashes prove they are real.</span>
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
