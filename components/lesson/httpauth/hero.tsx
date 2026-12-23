"use client"
// Hero: alice at example.com asks for /reports, is challenged, answers, and gets in. One message is highlighted at a time; reduced motion shows all four.
import { useEffect, useRef, useState } from "react"
import { SITE, basicChallenge, basicHeader, DIGEST_CHALLENGE, USER, PASSWORD } from "@/lib/httpauth"
import "./ha.css"

const ROWS = [
  { who: `${USER} asks`, status: "GET /reports", lines: [] as string[] },
  { who: `${SITE} challenges`, status: "401 Unauthorized", lines: ["WWW-Authenticate: " + DIGEST_CHALLENGE.slice(0, 40) + " ...", "WWW-Authenticate: " + basicChallenge()] },
  { who: `${USER} answers`, status: "GET /reports", lines: ["Authorization: " + basicHeader(USER, PASSWORD).slice(0, 18) + " ..."] },
  { who: `${SITE} lets her in`, status: "200 OK", lines: [] as string[] },
]

export function HttpauthHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [step, setStep] = useState(0)

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setStep(0) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setStep((s) => (s + 1) % ROWS.length), 2200)
    return () => clearTimeout(t)
  }, [running, step])

  return (
    <figure className="ha-hero" ref={root} aria-label="Alice asks example.com for a page, is challenged, answers with credentials and is let in">
      <div className="ha-hero-panel u-panel">
        <div className="ha-scene">
          <span>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
            alice
          </span>
          <span>
            example.com
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><rect x="3" y="4" width="18" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M8 21h8M12 18v3" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
          </span>
        </div>
        <ol className="ha-flow" aria-label="The four messages">
          {ROWS.map((r, i) => (
            <li key={r.who} className={"ha-row" + (motion ? (i === step ? " is-on" : " is-off") : "")}>
              <span className="ha-who">{i + 1}. {r.who}</span>
              <p className="ha-line mono"><b>{r.status}</b></p>
              {r.lines.map((l) => <p key={l} className="ha-line mono">{l}</p>)}
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The server says what it accepts. The client picks one and answers. Basic, Digest and Bearer are the three answers this lesson covers.</span>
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
