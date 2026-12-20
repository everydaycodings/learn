"use client"
// Hero: SHA3-256 of "abc" as a sponge. The 1600-bit state is soaked with the message in the blue part, stirred, and the digest is read from the same blue part.
// The first render is the finished picture; the loop starts only after mount when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { fromText, toHex, trace, zeroState } from "@/lib/sha3"
import { Tiles } from "./tiles"
import "./sha3.css"

const T = trace(fromText("abc"), 136, 0x06, 32)
const B = T.blocks[0]
const PHASES = [
  { name: "Empty", state: zeroState(), prev: undefined, out: 0, text: "All 1600 bits start at zero." },
  { name: "Soak", state: B.absorbed, prev: zeroState(), out: 0, text: "The padded message abc is XORed into the blue lanes only. The red dashed lanes are never touched by the message." },
  { name: "Stir", state: B.after, prev: B.absorbed, out: 0, text: "Twenty-four rounds mix all 25 lanes, red ones included. Blue squares are bits that just changed." },
  { name: "Squeeze", state: B.after, prev: undefined, out: 4, text: "The digest is read from the first four blue lanes. The other 21 lanes, including every red one, stay hidden." },
]
const LAST = PHASES.length - 1

export function Sha3Hero() {
  const root = useRef<HTMLElement>(null)
  const [at, setAt] = useState(LAST)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setAt(mq.matches ? 0 : LAST) }
    sync()
    mq.addEventListener("change", sync)
    const vis = () => setVisible(!document.hidden)
    document.addEventListener("visibilitychange", vis)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); document.removeEventListener("visibilitychange", vis); io.disconnect() }
  }, [])
  const running = motion && !paused && onscreen && visible
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setAt((p) => (p + 1) % PHASES.length), at === LAST ? 3600 : 2200)
    return () => clearTimeout(t)
  }, [running, at])

  const p = PHASES[at]
  return (
    <figure className="s3-hero" ref={root} aria-label="SHA3-256 as a sponge: soak the message into part of a 1600-bit state, stir all of it, read the digest from the same part">
      <div className="s3-hero-panel u-panel">
        <ol className="s3-phases" aria-label="Phases">
          {PHASES.map((q, i) => <li key={q.name} aria-current={i === at ? "step" : undefined}>{q.name}</li>)}
        </ol>
        <Tiles state={p.state} prev={p.prev} rate={17} outLanes={p.out} label={`State after the phase ${p.name}: 25 lanes of 64 bits. Lanes 0 to 16 can meet the message, lanes 17 to 24 never can.`} />
        <p className="s3-hero-text" role="status">{p.text}</p>
        {at === LAST && <p className="s3-hex mono">{toHex(T.digest).replace(/(.{16})/g, "$1 ").trim()}</p>}
        <p className="s3-legend"><span>rate: meets the message</span><span className="cap">capacity: hidden, 512 bits</span>{at === 2 && <span className="chg">changed bit</span>}</p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">SHA3-256 of &quot;abc&quot;. Each square is one bit, 64 bits to a lane. The digest begins <span className="mono">{toHex(T.digest).slice(0, 8)}</span> and is 64 hex characters long.</span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((v) => !v)} aria-label={paused ? "Play animation" : "Pause animation"}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              {paused ? <path d="M4 2.5 L13 8 L4 13.5 Z" fill="currentColor" /> : <path d="M4 2.5 H7 V13.5 H4 Z M9 2.5 H12 V13.5 H9 Z" fill="currentColor" />}
            </svg>
          </button>
        )}
      </figcaption>
    </figure>
  )
}
