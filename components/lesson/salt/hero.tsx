"use client"
// Hero: the same stolen user table with no salt and with a salt per user. Equal passwords show as equal hashes only on the left.
// Default render shows both columns at full strength; the loop (only with motion allowed) alternately dims one.
import { useEffect, useRef, useState } from "react"
import { USERS, fromHex, saltedHash } from "@/lib/salt"
import "./salt.css"

const short = (h: string) => `${h.slice(0, 12)}…`
const PLAIN = USERS.map((u) => saltedHash([], u.password))
const SALTED = USERS.map((u) => saltedHash(fromHex(u.salt), u.password))

export function SaltHero() {
  const root = useRef<HTMLElement>(null)
  const [motion, setMotion] = useState(false)
  const [paused, setPaused] = useState(false)
  const [onscreen, setOnscreen] = useState(true)
  const [turn, setTurn] = useState(0) // 0 both bright, 1 left bright, 2 right bright

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: no-preference)")
    const sync = () => { setMotion(mq.matches); setTurn(0) }
    sync()
    mq.addEventListener("change", sync)
    const io = new IntersectionObserver(([e]) => setOnscreen(e.isIntersecting))
    io.observe(root.current!)
    return () => { mq.removeEventListener("change", sync); io.disconnect() }
  }, [])

  const running = motion && !paused && onscreen
  useEffect(() => {
    if (!running) return
    const t = setTimeout(() => setTurn((p) => (p === 0 ? 1 : p === 1 ? 2 : 0)), turn === 0 ? 1200 : 2800)
    return () => clearTimeout(t)
  }, [running, turn])

  const dim = (col: 1 | 2) => (motion && turn !== 0 && turn !== col ? true : undefined)

  return (
    <figure className="sa-hero" ref={root} aria-label="The same four users stored without a salt and with a salt">
      <div className="sa-hero-panel u-panel">
        <div className="sa-hero-col" data-dim={dim(1)}>
          <h3>No salt</h3>
          <ul className="sa-hero-rows">
            {USERS.map((u, i) => {
              const same = PLAIN.filter((h) => h === PLAIN[i]).length > 1
              return (
                <li key={u.name}>
                  <b>{u.name}</b>
                  <span>
                    <span className={`mono sa-hash${same ? " is-same" : ""}`}>{short(PLAIN[i])}</span>
                    {same && <span className="sa-tag">same</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
        <div className="sa-hero-col" data-dim={dim(2)}>
          <h3>A random salt per user</h3>
          <ul className="sa-hero-rows">
            {USERS.map((u, i) => (
              <li key={u.name}>
                <b>{u.name}</b>
                <span>
                  <span className="mono sa-hash">{short(SALTED[i])}</span>
                  <span className="mono sa-salt sa-saltline">salt {u.salt.slice(0, 8)}…</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">The stolen table of four users. Alice and Bob chose the same password, hunter2. Without a salt their hashes are equal. With one they are not, and nothing was hidden: the salts sit in the table.</span>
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
