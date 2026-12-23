"use client"
// Hero: one passkey sign-in, in four messages. The loop adds one at a time; reduced motion shows all four. Every value comes from lib/passkeyapp.ts.
import { useEffect, useRef, useState } from "react"
import { ARRIVES, LAPTOP_PUB, RP_ID, challenge, freshDb, b64url, makeAssertion, signIn, toHex } from "@/lib/passkeyapp"
import "./px.css"

const A = makeAssertion()
const R = signIn(freshDb(), "s1", ARRIVES, A)
const MSGS = [
  { from: "1. example.com to Alice's browser", text: `challenge ${b64url(challenge(1)).slice(0, 10)}… (random, good once), rpId ${RP_ID}, userVerification required` },
  { from: "2. Alice's laptop, after her fingerprint", text: "signs authenticatorData + SHA-256(clientDataJSON) with the private key. The key never leaves the laptop." },
  { from: "3. Alice's browser to example.com", text: `credential id ${toHex(A.credId).slice(0, 8)}…, user handle ${toHex(A.userHandle ?? []).slice(0, 8)}…, signature ${toHex(A.signature).slice(0, 12)}…` },
  { from: "4. example.com", text: `${R.lines.length} checks, every one ${R.lines.every((l) => l.ok) ? "ok" : "not ok"}: ${R.verdict}. The user handle points at alice.` },
]

export function PasskeyappHero() {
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
    const t = setTimeout(() => setStep((s) => (s + 1) % (MSGS.length + 1)), step === MSGS.length - 1 ? 3200 : 1800)
    return () => clearTimeout(t)
  }, [running, step])

  const view = step >= MSGS.length ? -1 : step
  return (
    <figure className="px-hero" ref={root} aria-label="Alice signs in to example.com with a passkey: a challenge, a signature, and the server's checks">
      <div className="px-hero-panel u-panel">
        <div className="px-ends">
          <div className="px-end">
            <h4>Alice&apos;s laptop holds</h4>
            <p><span className="px-chip px-chip--key mono">private key</span></p>
            <p className="px-empty">never sent anywhere</p>
          </div>
          <div className="px-end">
            <h4>example.com holds</h4>
            <p><span className="px-chip px-chip--data mono">{toHex(LAPTOP_PUB).slice(0, 12)}…</span></p>
            <p className="px-empty">her public key, and the last counter</p>
          </div>
        </div>
        <ol className="px-msgs">
          {MSGS.map((m, i) => (
            <li key={i} className={i <= view || !motion ? "" : "is-off"}>
              <span className="px-dir">{m.from}</span>
              <span className="mono">{m.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          The server stores a public key, so a leak of its database gives an attacker nothing to sign in with. Values are shown as their first few characters.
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
