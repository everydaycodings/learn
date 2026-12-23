"use client"
// Hero: the server makes alice's key and shows it once, keeps only the id and a hash, and later finds the row when the script sends the key back. The loop adds one message at a time; reduced motion shows all three.
import { useEffect, useRef, useState } from "react"
import { ALICE } from "@/lib/apikey"
import { DEMO_HASH, DEMO_ID, demoKey, short } from "./parts"
import "./ak.css"

const KEY = demoKey()
const MSGS = [
  { from: "1. Server to Alice, once", text: `Your new key: ${short(KEY, 24)}  (shown once)` },
  { from: "2. Alice's script to server", text: `GET /invoices   Authorization: Bearer ${short(KEY, 24)}` },
  { from: "3. Server to the script", text: `200 your invoices (it found id ${DEMO_ID}, hashed the secret and the hashes matched)` },
]

export function ApikeyHero() {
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
    <figure className="ak-hero" ref={root} aria-label="The server makes a key for Alice's script, shows it once and keeps only the id and a hash. The script sends the key back and the server checks it against the hash.">
      <div className="ak-hero-panel u-panel">
        <div className="ak-ends">
          <div className="ak-end">
            <h4>The script ({ALICE}) keeps</h4>
            {view >= 0 ? <p className="mono">{short(KEY, 22)}</p> : <p className="ak-empty">no key yet</p>}
          </div>
          <div className="ak-end">
            <h4>The server keeps</h4>
            {view >= 0 ? <p className="mono">id {DEMO_ID}<br />hash {short(DEMO_HASH, 12)}<br />no secret</p> : <p className="ak-empty">no keys yet</p>}
          </div>
        </div>
        <ol className="ak-msgs">
          {MSGS.map((m, i) => (
            <li key={i} className={i <= view || !motion ? "" : "is-off"}>
              <span className="ak-dir">{m.from}</span>
              <span className="mono">{m.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          An API key lets a program, not a person, call a service. The server makes it, shows it once, and keeps only the public id and a fingerprint (a hash) of the secret. Shortened here: the real key is 67 characters.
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
