"use client"
// Hero: alice is logged in, a page on evil.example sends POST /transfer, and her browser attaches the cookie. The loop adds one message at a time; reduced motion shows all three.
import { useEffect, useRef, useState } from "react"
import { APP, EVIL, SID, USER, cookieSent, relation } from "@/lib/csrf"
import "./cf.css"

const COOKIE = "__Host-sid=" + SID.slice(0, 6) + "…"
const rel = relation(EVIL, APP)
const MSGS = [
  { from: "Page on evil.example", text: "A hidden form on the page submits itself: to=mallory&amount=100" },
  { from: "Alice's browser to example.com", text: `POST /transfer   Origin: ${EVIL}   Sec-Fetch-Site: ${rel}   Cookie: ${COOKIE}` },
  { from: "example.com", text: `200  Moved 100 from ${USER} to mallory. The cookie said it was ${USER}, and nothing asked where the request came from.` },
]
// the cookie is attached because this one has SameSite=None
const ATTACHED = cookieSent("None", rel, "POST", true)

export function CsrfHero() {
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
    <figure className="cf-hero" ref={root} aria-label="A page on evil.example makes Alice's browser send a transfer request to example.com, with her cookie attached">
      <div className="cf-hero-panel u-panel">
        <div className="cf-ends">
          <div className="cf-end">
            <h4>Alice&apos;s browser holds</h4>
            <p><span className="cf-chip cf-chip--key mono">{COOKIE}</span></p>
            <p className="cf-empty">{ATTACHED ? "sent to example.com with every request" : "withheld"}</p>
          </div>
          <div className="cf-end">
            <h4>Alice&apos;s balance at example.com</h4>
            <p><span className="cf-chip cf-chip--data mono">{view >= 2 ? "900" : "1000"}</span></p>
            <p className="cf-empty">{view >= 2 ? "100 went to mallory" : "nothing has moved yet"}</p>
          </div>
        </div>
        <ol className="cf-msgs">
          {MSGS.map((m, i) => (
            <li key={i} className={i <= view || !motion ? "" : "is-off"}>
              <span className="cf-dir">{i + 1}. {m.from}</span>
              <span className="mono">{m.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          Alice never clicked anything at example.com. Her browser attaches a cookie because of where the request goes, not because of who started it. Ids are shown as their first 6 of 32 characters.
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
