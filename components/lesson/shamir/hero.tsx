"use client"
// Hero: five people each hold one share. The loop brings some of them together: three rebuild 1234, two learn nothing.
// Reduced motion shows the finished picture: Ana, Ben and Cy together.
import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "@phosphor-icons/react"
import { K, P, SECRET, SHARES, combine } from "@/lib/shamir"
import { NAMES } from "./data"
import "./shm.css"

const GROUPS = [[0, 1, 2], [1, 3, 4], [0, 1], [0, 2, 4], [3, 4]] // the first is the one shown without motion

export function ShamirHero() {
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
    const t = setTimeout(() => setStep((s) => (s + 1) % GROUPS.length), 2600)
    return () => clearTimeout(t)
  }, [running, step])

  const group = GROUPS[step]
  const enough = group.length >= K
  const rebuilt = enough ? combine(group.map((i) => SHARES[i]), K, P) : null
  const who = group.map((i) => NAMES[i]).join(", ")
  return (
    <figure className="shm-hero" ref={root} aria-label="Five people each hold one share of the number 1234. Any three together rebuild it. Two together learn nothing.">
      <div className="shm-hero-panel u-panel">
        <ul className="shm-chips">
          {SHARES.map((s, i) => {
            const on = group.includes(i)
            return (
              <li key={s.x} className={`shm-chip${on ? " is-on" : " is-off"}`}>
                <b>{NAMES[i]}</b>
                <span className="mono">({s.x}, {s.y})</span>
                <span className="shm-state">{on ? "at the table" : "away"}</span>
              </li>
            )
          })}
        </ul>
        <p className="shm-result" role="status">
          <span className={`shm-secret${enough ? "" : " is-hidden"}`}>{enough ? rebuilt : "?"}</span>
          <span>{enough ? `${who}: ${group.length} shares rebuild the secret.` : `${who}: ${group.length} shares. All ${P} possible secrets fit equally well, so they learn nothing.`}</span>
        </p>
      </div>
      <figcaption className="l-hero-cap">
        <span className="u-cap">
          The secret is {SECRET}. Each person holds a pair of numbers: a position x and a value y. Any three pairs pin down one curve, and the curve gives the secret. Two pairs fit a curve for every possible secret.
        </span>
        {motion && (
          <button type="button" className="u-icon" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play animation" : "Pause animation"}>
            {paused ? <Play size={14} weight="fill" aria-hidden /> : <Pause size={14} weight="fill" aria-hidden />}
          </button>
        )}
      </figcaption>
    </figure>
  )
}
