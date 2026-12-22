"use client"
// Hero: alice's sign-in at example.com, five steps in a loop, and the one record the site keeps for her.
// Default render lists all five steps with none highlighted; the loop (only with motion allowed) lights them one at a time.
import { useEffect, useRef, useState } from "react"
import { ALICE, ALICE_RECORD, ITER } from "@/lib/login"
import "./login.css"

const STEPS = [
  `alice@example.com types her password`,
  "The site finds her one stored record",
  `It hashes what she typed with the record's own salt, ${ITER.toLocaleString("en-US")} times`,
  "It compares the result with the stored hash, in constant time",
  "Right or wrong, the reply is the same shape, in the same time",
]

export function LoginHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [at, setAt] = useState(-1)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setAt(-1) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setAt((p) => (p + 1) % STEPS.length), at < 0 ? 400 : 1500)
    return () => clearTimeout(t)
  }, [running, at])

  const [, , cost, salt, hash] = ALICE_RECORD.split("$")
  return (
    <figure className="lg-hero-flow" ref={root} aria-label="Alice signs in: five steps, and the record the site keeps">
      <div className="u-panel">
        <ol className="lg-steps">
          {STEPS.map((s, i) => <li key={s} data-on={at === i ? "" : undefined} aria-current={at === i ? "step" : undefined}>{s}</li>)}
        </ol>
        <div className="lg-hero-rec">
          <span className="u-cap">What the site keeps for {ALICE.email}: one line, and never her password.</span>
          <p className="lg-rec mono">
            <span>$pbkdf2-sha256$</span><span>{cost}$</span><span className="lg-salt">{salt.slice(0, 12)}…$</span><span>{hash.slice(0, 12)}…</span>
          </p>
        </div>
      </div>
      <figcaption className="lg-hero-cap">
        <span className="u-cap">The record names the algorithm, the cost, the salt and the hash. The salt is blue because it is public data.</span>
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
