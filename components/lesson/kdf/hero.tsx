"use client"
// Hero: one shared secret goes in, three keys come out. Then one bit of the secret changes and every key changes.
// The default render is the finished picture (phase 2); the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { SECRET, SALT_TEXT, LABELS, bitDiff, sessionKeys } from "@/lib/kdf"
import { KdRun } from "./run"
import "./kd.css"

const FLIPPED = SECRET.slice()
FLIPPED[0] ^= 0x01
const A = sessionKeys()
const B = sessionKeys(FLIPPED)
const DWELL = [1300, 1400, 1800, 3000] // phase 0..3, then the loop restarts
const JOBS = [
  ["c2s", "Client to server key", 8],
  ["s2c", "Server to client key", 8],
  ["nonce", "Nonce base", 12],
] as const

export function KdfHero() {
  const root = useRef<HTMLElement>(null)
  const [phase, setPhase] = useState(2) // the finished picture
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setPhase(mq.matches ? 0 : 2) }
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

  const flipped = motion && phase === 3
  const on = (n: number) => (!motion || phase >= n ? "true" : "false")
  const K = flipped ? B : A
  const mark = (i: number) => (flipped && i === 0 ? ("mark" as const) : undefined)

  return (
    <figure className="kd-hero" ref={root} aria-label="One shared secret turned into three keys, and what one changed bit does">
      <div className="kd-hero-panel u-panel">
        <div className="kd-stage" data-on="true">
          <h3>One shared secret</h3>
          <KdRun bytes={flipped ? FLIPPED : SECRET} tone="key" label="Shared secret" limit={16} mark={mark} />
          <p>32 bytes, plus a public salt <span className="mono">{SALT_TEXT}</span></p>
        </div>
        <div className="kd-stage" data-on={on(1)}>
          <h3>Extract, then expand with a label for each job</h3>
          <div className="kd-keys">
            {JOBS.map(([k, name, n]) => (
              <div key={k} className="kd-out" data-on={on(2)}>
                <b>{name} <span className="mono">{LABELS[k].replace("example v1 ", "")}</span></b>
                <KdRun bytes={K[k]} tone="key" label={name} limit={n} />
              </div>
            ))}
          </div>
        </div>
        <p className="kd-verdict" data-on={flipped ? "true" : motion ? "false" : "true"} role="status">
          {flipped || !motion
            ? `Flip one bit of the secret and every key changes: ${bitDiff(A.c2s, B.c2s)} of 256 bits in the first, ${bitDiff(A.s2c, B.s2c)} of 256 in the second, ${bitDiff(A.nonce, B.nonce)} of 96 in the nonce base.`
            : "\u00a0"}
        </p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">Key derivation (HKDF, the HMAC-based key derivation function) makes several unrelated keys from one secret. The label says what each key is for. Change one bit of the secret and every key is different.</span>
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
