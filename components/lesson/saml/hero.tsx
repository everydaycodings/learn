"use client"
// Hero: alice opens app.example.com, is sent to her company login, and comes back with a signed assertion. The loop adds one message at a time; reduced motion shows all five.
import { useEffect, useRef, useState } from "react"
import { ACS, ASSERTION, IDP, REQ } from "@/lib/saml"
import "./saml.css"

const MSGS = [
  { dir: "to", from: "1. Alice opens app.example.com", text: "No session yet, so the app does not know who she is." },
  { dir: "back", from: "2. The app sends her to login.example.com", text: `AuthnRequest ${REQ}: "please sign this person in, and send the answer to ${ACS}"` },
  { dir: "to", from: "3. Alice proves who she is to her company", text: "Password and second factor, at login.example.com. The app never sees them." },
  { dir: "back", from: "4. login.example.com sends her back with an assertion", text: `A signed note ${ASSERTION}: alice@example.com signed in, for app.example.com, answering ${REQ}` },
  { dir: "to", from: "5. The app checks the note", text: `Signature, audience, times, request, not used before: all pass. Welcome, alice.` },
]

export function SamlHero() {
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
    <figure className="sm-hero" ref={root} aria-label="Alice signs in to app.example.com through her company login: the app sends her away, the login signs an assertion, the app checks it">
      <div className="sm-hero-panel u-panel">
        <div className="sm-ends">
          <div className="sm-end">
            <h4>The app keeps, for Alice&apos;s browser</h4>
            {view >= 1 ? <p><span className="sm-chip mono">waiting for {REQ}</span></p> : <p className="sm-empty">nothing yet</p>}
          </div>
          <div className="sm-end">
            <h4>The app learns</h4>
            {view >= 4 ? <p><span className="sm-chip mono">alice@example.com, from {IDP.replace("https://", "")}</span></p> : <p className="sm-empty">who is here: not yet</p>}
          </div>
        </div>
        <ol className="sm-msgs">
          {MSGS.map((m, i) => (
            <li key={i} data-dir={m.dir} className={i <= view || !motion ? "" : "is-off"}>
              <span className="sm-dir">{m.from}</span>
              <span className="mono">{m.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          The app does not ask Alice for a password. It sends her to her company&apos;s login, which hands back a signed assertion saying who she is. The app checks the signature and a list of details before it believes the note.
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
