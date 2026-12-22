"use client"
// Hero: alice logs in, gets a cookie, and the browser sends it back. The loop adds one message at a time; reduced motion shows all four.
import { useEffect, useRef, useState } from "react"
import { NAME, SESSION_OPTS, USER, demoId, setCookie, short } from "@/lib/session"
import "./session.css"

const ID = demoId(1)
const MSGS = [
  { dir: "to", from: "Browser to server", text: "POST /login   alice + her password" },
  { dir: "back", from: "Server to browser", text: `Set-Cookie: ${setCookie(NAME, ID, SESSION_OPTS).replace(ID, short(ID))}` },
  { dir: "to", from: "Browser to server", text: `GET /inbox   Cookie: ${NAME}=${short(ID)}` },
  { dir: "back", from: "Server to browser", text: `200  Alice's inbox (the server looked up ${short(ID)} and found ${USER})` },
]

export function SessionHero() {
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

  const view = step >= MSGS.length ? -1 : step // messages 0..view are on; the loop rests for a moment on "none"
  return (
    <figure className="ss-hero" ref={root} aria-label="Alice logs in, the server hands her a session id in a cookie, and her browser sends it back">
      <div className="ss-hero-panel u-panel">
        <div className="ss-ends">
          <div className="ss-end">
            <h4>Alice&apos;s browser keeps</h4>
            {view >= 1 ? <p><span className="ss-chip ss-chip--id mono">{NAME}={short(ID)}</span></p> : <p className="ss-empty">no cookie yet</p>}
          </div>
          <div className="ss-end">
            <h4>The server keeps</h4>
            {view >= 0 ? <p><span className="ss-chip ss-chip--row mono">{short(ID)} → {USER}</span></p> : <p className="ss-empty">no sessions yet</p>}
          </div>
        </div>
        <ol className="ss-msgs">
          {MSGS.map((m, i) => (
            <li key={i} data-dir={m.dir} className={i <= view || !motion ? "" : "is-off"}>
              <span className="ss-dir">{i + 1}. {m.from}</span>
              <span className="mono">{m.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          The web forgets every request, so the server hands Alice a long random id in a cookie and keeps a table of its own. Her browser sends the id back each time, and the server looks it up. Ids are shown as their first 6 of 32 characters.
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
