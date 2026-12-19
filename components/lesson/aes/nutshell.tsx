"use client"
// Hero figure: real AES-128 states of EXAMPLE (FIPS-197 C.1) scramble round by round.
// Default render is the finished picture; the loop only starts after mount when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { EXAMPLE, expandKey, followIndex, parseBlock, trace } from "@/lib/aes"
import { StateGrid } from "../state-grid"
import "./aes.css"
import "./nutshell.css"

const PT = parseBlock(EXAMPLE.plaintext)!
const KEY = parseBlock(EXAMPLE.key)!
const KEYS = expandKey(KEY)
// states[r] = state after round r's AddRoundKey (r = 0 is the plaintext XOR the key).
const STATES = trace(PT, KEY).filter((s) => s.op === "add-round-key").map((s) => s.state)
const CT = STATES[10]
const hx = (b: number) => b.toString(16).padStart(2, "0")
const HOLD = 11 // loop position after round 10: ciphertext revealed
const dwell = (p: number) => (p === 0 ? 1100 : p === HOLD ? 2200 : 620) // ~10 s loop

export function Nutshell() {
  const root = useRef<HTMLElement>(null)
  const [pos, setPos] = useState(HOLD) // 0 = plaintext, 1..10 = rounds, 11 = finished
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

  const r = Math.min(pos, 10)
  const done = pos === HOLD || !motion
  const changed = pos > 0 && pos <= 10 ? STATES[r].map((b, i) => b !== STATES[r - 1][i]) : undefined

  return (
    <figure className="ns" ref={root} aria-label="AES-128 encrypting one block in ten rounds">
      <div className="ns-panel u-panel">
        <div className="ns-cell">
          <span className="u-cap">Plaintext</span>
          <StateGrid bytes={PT} label="Plaintext" tone="data" compact ring={0} />
        </div>
        <div className="ns-cell ns-mid">
          {motion ? (
            <>
              <span className="u-cap">After round {r}</span>
              <StateGrid bytes={STATES[r]} label={`State after round ${r}`} tone={done ? "lock" : "data"} changed={changed} animKey={r} compact ring={followIndex(0, r)} />
            </>
          ) : (
            <div className="ns-static" aria-hidden>
              <svg viewBox="0 0 80 24" width="80" height="24"><path d="M2 12 H72 M64 5 L72 12 L64 19" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
              <b>10 rounds</b>
            </div>
          )}
        </div>
        <div className={`ns-cell ns-out${done ? " is-on" : ""}`}>
          <span className="u-cap">Ciphertext</span>
          <StateGrid bytes={CT} label="Ciphertext" tone="lock" compact ring={followIndex(0, 10)} />
        </div>
        <div className="ns-cell">
          <span className="u-cap">{motion && pos > 0 && pos <= 10 ? `Round key ${r}` : "Key"}</span>
          <StateGrid bytes={KEYS[motion && pos > 0 && pos <= 10 ? r : 0]} label="Key" tone="key" compact />
        </div>
        <div className="ns-ticks" aria-hidden>
          <div className="ns-bar">
            {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < r || (!motion) ? "on" : ""} />)}
          </div>
          <span className="u-cap num">{motion && !done ? `Round ${r} of 10` : "10 rounds"}</span>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Ten rounds of swapping, shuffling and mixing, each stirred with the key, turn 16 readable bytes into 16 that look random. <span className="aes-our"><i aria-hidden /> Our byte: <b className="mono">{hx(PT[0])}</b>→ <b className="mono">{hx(done || !motion ? CT[followIndex(0, 10)] : STATES[r][followIndex(0, r)])}</b></span></span>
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
