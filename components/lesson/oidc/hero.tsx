"use client"
// Hero: alice signs in to printshop.example with her example.com account. The loop adds one message at a time; reduced motion shows all five.
import { useEffect, useRef, useState } from "react"
import { CLIENT, ISS, NONCE, SUB } from "@/lib/oidc"
import "./oidc.css"

const MSGS = [
  { dir: "to", from: "1. Alice to printshop", text: "Click: Sign in with example.com" },
  { dir: "back", from: "2. Printshop sends her to example.com", text: `${ISS}/authorize?scope=openid&client_id=${CLIENT}&nonce=${NONCE.slice(0, 6)}…` },
  { dir: "to", from: "3. Alice proves who she is at example.com", text: "Password, and anything else example.com asks. Printshop never sees it." },
  { dir: "back", from: "4. Example.com sends her back, and printshop asks for the token", text: "code=a1b2c3 … reply: access token + ID token (signed)" },
  { dir: "to", from: "5. Printshop checks the ID token", text: `signature, iss, aud, exp, nonce: all pass. Welcome, alice (${SUB}).` },
]

export function OidcHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [step, setStep] = useState(MSGS.length - 1)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setStep(MSGS.length - 1) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStep((s) => (s + 1) % (MSGS.length + 1)), step === MSGS.length - 1 ? 3000 : 1800)
    return () => clearTimeout(t)
  }, [running, step])

  const view = step >= MSGS.length ? -1 : step
  return (
    <figure className="oi-hero" ref={root} aria-label="Alice signs in to printshop with her example.com account: printshop sends her away, example.com signs a token, printshop checks it">
      <div className="oi-hero-panel u-panel">
        <div className="oi-ends">
          <div className="oi-end">
            <h4>Printshop keeps, in Alice&apos;s session</h4>
            {view >= 1 ? <p><span className="oi-chip mono">nonce {NONCE.slice(0, 6)}…</span></p> : <p className="oi-empty">nothing yet</p>}
          </div>
          <div className="oi-end">
            <h4>Printshop learns</h4>
            {view >= 4 ? <p><span className="oi-chip mono">{ISS.replace("https://", "")} | {SUB}</span></p> : <p className="oi-empty">who is here: not yet</p>}
          </div>
        </div>
        <ol className="oi-msgs">
          {MSGS.map((m, i) => (
            <li key={i} data-dir={m.dir} className={i <= view || !motion ? "" : "is-off"}>
              <span className="oi-dir">{m.from}</span>
              <span className="mono">{m.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          Printshop does not ask Alice for a password. It sends her to example.com, and example.com hands back a signed ID token that says who she is. Printshop checks the token and the nonce it stored before she left.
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
