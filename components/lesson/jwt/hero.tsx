"use client"
// Hero: a token is made for alice, then its payload is edited on the way to say admin. The server makes the signature again from what arrived and it does not match.
// The default render is the finished picture; the loop starts after mount, only when motion is allowed.
import { useEffect, useRef, useState } from "react"
import { CheckCircle, XCircle } from "@phosphor-icons/react"
import { HEADER_TEXT, PAYLOAD_TEXT, TOKEN, claims, signatureOf, signingInput, split } from "@/lib/jwt"
import "./jw.css"

const ADMIN = claims({ role: "admin" })
const [, , SIG] = split(TOKEN)
const SIG_AFTER = signatureOf(signingInput(HEADER_TEXT, ADMIN))
const short = (s: string) => s.slice(0, 14) + "…"
const DWELL = [1400, 1600, 1600, 3200]
const role = (json: string) => (JSON.parse(json) as { role: string }).role

export function JwtHero() {
  const root = useRef<HTMLElement>(null)
  const [phase, setPhase] = useState(3)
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

  // Phase 0: the issued token. 1: the server checks it and accepts. 2: the payload is edited on the way. 3: the server checks again and rejects.
  const on = (n: number) => (!motion || phase >= n || phase === 3 ? "true" : "false")
  const second = !motion || phase >= 2 || phase === 3

  return (
    <figure className="jw-hero" ref={root} aria-label="A signed token, then the same token with its payload edited on the way">
      <div className="jw-hero-panel u-panel">
        <div className="jw-card">
          <h3>Issued for alice</h3>
          <p className="jw-line" data-on="true"><b>Payload, readable</b> <span className="jw-mono">{`role: ${role(PAYLOAD_TEXT)}, sub: alice`}</span></p>
          <p className="jw-line" data-on="true"><b>Signature sent</b> <span className="jw-mono">{short(SIG)}</span></p>
          <p className="jw-line" data-on={on(1)}><b>Server computes</b> <span className="jw-mono">{short(SIG)}</span></p>
          <p className="jw-verdict is-ok" data-on={on(1)}><CheckCircle size={20} weight="fill" aria-hidden /> Signatures match: accepted as alice, role user.</p>
        </div>
        <div className="jw-card" data-on={second ? "true" : "false"}>
          <h3>Payload edited on the way</h3>
          <p className="jw-line"><b>Payload, readable</b> <span className="jw-mono">role: <mark>{role(ADMIN)}</mark>, sub: alice</span></p>
          <p className="jw-line"><b>Signature sent</b> <span className="jw-mono">{short(SIG)}</span></p>
          <p className="jw-line" data-on={on(3)}><b>Server computes</b> <span className="jw-mono">{short(SIG_AFTER)}</span></p>
          <p className="jw-verdict" data-on={on(3)}><XCircle size={20} weight="fill" aria-hidden /> Signatures differ: rejected.</p>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">A JWT (JSON Web Token) is a readable note with a signature on it. Anyone can read the payload and edit it, but only the holder of the secret key can make a signature that fits. The server checks the signature itself, every time.</span>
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
