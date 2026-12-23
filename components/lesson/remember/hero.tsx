"use client"
// Hero: alice ticks "Remember me", and a day later the laptop trades the old cookie for a new session. Cookies and rows come from lib/remember.ts.
import { useEffect, useRef, useState } from "react"
import { DAY, NAME, Store, USER, short } from "@/lib/remember"
import { demoId } from "@/lib/session"
import "./rm.css"

const s = new Store()
const c0 = s.issue(USER, "laptop", 0)
const h0 = s.rows.get(c0.split(":")[0])!.hash
const r1 = s.redeem(c0, DAY)
const c1 = r1.cookie!
const h1 = s.rows.get(c0.split(":")[0])!.hash
const SID = demoId(1)
const sh = (c: string) => `${short(c.split(":")[0])}:${short(c.split(":")[1])}`
const MSGS = [
  { dir: "back", from: "Day 0. Alice ticks Remember me. Server to browser", text: `two cookies: sid=${short(SID)} (8 hours) and ${NAME}=${sh(c0)} (30 days)` },
  { dir: "to", from: "Day 1. The sid is gone. Browser to server", text: `GET /inbox   Cookie: ${NAME}=${sh(c0)}` },
  { dir: "back", from: "Server to browser", text: `200 Alice's inbox. A new 8-hour sid, and a new remember cookie: ${NAME}=${sh(c1)}` },
  { dir: "to", from: "Day 2. A copy of the day 0 cookie comes back", text: `GET /inbox   Cookie: ${NAME}=${sh(c0)}   (old validator: refused, device revoked)` },
]
const STATES = [
  { cookie: sh(c0), row: `${short(c0.split(":")[0])} → ${short(h0)}`, rowNote: "hash of the validator" },
  { cookie: sh(c0), row: `${short(c0.split(":")[0])} → ${short(h0)}`, rowNote: "hash of the validator" },
  { cookie: sh(c1), row: `${short(c0.split(":")[0])} → ${short(h1)}`, rowNote: "hash of the new validator" },
  { cookie: sh(c1), row: "", rowNote: "" },
]

export function RememberHero() {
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
    const t = setTimeout(() => setStep((x) => (x + 1) % (MSGS.length + 1)), step === MSGS.length - 1 ? 3000 : 1800)
    return () => clearTimeout(t)
  }, [running, step])

  const view = step >= MSGS.length ? -1 : step
  const st = STATES[Math.max(view, 0)]
  return (
    <figure className="rm-hero" ref={root} aria-label="Alice ticks Remember me. Her short session ends overnight, and her browser trades the remember cookie for a new session and a new remember cookie. A copy of the old cookie is refused.">
      <div className="rm-hero-panel u-panel">
        <div className="rm-ends">
          <div className="rm-end">
            <h4>Alice&apos;s laptop keeps</h4>
            <p><span className="rm-chip rm-chip--key mono">{NAME}={st.cookie}</span></p>
          </div>
          <div className="rm-end">
            <h4>The server keeps</h4>
            {st.row ? <p><span className="rm-chip rm-chip--row mono">{st.row}</span> <span className="u-cap">{st.rowNote}</span></p> : <p><span className="rm-chip rm-chip--lock mono">no row: revoked</span></p>}
          </div>
        </div>
        <ol className="rm-msgs">
          {MSGS.map((m, i) => (
            <li key={i} data-dir={m.dir} className={i <= view || !motion ? "" : "is-off"}>
              <span className="rm-dir">{m.from}</span>
              <span className="mono">{m.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          A login that lasts weeks is a second cookie that can only start new short sessions. Each use swaps it for a new one, so a copy of an old one gives itself away. Values are shortened to their first 6 characters.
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
