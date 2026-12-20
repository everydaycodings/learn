"use client"
// Hero: a message and its HMAC seal. One character is changed on the way, and the receiver's recomputed seal no longer matches.
// The default render is the finished picture (all of it visible); the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { EXAMPLE_KEY, EXAMPLE_MESSAGE, MESSAGE_TEXT, KEY_TEXT, fromText, hmacSha256, toHex } from "@/lib/hmac"
import "./hm.css"

const EDITED = "pay=900&to=alice"
const TAG = toHex(hmacSha256(EXAMPLE_KEY, EXAMPLE_MESSAGE))
const TAG2 = toHex(hmacSha256(EXAMPLE_KEY, fromText(EDITED)))
const short = (h: string) => h.slice(0, 16).match(/.{4}/g)!.join(" ") + " …"
const DWELL = [1200, 1400, 1400, 3200] // phase 0..3, then the loop restarts

export function HmacHero() {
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

  // Phase 0: sealed message. 1: receiver checks, matches. 2: message edited on the way. 3: receiver checks, no match.
  const on = (n: number) => !motion || phase >= n || phase === 3 ? "true" : "false"
  const second = !motion || phase >= 2 || phase === 3
  const edited = EDITED.split("").map((c, i) => (c !== MESSAGE_TEXT[i] ? <mark key={i}>{c}</mark> : c))

  return (
    <figure className="hm-hero" ref={root} aria-label="A message sealed with HMAC, then changed on the way">
      <div className="hm-hero-panel u-panel">
        <div className="hm-card">
          <h3>Sent</h3>
          <p className="hm-msg" data-on="true">{MESSAGE_TEXT}</p>
          <p className="hm-line hm-keyline" data-on="true"><b>Shared key</b> <span className="mono">{KEY_TEXT}</span></p>
          <p className="hm-line" data-on="true"><b>Seal sent</b> <span className="mono" aria-label={`first 8 bytes of ${TAG}`}>{short(TAG)}</span></p>
          <p className="hm-line" data-on={on(1)}><b>Receiver computes</b> <span className="mono">{short(TAG)}</span></p>
          <p className="hm-verdict is-ok" data-on={on(1)}><CheckCircle size={20} weight="fill" aria-hidden /> Seals match: the message is untouched.</p>
        </div>
        <div className="hm-card" data-on={second ? "true" : "false"}>
          <h3>Changed on the way</h3>
          <p className="hm-msg">{edited}</p>
          <p className="hm-line"><b>Seal sent</b> <span className="mono">{short(TAG)}</span></p>
          <p className="hm-line" data-on={on(3)}><b>Receiver computes</b> <span className="mono">{short(TAG2)}</span></p>
          <p className="hm-verdict" data-on={on(3)}><XCircle size={20} weight="fill" aria-hidden /> Seals differ: the message was changed. Reject it.</p>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The seal is a short value (an HMAC, short for hash-based message authentication code) made from the message and a secret key. Change one character and the receiver&apos;s own copy of the seal no longer fits.</span>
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
