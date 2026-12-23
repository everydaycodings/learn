"use client"
// Hero: alice types her address, the server mails a link and keeps only a hash, she presses the button and the link is marked used. The loop adds one message at a time; reduced motion shows all three.
import { useEffect, useRef, useState } from "react"
import { ALICE } from "@/lib/magic"
import { H1, LINK, short } from "./parts"
import "./ml.css"

const MSGS = [
  { from: "1. Alice to the server", text: `POST /login  email=${ALICE}` },
  { from: "2. Server to Alice's mailbox", text: `Sign in: ${LINK}  (works once, for 10 minutes)` },
  { from: "3. Alice presses the button, server to Alice", text: "You are signed in. The link is now used up." },
]

export function MagicHero() {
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
    <figure className="ml-hero" ref={root} aria-label="Alice types her email address. The server mails her a one-time link and keeps only a hash of its token. She presses the button and the link is used up.">
      <div className="ml-hero-panel u-panel">
        <div className="ml-ends">
          <div className="ml-end">
            <h4>Alice&apos;s mailbox</h4>
            {view >= 1 ? <p className="mono">{short(LINK, 44)}</p> : <p className="ml-empty">no mail yet</p>}
          </div>
          <div className="ml-end">
            <h4>The server keeps</h4>
            {view >= 1 ? <p className="mono">hash {short(H1, 16)}<br />{view >= 2 ? "used: yes" : "used: no"}<br />no token</p> : <p className="ml-empty">no links yet</p>}
          </div>
        </div>
        <ol className="ml-msgs">
          {MSGS.map((m, i) => (
            <li key={i} className={i <= view || !motion ? "" : "is-off"}>
              <span className="ml-dir">{m.from}</span>
              <span className="mono">{m.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          A magic link replaces the password with proof that you can read a mailbox. The token in the link is random, the server keeps only its hash, and it works once. Shortened here: the real token has 64 characters.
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
